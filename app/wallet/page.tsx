import { redirect } from "next/navigation";
import { Icon } from "@/components/Icons";
import { WalletTopUp } from "@/components/WalletTopUp";
import { cedi } from "@/lib/catalog";
import { paystackEnabled } from "@/lib/paystack";
import { createClient, getViewer } from "@/lib/supabase/server";

export const metadata = { title: "Wallet — QuickTopUpGh" };

type Tx = { kind: "credit" | "debit"; amount: number; status: string; description: string | null; reference: string; created_at: string };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" }).format(new Date(iso));

export default async function WalletPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/wallet");

  const supabase = await createClient();
  const { data } = await supabase
    .from("wallet_transactions")
    .select("kind, amount, status, description, reference, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  const txs = (data ?? []) as Tx[];
  const done = txs.filter((t) => t.status === "success");
  const sum = (kind: Tx["kind"]) => done.filter((t) => t.kind === kind).reduce((n, t) => n + Number(t.amount), 0);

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
                  <strong>{t.description ?? (t.kind === "credit" ? "Wallet top-up" : "Purchase")}</strong>
                  <span className="muted">{when(t.created_at)}</span>
                </div>
                <div className="tx-list__right">
                  <strong className={t.kind === "credit" ? "is-up" : "is-down"}>
                    {t.kind === "credit" ? "+" : "−"}{cedi(Number(t.amount))}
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
