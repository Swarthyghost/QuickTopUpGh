"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { AIRTIME_MAX, NETWORKS, NETWORK_KEYS, checkPhone, type NetworkKey } from "@/lib/catalog";
import { checkout } from "@/lib/checkout";
import { PhoneField } from "./PhoneField";
import { useToast } from "./Toast";

export function AirtimeForm() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [network, setNetwork] = useState<NetworkKey | null>(null);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ network: "", amount: "", phone: "" });
  const firstNetRef = useRef<HTMLButtonElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  const fail = (field: keyof typeof errors, msg: string, el: HTMLElement | null) => {
    setErrors((e) => ({ ...e, [field]: msg }));
    el?.focus();
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!network) return fail("network", "Choose a network.", firstNetRef.current);

    const amt = Number(amount);
    if (!amt || amt < 1 || amt > AIRTIME_MAX) {
      return fail("amount", `Enter an amount between GHS1 and GHS${AIRTIME_MAX}.`, amountRef.current);
    }

    const r = checkPhone(phone, network);
    if (!r.ok) return fail("phone", r.msg, phoneRef.current);

    checkout({ type: "airtime", network, amount: amt, phone }, toast);
    setNetwork(null);
    setAmount("");
    setPhone("");
    setOpen(false);
  }

  return (
    <div className="airtime">
      <button
        type="button"
        className="airtime__toggle"
        aria-expanded={open}
        aria-controls="airtimeForm"
        onClick={() => setOpen((o) => !o)}
      >
        <Image
          className="airtime__banner"
          src="/assets/airtime.jpg"
          alt="Buy airtime for AirtelTigo, MTN and Telecel"
          width={301}
          height={301}
        />
        <span className="airtime__cta">{open ? "Hide" : "Tap to buy airtime"}</span>
      </button>

      {open && (
      <form id="airtimeForm" className="buy-form airtime__form" data-net={network ?? undefined} onSubmit={onSubmit} noValidate>
        <div className="net-picker" role="radiogroup" aria-label="Choose network">
          {NETWORK_KEYS.map((key, i) => (
            <button
              key={key}
              ref={i === 0 ? firstNetRef : undefined}
              type="button"
              className="net-btn"
              role="radio"
              aria-checked={network === key}
              data-net={key}
              onClick={() => {
                setNetwork(key);
                setErrors((e) => ({ ...e, network: "" }));
              }}
            >
              {NETWORKS[key].name}
            </button>
          ))}
        </div>
        <small className={`field__hint${errors.network ? " is-error" : ""}`}>{errors.network}</small>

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

        <button type="submit" className="btn btn--primary btn--block">Buy Airtime</button>
      </form>
      )}
    </div>
  );
}
