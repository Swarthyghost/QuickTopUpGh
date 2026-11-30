import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStuck } from "./format";

const DAY = 86_400_000;
// Accra is UTC+0 all year, so UTC calendar days are Accra days.
const dayKey = (iso: string | number) => new Date(iso).toISOString().slice(0, 10);

type Row = {
  id: string; created_at: string; amount: number; cost_price: number | null; status: string;
  network: string; paid: boolean; refund_status: string | null;
};

export type DayStat = { day: string; revenue: number; profit: number; orders: number };

// Definitions (used everywhere on the Overview):
//  revenue = paid orders that weren't refunded
//  profit  = delivered ("completed") orders: selling price − cost price (orders without a cost are excluded and counted)
//  orders  = paid orders
export async function getOverviewStats() {
  const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - 6 * DAY).toISOString();
  const admin = createAdminClient();
  const [{ data }, { data: wallets }, { count: stuckAll }] = await Promise.all([
    admin.from("orders").select("id, created_at, amount, cost_price, status, network, paid, refund_status").eq("paid", true).gte("created_at", since).limit(50_000),
    admin.from("profiles").select("balance"),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("paid", true).is("refund_status", null)
      .in("status", ["pending", "processing"]).lt("created_at", new Date(Date.now() - 5 * 60_000).toISOString()),
  ]);
  const rows = (data ?? []) as Row[];

  const days: DayStat[] = Array.from({ length: 7 }, (_, i) => ({ day: dayKey(Date.parse(since) + i * DAY), revenue: 0, profit: 0, orders: 0 }));
  const byDay = new Map(days.map((d) => [d.day, d]));
  const networks: Record<string, number> = { mtn: 0, at: 0, telecel: 0, at_bigtime: 0 };
  let missingCostToday = 0;
  const today = dayKey(Date.now());

  for (const o of rows) {
    const d = byDay.get(dayKey(o.created_at));
    if (!d) continue;
    d.orders++;
    if (!o.refund_status) {
      d.revenue += Number(o.amount);
      networks[o.network] = (networks[o.network] ?? 0) + Number(o.amount);
    }
    if (o.status === "completed" && !o.refund_status) {
      if (o.cost_price === null) { if (d.day === today) missingCostToday++; }
      else d.profit += Number(o.amount) - Number(o.cost_price);
    }
  }
  for (const d of days) { d.revenue = round2(d.revenue); d.profit = round2(d.profit); }

  const todayRows = rows.filter((o) => dayKey(o.created_at) === today);
  const health = {
    successful: todayRows.filter((o) => o.status === "completed").length,
    pending: todayRows.filter((o) => ["pending", "queued", "processing"].includes(o.status)).length,
    failed: todayRows.filter((o) => o.status === "failed" || o.status === "blacklisted").length,
    stuck: stuckAll ?? 0,
    stuckToday: todayRows.filter((o) => !o.refund_status && isStuck(o as never)).length,
  };

  return {
    days,
    today: days[6],
    yesterday: days[5],
    missingCostToday,
    health,
    networks: Object.entries(networks).map(([network, revenue]) => ({ network, revenue: round2(revenue) })),
    walletLiability: round2((wallets ?? []).reduce((n, w) => n + Number(w.balance), 0)),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const pctChange = (now: number, before: number) =>
  before === 0 ? (now === 0 ? 0 : null) : ((now - before) / Math.abs(before)) * 100;
