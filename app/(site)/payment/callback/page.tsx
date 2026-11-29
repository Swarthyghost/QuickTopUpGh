import Link from "next/link";
import { paystackEnabled } from "@/lib/paystack";
import { settlePayment } from "@/lib/settle";

// Leaves time for the post-dispatch status follow-up (lib/fulfil.ts followUpOrder).
export const maxDuration = 60;

export const metadata = { title: "Payment — QuickTopUpGh" };

export default async function PaymentCallback({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref;

  let result: Awaited<ReturnType<typeof settlePayment>> | null = null;
  if (reference && paystackEnabled()) {
    result = await settlePayment(reference).catch(() => null);
  }

  const ok = result?.ok === true;
  const isTopup = result?.ok && result.kind === "topup";

  return (
    <main className="page container page--narrow">
      <div className="card status-card">
        <div className={`status-card__icon${ok ? " is-ok" : " is-bad"}`}>{ok ? "✓" : "!"}</div>
        <h1>{ok ? "Payment received" : "Payment not confirmed"}</h1>
        <p>
          {ok
            ? isTopup
              ? "Your wallet has been credited."
              : "Your order is in and will be processed shortly. You can track it under My Orders."
            : "We couldn't confirm this payment. If money left your account, contact support with your reference."}
        </p>
        {reference && <p className="muted">Reference: {reference}</p>}
        <div className="status-card__actions">
          <Link href={isTopup ? "/wallet" : "/profile"} className="btn btn--primary">
            {isTopup ? "Go to wallet" : "My orders"}
          </Link>
          <Link href="/" className="btn btn--outline">Home</Link>
        </div>
      </div>
    </main>
  );
}
