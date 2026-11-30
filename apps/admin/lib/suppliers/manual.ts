import type { SupplierAdapter } from "./types";

// No supplier API yet: orders queue for staff to fulfil by hand and mark delivered.
export const manualSupplier: SupplierAdapter = {
  id: "manual",
  name: "Manual fulfilment",
  connected: false,
  async getBalance() {
    return { ok: false, error: "No supplier connected (manual fulfilment)." };
  },
  async purchase(order) {
    const request = { network: order.network, type: order.type, bundle: order.bundle, amount: order.amount, phone: order.phone };
    return {
      status: "queued",
      supplierRef: null,
      message: "Queued for manual fulfilment",
      request,
      response: { queued: true, note: "Deliver manually, then mark the order as delivered." },
    };
  },
  async checkStatus() {
    return { status: "queued", raw: { manual: true } };
  },
};
