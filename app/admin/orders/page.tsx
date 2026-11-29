import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DeliveryPill, EmptyState, PaymentPill } from "@/components/admin/OrderBits";
import { Card } from "@/components/admin/ui/card";
import { cn } from "@/components/admin/ui/cn";
import { requireStaffPage } from "@/lib/admin/auth";
import { reconcileOpenOrders } from "@/lib/fulfil";
import { NETWORK_LABEL, STATUS_LABEL, ghs, profit, when } from "@/lib/admin/format";
import { PAGE_SIZE, listOrders, type OrderFilters } from "@/lib/admin/orders";

export const metadata = { title: "Orders — Admin" };

type SP = Promise<Record<string, string | undefined>>;

const product = (o: { type: string; bundle: string | null }) => (o.type === "data" ? `${o.bundle} data` : "Airtime");

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  await requireStaffPage();
  await reconcileOpenOrders();
  const sp = await searchParams;
  const filters: OrderFilters = {
    q: sp.q, status: sp.status, network: sp.network, type: sp.type, from: sp.from, to: sp.to, tab: sp.tab,
    page: Number(sp.page) || 1,
  };
  const { orders, total, page } = await listOrders(filters);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v !== undefined && v !== "") p.set(k, String(v));
    return `/admin/orders?${p}`;
  };
  const tab = sp.tab === "attention" ? "attention" : "all";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
          <p className="text-sm text-muted-foreground">{total.toLocaleString()} {total === 1 ? "order" : "orders"}</p>
        </div>
        <div className="flex rounded-lg border border-border bg-card p-1 text-sm font-semibold">
          {[["all", "All orders"], ["attention", "Needs attention"]].map(([key, label]) => (
            <Link
              key={key}
              href={href({ tab: key === "all" ? undefined : key, page: undefined })}
              className={cn("rounded-md px-3 py-1.5 text-muted-foreground", tab === key && "bg-muted text-foreground")}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {/* Filters: a plain GET form so they live in the URL and work without JS. */}
      <Card className="p-3">
        <form className="grid grid-cols-2 gap-2 md:grid-cols-6" action="/admin/orders">
          {tab === "attention" && <input type="hidden" name="tab" value="attention" />}
          <input name="q" defaultValue={sp.q} placeholder="Phone, order ID, reference…" className="col-span-2 h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary" />
          <select name="status" defaultValue={sp.status ?? ""} className="h-9 rounded-lg border border-border bg-card px-2 text-sm" aria-label="Status">
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="network" defaultValue={sp.network ?? ""} className="h-9 rounded-lg border border-border bg-card px-2 text-sm" aria-label="Network">
            <option value="">All networks</option>
            {Object.entries(NETWORK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select name="type" defaultValue={sp.type ?? ""} className="h-9 rounded-lg border border-border bg-card px-2 text-sm" aria-label="Product type">
            <option value="">Data &amp; airtime</option>
            <option value="data">Data</option>
            <option value="airtime">Airtime</option>
          </select>
          <div className="col-span-2 flex gap-2 md:col-span-1">
            <input type="date" name="from" defaultValue={sp.from} aria-label="From date" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 text-sm" />
            <input type="date" name="to" defaultValue={sp.to} aria-label="To date" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 text-sm" />
          </div>
          <div className="col-span-2 flex gap-2 md:col-span-6 md:justify-end">
            <Link href={tab === "attention" ? "/admin/orders?tab=attention" : "/admin/orders"} className="flex h-9 flex-1 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold md:flex-none">Clear</Link>
            <button className="h-9 flex-1 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground md:flex-none">Apply filters</button>
          </div>
        </form>
      </Card>

      {orders.length === 0 ? (
        <Card>
          <EmptyState
            title={tab === "attention" ? "Nothing needs attention" : "No orders found"}
            text={tab === "attention" ? "Failed orders and paid orders stuck for over 5 minutes show up here." : "Try a different search or clear the filters."}
          />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto lg:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  {["Date", "Customer", "Recipient", "Network", "Product", "Amount", "Cost", "Profit", "Payment", "Delivery"].map((h) => (
                    <th key={h} className="whitespace-nowrap px-2.5 py-3 font-semibold">{h}</th>
                  ))}
                  <th className="hidden whitespace-nowrap px-2.5 py-3 font-semibold 2xl:table-cell">References</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const p = profit(o);
                  return (
                    <tr key={o.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                      <td className="whitespace-nowrap px-2.5 py-3"><Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">{when(o.created_at)}</Link></td>
                      <td className="px-2.5 py-3">{o.username ?? <span className="text-muted-foreground">Guest</span>}</td>
                      <td className="whitespace-nowrap px-2.5 py-3 font-mono text-xs">{o.phone}</td>
                      <td className="px-2.5 py-3">{NETWORK_LABEL[o.network]}</td>
                      <td className="whitespace-nowrap px-2.5 py-3">{product(o)}</td>
                      <td className="whitespace-nowrap px-2.5 py-3 font-semibold">{ghs(o.amount)}</td>
                      <td className="whitespace-nowrap px-2.5 py-3 text-muted-foreground">{ghs(o.cost_price)}</td>
                      <td className={cn("whitespace-nowrap px-2.5 py-3", p === null ? "text-muted-foreground" : p >= 0 ? "text-success" : "text-danger")}>{ghs(p)}</td>
                      <td className="px-2.5 py-3"><PaymentPill order={o} /></td>
                      <td className="px-2.5 py-3"><DeliveryPill order={o} /></td>
                      <td className="hidden px-2.5 py-3 font-mono text-[11px] leading-tight text-muted-foreground 2xl:table-cell">
                        <Link href={`/admin/orders/${o.id}`} className="hover:text-foreground">{o.reference}</Link>
                        {o.supplier_ref && <div>{o.supplier_ref}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Phone cards */}
          <div className="grid gap-3 lg:hidden">
            {orders.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`} className="block rounded-card border border-border bg-card p-4 active:bg-muted">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{NETWORK_LABEL[o.network]} · {product(o)}</p>
                    <p className="text-xs text-muted-foreground">{when(o.created_at)} · {o.username ?? "Guest"}</p>
                  </div>
                  <p className="font-bold">{ghs(o.amount)}</p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <PaymentPill order={o} />
                  <DeliveryPill order={o} />
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{o.phone}</span>
                </div>
                <p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">{o.reference}</p>
              </Link>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <div className="flex gap-2">
              <Link aria-disabled={page <= 1} href={href({ page: page - 1 })} className={cn("flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 font-semibold", page <= 1 && "pointer-events-none opacity-40")}>
                <ChevronLeft className="size-4" /> Prev
              </Link>
              <Link aria-disabled={page >= pages} href={href({ page: page + 1 })} className={cn("flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 font-semibold", page >= pages && "pointer-events-none opacity-40")}>
                Next <ChevronRight className="size-4" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
