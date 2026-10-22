"use client";

import Link from "next/link";
import { cedi } from "@/lib/catalog";
import type { PayMethod } from "@/lib/checkout";
import { useViewer } from "./Session";

const WALLET: PayMethod = "wallet";
const PAYSTACK: PayMethod = "paystack";

// Submit buttons for a buy form. Signed-in users can pay from their wallet or
// with mobile money; guests pay with mobile money only.
export function PayButtons({ label, busy }: { label: string; busy: boolean }) {
  const viewer = useViewer();

  if (!viewer) {
    return (
      <>
        <button type="submit" name="method" value={PAYSTACK} className="btn btn--primary btn--block" disabled={busy}>
          {busy ? "Please wait…" : label}
        </button>
        <p className="pay-note">
          <Link href="/login">Log in</Link> to pay from your wallet and track your orders.
        </p>
      </>
    );
  }

  return (
    <div className="pay-buttons">
      <button type="submit" name="method" value={WALLET} className="btn btn--primary btn--block" disabled={busy}>
        {busy ? "Please wait…" : `${label} · Wallet (${cedi(viewer.balance)})`}
      </button>
      <button type="submit" name="method" value={PAYSTACK} className="btn btn--outline btn--block" disabled={busy}>
        Pay with Mobile Money
      </button>
    </div>
  );
}

// Reads which pay button submitted the form.
export function submittedMethod(e: React.FormEvent): PayMethod {
  const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
  return submitter?.value === "wallet" ? "wallet" : "paystack";
}
