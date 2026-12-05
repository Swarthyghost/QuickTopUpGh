"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { NETWORKS, cedi, type NetworkKey } from "@/lib/catalog";
import { Icon } from "./Icons";

type CustomerOrder = {
  id: string;
  type: "airtime" | "data";
  network: NetworkKey;
  bundle: string | null;
  amount: number;
  phone: string;
  status: "pending" | "queued" | "processing" | "completed" | "failed" | "refunded" | "blacklisted";
  created_at: string;
};

const orderName = (order: CustomerOrder) => {
  const network = NETWORKS[order.network]?.name ?? order.network;
  return order.type === "data" ? `${network} ${order.bundle ?? ""} Data` : `${network} Airtime`;
};

const statusLabel = (status: CustomerOrder["status"]) => status === "completed" ? "delivered" : status;

export function NotificationBell({ userId }: { userId: string }) {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const readIdsRef = useRef(new Set<string>());

  useEffect(() => {
    const key = `quicktopup-customer-notifications:${userId}`;
    const saved = localStorage.getItem(key);
    let read = new Set(saved?.split(",").filter(Boolean) ?? []);
    readIdsRef.current = read;
    let firstLoad = true;
    let active = true;
    let loading = false;
    const supabase = createClient();

    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const { data, error: queryError } = await supabase
          .from("orders")
          .select("id, type, network, bundle, amount, phone, status, created_at")
          .eq("user_id", userId)
          .eq("paid", true)
          .order("created_at", { ascending: false })
          .limit(25);
        if (queryError) throw queryError;
        if (!active) return;
        const latest = (data ?? []) as CustomerOrder[];
        if (firstLoad && saved === null) {
          read = new Set(latest.map((order) => order.id));
          readIdsRef.current = read;
          localStorage.setItem(key, [...read].join(","));
        }
        firstLoad = false;
        setReadIds(new Set(readIdsRef.current));
        setOrders(latest);
        setError("");
      } catch (cause) {
        console.error("Could not refresh customer notifications", cause);
        if (active) setError("Could not load notifications. Please try again.");
      } finally {
        loading = false;
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [userId]);

  const unread = orders.filter((order) => !readIds.has(order.id)).length;

  function toggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && orders.length) {
      const nextRead = new Set([...readIdsRef.current, ...orders.map((order) => order.id)]);
      readIdsRef.current = nextRead;
      setReadIds(nextRead);
      localStorage.setItem(`quicktopup-customer-notifications:${userId}`, [...nextRead].slice(-100).join(","));
    }
  }

  return (
    <div className="notification-menu">
      <button
        type="button"
        className="icon-btn notification-menu__button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="bell" size={20} />
        {unread > 0 && <span className="notification-menu__count">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <section className="notification-menu__panel" aria-label="Order notifications">
          <div className="notification-menu__heading">
            <strong>Order updates</strong>
            <Link href="/profile" onClick={() => setOpen(false)}>My orders</Link>
          </div>
          {error ? (
            <p className="notification-menu__empty" role="status">{error}</p>
          ) : orders.length ? (
            <ul className="notification-menu__list">
              {orders.slice(0, 20).map((order) => (
                <li key={order.id}>
                  <Link href="/profile" onClick={() => setOpen(false)} className="notification-menu__item">
                    <span className="notification-menu__item-heading">
                      <strong>{orderName(order)}</strong>
                      {!readIds.has(order.id) && <span className="notification-menu__dot" aria-label="Unread" />}
                    </span>
                    <span>{order.phone} · {cedi(Number(order.amount))}</span>
                    <span className="notification-menu__status">Status: {statusLabel(order.status)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notification-menu__empty">No orders yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
