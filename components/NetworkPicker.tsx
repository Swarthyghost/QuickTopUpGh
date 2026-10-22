"use client";

import Image from "next/image";
import { NETWORK_KEYS, type NetworkKey } from "@/lib/catalog";

const LOGOS: Record<NetworkKey, string> = {
  mtn: "/assets/logo-mtn.jpg",
  at: "/assets/logo-at.jpg",
  telecel: "/assets/logo-telecel.png",
};

type Props = {
  value: NetworkKey | null;
  onChange: (key: NetworkKey) => void;
  labels: Record<NetworkKey, string>;
};

// Logo tiles for choosing a network; the selected tile fills with its brand colour.
export function NetworkPicker({ value, onChange, labels }: Props) {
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
          onClick={() => onChange(key)}
        >
          <Image src={LOGOS[key]} alt="" width={200} height={200} />
          <span>{labels[key]}</span>
        </button>
      ))}
    </div>
  );
}
