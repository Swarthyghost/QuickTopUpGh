import "server-only";

const API = "https://api.paystack.co";
const key = () => process.env.PAYSTACK_SECRET_KEY ?? "";

export const paystackEnabled = () => key().length > 0;

export const PAYMENTS_OFF_MSG = "Mobile money payments are coming soon.";

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const newReference = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`.toUpperCase();

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || !json.status) throw new Error(json.message ?? "Paystack request failed");
  return json.data as T;
}

// Starts a mobile-money checkout and returns the Paystack page to send the customer to.
export async function initializePayment(opts: { email: string; amount: number; reference: string; metadata?: object }) {
  const data = await call<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: opts.email,
      amount: Math.round(opts.amount * 100), // pesewas
      currency: "GHS",
      reference: opts.reference,
      channels: ["mobile_money", "card"],
      callback_url: `${siteUrl()}/payment/callback`,
      metadata: opts.metadata,
    }),
  });
  return data.authorization_url;
}

export async function verifyPayment(reference: string) {
  return call<{ status: string; amount: number; currency: string }>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

export async function isValidSignature(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const { createHmac, timingSafeEqual } = await import("node:crypto");
  const expected = createHmac("sha512", key()).update(rawBody).digest("hex");
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

// Full refund of a Paystack transaction (by our reference).
export async function refundPayment(reference: string) {
  return call<{ status: string; id: number; amount: number }>("/refund", {
    method: "POST",
    body: JSON.stringify({ transaction: reference }),
  });
}
