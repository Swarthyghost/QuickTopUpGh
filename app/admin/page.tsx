import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleCheck, CircleX, Clock, Minus } from "lucide-react";
import Link from "next/link";
import { RevenueChart, NetworkDonut, Sparkline } from "@/components/admin/Charts";
import { OrderAction } from "@/components/admin/OrderActions";
import { DeliveryPill, EmptyState } from "@/components/admin/OrderBits";
import { SupplierCard } from "@/components/admin/SupplierCard";
import { Badge } from "@/components/admin/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { cn } from "@/components/admin/ui/cn";
import { requireStaffPage } from "@/lib/admin/auth";
import { reconcileOpenOrders } from "@/lib/fulfil";
import { NETWORK_LABEL, ghs, when } from "@/lib/admin/format";
import { NEEDS_ATTENTION_OR, ORDER_COLUMNS, withUsernames, type AdminOrder } from "@/lib/admin/orders";
import { getSettings } from "@/lib/admin/settings";
import { getOverviewStats, pctChange } from "@/lib/admin/stats";
import { getSupplierBalance } from "@/lib/admin/supplier";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Overview — Admin" };

function Delta({ now, before }: { now: number; before: number }) {
  const pct = pctChange(now, before);
  if (pct === null) return <span className="text-xs font-semibold text-success">New vs yesterday</span>;
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold", pct > 0 ? "text-success" : pct < 0 ? "text-danger" : "text-muted-foreground")}>
      <Icon className="size-3.5" />{Math.abs(pct).toFixed(1)}% <span className="font-normal text-muted-foreground">vs yesterday</span>
    </span>
  );
}

function Stat({ label, value, now, before, spark, color, note }: {
  label: string; value: string; now: number; before: number; spark: number[]; color: string; note?: string;
}) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold tracking-tight">{value}</p>
      <Delta now={now} before={before} />
      {note && <p className="text-[11px] text-warning">{note}</p>}
      <div className="mt-1"><Sparkline values={spark} color={color} /></div>
    </Card>
  );
}

export default async function OverviewPage() {
  const staff = await requireStaffPage();
  await reconcileOpenOrders();
  const admin = createAdminClient();
  const [stats, settings, supplier, { data: attentionRows }] = await Promise.all([
    getOverviewStats(),
    getSettings(),
    getSupplierBalance(),
    admin.from("orders").select(ORDER_COLUMNS).eq("paid", true).is("refund_status", null).or(NEEDS_ATTENTION_OR())
      .order("created_at", { ascending: false }).limit(10),
  ]);
  const attention = await withUsernames((attentionRows ?? []) as Omit<AdminOrder, "username">[]);
  const { today, yesterday, days, health } = stats;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">Welcome back, {staff.username}. Today in Accra.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Today's revenue" value={ghs(today.revenue)} now={today.revenue} before={yesterday.revenue} spark={days.map((d) => d.revenue)} color="var(--primary)" />
        <Stat
          label="Today's profit" value={ghs(today.profit)} now={today.profit} before={yesterday.profit} spark={days.map((d) => d.profit)} color="var(--success)"
          note={stats.missingCostToday ? `${stats.missingCostToday} delivered ${stats.missingCostToday === 1 ? "order has" : "orders have"} no cost price` : undefined}
        />
        <Stat label="Orders today" value={today.orders.toLocaleString()} now={today.orders} before={yesterday.orders} spark={days.map((d) => d.orders)} color="var(--info)" />
        <SupplierCard initial={supplier} threshold={settings.supplier_low_balance} />
        <Card className="flex flex-col gap-1 p-4">
          <p className="text-xs font-semibold text-muted-foreground">Wallet liability</p>
          <p className="text-2xl font-bold tracking-tight">{ghs(stats.walletLiability)}</p>
          <p className="text-xs text-muted-foreground">Total held in customer wallets</p>
          <Link href="/admin/wallets" className="mt-auto text-xs font-semibold text-primary hover:underline">View wallets →</Link>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Order health today</CardTitle>
          {health.stuck > 0 && (
            <Link href="/admin/orders?tab=attention"><Badge tone="red"><AlertTriangle className="size-3" /> {health.stuck} stuck over 5 min</Badge></Link>
          )}
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {[
            { label: "Successful", n: health.successful, icon: CircleCheck, tone: "text-success bg-success/15", href: "/admin/orders?status=completed" },
            { label: "Pending", n: health.pending, icon: Clock, tone: "text-warning bg-warning/15", href: "/admin/orders?status=pending" },
            { label: "Failed", n: health.failed, icon: CircleX, tone: "text-danger bg-danger/15", href: "/admin/orders?status=failed" },
          ].map(({ label, n, icon: Icon, tone, href }) => (
            <Link key={label} href={href} className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/50">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", tone)}><Icon className="size-4" /></span>
              <span><span className="block text-xl font-bold leading-tight">{n}</span><span className="text-xs text-muted-foreground">{label}</span></span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Revenue &amp; profit · last 7 days</CardTitle>
            <span className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" />Revenue</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-success" />Profit</span>
            </span>
          </CardHeader>
          <CardContent><RevenueChart days={days} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Sales by network · 7 days</CardTitle></CardHeader>
          <CardContent><NetworkDonut networks={stats.networks} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Needs attention</CardTitle>
          <Link href="/admin/orders?tab=attention" className="text-xs font-semibold text-primary hover:underline">View all →</Link>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {attention.length === 0 ? (
            <EmptyState title="All clear" text="No failed or stuck paid orders right now." />
          ) : (
            <ul className="divide-y divide-border">
              {attention.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <Link href={`/admin/orders/${o.id}`} className="min-w-0 hover:underline">
                    <p className="text-sm font-semibold">{NETWORK_LABEL[o.network]} · {o.type === "data" ? `${o.bundle} data` : "Airtime"} · {ghs(o.amount)}</p>
                    <p className="text-xs text-muted-foreground">{when(o.created_at)} · {o.username ?? "Guest"}</p>
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    <DeliveryPill order={o} />
                    <OrderAction kind="retry" orderId={o.id} compact />
                    {o.user_id && <OrderAction kind="wallet" orderId={o.id} compact />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
