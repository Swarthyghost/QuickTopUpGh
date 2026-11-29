import { ArrowLeft, CircleCheck, CircleX, Clock, CreditCard, PackageCheck, RotateCcw, Send, StickyNote, Undo2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderAction } from "@/components/admin/OrderActions";
import { DeliveryPill, PaymentPill } from "@/components/admin/OrderBits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { requireStaffPage } from "@/lib/admin/auth";
import { NETWORK_LABEL, ghs, profit, when, type OrderStatus } from "@/lib/admin/format";
import { createAdminClient } from "@/lib/supabase/admin";

// Leaves time for the post-dispatch status follow-up (lib/fulfil.ts followUpOrder).
export const maxDuration = 60;

export const metadata = { title: "Order — Admin" };

const EVENT_ICON: Record<string, typeof Clock> = {
  created: Clock, payment_received: CreditCard, sent_to_supplier: Send, supplier_response: PackageCheck,
  delivered: CircleCheck, failed: CircleX, retry: RotateCcw, refunded: Undo2, refund_failed: CircleX, note: StickyNote,
};
const EVENT_LABEL: Record<string, string> = {
  created: "Order created", payment_received: "Payment received", sent_to_supplier: "Sent to supplier",
  supplier_response: "Supplier response", delivered: "Delivered", failed: "Failed", retry: "Retry requested",
  refunded: "Refunded", refund_failed: "Refund failed", note: "Note",
};
const EVENT_COLOUR: Record<string, string> = {
  delivered: "text-success bg-success/15", payment_received: "text-success bg-success/15",
  failed: "text-danger bg-danger/15", refund_failed: "text-danger bg-danger/15", refunded: "text-muted-foreground bg-muted",
};

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffPage();
  const { id } = await params;
  const admin = createAdminClient();

  const { data: order } = await admin.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) notFound();

  const [{ data: events }, customer, { data: product }] = await Promise.all([
    admin.from("order_events").select("*").eq("order_id", id).order("created_at"),
    order.user_id
      ? Promise.all([
          admin.from("profiles").select("username, balance").eq("id", order.user_id).single(),
          admin.auth.admin.getUserById(order.user_id),
        ]).then(([p, u]) => ({ username: p.data?.username, balance: p.data?.balance, email: u.data.user?.email }))
      : null,
    order.product_id ? admin.from("products").select("name, supplier_code").eq("id", order.product_id).single() : { data: null },
  ]);

  const p = profit(order);
  const status = order.status as OrderStatus;
  const canRetry = order.paid && status !== "completed" && !order.refund_status;
  const canRefund = order.paid && !order.refund_status;
  const isOwner = staff.role === "owner";

  const rows: [string, React.ReactNode][] = [
    ["Order ID", <span key="id" className="font-mono text-xs">{order.id}</span>],
    ["Date", when(order.created_at)],
    ["Product", order.type === "data" ? `${NETWORK_LABEL[order.network]} ${order.bundle} data` : `${NETWORK_LABEL[order.network]} airtime`],
    ["Recipient", <span key="ph" className="font-mono">{order.phone}</span>],
    ["Amount", ghs(order.amount)],
    ["Cost", ghs(order.cost_price)],
    ["Profit", ghs(p)],
    ["Payment", `${order.payment_method === "wallet" ? "Wallet" : "Paystack"}`],
    ["Our / Paystack reference", <span key="ref" className="font-mono text-xs">{order.reference}</span>],
    ["Supplier", `${order.supplier}${product?.supplier_code ? ` · code ${product.supplier_code}` : ""}`],
    ["Supplier reference", order.supplier_ref ? <span key="sr" className="font-mono text-xs">{order.supplier_ref}</span> : "—"],
  ];

  return (
    <div className="space-y-5">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{ghs(order.amount)} · {NETWORK_LABEL[order.network]} {order.type === "data" ? order.bundle : "airtime"}</h1>
          <div className="mt-2 flex flex-wrap gap-2"><PaymentPill order={order} /><DeliveryPill order={order} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canRetry && order.supplier_ref && <OrderAction kind="check" orderId={order.id} />}
          {canRetry && <OrderAction kind="retry" orderId={order.id} />}
          {canRefund && order.user_id && status !== "completed" && <OrderAction kind="wallet" orderId={order.id} />}
          {isOwner && canRefund && order.payment_method === "paystack" && <OrderAction kind="paystack" orderId={order.id} />}
          {isOwner && canRetry && <OrderAction kind="delivered" orderId={order.id} />}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
          <CardContent>
            {!events?.length ? (
              <p className="text-sm text-muted-foreground">No events recorded yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l border-border pl-6">
                {events.map((e) => {
                  const Icon = EVENT_ICON[e.type] ?? Clock;
                  return (
                    <li key={e.id} className="relative">
                      <span className={`absolute -left-[37px] grid size-7 place-items-center rounded-full ${EVENT_COLOUR[e.type] ?? "bg-muted text-foreground"}`}>
                        <Icon className="size-3.5" />
                      </span>
                      <p className="text-sm font-semibold">{EVENT_LABEL[e.type] ?? e.type}</p>
                      <p className="text-xs text-muted-foreground">{when(e.created_at)}</p>
                      {e.message && <p className="mt-1 text-sm">{e.message}</p>}
                      {e.data && (
                        <details className="mt-2 rounded-lg border border-border bg-muted/50">
                          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-muted-foreground">Raw data</summary>
                          <pre className="max-h-72 overflow-auto px-3 pb-3 text-[11px] leading-relaxed">{JSON.stringify(e.data, null, 2)}</pre>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right break-all">{v}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="text-sm">
              {customer ? (
                <div className="space-y-1">
                  <Link href={`/admin/wallets/${order.user_id}`} className="font-semibold hover:underline">{customer.username}</Link>
                  <p className="text-muted-foreground">{customer.email}</p>
                  <p>Wallet: <strong>{ghs(customer.balance)}</strong></p>
                </div>
              ) : (
                <p className="text-muted-foreground">Guest checkout (no account).</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
