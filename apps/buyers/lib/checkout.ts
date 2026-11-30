import type { OrderRequest } from "./catalog";
import { apiUrl } from "./api-url";

export type PayMethod = "wallet" | "paystack";

export type CheckoutResult = { ok: true; redirecting: boolean } | { ok: false; error: string };

// Sends the order to the server. Paystack orders redirect to the payment page;
// wallet orders are paid immediately.
export async function placeOrder(order: OrderRequest, method: PayMethod): Promise<CheckoutResult> {
  try {
    const res = await fetch(apiUrl("/api/orders"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order, method }),
    });
    const json = await res.json();
    if (!res.ok) return { ok: false, error: json.error ?? "Something went wrong." };
    if (json.url) {
      window.location.href = json.url;
      return { ok: true, redirecting: true };
    }
    return { ok: true, redirecting: false };
  } catch {
    return { ok: false, error: "Network error. Check your connection and try again." };
  }
}
