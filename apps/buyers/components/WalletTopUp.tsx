"use client";

import { useState, type FormEvent } from "react";
import { WALLET_MAX, WALLET_MIN, cedi } from "@/lib/catalog";
import { apiUrl } from "@/lib/api-url";
import { Icon } from "./Icons";
import { useToast } from "./Toast";

const QUICK = [50, 100, 200, 500];

export function WalletTopUp({ paymentsOn }: { paymentsOn: boolean }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!(amt >= WALLET_MIN && amt <= WALLET_MAX)) {
      return setError(`Enter an amount between ${cedi(WALLET_MIN)} and ${cedi(WALLET_MAX)}.`);
    }
    setBusy(true);
    try {
      const res = await fetch(apiUrl("/api/wallet/topup"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amt }),
      });
      const json = await res.json();
      if (json.url) {
        window.location.href = json.url;
        return;
      }
      toast(json.error ?? "Something went wrong.");
    } catch {
      toast("Network error. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h2 className="block-title"><Icon name="plus" size={20} /> Top Up Wallet</h2>
      <p className="muted">Pay with mobile money — funds arrive instantly.</p>

      <div className="notice">
        Top up between {cedi(WALLET_MIN)} and {cedi(WALLET_MAX)}.
        {!paymentsOn && <><br /><strong>Mobile money top-ups are coming soon.</strong></>}
      </div>

      <form onSubmit={onSubmit} noValidate>
        <p className="step-label">Quick Select</p>
        <div className="quick-amounts">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              className={`size-btn${Number(amount) === q ? " is-picked" : ""}`}
              onClick={() => {
                setAmount(String(q));
                setError("");
              }}
            >
              {cedi(q)}
            </button>
          ))}
        </div>

        <div className="field">
          <label htmlFor="topupAmount">Or enter an amount (GH₵)</label>
          <input
            id="topupAmount"
            type="number"
            inputMode="decimal"
            min={WALLET_MIN}
            max={WALLET_MAX}
            step={0.5}
            placeholder="GHS Enter amount"
            value={amount}
            className={error ? "is-invalid" : undefined}
            onChange={(e) => {
              setAmount(e.target.value);
              setError("");
            }}
          />
          <small className={`field__hint${error ? " is-error" : ""}`}>{error}</small>
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !paymentsOn}>
          {busy ? "Please wait…" : paymentsOn ? "Top Up" : "Top-ups coming soon"}
        </button>
      </form>
    </section>
  );
}
