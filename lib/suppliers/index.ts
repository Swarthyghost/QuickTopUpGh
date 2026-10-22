import "server-only";
import { manualSupplier } from "./manual";
import type { SupplierAdapter } from "./types";

const ADAPTERS: Record<string, SupplierAdapter> = {
  [manualSupplier.id]: manualSupplier,
};

// SUPPLIER picks the active adapter (defaults to manual until a real supplier is added).
export function getSupplier(id = process.env.SUPPLIER ?? "manual"): SupplierAdapter {
  return ADAPTERS[id] ?? manualSupplier;
}
