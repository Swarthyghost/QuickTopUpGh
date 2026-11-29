import "server-only";
import { AIRTIME_MAX, NETWORK_KEYS, checkPhone, readNetworkSwitches, type NetworkKey } from "./catalog";
import { createAdminClient } from "./supabase/admin";

export type PricedOrder = {
  type: "airtime" | "data";
  network: NetworkKey;
  bundle: string | null;
  dataGb: number | null;
  amount: number;
  phone: string;
  productId: string;
  cost: number | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// Validates an order request against the products table and returns its real price and cost.
export async function priceOrder(input: unknown): Promise<PricedOrder | { error: string }> {
  const o = input as Partial<Record<string, unknown>>;
  const network = o?.network as NetworkKey;
  if (!NETWORK_KEYS.includes(network)) return { error: "Choose a network." };
  const phone = String(o.phone ?? "");
  const phoneCheck = checkPhone(phone, network);
  if (!phoneCheck.ok) return { error: phoneCheck.msg };

  const admin = createAdminClient();
  const { data: networks } = await admin.from("settings").select("value").eq("key", "networks").maybeSingle();
  const switches = readNetworkSwitches(networks?.value);
  if (!(o.type === "airtime" ? switches.airtime : switches.data)[network]) {
    return { error: `${o.type === "airtime" ? "Airtime" : "Data"} for this network is temporarily unavailable. Please try again later.` };
  }

  if (o.type === "airtime") {
    const amount = round2(Number(o.amount));
    if (!(amount >= 1 && amount <= AIRTIME_MAX)) return { error: `Enter an amount between GHS1 and GHS${AIRTIME_MAX}.` };
    const { data: p } = await admin
      .from("products").select("id, cost_price, active, in_stock").eq("type", "airtime").eq("network", network).maybeSingle();
    if (!p?.active) return { error: "Airtime for this network is temporarily unavailable." };
    if (!p.in_stock) return { error: "Airtime for this network is out of stock right now." };
    const cost = p.cost_price == null ? null : round2(amount * Number(p.cost_price));
    return { type: "airtime", network, bundle: null, dataGb: null, amount, phone, productId: p.id, cost };
  }

  if (o.type === "data") {
    const { data: p } = await admin
      .from("products").select("id, size, data_gb, selling_price, cost_price, in_stock")
      .eq("type", "data").eq("network", network).eq("size", String(o.bundle ?? "")).eq("active", true).maybeSingle();
    if (!p) return { error: "Choose a data bundle." };
    if (!p.in_stock) return { error: `${p.size} is out of stock right now. Please choose another bundle.` };
    return {
      type: "data", network, bundle: p.size, dataGb: p.data_gb == null ? null : Number(p.data_gb),
      amount: Number(p.selling_price), phone, productId: p.id,
      cost: p.cost_price == null ? null : round2(Number(p.cost_price)),
    };
  }
  return { error: "Unknown order type." };
}
