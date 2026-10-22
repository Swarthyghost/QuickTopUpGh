import { redirect } from "next/navigation";
import { Icon } from "@/components/Icons";
import { WalletTopUp } from "@/components/WalletTopUp";
import { cedi } from "@/lib/catalog";
import { paystackEnabled } from "@/lib/paystack";
import { createClient, getViewer } from "@/lib/supabase/server";

export const metadata = { title: "Wallet — QuickTopUpGh" };

type Tx = { type: "credit" | "debit"; amount: number; status: string; note: string | null; reference: string; created_at: string };

const SOURCE_LABEL: Record<string, string> = {
  paystack_topup: "Wallet top-up",
  purchase: "Purchase",
  refund: "Refund",
  admin_adjustment: "Adjustment",
};

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" }).format(new Date(iso));

export default async function WalletPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/wallet");

  const supabase = await createClient();
  const [{ data: ledger }, { data: pending }] = await Promise.all([
    supabase.from("wallet_ledger").select("type, amount, source, note, reference, created_at")
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("wallet_topups").select("amount, reference, created_at").eq("status", "pending")
      .order("created_at", { ascending: false }).limit(20),
  ]);
  const done: Tx[] = (ledger ?? []).map((l) => ({
    type: l.type, amount: l.amount, status: "success", reference: l.reference, created_at: l.created_at,
    note: l.source === "admin_adjustment" ? l.note : SOURCE_LABEL[l.source] ?? l.note,
  }));
  const waiting: Tx[] = (pending ?? []).map((p) => ({
    type: "credit", amount: p.amount, status: "pending", note: "Wallet top-up", reference: p.reference, created_at: p.created_at,
  }));
  const txs = [...waiting, ...done].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const sum = (type: Tx["type"]) => done.filter((t) => t.type === type).reduce((n, t) => n + Number(t.amount), 0);

  return (
    <main className="page container page--narrow">
      <section className="card wallet-balance">
        <div>
          <p className="muted">Wallet Balance</p>
          <p className="wallet-balance__amount">{cedi(viewer.balance)}</p>
          <p className="muted">Available now</p>
        </div>
        <span className="status-dot">Active</span>
      </section>

      <div className="stat-pair">
        <div className="card stat-mini">
          <p><Icon name="arrow" size={18} className="is-up" /> Total Credited</p>
          <strong>{cedi(sum("credit"))}</strong>
          <span className="muted">Lifetime</span>
        </div>
        <div className="card stat-mini">
          <p><Icon name="arrow" size={18} className="is-down" /> Total Spent</p>
          <strong>{cedi(sum("debit"))}</strong>
          <span className="muted">Lifetime</span>
        </div>
      </div>

      <WalletTopUp paymentsOn={paystackEnabled()} />

      <section className="card">
        <h2 className="block-title">Recent transactions</h2>
        {txs.length === 0 ? (
          <p className="muted empty">No transactions yet.</p>
        ) : (
          <ul className="tx-list">
            {txs.slice(0, 20).map((t) => (
              <li key={t.reference}>
                <div>
                  <strong>{t.note ?? (t.type === "credit" ? "Wallet top-up" : "Purchase")}</strong>
                  <span className="muted">{when(t.created_at)}</span>
                </div>
                <div className="tx-list__right">
                  <strong className={t.type === "credit" ? "is-up" : "is-down"}>
                    {t.type === "credit" ? "+" : "−"}{cedi(Number(t.amount))}
                  </strong>
                  <span className={`badge badge--${t.status}`}>{t.status}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
