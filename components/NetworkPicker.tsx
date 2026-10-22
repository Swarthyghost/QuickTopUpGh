"use client";

import Image from "next/image";
import { NETWORK_KEYS, type NetworkKey, type NetworkSwitches } from "@/lib/catalog";

const LOGOS: Record<NetworkKey, string> = {
  mtn: "/assets/logo-mtn.jpg",
  at: "/assets/logo-at.jpg",
  telecel: "/assets/logo-telecel.png",
};

type Props = {
  value: NetworkKey | null;
  onChange: (key: NetworkKey) => void;
  labels: Record<NetworkKey, string>;
  networksOn: NetworkSwitches;
};

// Logo tiles for choosing a network; the selected tile fills with its brand colour.
// Networks switched off in admin (e.g. during an outage) show as unavailable.
export function NetworkPicker({ value, onChange, labels, networksOn }: Props) {
  return (
    <div className="logo-picker" role="radiogroup" aria-label="Choose network">
      {NETWORK_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          className="logo-btn"
          role="radio"
          aria-checked={value === key}
          data-net={key}
          disabled={!networksOn[key]}
          onClick={() => onChange(key)}
        >
          <Image src={LOGOS[key]} alt="" width={200} height={200} />
          <span>{labels[key]}</span>
          {!networksOn[key] && <small className="logo-btn__off">Temporarily unavailable</small>}
        </button>
      ))}
    </div>
  );
}
