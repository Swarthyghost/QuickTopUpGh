"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { apiUrl } from "@/lib/api-url";
import { NETWORKS } from "@/lib/catalog";
import { Icon } from "./Icons";

type Result = { state: "idle" | "busy" | "allowed" | "not_allowed" | "unknown"; msg: string };
const IDLE: Result = { state: "idle", msg: "" };

const noop = () => () => {};
// True only in the browser, so the portal target (document.body) exists.
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const isMtn = (n: string) => /^\d{10}$/.test(n) && NETWORKS.mtn.prefixes.includes(n.slice(0, 3));

// Popup that asks KingFlexy whether an MTN number can receive data bundles.
export function VerifyNumberDialog({
  open,
  initial,
  onClose,
  onUse,
}: {
  open: boolean;
  initial: string;
  onClose: () => void;
  /** Puts a "ready" number into the beneficiary field. */
  onUse: (phone: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<Result>(IDLE);
  const mounted = useMounted();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setPhone(initial);
      setResult(IDLE);
      d.showModal();
      inputRef.current?.focus();
    } else if (!open && d.open) d.close();
  }, [open, initial, mounted]);

  async function check(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation(); // React bubbles portal events to the buy form; don't submit it.
    if (!isMtn(phone)) {
      setResult({ state: "unknown", msg: "Enter a 10-digit MTN number, e.g. 0241234567." });
      return;
    }
    setResult({ state: "busy", msg: "" });
    try {
      const res = await fetch(apiUrl("/api/verify-number"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok) setResult({ state: "unknown", msg: json.error ?? "Couldn't check this number." });
      else if (json.status === "allowed") setResult({ state: "allowed", msg: "Ready — this number can buy any bundle immediately." });
      else setResult({ state: json.status, msg: json.message });
    } catch {
      setResult({ state: "unknown", msg: "Network error. Check your connection and try again." });
    }
  }

  if (!mounted) return null;

  // Rendered at <body> level: a <form> can't sit inside the buy form.
  return createPortal(
    <dialog
      ref={ref}
      className="verify-dialog"
      aria-labelledby="verify-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="verify-dialog__card">
        <div className="verify-dialog__head">
          <span className="verify-dialog__badge" aria-hidden="true">🔍</span>
          <div>
            <h2 id="verify-dialog-title">Verify a number</h2>
            <p>Check if the line can be served</p>
          </div>
          <button type="button" className="verify-dialog__close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} strokeWidth={2.2} />
          </button>
        </div>

        <form onSubmit={check} noValidate>
          <label htmlFor="verify-dialog-phone" className="verify-dialog__label">MTN number</label>
          <div className="verify-dialog__row">
            <div className="verify-dialog__input">
              <Icon name="call" size={20} />
              <input
                ref={inputRef}
                id="verify-dialog-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="024XXXXXXX"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setResult(IDLE);
                }}
              />
            </div>
            <button type="submit" className="verify-dialog__check" disabled={phone.length !== 10 || result.state === "busy"}>
              {result.state === "busy" ? "Checking…" : <>Check <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>

        {result.msg ? (
          <div className={`verify-dialog__result is-${result.state}`} role="status">
            <p>{result.msg}</p>
            {result.state === "allowed" && (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onUse(phone)}>
                Use this number
              </button>
            )}
          </div>
        ) : (
          <p className="verify-dialog__foot">A &quot;ready&quot; number can buy any bundle immediately.</p>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
