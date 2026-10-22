import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/admin/OrderBits";
import { Badge } from "@/components/admin/ui/badge";
import { Card } from "@/components/admin/ui/card";
import { cn } from "@/components/admin/ui/cn";
import { requireStaffPage } from "@/lib/admin/auth";
import { ghs, when } from "@/lib/admin/format";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Wallets — Admin" };

const PER_PAGE = 25;

type Row = {
  user_id: string; username: string; email: string; role: string; balance: number; total_spend: number;
  order_count: number; last_activity: string; total_count: number;
};

export default async function WalletsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireStaffPage();
  const { q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const admin = createAdminClient();

  const [{ data, error }, { data: liability }] = await Promise.all([
    admin.rpc("admin_wallet_users", { p_search: q.trim(), p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE }),
    admin.from("wallet_reconciliation").select("cached_balance"),
  ]);
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  const total = rows[0]?.total_count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const owed = (liability ?? []).reduce((n, r) => n + Number(r.cached_balance), 0);
  const href = (p: number) => `/admin/wallets?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Wallets</h1>
          <p className="text-sm text-muted-foreground">{total.toLocaleString()} {total === 1 ? "user" : "users"} · total held in wallets <strong className="text-foreground">{ghs(owed)}</strong></p>
        </div>
        <form action="/admin/wallets" className="flex w-full gap-2 sm:w-auto">
          <input name="q" defaultValue={q} placeholder="Search name or email" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary sm:w-64" />
          <button className="h-9 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Search</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState title="No users found" text={q ? "Try a different name or email." : undefined} /></Card>
      ) : (
        <>
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  {["User", "Email", "Balance", "Total spend", "Orders", "Last activity"].map((h) => <th key={h} className="whitespace-nowrap px-3 py-3 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.user_id} className="border-b border-border last:border-0 hover:bg-muted/50">
                    <td className="px-3 py-3">
                      <Link href={`/admin/wallets/${r.user_id}`} className="font-semibold hover:underline">{r.username}</Link>
                      {r.role !== "customer" && <Badge tone={r.role === "owner" ? "yellow" : "blue"} className="ml-2 capitalize">{r.role}</Badge>}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{r.email}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">{ghs(r.balance)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{ghs(r.total_spend)}</td>
                    <td className="px-3 py-3">{r.order_count}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{when(r.last_activity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="grid gap-3 md:hidden">
            {rows.map((r) => (
              <Link key={r.user_id} href={`/admin/wallets/${r.user_id}`} className="block rounded-card border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{r.username}</p>
                    <p className="truncate text-xs text-muted-foreground">{r.email}</p>
                  </div>
                  <p className="font-bold">{ghs(r.balance)}</p>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Spent {ghs(r.total_spend)} · {r.order_count} orders · {when(r.last_activity)}</p>
              </Link>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <div className="flex gap-2">
              <Link href={href(page - 1)} className={cn("flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 font-semibold", page <= 1 && "pointer-events-none opacity-40")}><ChevronLeft className="size-4" /> Prev</Link>
              <Link href={href(page + 1)} className={cn("flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 font-semibold", page >= pages && "pointer-events-none opacity-40")}>Next <ChevronRight className="size-4" /></Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
