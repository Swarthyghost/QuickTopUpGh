"use client";

import { forwardRef, useState } from "react";
import { checkPhone, type NetworkKey } from "@/lib/catalog";
import { VerifyNumberDialog } from "./VerifyNumberDialog";

type Props = {
  id: string;
  value: string;
  onChange: (v: string) => void;
  network: NetworkKey | null;
  error: string;
  /** Always-visible note under the input, e.g. "Data will be sent to this number". */
  note?: string;
  /** Show the optional "Verify it can be served" check (MTN data only). */
  verifiable?: boolean;
};

// Digits-only beneficiary number input with live validation feedback.
export const PhoneField = forwardRef<HTMLInputElement, Props>(function PhoneField(
  { id, value, onChange, network, error, note, verifiable },
  ref,
) {
  const [verifying, setVerifying] = useState(false);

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
      {note && <small className="field__note">{note}</small>}
      <small className={`field__hint${kind ? ` is-${kind}` : ""}`}>{hint}</small>

      {verifiable && (
        <div className="verify-number">
          <button type="button" className="verify-number__btn" onClick={() => setVerifying(true)}>
            <span aria-hidden="true">🔍</span>
            New number? Verify it can be served
          </button>
          <p className="verify-number__help">Optional — skip it if the number already works.</p>
          <VerifyNumberDialog
            open={verifying}
            initial={value}
            onClose={() => setVerifying(false)}
            onUse={(n) => {
              onChange(n);
              setVerifying(false);
            }}
          />
        </div>
      )}
    </div>
  );
});
