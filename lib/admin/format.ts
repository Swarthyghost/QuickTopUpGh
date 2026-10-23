// Display helpers for the admin. All money is GH₵ with 2 decimals; all times are Africa/Accra.

export function ghs(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "—";
  return `GH₵ ${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });

export const when = (iso: string | Date) => dateTime.format(new Date(iso));
export const shortDay = (iso: string | Date) => dayMonth.format(new Date(iso));

// 0241234567 -> 024****567
export const maskPhone = (p: string) => (p.length >= 7 ? `${p.slice(0, 3)}****${p.slice(-3)}` : p);

export const NETWORK_LABEL: Record<string, string> = { mtn: "MTN", at: "AirtelTigo", telecel: "Telecel", at_bigtime: "AT BigTime" };

export type OrderStatus = "pending" | "queued" | "processing" | "completed" | "failed" | "refunded" | "blacklisted";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  queued: "Queued",
  processing: "Processing",
  completed: "Delivered",
  failed: "Failed",
  refunded: "Refunded",
  blacklisted: "Blacklisted",
};

// Green delivered, amber pending/stuck, red failed, grey refunded.
export const STATUS_TONE: Record<OrderStatus, "green" | "amber" | "red" | "grey"> = {
  pending: "amber",
  queued: "amber",
  processing: "amber",
  completed: "green",
  failed: "red",
  refunded: "grey",
  blacklisted: "red",
};

export const STUCK_MINUTES = 5;

export const isStuck = (o: { status: string; created_at: string; paid: boolean }) =>
  o.paid && (o.status === "pending" || o.status === "processing") &&
  Date.now() - new Date(o.created_at).getTime() > STUCK_MINUTES * 60_000;

// Margin in GH₵ and as a % of the selling price; null when there's no cost price.
export function marginOf(cost: number | null, selling: number) {
  if (cost === null || Number.isNaN(cost)) return null;
  const ghs = selling - cost;
  return { ghs, pct: selling > 0 ? (ghs / selling) * 100 : 0 };
}

export const profit = (o: { amount: number | string; cost_price: number | string | null }) =>
  o.cost_price === null ? null : Number(o.amount) - Number(o.cost_price);
