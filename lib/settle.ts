import "server-only";
import { createAdminClient } from "./supabase/admin";
import { verifyPayment } from "./paystack";

// Confirms a payment with Paystack, then credits the order or wallet exactly once.
export async function settlePayment(reference: string) {
  const tx = await verifyPayment(reference);
  if (tx.status !== "success" || tx.currency !== "GHS") return { ok: false as const, status: tx.status };

  const { data, error } = await createAdminClient().rpc("settle_payment", {
    p_reference: reference,
    p_amount: tx.amount / 100,
  });
  if (error) throw error;
  return { ok: data !== "unknown", kind: data as "order" | "topup" | "already" | "unknown" };
}
