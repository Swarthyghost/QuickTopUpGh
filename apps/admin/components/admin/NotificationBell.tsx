"use client";

import { Bell, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";

type PurchaseNotification = {
  id: number;
  order_id: string;
  created_at: string;
  message: string | null;
  order: {
    id: string;
    phone: string;
    network: string;
    type: "airtime" | "data";
    bundle: string | null;
    amount: number;
    reference: string;
    payment_method: "wallet" | "paystack";
  };
};

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" }).format(new Date(iso));

const productName = (order: PurchaseNotification["order"]) =>
  order.type === "data" ? `${order.bundle ?? "Data"} ${order.network} data` : `${order.network} airtime`;

export function NotificationBell({ staffId }: { staffId: string }) {
  const [notifications, setNotifications] = useState<PurchaseNotification[]>([]);
  const [readThrough, setReadThrough] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "airtime" | "data">("all");
  const cursor = useRef<number | null>(null);
  const readThroughRef = useRef(0);

  useEffect(() => {
    const key = `quicktopup-admin-notifications:${staffId}`;
    const storedValue = localStorage.getItem(key);
    const stored = storedValue === null ? null : Number(storedValue);
    if (stored !== null && Number.isSafeInteger(stored) && stored >= 0) {
      cursor.current = stored;
      readThroughRef.current = stored;
    }

    let active = true;
    let loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const query = cursor.current === null ? "" : `?after=${cursor.current}`;
        const response = await fetch(`/api/notifications${query}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Notification request failed (${response.status}).`);
        const result = await response.json() as { notifications: PurchaseNotification[] };
        if (!active) return;
        if (!Array.isArray(result.notifications)) throw new Error("Invalid notification response.");
        setReadThrough(readThroughRef.current);
        if (result.notifications.length) {
          const newestId = Math.max(...result.notifications.map((item) => item.id));
          cursor.current = Math.max(cursor.current ?? 0, newestId);
          setNotifications((current) => {
            const byId = new Map(current.map((item) => [item.id, item]));
            for (const item of result.notifications) byId.set(item.id, item);
            return [...byId.values()].sort((a, b) => b.id - a.id).slice(0, 50);
          });
        }
        setError("");
      } catch (cause) {
        console.error("Could not refresh admin notifications", cause);
        if (active) setError("Could not load notifications. Please try again.");
      } finally {
        loading = false;
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [staffId]);

  const unread = notifications.filter((item) => item.id > readThrough).length;
  const normalizedSearch = search.trim().toLowerCase();
  const filteredNotifications = notifications.filter((item) => {
    if (typeFilter !== "all" && item.order.type !== typeFilter) return false;
    if (!normalizedSearch) return true;

    return [
      item.order.phone,
      item.order.network,
      item.order.type,
      item.order.bundle,
      item.order.reference,
      item.order.id,
      item.order.payment_method,
      item.order.amount,
    ].some((value) => String(value ?? "").toLowerCase().includes(normalizedSearch));
  });

  function toggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && notifications.length) {
      const newestId = Math.max(...notifications.map((item) => item.id));
      readThroughRef.current = newestId;
      setReadThrough(newestId);
      localStorage.setItem(`quicktopup-admin-notifications:${staffId}`, String(newestId));
    }
  }

  return (
    <div className="static">
      <Button
        variant="ghost"
        size="icon"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls={open ? "purchase-notifications" : undefined}
        onClick={toggle}
        className="relative"
      >
        <Bell />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">{unread > 99 ? "99+" : unread}</span>}
      </Button>
      {open && (
        <section id="purchase-notifications" className="absolute right-4 top-full z-50 mt-2 flex max-h-[calc(100dvh-5rem)] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl sm:right-6" aria-label="Purchase notifications">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold">Purchase notifications</h2>
            <div className="flex items-center gap-2">
              <Link href="/admin/orders" onClick={() => setOpen(false)} className="text-xs font-semibold text-primary hover:underline">All orders</Link>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Close notifications" onClick={() => setOpen(false)}>
                <X />
              </Button>
            </div>
          </div>
          <div className="space-y-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search phone, product, reference…"
                aria-label="Search purchase notifications"
                className="pl-9"
              />
            </div>
            <Select
              value={typeFilter}
              onChange={(event) => {
                const value = event.target.value;
                setTypeFilter(value === "airtime" || value === "data" ? value : "all");
              }}
              aria-label="Filter notifications by product type"
            >
              <option value="all">All products</option>
              <option value="data">Data</option>
              <option value="airtime">Airtime</option>
            </Select>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {error ? (
              <p role="status" className="px-4 py-5 text-sm text-danger">{error}</p>
            ) : filteredNotifications.length ? (
              filteredNotifications.slice(0, 20).map((item) => (
                <Link
                  key={item.id}
                  href={`/admin/orders/${item.order_id}`}
                  onClick={() => setOpen(false)}
                  className="block border-b border-border px-4 py-3 last:border-0 hover:bg-muted"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">Paid order · {item.order.network}</span>
                    {item.id > readThrough && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">{productName(item.order)} · GH₵ {Number(item.order.amount).toFixed(2)}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{item.order.phone} · {formatTime(item.created_at)}</span>
                </Link>
              ))
            ) : notifications.length ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">No notifications match these filters.</p>
            ) : (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">No purchases yet.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
