"use client";

import { AlertTriangle, PlugZap, RefreshCw } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { ghs, when } from "@/lib/admin/format";
import type { SupplierBalance } from "@/lib/admin/supplier";
import { Sparkline } from "./Charts";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { cn } from "./ui/cn";

// Supplier balance with a low-balance warning, last-checked time and a refresh button.
export function SupplierCard({ initial, threshold }: { initial: SupplierBalance; threshold: number }) {
  const [data, setData] = useState(initial);
  const [pending, start] = useTransition();
  const low = data.ok && data.balance !== null && data.balance < threshold;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/supplier-balance", { cache: "no-store" });
        if (!res.ok) throw new Error(`Supplier balance request failed (${res.status}).`);
        const next: SupplierBalance = await res.json();
        if (active) setData(next);
      } catch (error) {
        console.error("Could not load supplier balance from API", error);
        if (active) toast.error("Couldn't load the supplier balance.");
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const refresh = () => {
    start(async () => {
      try {
        const res = await fetch("/api/admin/supplier-balance", { method: "POST", cache: "no-store" });
        if (!res.ok) {
          console.error("Supplier balance refresh failed", { status: res.status });
          return void toast.error(`Couldn't refresh the supplier balance (HTTP ${res.status}).`);
        }
        setData(await res.json());
        toast.success("Supplier balance refreshed.");
      } catch (error) {
        console.error("Could not refresh supplier balance", error);
        toast.error("Couldn't refresh the supplier balance.");
      }
    });
  };

  return (
    <Card className={cn("flex flex-col gap-2 p-4", low && "border-danger/60")}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground">Supplier balance</p>
        <Button variant="ghost" size="icon" className="size-7" onClick={refresh} disabled={pending} aria-label="Refresh supplier balance">
          <RefreshCw className={cn("size-3.5", pending && "animate-spin")} />
        </Button>
      </div>
      {data.ok && data.balance !== null ? (
        <>
          <p className={cn("text-2xl font-bold tracking-tight", low && "text-danger")}>{ghs(data.balance)}</p>
          {low && <Badge tone="red" className="self-start"><AlertTriangle className="size-3" /> Below {ghs(threshold)}</Badge>}
          {data.trend.length > 1 && <Sparkline values={data.trend.map((t) => t.balance)} color={low ? "var(--danger)" : "var(--info)"} />}
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-lg font-bold"><PlugZap className="size-5 text-muted-foreground" />{data.connected ? "Unavailable" : "Not connected"}</p>
          <p className="text-xs text-muted-foreground">{data.error ?? "Couldn't read the balance."}</p>
        </>
      )}
      <p className="mt-auto text-[11px] text-muted-foreground">{data.supplierName} · checked {when(data.checkedAt)}</p>
    </Card>
  );
}
