import "server-only";
import { getSupplier } from "./suppliers";
import type { DeliveryStatus } from "./suppliers/types";
import { createAdminClient } from "./supabase/admin";

const STATUS_FOR: Record<DeliveryStatus, string> = {
  delivered: "completed",
  processing: "processing",
  queued: "queued",
  failed: "failed",
};

// Sends a paid order to the supplier and records the request/response on its timeline.
// Callers must make sure the order isn't already delivered (claim_order_for_retry does this for retries).
export async function dispatchOrder(orderId: string, actorId: string | null = null) {
  const admin = createAdminClient();
  const { data: o } = await admin
    .from("orders")
    .select("id, reference, type, network, bundle, data_gb, amount, phone, paid, status, supplier, supplier_ref, products(supplier_code)")
    .eq("id", orderId)
    .single();
  if (!o || !o.paid || o.status === "completed") return null;

  const supplier = getSupplier();
  const product = o.products as unknown as { supplier_code: string | null } | null;
  const previousRef = o.supplier === supplier.id ? o.supplier_ref : null;
  const order = {
    id: o.id, reference: o.reference, type: o.type, network: o.network, bundle: o.bundle,
    dataGb: o.data_gb == null ? null : Number(o.data_gb), amount: Number(o.amount), phone: o.phone,
    supplierCode: product?.supplier_code ?? null, previousRef,
  };

  await admin.from("order_events").insert({
    order_id: o.id, type: "sent_to_supplier", message: `Sent to ${supplier.name}`, data: { request: order }, created_by: actorId,
  });

  let result;
  try {
    result = await supplier.purchase(order);
  } catch (e) {
    result = { status: "failed" as const, supplierRef: null, message: e instanceof Error ? e.message : "Supplier error", request: order, response: null };
  }

  await admin.from("order_events").insert({
    order_id: o.id, type: "supplier_response", message: result.message,
    data: { request: result.request, response: result.response }, created_by: actorId,
  });
  if (result.status === "delivered" || result.status === "failed") {
    await admin.from("order_events").insert({ order_id: o.id, type: result.status, message: result.message, created_by: actorId });
  }

  await admin.from("orders").update({
    status: STATUS_FOR[result.status],
    supplier: supplier.id,
    supplier_ref: result.supplierRef ?? previousRef,
    delivered_at: result.status === "delivered" ? new Date().toISOString() : null,
    locked_until: null,
    updated_at: new Date().toISOString(),
  }).eq("id", o.id).neq("status", "completed");

  return result;
}

// Applies a final (or updated) delivery status reported later by the supplier — webhook or a
// status check. Never touches delivered or refunded orders. Returns false when nothing changed.
export async function applySupplierStatus(
  orderId: string, status: DeliveryStatus, message: string, raw: unknown, actorId: string | null = null,
) {
  const admin = createAdminClient();
  const { data: updated } = await admin.from("orders").update({
    status: STATUS_FOR[status],
    delivered_at: status === "delivered" ? new Date().toISOString() : null,
    locked_until: null,
    updated_at: new Date().toISOString(),
  })
    .eq("id", orderId).eq("paid", true).neq("status", "completed").neq("status", STATUS_FOR[status]).is("refund_status", null)
    .select("id");
  if (!updated?.length) return false;

  await admin.from("order_events").insert({ order_id: orderId, type: "supplier_response", message, data: { response: raw }, created_by: actorId });
  if (status === "delivered" || status === "failed") {
    await admin.from("order_events").insert({ order_id: orderId, type: status, message, created_by: actorId });
  }
  return true;
}

const FOLLOW_UP_CHECKS = 8;
const FOLLOW_UP_GAP_MS = 6_000;

// Webhooks are fire-and-forget, so after sending an order we also ask the supplier for its
// status a few times (~50s; routes that call this set maxDuration so it isn't cut short). Most orders finish well inside that; "Check status" covers the rest.
export async function followUpOrder(orderId: string) {
  const admin = createAdminClient();
  for (let i = 0; i < FOLLOW_UP_CHECKS; i++) {
    await new Promise((r) => setTimeout(r, FOLLOW_UP_GAP_MS));
    const { data: o } = await admin.from("orders").select("status, supplier, supplier_ref, refund_status").eq("id", orderId).single();
    if (!o?.supplier_ref || o.refund_status || !["processing", "queued"].includes(o.status)) return;

    const supplier = getSupplier(o.supplier);
    if (!supplier.connected) return;
    try {
      const { status, raw } = await supplier.checkStatus(o.supplier_ref);
      if (status === "delivered" || status === "failed") {
        await applySupplierStatus(orderId, status, status === "delivered" ? `Delivered (confirmed by ${supplier.name})` : `Failed at ${supplier.name}`, raw);
        return;
      }
    } catch (e) {
      console.warn("Order follow-up check failed", orderId, e);
    }
  }
}

const RECONCILE_LIMIT = 10;
const RECONCILE_BUDGET_MS = 5_000;

// Safety net for missed webhooks and cut-short follow-ups: asks the supplier about paid orders
// still processing/queued and records any that finished. Runs when staff open the admin and when
// customers open their order history, capped so a slow supplier can't hold the page up.
export async function reconcileOpenOrders(opts: { userId?: string } = {}) {
  const admin = createAdminClient();
  let query = admin
    .from("orders").select("id, supplier, supplier_ref")
    .eq("paid", true).in("status", ["processing", "queued"]).is("refund_status", null)
    .not("supplier_ref", "is", null).neq("supplier", "manual")
    .lt("created_at", new Date(Date.now() - 30_000).toISOString())
    .order("created_at", { ascending: false }).limit(RECONCILE_LIMIT);
  if (opts.userId) query = query.eq("user_id", opts.userId);
  const { data: open } = await query;
  if (!open?.length) return;

  const work = Promise.all(open.map(async (o) => {
    const supplier = getSupplier(o.supplier);
    if (!supplier.connected) return;
    try {
      const { status, raw } = await supplier.checkStatus(o.supplier_ref!);
      if (status === "delivered" || status === "failed") {
        await applySupplierStatus(o.id, status, status === "delivered" ? `Delivered (confirmed by ${supplier.name})` : `Failed at ${supplier.name}`, raw);
      }
    } catch (e) {
      console.warn("Order status check failed", o.id, e);
    }
  }));
  await Promise.race([work, new Promise((r) => setTimeout(r, RECONCILE_BUDGET_MS))]);
}
