import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeliveryPill, EmptyState, PaymentPill } from "@/components/admin/OrderBits";
import { WalletAdjust } from "@/components/admin/WalletAdjust";
import { Badge } from "@/components/admin/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { cn } from "@/components/admin/ui/cn";
import { requireStaffPage } from "@/lib/admin/auth";
import { NETWORK_LABEL, ghs, when } from "@/lib/admin/format";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Wallet — Admin" };

const SOURCE_LABEL: Record<string, string> = {
  paystack_topup: "Paystack top-up", purchase: "Purchase", refund: "Refund", admin_adjustment: "Admin adjustment",
};

export default async function WalletDetail({ params }: { params: Promise<{ userId: string }> }) {
  const staff = await requireStaffPage();
  const { userId } = await params;
  const admin = createAdminClient();

  const { data: profile } = await admin.from("profiles").select("username, role, balance, created_at").eq("id", userId).maybeSingle();
  if (!profile) notFound();

  const [{ data: authUser }, { data: ledger }, { data: orders }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("wallet_ledger").select("id, type, amount, source, reference, balance_after, note, created_at, created_by").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
    admin.from("orders").select("id, created_at, network, type, bundle, amount, paid, status, refund_status").eq("user_id", userId).order("created_at", { ascending: false }).limit(50),
  ]);
  const credits = (ledger ?? []).filter((l) => l.type === "credit").reduce((n, l) => n + Number(l.amount), 0);
  const debits = (ledger ?? []).filter((l) => l.type === "debit").reduce((n, l) => n + Number(l.amount), 0);
  const reconciled = Math.abs(credits - debits - Number(profile.balance)) < 0.005;

  return (
    <div className="space-y-5">
      <Link href="/admin/wallets" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Wallets</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            {profile.username}
            {profile.role !== "customer" && <Badge tone={profile.role === "owner" ? "yellow" : "blue"} className="capitalize">{profile.role}</Badge>}
          </h1>
          <p className="text-sm text-muted-foreground">{authUser.user?.email} · joined {when(profile.created_at)}</p>
        </div>
        {staff.role === "owner" && (
          <div className="flex gap-2">
            <WalletAdjust userId={userId} username={profile.username} type="credit" />
            <WalletAdjust userId={userId} username={profile.username} type="debit" />
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[["Balance", ghs(profile.balance)], ["Total credits", ghs(credits)], ["Total debits", ghs(debits)]].map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">{k}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{v}</p>
          </Card>
        ))}
      </div>
      <p className={cn("text-xs", reconciled ? "text-success" : "text-danger")}>
        {reconciled ? "✓ Balance matches the ledger (credits − debits)." : "⚠ Balance does not match the ledger. Run scripts/check-ledger.mts."}
      </p>

      <Card>
        <CardHeader><CardTitle>Ledger</CardTitle><span className="text-xs text-muted-foreground">Append-only</span></CardHeader>
        <CardContent className="p-0 sm:p-0">
          {!ledger?.length ? <EmptyState title="No wallet activity yet" /> : (
            <ul className="divide-y divide-border">
              {ledger.map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{SOURCE_LABEL[l.source] ?? l.source}</p>
                    <p className="text-xs text-muted-foreground">{when(l.created_at)}{l.note && l.source !== "purchase" ? ` · ${l.note}` : ""}</p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">{l.reference}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-sm font-bold", l.type === "credit" ? "text-success" : "text-danger")}>{l.type === "credit" ? "+" : "−"}{ghs(l.amount)}</p>
                    <p className="text-xs text-muted-foreground">Balance {ghs(l.balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Orders</CardTitle></CardHeader>
        <CardContent className="p-0 sm:p-0">
          {!orders?.length ? <EmptyState title="No orders yet" /> : (
            <ul className="divide-y divide-border">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50 sm:px-5">
                    <div>
                      <p className="text-sm font-semibold">{NETWORK_LABEL[o.network]} · {o.type === "data" ? `${o.bundle} data` : "Airtime"}</p>
                      <p className="text-xs text-muted-foreground">{when(o.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2"><PaymentPill order={o} /><DeliveryPill order={o} /><span className="text-sm font-bold">{ghs(o.amount)}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
