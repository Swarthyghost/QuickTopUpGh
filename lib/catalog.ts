// Edit DATA_BUNDLES below to change prices (GH₵).

export type NetworkKey = "mtn" | "at" | "telecel";

export type Bundle = { size: string; price: number };

export const NETWORKS: Record<NetworkKey, { name: string; prefixes: string[] }> = {
  mtn: { name: "MTN", prefixes: ["024", "025", "053", "054", "055", "059"] },
  at: { name: "AirtelTigo", prefixes: ["026", "027", "056", "057"] },
  telecel: { name: "Telecel", prefixes: ["020", "050"] },
};

export const NETWORK_KEYS = Object.keys(NETWORKS) as NetworkKey[];

export const AIRTIME_MAX = 100;

const b = (size: string, price: number): Bundle => ({ size, price });

export const DATA_BUNDLES: Record<NetworkKey, Bundle[]> = {
  mtn: [
    b("1GB", 4.15), b("2GB", 8.4), b("3GB", 12.6), b("4GB", 16.8), b("5GB", 21),
    b("6GB", 25.2), b("8GB", 33.6), b("10GB", 40.5), b("15GB", 59), b("20GB", 77.5),
    b("25GB", 97), b("30GB", 117), b("40GB", 153), b("50GB", 191), b("100GB", 345), b("200GB", 390),
  ],
  at: [
    b("1GB", 3.8), b("2GB", 7.6), b("3GB", 11.4), b("4GB", 15.2), b("5GB", 19),
    b("6GB", 22.8), b("7GB", 26.6), b("8GB", 30.4), b("10GB", 38), b("15GB", 57),
    b("20GB", 74), b("25GB", 92), b("30GB", 111),
  ],
  telecel: [
    b("10GB", 41), b("15GB", 60), b("20GB", 80), b("25GB", 99), b("30GB", 116),
    b("35GB", 136), b("40GB", 156), b("45GB", 176), b("50GB", 193), b("100GB", 360),
  ],
};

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

export const sizeToGb = (size: string) => Number(size.replace(/GB$/i, ""));

// What the browser sends; prices are always recomputed on the server.
export type OrderRequest =
  | { type: "airtime"; network: NetworkKey; amount: number; phone: string }
  | { type: "data"; network: NetworkKey; bundle: string; phone: string };

export type PricedOrder = {
  type: "airtime" | "data";
  network: NetworkKey;
  bundle: string | null;
  dataGb: number | null;
  amount: number;
  phone: string;
};

// Validates an order request against the catalogue and returns its real price.
export function priceOrder(input: unknown): PricedOrder | { error: string } {
  const o = input as Partial<Record<string, unknown>>;
  const network = o?.network as NetworkKey;
  if (!NETWORK_KEYS.includes(network)) return { error: "Choose a network." };
  const phone = String(o.phone ?? "");
  const phoneCheck = checkPhone(phone, network);
  if (!phoneCheck.ok) return { error: phoneCheck.msg };

  if (o.type === "airtime") {
    const amount = Math.round(Number(o.amount) * 100) / 100;
    if (!(amount >= 1 && amount <= AIRTIME_MAX)) return { error: `Enter an amount between GHS1 and GHS${AIRTIME_MAX}.` };
    return { type: "airtime", network, bundle: null, dataGb: null, amount, phone };
  }
  if (o.type === "data") {
    const bundle = DATA_BUNDLES[network].find((b) => b.size === o.bundle);
    if (!bundle) return { error: "Choose a data bundle." };
    return { type: "data", network, bundle: bundle.size, dataGb: sizeToGb(bundle.size), amount: bundle.price, phone };
  }
  return { error: "Unknown order type." };
}

export const WALLET_MIN = 5;
export const WALLET_MAX = 5000;
