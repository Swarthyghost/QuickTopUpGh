-- 006 — AT BigTime as its own data network (data only; AirtelTigo numbers).
-- No bundles are seeded: prices are added in Admin → Products → AT BigTime → Add bundle.
-- Until it has an active bundle, the customer site shows it as "Coming soon".

begin;

alter table public.products drop constraint if exists products_network_check;
alter table public.products add constraint products_network_check
  check (network in ('mtn', 'at', 'telecel', 'at_bigtime'));

alter table public.orders drop constraint if exists orders_network_check;
alter table public.orders add constraint orders_network_check
  check (network in ('mtn', 'at', 'telecel', 'at_bigtime'));

-- Network switch (on by default; it still shows "Coming soon" until bundles exist).
update public.settings
  set value = value || '{"at_bigtime": true}'::jsonb, updated_at = now()
  where key = 'networks' and not (value ? 'at_bigtime');

commit;
