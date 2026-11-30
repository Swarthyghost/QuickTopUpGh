import "server-only";
import { after } from "next/server";
import { dispatchOrder, followUpOrder } from "./fulfil";
import { createAdminClient } from "./supabase/admin";
import { verifyPayment } from "./paystack";

// Confirms a payment with Paystack, then credits the order or wallet exactly once.
export async function settlePayment(reference: string) {
  const tx = await verifyPayment(reference);
  if (tx.status !== "success" || tx.currency !== "GHS") return { ok: false as const, status: tx.status };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("settle_payment", {
    p_reference: reference,
    p_amount: tx.amount / 100,
  });
  if (error) throw error;
  if (data === "order") {
    const { data: o } = await admin.from("orders").select("id").eq("reference", reference).single();
    if (o) {
      await dispatchOrder(o.id);
      after(() => followUpOrder(o.id));
    }
  }
  return { ok: data !== "unknown", kind: data as "order" | "topup" | "already" | "unknown" };
}
