"use client";

import Image from "next/image";
import { NETWORK_KEYS, type NetworkKey, type NetworkSwitches } from "@/lib/catalog";

const LOGOS: Record<NetworkKey, string> = {
  mtn: "/assets/logo-mtn.jpg",
  at: "/assets/logo-at.jpg",
  telecel: "/assets/logo-telecel.png",
  at_bigtime: "/assets/logo-at-bigtime.webp",
};

type Props = {
  value: NetworkKey | null;
  onChange: (key: NetworkKey) => void;
  labels: Record<NetworkKey, string>;
  networksOn: NetworkSwitches;
  /** Which networks to show (airtime has no AT BigTime). */
  keys?: NetworkKey[];
  /** Networks shown with a "Coming soon" badge and not selectable (e.g. no bundles priced yet). */
  comingSoon?: NetworkKey[];
  /** Networks switched out of stock in admin: shown greyed out and not selectable. */
  outOfStock?: NetworkKey[];
};

// Logo tiles for choosing a network; the selected tile fills with its brand colour.
// Networks switched off in admin (e.g. during an outage) show as unavailable.
export function NetworkPicker({ value, onChange, labels, networksOn, keys = NETWORK_KEYS, comingSoon = [], outOfStock = [] }: Props) {
  return (
    <div className={`logo-picker${keys.length > 3 ? " logo-picker--more" : ""}`} role="radiogroup" aria-label="Choose network">
      {keys.map((key) => {
        const soon = comingSoon.includes(key);
        const off = !networksOn[key];
        const noStock = !off && outOfStock.includes(key);
        return (
          <button
            key={key}
            type="button"
            className={`logo-btn${soon ? " logo-btn--soon" : ""}`}
            role="radio"
            aria-checked={value === key}
            data-net={key}
            disabled={off || soon || noStock}
            onClick={() => onChange(key)}
          >
            <Image src={LOGOS[key]} alt="" width={200} height={200} />
            <span>{labels[key]}</span>
            {soon ? <small className="logo-btn__soon">Coming soon</small>
              : off ? <small className="logo-btn__off">Temporarily unavailable</small>
              : noStock && <small className="logo-btn__off">Out of stock</small>}
          </button>
        );
      })}
    </div>
  );
}
