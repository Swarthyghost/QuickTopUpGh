// Verifies every wallet: cached balance == sum(credits) − sum(debits), and the last
// ledger row's balance_after matches. Exits 1 on any mismatch.
// Run: node --env-file=.env.local --experimental-strip-types scripts/check-ledger.mts
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

const headers = { apikey: key, Authorization: `Bearer ${key}` };
const get = async (path: string) => {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
};

type Profile = { id: string; username: string; balance: number };
type Entry = { user_id: string; type: "credit" | "debit"; amount: number; balance_after: number; created_at: string; id: string };

const profiles: Profile[] = await get("profiles?select=id,username,balance");
const ledger: Entry[] = await get("wallet_ledger?select=id,user_id,type,amount,balance_after,created_at&order=created_at.asc,id.asc&limit=1000000");

const cents = (n: number) => Math.round(Number(n) * 100);
let bad = 0;
for (const p of profiles) {
  const rows = ledger.filter((l) => l.user_id === p.id);
  const sum = rows.reduce((n, l) => n + (l.type === "credit" ? cents(l.amount) : -cents(l.amount)), 0);
  const last = rows.at(-1);
  const ok = sum === cents(p.balance) && (!last || cents(last.balance_after) === cents(p.balance));
  if (!ok) {
    bad++;
    console.error(`MISMATCH ${p.username}: balance ${p.balance}, credits−debits ${(sum / 100).toFixed(2)}, last balance_after ${last?.balance_after ?? "—"}`);
  }
}
console.log(`${profiles.length - bad}/${profiles.length} wallets reconcile (${ledger.length} ledger rows).`);
process.exit(bad ? 1 : 0);
