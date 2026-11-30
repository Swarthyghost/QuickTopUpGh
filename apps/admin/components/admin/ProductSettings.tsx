"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveThresholds, setCategory, setItemStock, setNetworkEnabled } from "@/app/admin/products/actions";
import type { AdminSettings } from "@/lib/admin/settings";
import { OTHER_PRODUCTS, stockKey, type CategoryKey } from "@/lib/other-products";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input, Label } from "./ui/field";
import { Switch } from "./ui/switch";

// Airtime has no AT BigTime (it's a data-only product).
const NETS = [["mtn", "MTN", true], ["at", "AirtelTigo", true], ["telecel", "Telecel", true], ["at_bigtime", "AT BigTime", false]] as const;
const CATS = [["utilities", "Utilities"], ["results", "Result Checkers"], ["gift_cards", "Gift Cards"]] as const;

export function ProductSettings({ settings, isOwner }: { settings: AdminSettings; isOwner: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [minMargin, setMinMargin] = useState(String(settings.min_margin_pct));
  const [lowBal, setLowBal] = useState(String(settings.supplier_low_balance));

  const run = (p: Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const res = await p;
      if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.message);
    });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader><CardTitle>Networks</CardTitle><span className="text-xs text-muted-foreground">Outage switch</span></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-5 gap-y-3">
            <span />
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Data</span>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Airtime</span>
            {NETS.map(([k, label, hasAirtime]) => (
              <Fragment key={k}>
                <span className="text-sm font-medium">{label}</span>
                <Switch checked={settings.networks[k]} disabled={pending} onCheckedChange={(v) => run(setNetworkEnabled("data", k, v))} aria-label={`${label} data on or off`} />
                {hasAirtime
                  ? <Switch checked={settings.airtime_networks[k]} disabled={pending} onCheckedChange={(v) => run(setNetworkEnabled("airtime", k, v))} aria-label={`${label} airtime on or off`} />
                  : <span className="text-center text-xs text-muted-foreground">—</span>}
              </Fragment>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">When off, customers see “Temporarily unavailable” and can&apos;t order.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Categories</CardTitle><span className="text-xs text-muted-foreground">No redeploy needed</span></CardHeader>
        <CardContent className="space-y-3">
          {CATS.map(([k, label]) => {
            const live = settings.categories[k] === "live";
            return (
              <div key={k} className="flex items-center justify-between">
                <span className="text-sm font-medium">{label}</span>
                <div className="flex items-center gap-2">
                  <Badge tone={live ? "green" : "grey"}>{live ? "Live" : "Coming soon"}</Badge>
                  <Switch checked={live} disabled={!isOwner || pending} onCheckedChange={(v) => run(setCategory(k, v ? "live" : "coming_soon"))} aria-label={`${label} live`} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Thresholds</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="min-margin">Min margin (%)</Label>
              <Input id="min-margin" type="number" min="0" max="100" step="0.5" value={minMargin} disabled={!isOwner} onChange={(e) => setMinMargin(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="low-bal">Supplier low balance (GH₵)</Label>
              <Input id="low-bal" type="number" min="0" step="50" value={lowBal} disabled={!isOwner} onChange={(e) => setLowBal(e.target.value)} />
            </div>
          </div>
          {isOwner && (
            <Button className="mt-3 w-full" size="sm" disabled={pending} onClick={() => run(saveThresholds(Number(minMargin), Number(lowBal)))}>Save thresholds</Button>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader><CardTitle>Other products · In stock</CardTitle><span className="text-xs text-muted-foreground">Off shows “Out of stock” to customers</span></CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          {(Object.keys(OTHER_PRODUCTS) as CategoryKey[]).map((cat) => (
            <div key={cat} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{OTHER_PRODUCTS[cat].label}</p>
              {OTHER_PRODUCTS[cat].items.filter((i) => i.key).map((item) => {
                const inStock = settings.item_stock[stockKey(cat, item.key!)] !== false;
                return (
                  <div key={item.key} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{item.name}</span>
                    <div className="flex items-center gap-2">
                      {!inStock && <Badge tone="red">Out</Badge>}
                      <Switch checked={inStock} disabled={!isOwner || pending} onCheckedChange={(v) => run(setItemStock(cat, item.key!, v))} aria-label={`${item.name} in stock`} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
