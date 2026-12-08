"use client";

import { forwardRef, useEffect, useState } from "react";
import { apiUrl } from "@/lib/api-url";
import { checkPhone, type NetworkKey } from "@/lib/catalog";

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

type Check = { state: "idle" | "busy" | "allowed" | "not_allowed" | "unknown"; msg: string };
const IDLE: Check = { state: "idle", msg: "" };

// Digits-only beneficiary number input with live validation feedback.
export const PhoneField = forwardRef<HTMLInputElement, Props>(function PhoneField(
  { id, value, onChange, network, error, note, verifiable },
  ref,
) {
  const [check, setCheck] = useState<Check>(IDLE);

  // A result only applies to the number it was run for.
  useEffect(() => setCheck(IDLE), [value, network]);

  let hint = error;
  let kind = error ? "error" : "";
  let valid = false;
  if (!error && value.length === 10) {
    const r = checkPhone(value, network);
    if (!r.ok) [hint, kind] = [r.msg, "error"];
    else {
      valid = true;
      if (r.warn) [hint, kind] = [r.warn, "warn"];
    }
  }

  async function verify() {
    if (!valid) {
      setCheck({ state: "unknown", msg: "Enter a valid 10-digit MTN number first." });
      return;
    }
    setCheck({ state: "busy", msg: "" });
    try {
      const res = await fetch(apiUrl("/api/verify-number"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: value }),
      });
      const json = await res.json();
      if (!res.ok) setCheck({ state: "unknown", msg: json.error ?? "Couldn't check this number." });
      else setCheck({ state: json.status, msg: json.message });
    } catch {
      setCheck({ state: "unknown", msg: "Network error. Check your connection and try again." });
    }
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
          <button type="button" className="verify-number__btn" onClick={verify} disabled={check.state === "busy"}>
            <span aria-hidden="true">🔍</span>
            {check.state === "busy" ? "Checking…" : "New number? Verify it can be served"}
          </button>
          {check.msg ? (
            <p className={`verify-number__result is-${check.state}`} role="status">
              {check.state === "allowed" ? "✓ " : check.state === "not_allowed" ? "✕ " : ""}
              {check.msg}
            </p>
          ) : (
            <p className="verify-number__help">Optional — skip it if the number already works.</p>
          )}
        </div>
      )}
    </div>
  );
});
