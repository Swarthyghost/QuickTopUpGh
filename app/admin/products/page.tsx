import { ProductSettings } from "@/components/admin/ProductSettings";
import { ProductsTable, SyncButton, type ProductRow } from "@/components/admin/ProductsTable";
import { Badge } from "@/components/admin/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { marginOf } from "@/lib/admin/format";
import { getSettings } from "@/lib/admin/settings";
import { getSupplier } from "@/lib/suppliers";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Products — Admin" };

const NETWORKS = [["mtn", "MTN data"], ["at", "AT iShare data"], ["telecel", "Telecel data"], ["at_bigtime", "AT BigTime data"]] as const;

// Remount a table when its saved data changes, so its edit drafts start fresh.
const version = (rows: ProductRow[]) =>
  rows.map((r) => [r.id, r.cost_price, r.selling_price, r.supplier_code, r.validity, r.active, r.in_stock].join(":")).join("|");

export default async function ProductsPage() {
  const staff = await requireStaffPage();
  const isOwner = staff.role === "owner";
  const [{ data }, settings] = await Promise.all([
    createAdminClient().from("products").select("id, type, network, name, size, validity, supplier_code, cost_price, selling_price, active, in_stock, sort").order("network").order("sort"),
    getSettings(),
  ]);
  const products = (data ?? []) as ProductRow[];
  const supplier = getSupplier();

  const noCost = products.filter((p) => p.cost_price === null).length;
  const lowMargin = products.filter((p) => {
    const m = marginOf(p.cost_price === null ? null : Number(p.cost_price), Number(p.selling_price));
    return m !== null && m.pct < settings.min_margin_pct;
  }).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products &amp; pricing</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{products.length} products</span>
            {noCost > 0 && <Badge tone="amber">{noCost} without cost price</Badge>}
            {lowMargin > 0 && <Badge tone="red">{lowMargin} below {settings.min_margin_pct}% margin</Badge>}
            {!isOwner && <Badge tone="blue">View only (owner edits pricing)</Badge>}
          </div>
        </div>
        {isOwner && <SyncButton supported={!!supplier.getPrices} supplierName={supplier.name} />}
      </div>

      <ProductSettings settings={settings} isOwner={isOwner} />

      {NETWORKS.map(([key, title]) => {
        const rows = products.filter((p) => p.network === key && p.type === "data");
        return <ProductsTable key={version(rows)} title={title} network={key} kind="data" rows={rows} canEdit={isOwner} minMargin={settings.min_margin_pct} />;
      })}
      {(() => {
        const rows = products.filter((p) => p.type === "airtime");
        return <ProductsTable key={version(rows)} title="Airtime" network="airtime" kind="airtime" rows={rows} canEdit={isOwner} minMargin={settings.min_margin_pct} />;
      })()}
    </div>
  );
}
