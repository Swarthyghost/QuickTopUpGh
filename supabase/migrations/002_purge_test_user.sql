-- 002 — Deliberate, server-only way to delete a test account and its money history.
-- The ledger stays append-only for everything else (including normal account deletion).

begin;

create or replace function public.wallet_ledger_immutable()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('qtu.purge', true), 'off') = 'on' then
    return old;
  end if;
  raise exception 'wallet_ledger is append-only';
end;
$$;

create or replace function public.purge_test_user(p_user uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  perform set_config('qtu.purge', 'on', true);
  delete from public.orders where user_id = p_user;
  delete from public.wallet_ledger where user_id = p_user;
  delete from auth.users where id = p_user;
  perform set_config('qtu.purge', 'off', true);
end;
$$;

revoke all on function public.purge_test_user(uuid) from public, anon, authenticated;
grant execute on function public.purge_test_user(uuid) to service_role;

commit;
