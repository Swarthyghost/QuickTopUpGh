import "server-only";
import { readNetworkSwitches } from "@/lib/catalog";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminSettings = {
  /** Data switch per network. */
  networks: Record<"mtn" | "at" | "telecel" | "at_bigtime", boolean>;
  /** Airtime switch per network (stored under settings.networks.airtime). */
  airtime_networks: Record<"mtn" | "at" | "telecel" | "at_bigtime", boolean>;
  categories: Record<"utilities" | "results" | "gift_cards", "coming_soon" | "live">;
  supplier_low_balance: number;
  min_margin_pct: number;
  item_stock: Record<string, boolean>;
};

export async function getSettings(): Promise<AdminSettings> {
  const { data } = await createAdminClient().from("settings").select("key, value");
  const v = (k: string) => data?.find((r) => r.key === k)?.value;
  return {
    networks: readNetworkSwitches(v("networks")).data,
    airtime_networks: readNetworkSwitches(v("networks")).airtime,
    categories: { utilities: "coming_soon", results: "coming_soon", gift_cards: "coming_soon", ...(v("categories") ?? {}) },
    supplier_low_balance: Number(v("supplier_low_balance") ?? 500),
    min_margin_pct: Number(v("min_margin_pct") ?? 5),
    item_stock: v("item_stock") ?? {},
  };
}
