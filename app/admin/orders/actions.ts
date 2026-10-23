"use server";

import { revalidatePath } from "next/cache";
import { Forbidden, audit, requireStaff, type StaffRole } from "@/lib/admin/auth";
import { after } from "next/server";
import { applySupplierStatus, dispatchOrder, followUpOrder } from "@/lib/fulfil";
import { getSupplier } from "@/lib/suppliers";
import { paystackEnabled, refundPayment } from "@/lib/paystack";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActionResult = { ok: boolean; message: string };

const SNAPSHOT = "id, status, paid, refund_status, refund_method, supplier, supplier_ref, delivered_at";

async function snapshot(orderId: string) {
  const { data } = await createAdminClient().from("orders").select(SNAPSHOT).eq("id", orderId).single();
  return data;
}

// Shared guard: role check on the server, a real reason, and a clean error message.
async function run(
  need: StaffRole,
  orderId: string,
  reason: string,
  fn: (staff: Awaited<ReturnType<typeof requireStaff>>, reason: string) => Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    const staff = await requireStaff(need);
    const why = reason.trim();
    if (why.length < 3) return { ok: false, message: "Please give a reason (at least 3 characters)." };
    const result = await fn(staff, why);
    revalidatePath("/admin", "layout");
    revalidatePath(`/admin/orders/${orderId}`);
    return result;
  } catch (e) {
    if (e instanceof Forbidden) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Something went wrong. Nothing was changed." };
  }
}

const CLAIM_MESSAGES: Record<string, string> = {
  already_delivered: "This order is already delivered. Nothing was done.",
  refunded: "This order has been refunded, so it can't be retried.",
  not_paid: "This order hasn't been paid.",
  busy: "A retry for this order is already running. Try again in a couple of minutes.",
  not_found: "Order not found.",
};

export async function retryDelivery(orderId: string, reason: string) {
  return run("support", orderId, reason, async (staff, why) => {
    const before = await snapshot(orderId);
    // Locks the row; refuses delivered/refunded orders and concurrent retries.
    const { data: claim, error } = await createAdminClient().rpc("claim_order_for_retry", { p_order: orderId });
    if (error) throw error;
    if (claim !== "claimed") return { ok: false, message: CLAIM_MESSAGES[claim] ?? "Can't retry this order." };

    await createAdminClient().from("order_events").insert({ order_id: orderId, type: "retry", message: why, created_by: staff.id });
    const result = await dispatchOrder(orderId, staff.id);
    after(() => followUpOrder(orderId));
    await audit({ admin: staff, action: "order.retry", entity: "order", entityId: orderId, reason: why, before, after: await snapshot(orderId) });
    return { ok: true, message: result ? `Retry sent: ${result.message}.` : "Retry sent." };
  });
}

const REFUND_MESSAGES: Record<string, string> = {
  already_refunded: "This order has already been refunded.",
  not_paid: "This order hasn't been paid, so there's nothing to refund.",
  delivered: "This order was delivered, so it can't be refunded to the wallet.",
  guest_order: "This was a guest order with no wallet. Use Refund to Paystack instead.",
  not_found: "Order not found.",
};

export async function refundToWallet(orderId: string, reason: string) {
  return run("support", orderId, reason, async (staff, why) => {
    const before = await snapshot(orderId);
    const { data, error } = await createAdminClient().rpc("refund_order_to_wallet", {
      p_order: orderId, p_admin: staff.id, p_reason: why,
    });
    if (error) throw error;
    if (data !== "refunded") return { ok: false, message: REFUND_MESSAGES[data] ?? "Can't refund this order." };
    await audit({ admin: staff, action: "order.refund_wallet", entity: "order", entityId: orderId, reason: why, before, after: await snapshot(orderId) });
    return { ok: true, message: "Refunded to the customer's wallet." };
  });
}

export async function refundToPaystack(orderId: string, reason: string) {
  return run("owner", orderId, reason, async (staff, why) => {
    if (!paystackEnabled()) return { ok: false, message: "Paystack isn't connected yet, so refunds can't be sent." };
    const admin = createAdminClient();
    const before = await snapshot(orderId);
    // Reserves the order first so two clicks can't both refund it.
    const { data: reserved, error } = await admin.rpc("begin_paystack_refund", { p_order: orderId });
    if (error) throw error;
    if (reserved !== "reserved") {
      return { ok: false, message: reserved === "not_paystack" ? "This order wasn't paid with Paystack." : REFUND_MESSAGES[reserved] ?? "Can't refund this order." };
    }
    const { data: order } = await admin.from("orders").select("reference").eq("id", orderId).single();

    try {
      const refund = await refundPayment(order!.reference);
      await admin.from("orders").update({ status: "refunded", refund_status: "refunded", refunded_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", orderId);
      await admin.from("order_events").insert({ order_id: orderId, type: "refunded", message: `Refunded to Paystack: ${why}`, data: refund, created_by: staff.id });
      await audit({ admin: staff, action: "order.refund_paystack", entity: "order", entityId: orderId, reason: why, before, after: await snapshot(orderId) });
      return { ok: true, message: "Refund sent to Paystack." };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Paystack refund failed";
      await admin.from("orders").update({ refund_status: "failed", updated_at: new Date().toISOString() }).eq("id", orderId);
      await admin.from("order_events").insert({ order_id: orderId, type: "refund_failed", message: msg, created_by: staff.id });
      await audit({ admin: staff, action: "order.refund_paystack_failed", entity: "order", entityId: orderId, reason: why, before, after: { error: msg } });
      return { ok: false, message: `Paystack refused the refund: ${msg}` };
    }
  });
}

export async function markDelivered(orderId: string, reason: string) {
  return run("owner", orderId, reason, async (staff, why) => {
    const admin = createAdminClient();
    const before = await snapshot(orderId);
    const { data: updated } = await admin
      .from("orders")
      .update({ status: "completed", delivered_at: new Date().toISOString(), locked_until: null, updated_at: new Date().toISOString() })
      .eq("id", orderId).eq("paid", true).neq("status", "completed").is("refund_status", null)
      .select("id");
    if (!updated?.length) {
      const s = before?.status === "completed" ? "This order is already delivered." : before?.refund_status ? "Refunded orders can't be marked delivered." : before?.paid === false ? "This order hasn't been paid." : "Order not found.";
      return { ok: false, message: s };
    }
    await admin.from("order_events").insert({ order_id: orderId, type: "delivered", message: `Marked delivered manually: ${why}`, created_by: staff.id });
    await audit({ admin: staff, action: "order.mark_delivered", entity: "order", entityId: orderId, reason: why, before, after: await snapshot(orderId) });
    return { ok: true, message: "Marked as delivered." };
  });
}

// Ask the supplier where an order is (fallback when a webhook was missed).
export async function checkSupplierStatus(orderId: string, reason: string) {
  return run("support", orderId, reason, async (staff, why) => {
    const before = await snapshot(orderId);
    if (!before?.supplier_ref) return { ok: false, message: "This order hasn't been sent to a supplier yet." };
    const supplier = getSupplier(before.supplier);
    if (!supplier.connected) return { ok: false, message: `${supplier.name} can't report order status.` };

    const { status, raw } = await supplier.checkStatus(before.supplier_ref);
    const changed = await applySupplierStatus(orderId, status, `Status check: ${status} at ${supplier.name}`, raw, staff.id);
    if (changed) await audit({ admin: staff, action: "order.check_status", entity: "order", entityId: orderId, reason: why, before, after: await snapshot(orderId) });
    return { ok: true, message: changed ? `Updated: ${status} at ${supplier.name}.` : `No change: ${status} at ${supplier.name}.` };
  });
}
