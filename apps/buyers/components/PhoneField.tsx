"use client";

import { forwardRef } from "react";
import { checkPhone, type NetworkKey } from "@/lib/catalog";

type Props = {
  id: string;
  value: string;
  onChange: (v: string) => void;
  network: NetworkKey | null;
  error: string;
};

// Digits-only beneficiary number input with live validation feedback.
export const PhoneField = forwardRef<HTMLInputElement, Props>(function PhoneField(
  { id, value, onChange, network, error },
  ref,
) {
  let hint = error;
  let kind = error ? "error" : "";
  if (!error && value.length === 10) {
    const r = checkPhone(value, network);
    if (!r.ok) [hint, kind] = [r.msg, "error"];
    else if (r.warn) [hint, kind] = [r.warn, "warn"];
  }

  return (
    <div className="field">
      <label htmlFor={id}>Beneficiary Number</label>
      <input
        ref={ref}
        id={id}
        type="tel"
        inputMode="numeric"
        maxLength={10}
        placeholder="e.g. 0241234567"
        value={value}
        className={error ? "is-invalid" : undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
      />
      <small className={`field__hint${kind ? ` is-${kind}` : ""}`}>{hint}</small>
    </div>
  );
});
