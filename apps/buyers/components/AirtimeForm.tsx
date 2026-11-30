"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AIRTIME_MAX, AIRTIME_NETWORK_KEYS, cedi, checkPhone, type NetworkKey, type NetworkSwitches } from "@/lib/catalog";
import { placeOrder } from "@/lib/checkout";
import { NetworkPicker } from "./NetworkPicker";
import { PayButtons, submittedMethod } from "./PayButtons";
import { PhoneField } from "./PhoneField";
import { useToast } from "./Toast";

const LABELS: Record<NetworkKey, string> = { mtn: "MTN", at: "AirtelTigo", telecel: "Telecel", at_bigtime: "AT BigTime" };

export function AirtimeForm({ networksOn, inStock }: { networksOn: NetworkSwitches; inStock: NetworkSwitches }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [network, setNetwork] = useState<NetworkKey | null>(null);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ amount: "", phone: "" });
  const amountRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!network) return;

    const amt = Number(amount);
    if (!amt || amt < 1 || amt > AIRTIME_MAX) {
      setErrors((x) => ({ ...x, amount: `Enter an amount between GHS1 and GHS${AIRTIME_MAX}.` }));
      amountRef.current?.focus();
      return;
    }

    const r = checkPhone(phone, network);
    if (!r.ok) {
      setErrors((x) => ({ ...x, phone: r.msg }));
      phoneRef.current?.focus();
      return;
    }

    const method = submittedMethod(e);
    setBusy(true);
    const result = await placeOrder({ type: "airtime", network, amount: amt, phone }, method);
    if (!result.ok) {
      setBusy(false);
      toast(result.error);
      return;
    }
    if (result.redirecting) return;

    setBusy(false);
    toast(`Order placed: ${cedi(amt)} airtime to ${phone}.`);
    router.refresh();
    setNetwork(null);
    setAmount("");
    setPhone("");
  }

  return (
    <form className="buy-form buy-form--picker" data-net={network ?? undefined} onSubmit={onSubmit} noValidate>
      <NetworkPicker value={network} onChange={setNetwork} labels={LABELS} networksOn={networksOn} keys={AIRTIME_NETWORK_KEYS} outOfStock={AIRTIME_NETWORK_KEYS.filter((k) => !inStock[k])} />

      {network && (
        <div className="form-steps" key={network}>
          <div className="field">
            <label htmlFor="airtimeAmount">Enter Airtime Amount (Max GHS{AIRTIME_MAX})</label>
            <input
              ref={amountRef}
              id="airtimeAmount"
              type="number"
              min={1}
              max={AIRTIME_MAX}
              step={0.5}
              inputMode="decimal"
              placeholder="e.g. 20"
              value={amount}
              className={errors.amount ? "is-invalid" : undefined}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((x) => ({ ...x, amount: "" }));
              }}
            />
            <small className={`field__hint${errors.amount ? " is-error" : ""}`}>{errors.amount}</small>
          </div>

          <PhoneField
            ref={phoneRef}
            id="airtimePhone"
            value={phone}
            network={network}
            error={errors.phone}
            onChange={(v) => {
              setPhone(v);
              setErrors((x) => ({ ...x, phone: "" }));
            }}
          />

          <PayButtons label="Buy Airtime" busy={busy} />
        </div>
      )}
    </form>
  );
}
