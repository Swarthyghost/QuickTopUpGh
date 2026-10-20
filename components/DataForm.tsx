"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { DATA_BUNDLES, NETWORK_KEYS, cedi, checkPhone, type Bundle, type NetworkKey } from "@/lib/catalog";
import { checkout } from "@/lib/checkout";
import { PhoneField } from "./PhoneField";
import { useToast } from "./Toast";

const LOGOS: Record<NetworkKey, { src: string; label: string }> = {
  mtn: { src: "/assets/logo-mtn.jpg", label: "MTN" },
  at: { src: "/assets/logo-at.jpg", label: "AT iShare" },
  telecel: { src: "/assets/logo-telecel.png", label: "Telecel" },
};

export function DataForm() {
  const toast = useToast();
  const [network, setNetwork] = useState<NetworkKey | null>(null);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ bundle: "", phone: "" });
  const firstSizeRef = useRef<HTMLButtonElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  const bundles = network ? DATA_BUNDLES[network] : [];
  const prices = bundles.map((b) => b.price);

  function selectNetwork(key: NetworkKey) {
    setNetwork(key);
    setBundle(null);
    setErrors((e) => ({ ...e, bundle: "" }));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!network) return;
    if (!bundle) {
      setErrors((x) => ({ ...x, bundle: "Choose a data bundle." }));
      firstSizeRef.current?.focus();
      return;
    }

    const r = checkPhone(phone, network);
    if (!r.ok) {
      setErrors((x) => ({ ...x, phone: r.msg }));
      phoneRef.current?.focus();
      return;
    }

    checkout({ type: "data", network, bundle: bundle.size, amount: bundle.price, phone }, toast);
    setNetwork(null);
    setBundle(null);
    setPhone("");
  }

  return (
    <form className="buy-form buy-form--data" data-net={network ?? undefined} onSubmit={onSubmit} noValidate>
      <div className="logo-picker" role="radiogroup" aria-label="Choose network">
        {NETWORK_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className="logo-btn"
            role="radio"
            aria-checked={network === key}
            data-net={key}
            onClick={() => selectNetwork(key)}
          >
            <Image src={LOGOS[key].src} alt="" width={200} height={200} />
            <span>{LOGOS[key].label}</span>
          </button>
        ))}
      </div>

      {network && (
        <div className="data-steps" key={network}>
          <p className="step-label">Choose a bundle</p>
          <p className="price-range">
            From <strong>{cedi(Math.min(...prices))}</strong> – <strong>{cedi(Math.max(...prices))}</strong>
          </p>

          <div className="size-picker" role="radiogroup" aria-label="Choose bundle size">
            {bundles.map((b, i) => (
              <button
                key={b.size}
                ref={i === 0 ? firstSizeRef : undefined}
                type="button"
                className="size-btn"
                role="radio"
                aria-checked={bundle?.size === b.size}
                onClick={() => {
                  setBundle(b);
                  setErrors((x) => ({ ...x, bundle: "" }));
                }}
              >
                {b.size}
              </button>
            ))}
          </div>
          <small className={`field__hint${errors.bundle ? " is-error" : ""}`}>{errors.bundle}</small>

          {bundle && (
            <div className="price-box">
              <span>Price</span>
              <strong>{cedi(bundle.price)}</strong>
            </div>
          )}

          <PhoneField
            ref={phoneRef}
            id="dataPhone"
            value={phone}
            network={network}
            error={errors.phone}
            onChange={(v) => {
              setPhone(v);
              setErrors((x) => ({ ...x, phone: "" }));
            }}
          />

          <button type="submit" className="btn btn--primary btn--block">Buy Data</button>
        </div>
      )}
    </form>
  );
}
