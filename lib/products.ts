import "server-only";
import { NETWORK_KEYS, type Bundle, type NetworkKey, type NetworkSwitches } from "./catalog";
import { createClient } from "./supabase/server";

export type CategoryKey = "utilities" | "results" | "gift_cards";
export type CategoryState = "coming_soon" | "live";

export type Storefront = {
  bundles: Record<NetworkKey, Bundle[]>;
  networksOn: NetworkSwitches;
  categories: Record<CategoryKey, CategoryState>;
};

const ALL_ON: NetworkSwitches = { mtn: true, at: true, telecel: true, at_bigtime: true };

// Active data bundles plus the network and category switches, for the customer site.
export async function getStorefront(): Promise<Storefront> {
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }] = await Promise.all([
    supabase.from("products").select("network, size, selling_price").eq("type", "data").eq("active", true).order("sort"),
    supabase.from("settings").select("key, value").in("key", ["networks", "categories"]),
  ]);

  const bundles = Object.fromEntries(NETWORK_KEYS.map((k) => [k, [] as Bundle[]])) as Record<NetworkKey, Bundle[]>;
  for (const r of rows ?? []) bundles[r.network as NetworkKey]?.push({ size: r.size, price: Number(r.selling_price) });

  const get = (key: string) => settings?.find((s) => s.key === key)?.value;
  return {
    bundles,
    networksOn: { ...ALL_ON, ...(get("networks") ?? {}) },
    categories: { utilities: "coming_soon", results: "coming_soon", gift_cards: "coming_soon", ...(get("categories") ?? {}) },
  };
}

export async function getCategoryState(key: CategoryKey): Promise<CategoryState> {
  return (await getStorefront()).categories[key];
}
