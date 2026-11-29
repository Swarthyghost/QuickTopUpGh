// Networks, limits and phone checks. Prices live in the products table (admin → Products).

export type NetworkKey = "mtn" | "at" | "telecel" | "at_bigtime";

export type Bundle = { size: string; price: number; inStock: boolean };

const AT_PREFIXES = ["026", "027", "056", "057"];

// phoneNetwork: which operator's numbers a product goes to (AT BigTime is AirtelTigo data).
export const NETWORKS: Record<NetworkKey, { name: string; phoneNetwork: string; prefixes: string[] }> = {
  mtn: { name: "MTN", phoneNetwork: "MTN", prefixes: ["024", "025", "053", "054", "055", "059"] },
  at: { name: "AirtelTigo", phoneNetwork: "AirtelTigo", prefixes: AT_PREFIXES },
  telecel: { name: "Telecel", phoneNetwork: "Telecel", prefixes: ["020", "050"] },
  at_bigtime: { name: "AT BigTime", phoneNetwork: "AirtelTigo", prefixes: AT_PREFIXES },
};

export const NETWORK_KEYS = Object.keys(NETWORKS) as NetworkKey[];
// AT BigTime is data only.
export const AIRTIME_NETWORK_KEYS: NetworkKey[] = ["mtn", "at", "telecel"];
export const DATA_NETWORK_KEYS: NetworkKey[] = ["mtn", "at", "telecel", "at_bigtime"];

export const AIRTIME_MAX = 100;

export const cedi = (n: number) => `GH₵ ${n.toFixed(2)}`;

export type PhoneCheck = { ok: true; warn?: string } | { ok: false; msg: string };

export function checkPhone(phone: string, network: NetworkKey | null): PhoneCheck {
  if (!/^0\d{9}$/.test(phone)) return { ok: false, msg: "Enter a valid 10-digit number starting with 0." };
  if (network && !NETWORKS[network].prefixes.includes(phone.slice(0, 3))) {
    return {
      ok: true,
      warn: `Heads up: this doesn't look like a ${NETWORKS[network].phoneNetwork} number (ported numbers are fine).`,
    };
  }
  return { ok: true };
}

// What the browser sends; prices are always recomputed on the server (lib/pricing.ts).
export type OrderRequest =
  | { type: "airtime"; network: NetworkKey; amount: number; phone: string }
  | { type: "data"; network: NetworkKey; bundle: string; phone: string };

export type NetworkSwitches = Record<NetworkKey, boolean>;

// settings.networks holds the data switch per network, plus airtime switches under "airtime":
// { mtn: true, at: true, ..., airtime: { mtn: true, at: true, telecel: true } }. Missing = on.
export function readNetworkSwitches(value: unknown): { data: NetworkSwitches; airtime: NetworkSwitches } {
  const { airtime, ...data } = (value ?? {}) as Partial<NetworkSwitches> & { airtime?: Partial<NetworkSwitches> };
  const on: NetworkSwitches = { mtn: true, at: true, telecel: true, at_bigtime: true };
  return { data: { ...on, ...data }, airtime: { ...on, ...airtime } };
}

export const WALLET_MIN = 5;
export const WALLET_MAX = 5000;
