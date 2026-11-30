import "server-only";
import { kingflexySupplier } from "./kingflexy";
import { manualSupplier } from "./manual";
import type { SupplierAdapter } from "./types";

const ADAPTERS: Record<string, SupplierAdapter> = {
  [manualSupplier.id]: manualSupplier,
  [kingflexySupplier.id]: kingflexySupplier,
};

// SUPPLIER picks the active adapter (defaults to manual until a real supplier is added).
// Tolerates stray spaces, quotes and capitals from pasting into the hosting dashboard.
export function getSupplier(id = process.env.SUPPLIER ?? "manual"): SupplierAdapter {
  const key = id.trim().replace(/^["']|["']$/g, "").toLowerCase();
  const adapter = ADAPTERS[key];
  if (!adapter) console.warn(`Unknown SUPPLIER "${id}"; orders go to manual fulfilment.`);
  return adapter ?? manualSupplier;
}
