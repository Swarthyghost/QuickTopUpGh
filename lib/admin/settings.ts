import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminSettings = {
  networks: Record<"mtn" | "at" | "telecel" | "at_bigtime", boolean>;
  categories: Record<"utilities" | "results" | "gift_cards", "coming_soon" | "live">;
  supplier_low_balance: number;
  min_margin_pct: number;
  item_stock: Record<string, boolean>;
};

export async function getSettings(): Promise<AdminSettings> {
  const { data } = await createAdminClient().from("settings").select("key, value");
  const v = (k: string) => data?.find((r) => r.key === k)?.value;
  return {
    networks: { mtn: true, at: true, telecel: true, at_bigtime: true, ...(v("networks") ?? {}) },
    categories: { utilities: "coming_soon", results: "coming_soon", gift_cards: "coming_soon", ...(v("categories") ?? {}) },
    supplier_low_balance: Number(v("supplier_low_balance") ?? 500),
    min_margin_pct: Number(v("min_margin_pct") ?? 5),
    item_stock: v("item_stock") ?? {},
  };
}
