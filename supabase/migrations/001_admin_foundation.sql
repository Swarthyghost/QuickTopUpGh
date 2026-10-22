-- 001 — Admin foundation: roles, settings, products, append-only wallet ledger,
-- order fulfilment fields, order events, audit log, supplier snapshots.
-- Run once in Supabase → SQL Editor after schema.sql. Safe to re-run.

begin;

-- =====================================================================
-- Roles
-- =====================================================================
do $$ begin
  create type public.user_role as enum ('customer', 'support', 'owner');
exception when duplicate_object then null; end $$;

alter table public.profiles add column if not exists role public.user_role not null default 'customer';

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('support', 'owner') from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'owner' from public.profiles where id = auth.uid()), false);
$$;

-- =====================================================================
-- Settings (no redeploy needed to change these)
-- =====================================================================
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.settings (key, value) values
  ('networks', '{"mtn": true, "at": true, "telecel": true}'),
  ('categories', '{"utilities": "coming_soon", "results": "coming_soon", "gift_cards": "coming_soon"}'),
  ('supplier_low_balance', '500'),
  ('min_margin_pct', '5'),
  ('owner_emails', '["quicktopupgh@gmail.com"]')
on conflict (key) do nothing;

alter table public.settings enable row level security;
drop policy if exists "settings: public switches" on public.settings;
create policy "settings: public switches" on public.settings
  for select using (key in ('networks', 'categories'));
drop policy if exists "settings: staff read" on public.settings;
create policy "settings: staff read" on public.settings for select using (public.is_staff());

-- New accounts whose email is in settings.owner_emails become owners.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base text;
  candidate text;
  owners jsonb;
begin
  base := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    '[^a-zA-Z0-9_]', '', 'g'));
  if base is null or length(base) < 3 then base := 'user'; end if;
  base := left(base, 20);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    candidate := base || floor(random() * 10000)::int;
  end loop;

  select value into owners from public.settings where key = 'owner_emails';
  insert into public.profiles (id, username, role) values (
    new.id, candidate,
    case when owners ? lower(new.email) then 'owner'::public.user_role else 'customer'::public.user_role end
  );
  return new;
end;
$$;

-- Promote any existing account already listed as an owner.
update public.profiles p set role = 'owner'
  from auth.users u, public.settings s
  where u.id = p.id and s.key = 'owner_emails' and s.value ? lower(u.email);

-- =====================================================================
-- Products (prices move from code into the database)
-- For type 'airtime', prices are per GH₵1 of airtime (selling 1.00).
-- =====================================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('data', 'airtime')),
  network text not null check (network in ('mtn', 'at', 'telecel')),
  name text not null,
  size text,
  data_gb numeric(8, 2),
  validity text not null default 'Non-expiry',
  supplier_code text,
  cost_price numeric(12, 4) check (cost_price is null or cost_price >= 0),
  selling_price numeric(12, 2) not null check (selling_price > 0),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (type, network, size)
);

alter table public.products enable row level security;
drop policy if exists "products: public read active" on public.products;
create policy "products: public read active" on public.products for select using (active);
drop policy if exists "products: staff read" on public.products;
create policy "products: staff read" on public.products for select using (public.is_staff());

-- Seed from the current price list (lib/catalog.ts). Cost prices start empty.
insert into public.products (type, network, name, size, data_gb, selling_price, sort)
select 'data', v.network, v.label || ' ' || v.size, v.size, replace(v.size, 'GB', '')::numeric, v.price, v.sort
from (values
  ('mtn','MTN','1GB',4.15,1),('mtn','MTN','2GB',8.40,2),('mtn','MTN','3GB',12.60,3),('mtn','MTN','4GB',16.80,4),
  ('mtn','MTN','5GB',21,5),('mtn','MTN','6GB',25.20,6),('mtn','MTN','8GB',33.60,7),('mtn','MTN','10GB',40.50,8),
  ('mtn','MTN','15GB',59,9),('mtn','MTN','20GB',77.50,10),('mtn','MTN','25GB',97,11),('mtn','MTN','30GB',117,12),
  ('mtn','MTN','40GB',153,13),('mtn','MTN','50GB',191,14),('mtn','MTN','100GB',345,15),('mtn','MTN','200GB',390,16),
  ('at','AT iShare','1GB',3.80,1),('at','AT iShare','2GB',7.60,2),('at','AT iShare','3GB',11.40,3),('at','AT iShare','4GB',15.20,4),
  ('at','AT iShare','5GB',19,5),('at','AT iShare','6GB',22.80,6),('at','AT iShare','7GB',26.60,7),('at','AT iShare','8GB',30.40,8),
  ('at','AT iShare','10GB',38,9),('at','AT iShare','15GB',57,10),('at','AT iShare','20GB',74,11),('at','AT iShare','25GB',92,12),
  ('at','AT iShare','30GB',111,13),
  ('telecel','Telecel','10GB',41,1),('telecel','Telecel','15GB',60,2),('telecel','Telecel','20GB',80,3),('telecel','Telecel','25GB',99,4),
  ('telecel','Telecel','30GB',116,5),('telecel','Telecel','35GB',136,6),('telecel','Telecel','40GB',156,7),('telecel','Telecel','45GB',176,8),
  ('telecel','Telecel','50GB',193,9),('telecel','Telecel','100GB',360,10)
) as v(network, label, size, price, sort)
on conflict (type, network, size) do nothing;

insert into public.products (type, network, name, size, selling_price, sort) values
  ('airtime', 'mtn', 'MTN Airtime (per GH₵1)', null, 1, 0),
  ('airtime', 'at', 'AirtelTigo Airtime (per GH₵1)', null, 1, 0),
  ('airtime', 'telecel', 'Telecel Airtime (per GH₵1)', null, 1, 0)
on conflict do nothing;
-- (unique(type, network, size) treats NULL sizes as distinct, so guard airtime explicitly)
create unique index if not exists products_one_airtime_per_network on public.products (network) where type = 'airtime';

-- =====================================================================
-- Orders: fulfilment, cost, refund and locking fields
-- =====================================================================
alter table public.orders
  add column if not exists product_id uuid references public.products (id) on delete set null,
  add column if not exists cost_price numeric(12, 2),
  add column if not exists supplier text not null default 'manual',
  add column if not exists supplier_ref text,
  add column if not exists delivered_at timestamptz,
  add column if not exists refund_status text check (refund_status in ('pending', 'refunded', 'failed')),
  add column if not exists refund_method text check (refund_method in ('wallet', 'paystack')),
  add column if not exists refunded_at timestamptz,
  add column if not exists locked_until timestamptz,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_phone_idx on public.orders (phone);
create index if not exists orders_supplier_ref_idx on public.orders (supplier_ref);

drop policy if exists "orders: staff read" on public.orders;
create policy "orders: staff read" on public.orders for select using (public.is_staff());

-- =====================================================================
-- Order events (timeline + raw supplier payloads)
-- =====================================================================
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  type text not null check (type in (
    'created', 'payment_received', 'sent_to_supplier', 'supplier_response',
    'delivered', 'failed', 'retry', 'refunded', 'refund_failed', 'note')),
  message text,
  data jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

alter table public.order_events enable row level security;
drop policy if exists "order_events: staff read" on public.order_events;
create policy "order_events: staff read" on public.order_events for select using (public.is_staff());

-- =====================================================================
-- Admin audit log
-- =====================================================================
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  reason text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;
drop policy if exists "audit: staff read" on public.admin_audit_log;
create policy "audit: staff read" on public.admin_audit_log for select using (public.is_staff());

-- =====================================================================
-- Supplier balance snapshots
-- =====================================================================
create table if not exists public.supplier_balance_snapshots (
  id bigint generated always as identity primary key,
  supplier text not null,
  balance numeric(14, 2),
  ok boolean not null,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists supplier_snapshots_idx on public.supplier_balance_snapshots (supplier, created_at desc);

alter table public.supplier_balance_snapshots enable row level security;
drop policy if exists "supplier_snapshots: staff read" on public.supplier_balance_snapshots;
create policy "supplier_snapshots: staff read" on public.supplier_balance_snapshots for select using (public.is_staff());

-- =====================================================================
-- Wallet: wallet_transactions becomes the append-only wallet_ledger.
-- Pending Paystack top-ups move to wallet_topups (money not yet moved).
-- =====================================================================
create table if not exists public.wallet_topups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
alter table public.wallet_topups enable row level security;
drop policy if exists "wallet_topups: read own" on public.wallet_topups;
create policy "wallet_topups: read own" on public.wallet_topups for select using (auth.uid() = user_id);
drop policy if exists "wallet_topups: staff read" on public.wallet_topups;
create policy "wallet_topups: staff read" on public.wallet_topups for select using (public.is_staff());

do $$ begin
  if to_regclass('public.wallet_transactions') is not null and to_regclass('public.wallet_ledger') is null then
    -- Pending/failed top-ups were never money moved; carry them over as top-up intents.
    insert into public.wallet_topups (user_id, amount, reference, status, created_at)
      select user_id, amount, reference, status, created_at
      from public.wallet_transactions where status <> 'success' and kind = 'credit';
    delete from public.wallet_transactions where status <> 'success';

    alter table public.wallet_transactions rename to wallet_ledger;
    alter table public.wallet_ledger rename column kind to type;
    alter table public.wallet_ledger rename column description to note;
    alter table public.wallet_ledger drop column status;
    alter index if exists wallet_tx_user_created_idx rename to wallet_ledger_user_created_idx;
  end if;
end $$;

alter table public.wallet_ledger
  add column if not exists source text not null default 'admin_adjustment'
    check (source in ('paystack_topup', 'purchase', 'refund', 'admin_adjustment')),
  add column if not exists balance_after numeric(12, 2),
  add column if not exists created_by uuid references auth.users (id) on delete set null;
alter table public.wallet_ledger alter column source drop default;

drop policy if exists "wallet_tx: read own" on public.wallet_ledger;
drop policy if exists "wallet_ledger: read own" on public.wallet_ledger;
create policy "wallet_ledger: read own" on public.wallet_ledger for select using (auth.uid() = user_id);
drop policy if exists "wallet_ledger: staff read" on public.wallet_ledger;
create policy "wallet_ledger: staff read" on public.wallet_ledger for select using (public.is_staff());

-- Every ledger insert moves the cached balance atomically (row lock on the profile),
-- and refuses to overdraw. This is the only path that can change a balance.
create or replace function public.wallet_ledger_apply()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  current_balance numeric(12, 2);
  next_balance numeric(12, 2);
begin
  select balance into current_balance from public.profiles where id = new.user_id for update;
  if not found then raise exception 'NO_PROFILE'; end if;

  if new.type = 'debit' then
    if current_balance < new.amount then raise exception 'INSUFFICIENT_BALANCE'; end if;
    next_balance := current_balance - new.amount;
  else
    next_balance := current_balance + new.amount;
  end if;

  new.balance_after := next_balance;
  perform set_config('qtu.ledger', 'on', true);
  update public.profiles set balance = next_balance where id = new.user_id;
  perform set_config('qtu.ledger', 'off', true);
  return new;
end;
$$;

drop trigger if exists wallet_ledger_apply on public.wallet_ledger;
create trigger wallet_ledger_apply before insert on public.wallet_ledger
  for each row execute function public.wallet_ledger_apply();

-- The ledger is append-only, even for the service role.
create or replace function public.wallet_ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'wallet_ledger is append-only';
end;
$$;
drop trigger if exists wallet_ledger_no_update on public.wallet_ledger;
create trigger wallet_ledger_no_update before update or delete on public.wallet_ledger
  for each row execute function public.wallet_ledger_immutable();

-- Balances can only change through the ledger trigger above.
create or replace function public.profiles_guard_balance()
returns trigger language plpgsql as $$
begin
  if new.balance is distinct from old.balance
     and coalesce(current_setting('qtu.ledger', true), 'off') <> 'on' then
    raise exception 'profiles.balance can only change through wallet_ledger';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_balance on public.profiles;
create trigger profiles_guard_balance before update on public.profiles
  for each row execute function public.profiles_guard_balance();

-- Opening balances: any balance not explained by the ledger gets one entry.
do $$
declare r record;
begin
  for r in
    select p.id, p.balance - coalesce(sum(case when l.type = 'credit' then l.amount else -l.amount end), 0) as gap
    from public.profiles p left join public.wallet_ledger l on l.user_id = p.id
    group by p.id, p.balance
  loop
    if r.gap > 0 then
      perform set_config('qtu.ledger', 'on', true);
      update public.profiles set balance = balance - r.gap where id = r.id;
      perform set_config('qtu.ledger', 'off', true);
      insert into public.wallet_ledger (user_id, type, amount, source, reference, note)
        values (r.id, 'credit', r.gap, 'admin_adjustment', 'OPENING-' || r.id, 'Opening balance');
    end if;
  end loop;
end $$;

-- Reconciliation view used by the check script and the admin.
create or replace view public.wallet_reconciliation with (security_invoker = true) as
  select p.id as user_id, p.username, p.balance as cached_balance,
         coalesce(sum(case when l.type = 'credit' then l.amount else -l.amount end), 0)::numeric(12, 2) as ledger_balance
  from public.profiles p left join public.wallet_ledger l on l.user_id = p.id
  group by p.id, p.username, p.balance;

-- =====================================================================
-- Profiles: staff can read everyone
-- =====================================================================
drop policy if exists "profiles: staff read" on public.profiles;
create policy "profiles: staff read" on public.profiles for select using (public.is_staff());

-- =====================================================================
-- Money functions (server only)
-- =====================================================================

-- Customer wallet purchase: order + debit in one transaction.
drop function if exists public.place_wallet_order(uuid, text, text, text, numeric, numeric, text, text);
create or replace function public.place_wallet_order(
  p_user uuid, p_type text, p_network text, p_bundle text, p_data_gb numeric,
  p_amount numeric, p_phone text, p_reference text, p_product uuid, p_cost numeric
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  insert into public.wallet_ledger (user_id, type, amount, source, reference, note)
    values (p_user, 'debit', p_amount, 'purchase', p_reference, initcap(p_type) || ' purchase');

  insert into public.orders (user_id, type, network, bundle, data_gb, amount, phone, payment_method, paid,
                             reference, product_id, cost_price)
    values (p_user, p_type, p_network, p_bundle, p_data_gb, p_amount, p_phone, 'wallet', true,
            p_reference, p_product, p_cost)
    returning id into new_id;

  insert into public.order_events (order_id, type, message)
    values (new_id, 'payment_received', 'Paid from wallet');
  return new_id;
end;
$$;

-- Apply a verified Paystack payment exactly once.
create or replace function public.settle_payment(p_reference text, p_amount numeric)
returns text language plpgsql security definer set search_path = public as $$
declare
  ord public.orders;
  top public.wallet_topups;
begin
  update public.orders set paid = true, updated_at = now()
    where reference = p_reference and not paid and amount = p_amount
    returning * into ord;
  if found then
    insert into public.order_events (order_id, type, message, data)
      values (ord.id, 'payment_received', 'Paid with Paystack', jsonb_build_object('amount', p_amount));
    return 'order';
  end if;

  select * into top from public.wallet_topups where reference = p_reference for update;
  if found then
    if top.status = 'success' then return 'already'; end if;
    if top.amount <> p_amount then return 'unknown'; end if;
    update public.wallet_topups set status = 'success', settled_at = now() where id = top.id;
    insert into public.wallet_ledger (user_id, type, amount, source, reference, note)
      values (top.user_id, 'credit', top.amount, 'paystack_topup', p_reference, 'Wallet top-up');
    return 'topup';
  end if;

  if exists (select 1 from public.orders where reference = p_reference and paid) then return 'already'; end if;
  return 'unknown';
end;
$$;

-- Lock an order for a delivery retry. Never re-delivers or touches refunded orders.
create or replace function public.claim_order_for_retry(p_order uuid)
returns text language plpgsql security definer set search_path = public as $$
declare ord public.orders;
begin
  select * into ord from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if ord.status = 'completed' then return 'already_delivered'; end if;
  if ord.refund_status is not null then return 'refunded'; end if;
  if not ord.paid then return 'not_paid'; end if;
  if ord.locked_until is not null and ord.locked_until > now() then return 'busy'; end if;
  update public.orders set locked_until = now() + interval '2 minutes', status = 'processing', updated_at = now()
    where id = p_order;
  return 'claimed';
end;
$$;

-- Refund an order to the customer's wallet, once.
create or replace function public.refund_order_to_wallet(p_order uuid, p_admin uuid, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare ord public.orders;
begin
  select * into ord from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if ord.refund_status is not null then return 'already_refunded'; end if;
  if not ord.paid then return 'not_paid'; end if;
  if ord.status = 'completed' then return 'delivered'; end if;
  if ord.user_id is null then return 'guest_order'; end if;

  insert into public.wallet_ledger (user_id, type, amount, source, reference, note, created_by)
    values (ord.user_id, 'credit', ord.amount, 'refund', 'REFUND-' || ord.reference, p_reason, p_admin);
  update public.orders set status = 'refunded', refund_status = 'refunded', refund_method = 'wallet',
         refunded_at = now(), locked_until = null, updated_at = now()
    where id = p_order;
  insert into public.order_events (order_id, type, message, created_by)
    values (p_order, 'refunded', 'Refunded to wallet: ' || p_reason, p_admin);
  return 'refunded';
end;
$$;

-- Reserve an order for a Paystack refund (prevents double refunds while the API call runs).
create or replace function public.begin_paystack_refund(p_order uuid)
returns text language plpgsql security definer set search_path = public as $$
declare ord public.orders;
begin
  select * into ord from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if ord.refund_status is not null and ord.refund_status <> 'failed' then return 'already_refunded'; end if;
  if not ord.paid then return 'not_paid'; end if;
  if ord.payment_method <> 'paystack' then return 'not_paystack'; end if;
  update public.orders set refund_status = 'pending', refund_method = 'paystack', updated_at = now() where id = p_order;
  return 'reserved';
end;
$$;

-- Owner manual wallet adjustment.
create or replace function public.admin_adjust_wallet(
  p_user uuid, p_type text, p_amount numeric, p_admin uuid, p_reason text, p_reference text
) returns numeric language plpgsql security definer set search_path = public as $$
declare after_balance numeric;
begin
  insert into public.wallet_ledger (user_id, type, amount, source, reference, note, created_by)
    values (p_user, p_type, p_amount, 'admin_adjustment', p_reference, p_reason, p_admin)
    returning balance_after into after_balance;
  return after_balance;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'place_wallet_order(uuid, text, text, text, numeric, numeric, text, text, uuid, numeric)',
    'settle_payment(text, numeric)',
    'claim_order_for_retry(uuid)',
    'refund_order_to_wallet(uuid, uuid, text)',
    'begin_paystack_refund(uuid)',
    'admin_adjust_wallet(uuid, text, numeric, uuid, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

commit;
