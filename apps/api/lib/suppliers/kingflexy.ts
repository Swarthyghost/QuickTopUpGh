import "server-only";
import type { DeliveryStatus, PurchaseResult, SupplierAdapter, SupplierOrder } from "./types";

// KiNG FLEXY GH (https://kingflexygh.com/dashboard/api). Two keys, two products:
//   KINGFLEXY_API_KEY         standard key (kf_live_…)     → data bundles, wallet balance, packages
//   KINGFLEXY_COMMISSION_KEY  commission key (kf_cs_live_…) → airtime
// Both spend from the same KingFlexy wallet. Our supplier_ref is "<product>:<reference we sent>".

const BASE = "https://api.kingflexygh.com/api/v2";
const TIMEOUT_MS = 20_000;

const DATA_NETWORK: Record<SupplierOrder["network"], string> = {
  mtn: "MTN", telecel: "Telecel", at: "AT-iShare", at_bigtime: "AT-BigTime",
};
const AIRTIME_NETWORK: Partial<Record<SupplierOrder["network"], string>> = { mtn: "MTN", telecel: "Telecel", at: "AT" };

// pending | queued | blacklisted → processing → completed | failed | refunded
const STATUS: Record<string, DeliveryStatus> = {
  completed: "delivered",
  failed: "failed",
  refunded: "failed",
  processing: "processing",
  pending: "processing",
  queued: "queued",
  blacklisted: "queued",
};

type Product = "data" | "airtime";
const keyFor = (product: Product) =>
  product === "data" ? process.env.KINGFLEXY_API_KEY : process.env.KINGFLEXY_COMMISSION_KEY;

type Reply = {
  ok: boolean;
  httpStatus: number;
  body: { success?: boolean; data?: Record<string, unknown>; message?: string; error?: string | { code?: number; message?: string } } | null;
};

async function call(product: Product, path: string, init?: RequestInit): Promise<Reply> {
  const key = keyFor(product);
  if (!key) throw new Error(`KingFlexy ${product === "data" ? "standard" : "commission"} API key isn't set.`);
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: key, "Content-Type": "application/json", ...init?.headers },
    signal: init?.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  return { ok: res.ok && body?.success !== false, httpStatus: res.status, body };
}

// Errors come back as { error: "..." } or { error: { code, message } }.
const errorText = (r: Reply) => {
  const err = r.body?.error;
  return (typeof err === "object" ? err?.message : err) ?? r.body?.message ?? `KingFlexy returned HTTP ${r.httpStatus}`;
};

const parseRef = (supplierRef: string): [Product, string] => {
  const [product, ...rest] = supplierRef.split(":");
  return product === "airtime" ? ["airtime", rest.join(":")] : ["data", product === "data" ? rest.join(":") : supplierRef];
};

async function lookup(supplierRef: string): Promise<{ status: DeliveryStatus | null; raw: unknown }> {
  const [product, reference] = parseRef(supplierRef);
  const path = product === "data" ? `/orders/${encodeURIComponent(reference)}` : `/airtime/orders/${encodeURIComponent(reference)}`;
  const r = await call(product, path);
  if (r.httpStatus === 404) return { status: null, raw: r.body };
  if (!r.ok) throw new Error(errorText(r));
  return { status: STATUS[String(r.body?.data?.status)] ?? "processing", raw: r.body };
}

export const kingflexySupplier: SupplierAdapter = {
  id: "kingflexy",
  name: "KingFlexy",
  connected: !!(process.env.KINGFLEXY_API_KEY || process.env.KINGFLEXY_COMMISSION_KEY),

  async getBalance() {
    try {
      const r = await call("data", "/wallet/balance");
      if (!r.ok) return { ok: false, error: errorText(r) };
      return { ok: true, balance: Number(r.body?.data?.balance ?? 0) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Balance check failed" };
    }
  },

  async purchase(order): Promise<PurchaseResult> {
    const product: Product = order.type;
    if (!keyFor(product)) {
      return { status: "failed", supplierRef: null, message: `KingFlexy ${product === "data" ? "standard" : "commission"} API key isn't set.`, request: null, response: null };
    }

    // A retry must not double-deliver: if the last attempt is still alive (or went through), report that.
    let reference = order.reference;
    if (order.previousRef) {
      const prev = await lookup(order.previousRef).catch(() => null);
      if (!prev) {
        return { status: "failed", supplierRef: order.previousRef, message: "Couldn't check the previous attempt with KingFlexy. Try again shortly.", request: null, response: null };
      }
      if (prev.status && prev.status !== "failed") {
        return { status: prev.status, supplierRef: order.previousRef, message: `Previous attempt is ${prev.status}; not sent again.`, request: null, response: prev.raw };
      }
      // KingFlexy treats reference as an idempotency key, so a failed attempt needs a fresh one.
      if (prev.status === "failed") reference = `${order.reference}-R${Date.now().toString(36).toUpperCase()}`;
    }

    let path: string;
    let request: Record<string, unknown>;
    if (product === "data") {
      if (!order.dataGb) return { status: "failed", supplierRef: null, message: "Order has no bundle size.", request: null, response: null };
      path = "/data/purchase";
      request = { network: DATA_NETWORK[order.network], volume_gb: order.dataGb, recipient: order.phone, reference };
    } else {
      const network = AIRTIME_NETWORK[order.network];
      if (!network) return { status: "failed", supplierRef: null, message: "KingFlexy doesn't sell airtime for this network.", request: null, response: null };
      path = "/airtime/purchase";
      request = { network, beneficiary_phone: order.phone, amount: order.amount, reference };
    }

    const supplierRef = `${product}:${reference}`;
    try {
      const r = await call(product, path, { method: "POST", body: JSON.stringify(request) });
      if (!r.ok) {
        return { status: "failed", supplierRef, message: `KingFlexy rejected the order: ${errorText(r)}`, request, response: r.body };
      }
      const status = STATUS[String(r.body?.data?.status)] ?? "processing";
      return { status, supplierRef, message: `KingFlexy accepted the order (${r.body?.data?.status ?? "pending"})`, request, response: r.body };
    } catch (e) {
      // No reply (e.g. a timeout) is ambiguous: KingFlexy may have taken the order. Keep it in
      // processing; the webhook or "Check status" settles it, and a retry checks it first.
      const why = e instanceof Error ? e.message : "request failed";
      return { status: "processing", supplierRef, message: `No reply from KingFlexy (${why}). Check status before retrying.`, request, response: null };
    }
  },

  async checkStatus(supplierRef) {
    const { status, raw } = await lookup(supplierRef);
    return { status: status ?? "failed", raw };
  },

  // MTN data only goes to numbers registered with the supplier. An unregistered number is
  // submitted for registration automatically, so the customer can try again later.
  // Fails open (outage, rate limit): the purchase re-checks the number anyway.
  async canDeliver(order) {
    if (order.type !== "data" || order.network !== "mtn") return { ok: true };
    const v = await verifyMtnNumber(order.phone);
    return v.status === "not_allowed" ? { ok: false, message: v.message } : { ok: true };
  },

  productCode(p) {
    return p.type === "data" && p.dataGb ? `${DATA_NETWORK[p.network]}:${p.dataGb}` : null;
  },

  async getPrices() {
    const r = await call("data", "/packages");
    if (!r.ok) throw new Error(errorText(r));
    const packages = (r.body?.data?.packages ?? []) as { network: string; volume_gb: number; price: number }[];
    return Object.fromEntries(packages.map((p) => [`${p.network}:${Number(p.volume_gb)}`, Number(p.price)]));
  },
};

export type NumberCheck = { status: "allowed" | "not_allowed" | "unknown"; message: string };

const NOT_ALLOWED_MSG =
  "This number can't receive MTN data bundles yet. It's being set up — please try again in a little while, or use another number.";

// Asks KingFlexy whether an MTN number can receive data bundles. Used both before
// checkout and by the customer-facing "Verify it can be served" button.
// Never throws: an outage or missing key comes back as "unknown".
export async function verifyMtnNumber(phone: string): Promise<NumberCheck> {
  if (!process.env.KINGFLEXY_API_KEY) return { status: "unknown", message: "Number check isn't available right now." };
  try {
    const r = await call("data", "/data/verify-number", {
      method: "POST",
      body: JSON.stringify({ network: "MTN", recipient: phone }),
      signal: AbortSignal.timeout(6_000),
    });
    const allowed = r.body?.data?.allowed;
    if (r.ok && allowed === true) return { status: "allowed", message: "This number can receive MTN data." };
    if (r.ok && allowed === false) return { status: "not_allowed", message: NOT_ALLOWED_MSG };
  } catch {
    // fall through
  }
  return { status: "unknown", message: "Couldn't check this number right now. You can still go ahead and buy." };
}
