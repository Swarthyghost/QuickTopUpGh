import { NextResponse } from "next/server";
import { WALLET_MAX, WALLET_MIN } from "@/lib/catalog";
import { initializePayment, newReference, paystackEnabled, PAYMENTS_OFF_MSG } from "@/lib/paystack";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Log in to top up your wallet.", 401);

  const body = await request.json().catch(() => null);
  const amount = Math.round(Number(body?.amount) * 100) / 100;
  if (!(amount >= WALLET_MIN && amount <= WALLET_MAX)) {
    return fail(`Top up between GH₵${WALLET_MIN.toFixed(2)} and GH₵${WALLET_MAX.toLocaleString()}.00.`);
  }
  if (!paystackEnabled()) return fail(PAYMENTS_OFF_MSG, 503);

  const reference = newReference("TOP");
  // A pending intent; the ledger is only credited once Paystack confirms (settle_payment).
  const { error } = await createAdminClient().from("wallet_topups").insert({ user_id: user.id, amount, reference });
  if (error) return fail("Could not start the top-up. Please try again.", 500);

  try {
    const url = await initializePayment({ email: user.email!, amount, reference, metadata: { kind: "topup" } });
    return NextResponse.json({ url });
  } catch {
    return fail("Could not reach the payment provider. Please try again.", 502);
  }
}
