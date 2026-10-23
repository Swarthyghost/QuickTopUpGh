"use client";

import { Eye, Plus, RefreshCw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { addProduct, applyMarkup, saveProducts, setProductActive, setProductStock, syncFromSupplier, type MarkupMode } from "@/app/admin/products/actions";
import { ghs, marginOf } from "@/lib/admin/format";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { cn } from "./ui/cn";
import { Dialog, DialogClose, DialogContent } from "./ui/dialog";
import { Input, Label, Select } from "./ui/field";
import { Switch } from "./ui/switch";

export type ProductRow = {
  id: string; type: "data" | "airtime"; network: string; name: string; size: string | null; validity: string;
  supplier_code: string | null; cost_price: number | null; selling_price: number; active: boolean; in_stock: boolean;
};

type Draft = { cost_price: string; selling_price: string; supplier_code: string; validity: string };

const toDraft = (p: ProductRow): Draft => ({
  cost_price: p.cost_price === null ? "" : String(Number(p.cost_price)),
  selling_price: String(Number(p.selling_price)),
  supplier_code: p.supplier_code ?? "",
  validity: p.validity,
});

const cell = "h-8 w-full rounded-md border border-border bg-card px-2 text-[13px] outline-none focus:border-primary disabled:border-transparent disabled:bg-transparent disabled:px-0";

// One network's bundles: editable for the owner, read-only for support.
export function ProductsTable({ title, network, kind, rows, canEdit, minMargin }: {
  title: string; network: string; kind: "data" | "airtime"; rows: ProductRow[]; canEdit: boolean; minMargin: number;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(rows.map((r) => [r.id, toDraft(r)])));
  const [pending, start] = useTransition();
  const dirty = rows.filter((r) => JSON.stringify(toDraft(r)) !== JSON.stringify(drafts[r.id]));
  const isAirtime = kind === "airtime";

  const set = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const discard = () => setDrafts(Object.fromEntries(rows.map((r) => [r.id, toDraft(r)])));

  // Warn before leaving the page with unsaved edits.
  const hasChanges = dirty.length > 0;
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  function save() {
    start(async () => {
      const res = await saveProducts(dirty.map((r) => ({ id: r.id, ...drafts[r.id], cost_price: drafts[r.id].cost_price || null })));
      if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.message);
    });
  }

  function toggle(id: string, active: boolean) {
    run(setProductActive(id, active));
  }

  function toggleStock(id: string, inStock: boolean) {
    run(setProductStock(id, inStock));
  }

  function run(action: Promise<{ ok: boolean; message: string }>) {
    start(async () => {
      const res = await action;
      if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.message);
    });
  }

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !isAirtime && <AddBundle network={network} title={title} />}
          {canEdit && !isAirtime && rows.length > 0 && <MarkupTool network={network} rows={rows} />}
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto pt-3">
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No bundles yet. {canEdit ? "Use “Add bundle” to add sizes and prices." : "The owner hasn't added any."} Customers see this network as “Coming soon”.
          </p>
        ) : (
        <table className="w-full min-w-[800px] text-[13px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3 font-semibold">{isAirtime ? "Product" : "Bundle"}</th>
              <th className="py-2 pr-3 font-semibold">Validity</th>
              <th className="py-2 pr-3 font-semibold">Supplier code</th>
              <th className="py-2 pr-3 font-semibold">{isAirtime ? "Cost per GH₵1" : "Cost"}</th>
              <th className="py-2 pr-3 font-semibold">{isAirtime ? "Price per GH₵1" : "Selling"}</th>
              <th className="py-2 pr-3 font-semibold">Margin</th>
              <th className="py-2 pr-3 font-semibold">In stock</th>
              <th className="py-2 font-semibold">Active</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = drafts[r.id];
              const m = marginOf(d.cost_price === "" ? null : Number(d.cost_price), Number(d.selling_price));
              const low = m !== null && m.pct < minMargin;
              const changed = dirty.includes(r);
              return (
                <tr key={r.id} className={cn("border-t border-border", low && "bg-danger/5", changed && "bg-primary/5")}>
                  <td className="py-2 pr-3 font-semibold whitespace-nowrap">{isAirtime ? r.name.replace(" (per GH₵1)", "") : r.size}</td>
                  <td className="py-2 pr-3"><input className={cell} disabled={!canEdit} value={d.validity} onChange={(e) => set(r.id, { validity: e.target.value })} aria-label={`${r.name} validity`} /></td>
                  <td className="py-2 pr-3"><input className={cell} disabled={!canEdit} value={d.supplier_code} placeholder={canEdit ? "—" : ""} onChange={(e) => set(r.id, { supplier_code: e.target.value })} aria-label={`${r.name} supplier code`} /></td>
                  <td className="py-2 pr-3"><input className={cell} disabled={!canEdit} inputMode="decimal" value={d.cost_price} placeholder="Not set" onChange={(e) => set(r.id, { cost_price: e.target.value })} aria-label={`${r.name} cost`} /></td>
                  <td className="py-2 pr-3"><input className={cell} disabled={!canEdit || isAirtime} inputMode="decimal" value={d.selling_price} onChange={(e) => set(r.id, { selling_price: e.target.value })} aria-label={`${r.name} selling price`} /></td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {m === null ? <span className="text-muted-foreground">—</span> : (
                      <span className={cn("font-semibold", low ? "text-danger" : "text-success")}>
                        {isAirtime ? `${m.pct.toFixed(1)}%` : <>{ghs(m.ghs)} · {m.pct.toFixed(1)}%</>}
                        {low && <Badge tone="red" className="ml-1.5">Below {minMargin}%</Badge>}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={r.in_stock} disabled={!canEdit || pending} onCheckedChange={(v) => toggleStock(r.id, v)} aria-label={`${r.name} in stock`} />
                      {!r.in_stock && <Badge tone="red">Out</Badge>}
                    </div>
                  </td>
                  <td className="py-2"><Switch checked={r.active} disabled={!canEdit || pending} onCheckedChange={(v) => toggle(r.id, v)} aria-label={`${r.name} active`} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        )}
      </CardContent>
      {canEdit && hasChanges && (
        // Sticks to the bottom of the screen while this table is in view, so Save is always reachable.
        <div className="sticky bottom-4 z-20 mx-3 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-card p-3 shadow-lg sm:mx-4 sm:mb-4">
          <div className="text-sm">
            <p className="font-semibold">{dirty.length} unsaved {dirty.length === 1 ? "change" : "changes"} · {title}</p>
            <p className="text-xs text-muted-foreground">Customers see the new prices once you save.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={discard} disabled={pending}>Discard</Button>
            <Button variant="primary" size="sm" onClick={save} disabled={pending}><Save />{pending ? "Saving…" : "Save changes"}</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// Owner: add a bundle (size, selling price, optional cost). New bundles start hidden.
function AddBundle({ network, title }: { network: string; title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState("");
  const [selling, setSelling] = useState("");
  const [cost, setCost] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await addProduct(network, size, selling, cost);
      if (res.ok) {
        toast.success(res.message);
        setSize(""); setSelling(""); setCost("");
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus />Add bundle</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Add bundle · ${title.replace(/ data$/, "")}`} description="New bundles start hidden. Switch them on in the table when you're ready to sell them.">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="nb-size">Size (GB)</Label>
              <Input id="nb-size" inputMode="decimal" placeholder="15" value={size} onChange={(e) => setSize(e.target.value)} autoFocus />
            </div>
            <div>
              <Label htmlFor="nb-sell">Selling (GH₵)</Label>
              <Input id="nb-sell" type="number" min="0" step="0.01" placeholder="0.00" value={selling} onChange={(e) => setSelling(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="nb-cost">Cost (optional)</Label>
              <Input id="nb-cost" type="number" min="0" step="0.01" placeholder="—" value={cost} onChange={(e) => setCost(e.target.value)} />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <DialogClose asChild><Button variant="ghost">Done</Button></DialogClose>
            <Button variant="primary" onClick={submit} disabled={pending || !size.trim() || !(Number(selling) > 0)}>{pending ? "Adding…" : "Add bundle"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const rule = (cost: number, mode: MarkupMode, value: number) =>
  Math.round((mode === "percent" ? cost * (1 + value / 100) : cost + value) * 100) / 100;

// Bulk markup with a preview of every price change before anything is saved.
function MarkupTool({ network, rows }: { network: string; rows: ProductRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<MarkupMode>("percent");
  const [value, setValue] = useState("10");
  const [pending, start] = useTransition();
  const v = Number(value);

  const preview = useMemo(() => rows.map((r) => ({
    r, next: r.cost_price === null ? null : rule(Number(r.cost_price), mode, v),
  })), [rows, mode, v]);
  const usable = preview.filter((p) => p.next !== null);

  function apply() {
    start(async () => {
      const res = await applyMarkup(network, mode, v);
      if (res.ok) { toast.success(res.message); setOpen(false); router.refresh(); } else toast.error(res.message);
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Eye />Markup rule</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Bulk markup" description="Sets each bundle's selling price from its cost price. Bundles without a cost price are skipped." className="max-w-lg">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mk-mode">Markup type</Label>
              <Select id="mk-mode" value={mode} onChange={(e) => setMode(e.target.value as MarkupMode)}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed amount (GH₵)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="mk-value">{mode === "percent" ? "Markup %" : "Markup GH₵"}</Label>
              <Input id="mk-value" type="number" min="0" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
          </div>
          <div className="mt-4 max-h-64 overflow-auto rounded-lg border border-border">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                <tr><th className="px-3 py-2">Bundle</th><th className="px-3 py-2">Cost</th><th className="px-3 py-2">Now</th><th className="px-3 py-2">New</th></tr>
              </thead>
              <tbody>
                {preview.map(({ r, next }) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="px-3 py-1.5 font-semibold">{r.size}</td>
                    <td className="px-3 py-1.5">{ghs(r.cost_price)}</td>
                    <td className="px-3 py-1.5">{ghs(r.selling_price)}</td>
                    <td className={cn("px-3 py-1.5 font-semibold", next === null ? "text-muted-foreground" : next > Number(r.selling_price) ? "text-warning" : "text-success")}>
                      {next === null ? "Skipped" : ghs(next)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{usable.length} of {rows.length} will change</span>
            <div className="flex gap-2">
              <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
              <Button variant="primary" onClick={apply} disabled={pending || !usable.length || !(v >= 0)}>{pending ? "Applying…" : "Apply markup"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SyncButton({ supported, supplierName }: { supported: boolean; supplierName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={!supported || pending}
      title={supported ? undefined : `${supplierName} doesn't provide prices yet`}
      onClick={() => start(async () => {
        const res = await syncFromSupplier();
        if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.message);
      })}
    >
      <RefreshCw className={cn(pending && "animate-spin")} />Sync from supplier
    </Button>
  );
}
