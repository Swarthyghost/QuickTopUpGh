"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { DATA_NETWORK_KEYS, cedi, checkPhone, type Bundle, type NetworkKey, type NetworkSwitches } from "@/lib/catalog";
import { placeOrder } from "@/lib/checkout";
import { NetworkPicker } from "./NetworkPicker";
import { PayButtons, submittedMethod } from "./PayButtons";
import { PhoneField } from "./PhoneField";
import { useToast } from "./Toast";

const LABELS: Record<NetworkKey, string> = { mtn: "MTN", at: "AT iShare", telecel: "Telecel", at_bigtime: "AT BigTime" };

export function DataForm({ bundlesByNetwork, networksOn }: { bundlesByNetwork: Record<NetworkKey, Bundle[]>; networksOn: NetworkSwitches }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [network, setNetwork] = useState<NetworkKey | null>(null);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState({ bundle: "", phone: "" });
  const firstSizeRef = useRef<HTMLButtonElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  const bundles = network ? bundlesByNetwork[network] : [];
  // A network with no active bundles yet (e.g. AT BigTime before pricing) shows as "Coming soon".
  const comingSoon = DATA_NETWORK_KEYS.filter((k) => !bundlesByNetwork[k]?.length);
  // Every bundle switched out of stock: the whole network shows "Out of stock".
  const outOfStock = DATA_NETWORK_KEYS.filter((k) => bundlesByNetwork[k]?.length && bundlesByNetwork[k].every((b) => !b.inStock));
  const prices = bundles.filter((b) => b.inStock).map((b) => b.price);
  const firstInStock = bundles.findIndex((b) => b.inStock);

  function selectNetwork(key: NetworkKey) {
    setNetwork(key);
    setBundle(null);
    setErrors((e) => ({ ...e, bundle: "" }));
  }

  async function onSubmit(e: FormEvent) {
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

    const method = submittedMethod(e);
    setBusy(true);
    const result = await placeOrder({ type: "data", network, bundle: bundle.size, phone }, method);
    if (!result.ok) {
      setBusy(false);
      toast(result.error);
      return;
    }
    if (result.redirecting) return;

    setBusy(false);
    toast(`Order placed: ${bundle.size} to ${phone}.`);
    router.refresh();
    setNetwork(null);
    setBundle(null);
    setPhone("");
  }

  return (
    <form className="buy-form buy-form--picker" data-net={network ?? undefined} onSubmit={onSubmit} noValidate>
      <NetworkPicker value={network} onChange={selectNetwork} labels={LABELS} networksOn={networksOn} keys={DATA_NETWORK_KEYS} comingSoon={comingSoon} outOfStock={outOfStock} />

      {network && (
        <div className="form-steps" key={network}>
          <p className="step-label">Choose a bundle</p>
          {prices.length > 0 ? (
            <p className="price-range">
              From <strong>{cedi(Math.min(...prices))}</strong> – <strong>{cedi(Math.max(...prices))}</strong>
            </p>
          ) : (
            <p className="price-range">No bundles are available for this network right now.</p>
          )}

          <div className="size-picker" role="radiogroup" aria-label="Choose bundle size">
            {bundles.map((b, i) => (
              <button
                key={b.size}
                ref={i === firstInStock ? firstSizeRef : undefined}
                type="button"
                className="size-btn"
                role="radio"
                aria-checked={bundle?.size === b.size}
                disabled={!b.inStock}
                onClick={() => {
                  setBundle(b);
                  setErrors((x) => ({ ...x, bundle: "" }));
                }}
              >
                {b.size}
                {!b.inStock && <small className="size-btn__out">Out of stock</small>}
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
            note="Data will be sent to this number"
            verifiable={network === "mtn"}
            onChange={(v) => {
              setPhone(v);
              setErrors((x) => ({ ...x, phone: "" }));
            }}
          />

          <PayButtons label="Buy Data" busy={busy} />
        </div>
      )}
    </form>
  );
}
