import { headers } from "next/headers";
import Link from "next/link";
import { apiUrl } from "@/lib/api-url";

type PaymentConfirmation = {
  ok: boolean;
  kind?: "order" | "topup" | "already" | "unknown";
};

// Leaves time for the post-dispatch status follow-up (lib/fulfil.ts followUpOrder).
export const maxDuration = 60;

export const metadata = { title: "Payment — QuickTopUpGh" };

async function confirmPayment(reference: string): Promise<PaymentConfirmation> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim()
    ?? requestHeaders.get("host");
  if (!host) throw new Error("Could not determine the storefront origin.");

  const protocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "https";
  const origin = new URL(`${protocol}://${host}`).origin;
  const response = await fetch(apiUrl("/api/paystack/confirm"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ reference }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Payment confirmation failed (${response.status}).`);
  const result: unknown = await response.json();
  if (typeof result !== "object" || result === null || !("ok" in result) || typeof result.ok !== "boolean") {
    throw new Error("Invalid payment confirmation response.");
  }
  const kind = "kind" in result ? result.kind : undefined;
  if (kind !== undefined && kind !== "order" && kind !== "topup" && kind !== "already" && kind !== "unknown") {
    throw new Error("Invalid payment confirmation response.");
  }
  return { ok: result.ok, ...(kind ? { kind } : {}) };
}

export default async function PaymentCallback({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref;

  let result: PaymentConfirmation | null = null;
  if (reference) {
    try {
      result = await confirmPayment(reference);
    } catch (error) {
      console.error("Could not confirm payment from storefront callback", error);
    }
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
