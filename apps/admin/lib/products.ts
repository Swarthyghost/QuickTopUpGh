import "server-only";
import { NETWORK_KEYS, readNetworkSwitches, type Bundle, type NetworkKey, type NetworkSwitches } from "./catalog";
import { OTHER_PRODUCTS, stockKey, type CategoryKey } from "./other-products";
import { createClient } from "./supabase/server";

export type { CategoryKey };
export type CategoryState = "coming_soon" | "live";

export type Storefront = {
  bundles: Record<NetworkKey, Bundle[]>;
  /** Data switch per network (admin → Products → Networks). */
  networksOn: NetworkSwitches;
  /** Airtime switch per network. */
  airtimeOn: NetworkSwitches;
  /** Airtime per network: false when switched out of stock (or hidden) in admin. */
  airtimeInStock: NetworkSwitches;
  categories: Record<CategoryKey, CategoryState>;
  /** Utilities / Result Checkers / Gift Cards items switched out of stock, keyed "<category>.<item>". */
  itemStock: Record<string, boolean>;
};

// Active data bundles plus the network and category switches, for the customer site.
export async function getStorefront(): Promise<Storefront> {
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }] = await Promise.all([
    supabase.from("products").select("type, network, size, selling_price, in_stock").eq("active", true).order("sort"),
    supabase.from("settings").select("key, value").in("key", ["networks", "categories", "item_stock"]),
  ]);

  const bundles = Object.fromEntries(NETWORK_KEYS.map((k) => [k, [] as Bundle[]])) as Record<NetworkKey, Bundle[]>;
  const airtimeInStock: NetworkSwitches = { mtn: false, at: false, telecel: false, at_bigtime: false };
  for (const r of rows ?? []) {
    if (r.type === "airtime") airtimeInStock[r.network as NetworkKey] = r.in_stock;
    else bundles[r.network as NetworkKey]?.push({ size: r.size, price: Number(r.selling_price), inStock: r.in_stock });
  }

  const get = (key: string) => settings?.find((s) => s.key === key)?.value;
  return {
    bundles,
    networksOn: readNetworkSwitches(get("networks")).data,
    airtimeOn: readNetworkSwitches(get("networks")).airtime,
    airtimeInStock,
    categories: { utilities: "coming_soon", results: "coming_soon", gift_cards: "coming_soon", ...(get("categories") ?? {}) },
    itemStock: get("item_stock") ?? {},
  };
}

// One category page: whether it's live, and its items with their stock state.
export async function getCategoryPage(key: CategoryKey) {
  const { categories, itemStock } = await getStorefront();
  return {
    live: categories[key] === "live",
    items: OTHER_PRODUCTS[key].items.map((item) => ({
      ...item,
      outOfStock: !!item.key && itemStock[stockKey(key, item.key)] === false,
    })),
  };
}
