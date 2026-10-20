import { cedi, type Order } from "./catalog";

// TODO: hand the order to your payment provider (e.g. Paystack / Hubtel)
// and fulfil it from an API route once payment is verified server-side.
export function checkout(order: Order, toast: (msg: string) => void) {
  console.log("Order ready for payment:", order);
  toast(`Order for ${order.phone} — ${cedi(order.amount)} ready for payment.`);
}
