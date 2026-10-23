// Contract every wholesale supplier must implement. Add a new supplier by writing an
// adapter and registering it in lib/suppliers/index.ts.

export type SupplierOrder = {
  id: string;
  reference: string;
  type: "airtime" | "data";
  network: "mtn" | "at" | "telecel" | "at_bigtime";
  bundle: string | null;
  dataGb: number | null;
  amount: number;
  phone: string;
  supplierCode: string | null;
  /** supplier_ref from an earlier attempt, so a retry can check it before sending again. */
  previousRef: string | null;
};

export type DeliveryStatus = "delivered" | "processing" | "queued" | "failed";

export type PurchaseResult = {
  status: DeliveryStatus;
  supplierRef: string | null;
  message: string;
  request: unknown; // raw payload sent, kept on the order timeline
  response: unknown; // raw payload received
};

export type BalanceResult = { ok: true; balance: number } | { ok: false; error: string };

export interface SupplierAdapter {
  id: string;
  name: string;
  /** false = nothing to call (e.g. manual fulfilment). */
  connected: boolean;
  getBalance(): Promise<BalanceResult>;
  purchase(order: SupplierOrder): Promise<PurchaseResult>;
  checkStatus(supplierRef: string): Promise<{ status: DeliveryStatus; raw: unknown }>;
  /** Optional: the supplier's current cost per product, keyed by our supplier_code. */
  getPrices?(): Promise<Record<string, number>>;
  /**
   * Optional: checked before the customer pays. Return ok:false (with a customer-facing message
   * that never names the supplier) when this order can't be delivered right now.
   */
  canDeliver?(order: { type: SupplierOrder["type"]; network: SupplierOrder["network"]; phone: string }): Promise<{ ok: true } | { ok: false; message: string }>;
  /** Optional: the getPrices key for a product that has no supplier_code set. */
  productCode?(p: { type: SupplierOrder["type"]; network: SupplierOrder["network"]; dataGb: number | null }): string | null;
}
