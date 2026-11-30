import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { STUCK_MINUTES } from "./format";

export const ORDER_COLUMNS =
  "id, created_at, user_id, phone, network, type, bundle, amount, cost_price, paid, status, payment_method, reference, supplier, supplier_ref, refund_status, refund_method";

export type AdminOrder = {
  id: string;
  created_at: string;
  user_id: string | null;
  phone: string;
  network: string;
  type: "airtime" | "data";
  bundle: string | null;
  amount: number;
  cost_price: number | null;
  paid: boolean;
  status: import("./format").OrderStatus;
  payment_method: "wallet" | "paystack";
  reference: string;
  supplier: string;
  supplier_ref: string | null;
  refund_status: string | null;
  refund_method: string | null;
  username: string | null;
};

export const stuckCutoff = () => new Date(Date.now() - STUCK_MINUTES * 60_000).toISOString();

// Paid orders that failed, or are stuck in pending/processing for over 5 minutes, and not refunded.
export const NEEDS_ATTENTION_OR = () =>
  `status.eq.failed,and(status.in.(pending,processing),created_at.lt.${stuckCutoff()})`;

export async function needsAttentionCount() {
  const { count } = await createAdminClient()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("paid", true)
    .is("refund_status", null)
    .or(NEEDS_ATTENTION_OR());
  return count ?? 0;
}

export type OrderFilters = {
  q?: string;
  status?: string;
  network?: string;
  type?: string;
  from?: string;
  to?: string;
  tab?: string;
  page?: number;
};

export const PAGE_SIZE = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Server-side search, filters and pagination for the orders table.
export async function listOrders(f: OrderFilters) {
  const page = Math.max(1, f.page ?? 1);
  let query = createAdminClient()
    .from("orders")
    .select(ORDER_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  // Search and "needs attention" are each an OR group; PostgREST needs them combined into one tree.
  const orGroups: string[] = [];
  const q = f.q?.trim();
  if (q) {
    if (UUID.test(q)) query = query.eq("id", q);
    else {
      const safe = q.replace(/[,()%*\\]/g, "");
      const digits = safe.replace(/\D/g, "");
      const ors = [`reference.ilike.%${safe}%`, `supplier_ref.ilike.%${safe}%`];
      if (digits.length >= 3) ors.push(`phone.ilike.%${digits}%`);
      orGroups.push(ors.join(","));
    }
  }
  if (f.status) query = query.eq("status", f.status);
  if (f.network) query = query.eq("network", f.network);
  if (f.type) query = query.eq("type", f.type);
  // Accra is UTC+0, so date inputs map straight to UTC days.
  if (f.from) query = query.gte("created_at", `${f.from}T00:00:00Z`);
  if (f.to) query = query.lt("created_at", new Date(Date.parse(`${f.to}T00:00:00Z`) + 86_400_000).toISOString());
  if (f.tab === "attention") {
    query = query.eq("paid", true).is("refund_status", null);
    orGroups.push(NEEDS_ATTENTION_OR());
  }
  if (orGroups.length === 1) query = query.or(orGroups[0]);
  if (orGroups.length === 2) query = query.or(`and(or(${orGroups[0]}),or(${orGroups[1]}))`);

  const { data, count, error } = await query;
  if (error) throw error;
  return { orders: await withUsernames((data ?? []) as Omit<AdminOrder, "username">[]), total: count ?? 0, page };
}

// Orders reference auth users, so customer names are looked up from profiles in one query.
export async function withUsernames<T extends { user_id: string | null }>(rows: T[]): Promise<(T & { username: string | null })[]> {
  const ids = [...new Set(rows.map((r) => r.user_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await createAdminClient().from("profiles").select("id, username").in("id", ids);
    for (const p of data ?? []) names.set(p.id, p.username);
  }
  return rows.map((r) => ({ ...r, username: r.user_id ? names.get(r.user_id) ?? null : null }));
}
