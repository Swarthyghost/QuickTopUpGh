-- 003 — Admin wallets list: one server-only query with balances, spend, order counts and emails.

begin;

create index if not exists orders_user_idx on public.orders (user_id);

create or replace function public.admin_wallet_users(p_search text, p_limit int, p_offset int)
returns table (
  user_id uuid, username text, email text, role public.user_role, balance numeric,
  total_spend numeric, order_count bigint, last_activity timestamptz, joined_at timestamptz, total_count bigint
)
language sql stable security definer set search_path = public, auth as $$
  with base as (
    select p.id, p.username, u.email::text as email, p.role, p.balance, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(p_search, '') = ''
       or p.username ilike '%' || p_search || '%'
       or u.email ilike '%' || p_search || '%'
  ),
  spend as (
    select l.user_id, sum(l.amount) as total, max(l.created_at) as last_at
    from public.wallet_ledger l where l.type = 'debit' and l.source = 'purchase' group by l.user_id
  ),
  ledger_last as (
    select l.user_id, max(l.created_at) as last_at from public.wallet_ledger l group by l.user_id
  ),
  ords as (
    select o.user_id, count(*) as n, max(o.created_at) as last_at
    from public.orders o where o.user_id is not null group by o.user_id
  )
  select b.id, b.username, b.email, b.role, b.balance,
         coalesce(s.total, 0), coalesce(o.n, 0),
         greatest(ll.last_at, o.last_at, b.created_at),
         b.created_at,
         count(*) over ()
  from base b
  left join spend s on s.user_id = b.id
  left join ledger_last ll on ll.user_id = b.id
  left join ords o on o.user_id = b.id
  order by greatest(ll.last_at, o.last_at, b.created_at) desc
  limit p_limit offset p_offset;
$$;

revoke all on function public.admin_wallet_users(text, int, int) from public, anon, authenticated;
grant execute on function public.admin_wallet_users(text, int, int) to service_role;

commit;
