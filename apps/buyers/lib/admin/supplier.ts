import "server-only";
import { getSupplier } from "@/lib/suppliers";
import { createAdminClient } from "@/lib/supabase/admin";

const CACHE_SECONDS = 60;

export type SupplierBalance = {
  supplier: string;
  supplierName: string;
  connected: boolean;
  ok: boolean;
  balance: number | null;
  error: string | null;
  checkedAt: string;
  trend: { at: string; balance: number }[];
};

// Supplier balance, cached ~60s in supplier_balance_snapshots (works across serverless instances).
// Every real check is logged as a snapshot for the trend line.
export async function getSupplierBalance(force = false): Promise<SupplierBalance> {
  const supplier = getSupplier();
  const admin = createAdminClient();
  const { data: recent } = await admin
    .from("supplier_balance_snapshots")
    .select("balance, ok, error, created_at")
    .eq("supplier", supplier.id)
    .order("created_at", { ascending: false })
    .limit(30);

  let latest = recent?.[0];
  const fresh = latest && Date.now() - new Date(latest.created_at).getTime() < CACHE_SECONDS * 1000;

  if (force || !fresh) {
    const result = await supplier.getBalance().catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "Balance check failed" }));
    const row = {
      supplier: supplier.id,
      ok: result.ok,
      balance: result.ok ? result.balance : null,
      error: result.ok ? null : result.error,
    };
    const { data: inserted } = await admin.from("supplier_balance_snapshots").insert(row).select("balance, ok, error, created_at").single();
    latest = inserted ?? { ...row, created_at: new Date().toISOString() };
    recent?.unshift(latest);
  }

  return {
    supplier: supplier.id,
    supplierName: supplier.name,
    connected: supplier.connected,
    ok: !!latest?.ok,
    balance: latest?.balance == null ? null : Number(latest.balance),
    error: latest?.error ?? null,
    checkedAt: latest?.created_at ?? new Date().toISOString(),
    trend: (recent ?? []).filter((r) => r.ok && r.balance != null).reverse().map((r) => ({ at: r.created_at, balance: Number(r.balance) })),
  };
}
