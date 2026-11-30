"use server";

import { revalidatePath } from "next/cache";
import { Forbidden, audit, requireStaff, type Staff, type StaffRole } from "@/lib/admin/auth";
import { getSettings } from "@/lib/admin/settings";
import { OTHER_PRODUCTS, stockKey, type CategoryKey } from "@/lib/other-products";
import { getSupplier } from "@/lib/suppliers";
import { createAdminClient } from "@/lib/supabase/admin";

export type Result = { ok: boolean; message: string; data?: unknown };

async function guard(need: StaffRole, fn: (staff: Staff) => Promise<Result>): Promise<Result> {
  try {
    const staff = await requireStaff(need);
    const res = await fn(staff);
    revalidatePath("/admin/products");
    revalidatePath("/", "layout"); // customer prices and switches
    return res;
  } catch (e) {
    if (e instanceof Forbidden) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Something went wrong. Nothing was changed." };
  }
}

const money = (v: unknown) => (v === "" || v === null || v === undefined ? null : Math.round(Number(v) * 10000) / 10000);

export type ProductEdit = { id: string; cost_price: string | number | null; selling_price: string | number; supplier_code: string | null; validity: string };

// Owner: save edited rows (cost, selling, supplier code, validity).
export async function saveProducts(edits: ProductEdit[]) {
  return guard("owner", async (staff) => {
    const admin = createAdminClient();
    const ids = edits.map((e) => e.id);
    const { data: before } = await admin.from("products").select("id, type, name, cost_price, selling_price, supplier_code, validity").in("id", ids);
    let saved = 0;
    for (const e of edits) {
      const old = before?.find((b) => b.id === e.id);
      if (!old) continue;
      const cost = money(e.cost_price);
      const selling = old.type === "airtime" ? 1 : money(e.selling_price);
      if (cost !== null && (!(cost >= 0) || !Number.isFinite(cost))) return { ok: false, message: `${old.name}: cost must be 0 or more.` };
      if (!(selling && selling > 0)) return { ok: false, message: `${old.name}: selling price must be more than 0.` };
      const next = {
        cost_price: cost, selling_price: Math.round(selling * 100) / 100,
        supplier_code: e.supplier_code?.trim() || null, validity: e.validity.trim() || "Non-expiry",
      };
      const { error } = await admin.from("products").update({ ...next, updated_at: new Date().toISOString() }).eq("id", e.id);
      if (error) throw error;
      await audit({ admin: staff, action: "product.update", entity: "product", entityId: e.id, before: old, after: next });
      saved++;
    }
    return { ok: true, message: `Saved ${saved} ${saved === 1 ? "product" : "products"}.` };
  });
}

export async function setProductActive(id: string, active: boolean) {
  return guard("owner", async (staff) => {
    const admin = createAdminClient();
    const { data: old } = await admin.from("products").select("name, active").eq("id", id).single();
    const { error } = await admin.from("products").update({ active, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await audit({ admin: staff, action: "product.active", entity: "product", entityId: id, before: old, after: { active } });
    return { ok: true, message: `${old?.name} ${active ? "is now on sale" : "is hidden from customers"}.` };
  });
}

// Owner: mark a product in or out of stock. Out of stock stays visible to customers but can't be ordered.
export async function setProductStock(id: string, inStock: boolean) {
  return guard("owner", async (staff) => {
    const admin = createAdminClient();
    const { data: old } = await admin.from("products").select("name, in_stock").eq("id", id).single();
    const { error } = await admin.from("products").update({ in_stock: inStock, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await audit({ admin: staff, action: "product.stock", entity: "product", entityId: id, before: old, after: { in_stock: inStock } });
    return { ok: true, message: `${old?.name} is ${inStock ? "back in stock" : "now out of stock"}.` };
  });
}

export type MarkupMode = "percent" | "fixed";

// Selling price from cost under a markup rule, rounded to the pesewa.
const applyRule = (cost: number, mode: MarkupMode, value: number) =>
  Math.round((mode === "percent" ? cost * (1 + value / 100) : cost + value) * 100) / 100;

// Owner: set selling = cost + markup for every data bundle on a network that has a cost price.
export async function applyMarkup(network: string, mode: MarkupMode, valueInput: number) {
  return guard("owner", async (staff) => {
    const value = Number(valueInput);
    if (!["mtn", "at", "telecel", "at_bigtime"].includes(network)) return { ok: false, message: "Unknown network." };
    if (!(mode === "percent" || mode === "fixed") || !Number.isFinite(value) || value < 0 || value > 1000) {
      return { ok: false, message: "Enter a markup between 0 and 1000." };
    }
    const admin = createAdminClient();
    const { data: rows } = await admin.from("products").select("id, name, cost_price, selling_price").eq("network", network).eq("type", "data");
    const changes = (rows ?? []).filter((r) => r.cost_price !== null).map((r) => ({
      id: r.id, name: r.name, before: Number(r.selling_price), after: applyRule(Number(r.cost_price), mode, value),
    }));
    if (!changes.length) return { ok: false, message: "No bundles on this network have a cost price yet." };
    for (const c of changes) {
      const { error } = await admin.from("products").update({ selling_price: c.after, updated_at: new Date().toISOString() }).eq("id", c.id);
      if (error) throw error;
    }
    await audit({
      admin: staff, action: "product.markup", entity: "network", entityId: network,
      reason: `${mode === "percent" ? `${value}%` : `GH₵ ${value.toFixed(2)}`} markup`, before: changes.map(({ name, before }) => ({ name, selling: before })),
      after: changes.map(({ name, after }) => ({ name, selling: after })),
    });
    const skipped = (rows?.length ?? 0) - changes.length;
    return { ok: true, message: `Updated ${changes.length} bundles${skipped ? ` (${skipped} skipped: no cost price)` : ""}.` };
  });
}

async function updateSetting(staff: Staff, key: string, value: unknown, action: string) {
  const admin = createAdminClient();
  const { data: old } = await admin.from("settings").select("value").eq("key", key).maybeSingle();
  const { error } = await admin.from("settings").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: staff.id });
  if (error) throw error;
  await audit({ admin: staff, action, entity: "setting", entityId: key, before: old?.value ?? null, after: value });
}

const NETWORK_NAME = { mtn: "MTN", at: "AirtelTigo", telecel: "Telecel", at_bigtime: "AT BigTime" } as const;

// Support or owner: switch a network's data or airtime off (e.g. during an outage).
export async function setNetworkEnabled(kind: "data" | "airtime", network: keyof typeof NETWORK_NAME, enabled: boolean) {
  return guard("support", async (staff) => {
    if (!(network in NETWORK_NAME) || (kind !== "data" && kind !== "airtime")) return { ok: false, message: "Unknown network." };
    const { networks, airtime_networks } = await getSettings();
    const next = kind === "data"
      ? { ...networks, [network]: enabled, airtime: airtime_networks }
      : { ...networks, airtime: { ...airtime_networks, [network]: enabled } };
    await updateSetting(staff, "networks", next, `setting.network.${kind}`);
    return { ok: true, message: `${NETWORK_NAME[network]} ${kind} is now ${enabled ? "on" : "off (customers see “temporarily unavailable”)"}.` };
  });
}

// Owner: mark a Utilities / Result Checkers / Gift Cards item in or out of stock.
export async function setItemStock(category: CategoryKey, item: string, inStock: boolean) {
  return guard("owner", async (staff) => {
    const found = OTHER_PRODUCTS[category]?.items.find((i) => i.key === item);
    if (!found) return { ok: false, message: "Unknown item." };
    const { item_stock } = await getSettings();
    await updateSetting(staff, "item_stock", { ...item_stock, [stockKey(category, item)]: inStock }, "setting.item_stock");
    return { ok: true, message: `${found.name} is ${inStock ? "back in stock" : "now out of stock"}.` };
  });
}

export async function setCategory(key: "utilities" | "results" | "gift_cards", state: "coming_soon" | "live") {
  return guard("owner", async (staff) => {
    const { categories } = await getSettings();
    await updateSetting(staff, "categories", { ...categories, [key]: state }, "setting.category");
    return { ok: true, message: `Saved: ${key.replace("_", " ")} is ${state === "live" ? "live" : "coming soon"}.` };
  });
}

export async function saveThresholds(minMarginPct: number, lowBalance: number) {
  return guard("owner", async (staff) => {
    if (!(minMarginPct >= 0 && minMarginPct <= 100)) return { ok: false, message: "Minimum margin must be between 0 and 100%." };
    if (!(lowBalance >= 0)) return { ok: false, message: "Low-balance threshold must be 0 or more." };
    await updateSetting(staff, "min_margin_pct", minMarginPct, "setting.min_margin");
    await updateSetting(staff, "supplier_low_balance", lowBalance, "setting.low_balance");
    return { ok: true, message: "Thresholds saved." };
  });
}

// Owner: pull current costs from the supplier (when the adapter supports it).
export async function syncFromSupplier() {
  return guard("owner", async (staff) => {
    const supplier = getSupplier();
    if (!supplier.getPrices) return { ok: false, message: `${supplier.name} doesn't provide prices. Connect a supplier to use sync.` };
    const prices = await supplier.getPrices();
    const admin = createAdminClient();
    const { data: rows } = await admin.from("products").select("id, type, network, data_gb, supplier_code, cost_price");
    let updated = 0;
    for (const r of rows ?? []) {
      const code = r.supplier_code ?? supplier.productCode?.({ type: r.type, network: r.network, dataGb: r.data_gb == null ? null : Number(r.data_gb) });
      const cost = code ? prices[code] : undefined;
      if (cost === undefined || Number(r.cost_price) === cost) continue;
      await admin.from("products").update({ cost_price: cost, updated_at: new Date().toISOString() }).eq("id", r.id);
      updated++;
    }
    await audit({ admin: staff, action: "product.sync", entity: "supplier", entityId: supplier.id, after: { updated } });
    return { ok: true, message: `Synced ${updated} cost prices from ${supplier.name}.` };
  });
}

const DATA_NETWORK_LABEL: Record<string, string> = { mtn: "MTN", at: "AT iShare", telecel: "Telecel", at_bigtime: "AT BigTime" };

// Owner: add a new data bundle. It starts hidden so a full price list can be entered before going live.
export async function addProduct(network: string, sizeInput: string, sellingInput: string, costInput: string) {
  return guard("owner", async (staff) => {
    if (!(network in DATA_NETWORK_LABEL)) return { ok: false, message: "Unknown network." };
    const gb = Number(String(sizeInput).trim().replace(/\s*gb$/i, ""));
    if (!(gb > 0 && gb <= 10_000)) return { ok: false, message: "Enter a size in GB, e.g. 15 or 15GB." };
    const size = `${Number.isInteger(gb) ? gb : gb.toFixed(2).replace(/0+$/, "")}GB`;
    const selling = money(sellingInput);
    const cost = costInput.trim() === "" ? null : money(costInput);
    if (!(selling && selling > 0)) return { ok: false, message: "Enter a selling price above GH₵ 0." };
    if (cost !== null && !(cost >= 0)) return { ok: false, message: "Cost must be 0 or more (or leave it blank)." };

    const admin = createAdminClient();
    const { data: last } = await admin.from("products").select("sort").eq("type", "data").eq("network", network)
      .order("sort", { ascending: false }).limit(1).maybeSingle();
    const row = {
      type: "data", network, size, data_gb: gb, name: `${DATA_NETWORK_LABEL[network]} ${size}`,
      selling_price: Math.round(selling * 100) / 100, cost_price: cost, active: false, sort: (last?.sort ?? 0) + 1,
    };
    const { data: created, error } = await admin.from("products").insert(row).select("id").single();
    if (error?.code === "23505") return { ok: false, message: `${size} already exists for ${DATA_NETWORK_LABEL[network]}.` };
    if (error) throw error;
    await audit({ admin: staff, action: "product.create", entity: "product", entityId: created.id, after: row });
    return { ok: true, message: `Added ${row.name} (hidden). Switch it on when you're ready to sell it.` };
  });
}
