// Networks, limits and phone checks. Prices live in the products table (admin → Products).

export type NetworkKey = "mtn" | "at" | "telecel";

export type Bundle = { size: string; price: number };

export const NETWORKS: Record<NetworkKey, { name: string; prefixes: string[] }> = {
  mtn: { name: "MTN", prefixes: ["024", "025", "053", "054", "055", "059"] },
  at: { name: "AirtelTigo", prefixes: ["026", "027", "056", "057"] },
  telecel: { name: "Telecel", prefixes: ["020", "050"] },
};

export const NETWORK_KEYS = Object.keys(NETWORKS) as NetworkKey[];

export const AIRTIME_MAX = 100;

export const cedi = (n: number) => `GH₵ ${n.toFixed(2)}`;

export type PhoneCheck = { ok: true; warn?: string } | { ok: false; msg: string };

export function checkPhone(phone: string, network: NetworkKey | null): PhoneCheck {
  if (!/^0\d{9}$/.test(phone)) return { ok: false, msg: "Enter a valid 10-digit number starting with 0." };
  if (network && !NETWORKS[network].prefixes.includes(phone.slice(0, 3))) {
    return {
      ok: true,
      warn: `Heads up: this doesn't look like a ${NETWORKS[network].name} number (ported numbers are fine).`,
    };
  }
  return { ok: true };
}

// What the browser sends; prices are always recomputed on the server (lib/pricing.ts).
export type OrderRequest =
  | { type: "airtime"; network: NetworkKey; amount: number; phone: string }
  | { type: "data"; network: NetworkKey; bundle: string; phone: string };

export type NetworkSwitches = Record<NetworkKey, boolean>;

export const WALLET_MIN = 5;
export const WALLET_MAX = 5000;
