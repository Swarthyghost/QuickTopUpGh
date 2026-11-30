-- QuickTopUpGh database schema.
-- Run once in Supabase → SQL Editor. Safe to re-run.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  balance numeric(12, 2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);

-- Create a profile for every new account. Username comes from sign-up
-- metadata, or the Google name / email prefix, made unique if taken.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
begin
  base := lower(regexp_replace(
    coalesce(
      new.raw_user_meta_data ->> 'username',
      new.raw_user_meta_data ->> 'full_name',
      split_part(new.email, '@', 1)
    ),
    '[^a-zA-Z0-9_]', '', 'g'
  ));
  if base is null or length(base) < 3 then
    base := 'user';
  end if;
  base := left(base, 20);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    candidate := base || floor(random() * 10000)::int;
  end loop;

  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- orders ----------
do $$ begin
  create type public.order_status as enum
    ('pending', 'queued', 'processing', 'completed', 'failed', 'refunded', 'blacklisted');
exception when duplicate_object then null; end $$;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  type text not null check (type in ('airtime', 'data')),
  network text not null check (network in ('mtn', 'at', 'telecel')),
  bundle text,
  data_gb numeric(8, 2),
  amount numeric(12, 2) not null check (amount > 0),
  phone text not null,
  status public.order_status not null default 'pending',
  payment_method text not null check (payment_method in ('wallet', 'paystack')),
  paid boolean not null default false,
  reference text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;

drop policy if exists "orders: read own" on public.orders;
create policy "orders: read own" on public.orders
  for select using (auth.uid() = user_id);

-- ---------- wallet transactions ----------
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('credit', 'debit')),
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  reference text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create index if not exists wallet_tx_user_created_idx on public.wallet_transactions (user_id, created_at desc);

alter table public.wallet_transactions enable row level security;

drop policy if exists "wallet_tx: read own" on public.wallet_transactions;
create policy "wallet_tx: read own" on public.wallet_transactions
  for select using (auth.uid() = user_id);

-- ---------- money-moving functions (server only) ----------

-- Pay for an order from the wallet: debit and record the order atomically.
create or replace function public.place_wallet_order(
  p_user uuid, p_type text, p_network text, p_bundle text, p_data_gb numeric,
  p_amount numeric, p_phone text, p_reference text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  update public.profiles set balance = balance - p_amount
    where id = p_user and balance >= p_amount;
  if not found then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  insert into public.wallet_transactions (user_id, kind, amount, status, reference, description)
    values (p_user, 'debit', p_amount, 'success', p_reference, initcap(p_type) || ' purchase');

  insert into public.orders (user_id, type, network, bundle, data_gb, amount, phone, payment_method, paid, reference)
    values (p_user, p_type, p_network, p_bundle, p_data_gb, p_amount, p_phone, 'wallet', true, p_reference)
    returning id into new_id;
  return new_id;
end;
$$;

-- Apply a verified Paystack payment exactly once.
-- Returns 'order', 'topup', 'already' or 'unknown'.
create or replace function public.settle_payment(p_reference text, p_amount numeric)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  tx public.wallet_transactions;
begin
  update public.orders set paid = true
    where reference = p_reference and not paid and amount = p_amount;
  if found then return 'order'; end if;

  select * into tx from public.wallet_transactions
    where reference = p_reference and kind = 'credit' for update;
  if found then
    if tx.status = 'success' then return 'already'; end if;
    if tx.amount <> p_amount then return 'unknown'; end if;
    update public.wallet_transactions set status = 'success' where id = tx.id;
    update public.profiles set balance = balance + tx.amount where id = tx.user_id;
    return 'topup';
  end if;

  if exists (select 1 from public.orders where reference = p_reference and paid) then
    return 'already';
  end if;
  return 'unknown';
end;
$$;

revoke all on function public.place_wallet_order(uuid, text, text, text, numeric, numeric, text, text) from public, anon, authenticated;
revoke all on function public.settle_payment(text, numeric) from public, anon, authenticated;
grant execute on function public.place_wallet_order(uuid, text, text, text, numeric, numeric, text, text) to service_role;
grant execute on function public.settle_payment(text, numeric) to service_role;

-- Lets the sign-up form check a username before creating the account.
create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.profiles where username = lower(p_username));
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- When the welcome email went out (null = not sent yet).
alter table public.profiles add column if not exists welcome_sent_at timestamptz;
