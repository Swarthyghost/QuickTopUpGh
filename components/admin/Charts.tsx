"use client";

import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayStat } from "@/lib/admin/stats";

const money = (n: number) => `GH₵ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });

const tooltipStyle = {
  background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--foreground)", fontSize: 12,
};

export function Sparkline({ values, color = "var(--primary)" }: { values: number[]; color?: string }) {
  const data = values.map((v, i) => ({ i, v }));
  const id = `spark-${color.replace(/[^a-z]/gi, "")}`;
  return (
    <ResponsiveContainer width="100%" height={36}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RevenueChart({ days }: { days: DayStat[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={days} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="prof" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--success)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--success)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="day" tickFormatter={dayLabel} stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => `₵${v}`} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => dayLabel(String(d))} formatter={(v, name) => [money(Number(v)), name === "revenue" ? "Revenue" : "Profit"]} />
        <Area type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2} fill="url(#rev)" />
        <Area type="monotone" dataKey="profit" stroke="var(--success)" strokeWidth={2} fill="url(#prof)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

const NET_COLOR: Record<string, string> = { mtn: "#ffcc00", at: "#e4002b", telecel: "#2563eb", at_bigtime: "#0033a0" };
const NET_LABEL: Record<string, string> = { mtn: "MTN", at: "AirtelTigo", telecel: "Telecel", at_bigtime: "AT BigTime" };

export function NetworkDonut({ networks }: { networks: { network: string; revenue: number }[] }) {
  const total = networks.reduce((n, x) => n + x.revenue, 0);
  if (total === 0) return <p className="py-16 text-center text-sm text-muted-foreground">No sales in the last 7 days.</p>;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={networks} dataKey="revenue" nameKey="network" innerRadius={52} outerRadius={78} paddingAngle={2} stroke="none">
              {networks.map((n) => <Cell key={n.network} fill={NET_COLOR[n.network]} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [money(Number(v)), NET_LABEL[String(n)]]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {networks.map((n) => (
          <li key={n.network} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: NET_COLOR[n.network] }} />{NET_LABEL[n.network]}</span>
            <span className="font-semibold">{money(n.revenue)} <span className="text-muted-foreground">· {Math.round((n.revenue / total) * 100)}%</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
