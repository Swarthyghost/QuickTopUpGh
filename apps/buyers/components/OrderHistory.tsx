"use client";

import { useEffect, useMemo, useState } from "react";
import { NETWORKS, cedi, type NetworkKey } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/client";
import { Icon, type IconName } from "./Icons";

type Status = "pending" | "queued" | "processing" | "completed" | "failed" | "refunded" | "blacklisted";

type Order = {
  id: string;
  type: "airtime" | "data";
  network: NetworkKey;
  bundle: string | null;
  data_gb: number | null;
  amount: number;
  phone: string;
  status: Status;
  reference: string;
  created_at: string;
};

const STATUSES: { key: Status; label: string; icon: IconName }[] = [
  { key: "pending", label: "Pending", icon: "clock" },
  { key: "queued", label: "Queued", icon: "hourglass" },
  { key: "processing", label: "Processing", icon: "loader" },
  { key: "completed", label: "Completed", icon: "check" },
  { key: "failed", label: "Failed", icon: "x" },
  { key: "refunded", label: "Refunded", icon: "refund" },
  { key: "blacklisted", label: "Blacklisted", icon: "ban" },
];

// Money and data from these orders were not (or no longer) delivered.
const NOT_COUNTED: Status[] = ["failed", "refunded", "blacklisted"];

const RANGES = ["all", "today", "yesterday", "week", "month", "custom"] as const;
type Range = (typeof RANGES)[number];
const RANGE_LABELS: Record<Range, string> = {
  all: "All", today: "Today", yesterday: "Yest.", week: "Week", month: "Month", custom: "Custom",
};

const DAY = 86_400_000;

// Ghana is UTC+0 all year, so UTC day boundaries are Accra day boundaries.
function rangeBounds(range: Range, from: string, to: string): [string | null, string | null] {
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const iso = (ms: number) => new Date(ms).toISOString();
  switch (range) {
    case "today": return [iso(today), null];
    case "yesterday": return [iso(today - DAY), iso(today)];
    case "week": return [iso(today - 6 * DAY), null];
    case "month": return [iso(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), null];
    case "custom": return [from ? `${from}T00:00:00Z` : null, to ? iso(Date.parse(`${to}T00:00:00Z`) + DAY) : null];
    default: return [null, null];
  }
}

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" }).format(new Date(iso));

const DATA_LABEL: Record<NetworkKey, string> = { mtn: "MTN", at: "AT iShare", telecel: "Telecel", at_bigtime: "AT BigTime" };

const orderTitle = (o: Order) =>
  o.type === "data" ? `${DATA_LABEL[o.network]} ${o.bundle} Data` : `${NETWORKS[o.network].name} Airtime`;

export function OrderHistory() {
  const [range, setRange] = useState<Range>("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<"all" | "data" | "airtime">("all");
  const [phone, setPhone] = useState("");
  const [reload, setReload] = useState(0);
  // Results are tagged with the query they answer; "loading" means the latest query hasn't answered yet.
  const queryKey = `${range}|${from}|${to}|${reload}`;
  const [result, setResult] = useState<{ key: string; orders: Order[]; error: string }>({ key: "", orders: [], error: "" });
  const loading = result.key !== queryKey;
  const orders = result.orders;
  const error = loading ? "" : result.error;

  useEffect(() => {
    if (range === "custom" && !from && !to) return;
    let cancelled = false;

    const [start, end] = rangeBounds(range, from, to);
    let query = createClient()
      .from("orders")
      .select("id, type, network, bundle, data_gb, amount, phone, status, reference, created_at")
      .eq("paid", true)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (start) query = query.gte("created_at", start);
    if (end) query = query.lt("created_at", end);

    query.then(({ data, error }) => {
      if (cancelled) return;
      setResult({
        key: queryKey,
        orders: (data ?? []) as Order[],
        error: error ? "Couldn't load your orders. Please refresh." : "",
      });
    });
    return () => {
      cancelled = true;
    };
  }, [range, from, to, reload, queryKey]);

  const shown = useMemo(
    () => orders.filter((o) => (kind === "all" || o.type === kind) && o.phone.includes(phone)),
    [orders, kind, phone],
  );

  const stats = useMemo(() => {
    const counted = shown.filter((o) => !NOT_COUNTED.includes(o.status));
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s.key, 0])) as Record<Status, number>;
    shown.forEach((o) => byStatus[o.status]++);
    return {
      total: shown.length,
      amount: counted.reduce((n, o) => n + Number(o.amount), 0),
      data: counted.reduce((n, o) => n + Number(o.data_gb ?? 0), 0),
      byStatus,
    };
  }, [shown]);

  return (
    <div className="history">
      <div className="history__totals">
        <div className="total-card"><strong>{stats.total}</strong><span>Total Orders</span></div>
        <div className="total-card total-card--accent"><strong>{cedi(stats.amount)}</strong><span>Total Amount</span></div>
        <div className="total-card"><strong>{stats.data.toFixed(2)} GB</strong><span>Total Data</span></div>
      </div>

      <div className="history__statuses">
        {STATUSES.map((s) => (
          <div key={s.key} className={`status-tile status-tile--${s.key}`}>
            <Icon name={s.icon} size={22} />
            <strong>{stats.byStatus[s.key]}</strong>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <div className="chips" role="tablist" aria-label="Date range">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={range === r}
            className={`chip${range === r ? " is-active" : ""}`}
            onClick={() => setRange(r)}
          >
            {RANGE_LABELS[r]}
          </button>
        ))}
        <button type="button" className="icon-btn" aria-label="Refresh orders" onClick={() => setReload((n) => n + 1)}>
          <Icon name="refund" size={18} />
        </button>
      </div>

      {range === "custom" && (
        <div className="date-range">
          <div className="field">
            <label htmlFor="fromDate">From</label>
            <input id="fromDate" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="toDate">To</label>
            <input id="toDate" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      <div className="field search-field">
        <label htmlFor="searchPhone">Search by Phone</label>
        <div className="search-field__box">
          <Icon name="search" size={18} />
          <input
            id="searchPhone"
            type="tel"
            inputMode="numeric"
            placeholder="Enter phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Order type">
        {(["all", "data", "airtime"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={`tab${kind === k ? " is-active" : ""}`}
            onClick={() => setKind(k)}
          >
            {k === "all" ? "All" : k === "data" ? "Data" : "Airtime"}
          </button>
        ))}
      </div>

      {error && <p className="form-msg is-error">{error}</p>}

      {loading && !(range === "custom" && !from && !to) ? (
        <p className="muted empty">Loading orders…</p>
      ) : range === "custom" && !from && !to ? (
        <p className="muted empty">Pick a start and/or end date.</p>
      ) : shown.length === 0 ? (
        <p className="muted empty">No orders in this period.</p>
      ) : (
        <ul className="order-list">
          {shown.map((o) => (
            <li key={o.id} className="card order-row" data-net={o.network}>
              <span className="order-row__dot" aria-hidden="true" />
              <div className="order-row__main">
                <strong>{orderTitle(o)}</strong>
                <span className="muted">{o.phone} · {when(o.created_at)}</span>
                <span className="muted order-row__ref">{o.reference}</span>
              </div>
              <div className="order-row__side">
                <strong>{cedi(Number(o.amount))}</strong>
                <span className={`badge badge--${o.status}`}>{o.status}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
