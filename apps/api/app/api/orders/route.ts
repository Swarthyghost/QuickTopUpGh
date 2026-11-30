import { NextResponse, after } from "next/server";
import { dispatchOrder, followUpOrder } from "@/lib/fulfil";
import { initializePayment, newReference, paystackEnabled, PAYMENTS_OFF_MSG } from "@/lib/paystack";
import { priceOrder } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSupplier } from "@/lib/suppliers";

// Leaves time for the post-dispatch status follow-up (lib/fulfil.ts followUpOrder).
export const maxDuration = 60;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const order = await priceOrder(body?.order);
  if ("error" in order) return fail(order.error);

  // Before any money moves: can the supplier deliver to this number right now?
  const deliverable = await getSupplier().canDeliver?.(order);
  if (deliverable && !deliverable.ok) return fail(deliverable.message, 422);

  const method = body?.method === "wallet" ? "wallet" : "paystack";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const reference = newReference("QTU");

  if (method === "wallet") {
    if (!user) return fail("Log in to pay from your wallet.", 401);
    const { data: orderId, error } = await createAdminClient().rpc("place_wallet_order", {
      p_user: user.id,
      p_type: order.type,
      p_network: order.network,
      p_bundle: order.bundle,
      p_data_gb: order.dataGb,
      p_amount: order.amount,
      p_phone: order.phone,
      p_reference: reference,
      p_product: order.productId,
      p_cost: order.cost,
    });
    if (error?.message.includes("INSUFFICIENT_BALANCE")) return fail("Your wallet balance is too low for this order.", 402);
    if (error) return fail("Could not place the order. Please try again.", 500);
    after(async () => {
      await dispatchOrder(orderId as string);
      await followUpOrder(orderId as string);
    });
    return NextResponse.json({ ok: true, reference });
  }

  if (!paystackEnabled()) return fail(PAYMENTS_OFF_MSG, 503);

  const admin = createAdminClient();
  const { data: created, error } = await admin.from("orders").insert({
    user_id: user?.id ?? null,
    type: order.type,
    network: order.network,
    bundle: order.bundle,
    data_gb: order.dataGb,
    amount: order.amount,
    phone: order.phone,
    payment_method: "paystack",
    reference,
    product_id: order.productId,
    cost_price: order.cost,
  }).select("id").single();
  if (error || !created) return fail("Could not start the order. Please try again.", 500);
  await admin.from("order_events").insert({ order_id: created.id, type: "created", message: "Awaiting Paystack payment" });

  try {
    const url = await initializePayment({
      // Paystack requires an email; guests get one derived from their number.
      email: user?.email ?? `${order.phone}@quicktopupgh.com`,
      amount: order.amount,
      reference,
      metadata: { type: order.type, network: order.network, bundle: order.bundle, phone: order.phone },
    });
    return NextResponse.json({ url });
  } catch {
    return fail("Could not reach the payment provider. Please try again.", 502);
  }
}
