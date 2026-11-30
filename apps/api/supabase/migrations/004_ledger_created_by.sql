-- 004 — Keep who-created-it on ledger rows as a plain id (no foreign key).
-- With a foreign key, deleting a staff account tried to null created_by on the
-- append-only ledger and was refused, so staff who had adjusted wallets couldn't be removed.

begin;
alter table public.wallet_ledger drop constraint if exists wallet_ledger_created_by_fkey;
commit;
