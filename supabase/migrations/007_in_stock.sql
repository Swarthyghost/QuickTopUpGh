-- 007 — "Out of stock" switches.
--   products.in_stock     each data bundle, and each network's airtime
--   settings.item_stock   each Utilities / Result Checkers / Gift Cards item, e.g. {"gift_cards.steam": false}
-- Out-of-stock items stay visible to customers, greyed out with an "Out of stock" label,
-- and can't be ordered. `active` still hides a product completely.

begin;

alter table public.products add column if not exists in_stock boolean not null default true;

-- Customers' browsers read these switches, so item_stock joins the public settings keys.
drop policy if exists "settings: public switches" on public.settings;
create policy "settings: public switches" on public.settings
  for select using (key in ('networks', 'categories', 'item_stock'));

commit;
