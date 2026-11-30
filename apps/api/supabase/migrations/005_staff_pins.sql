-- 005 — Admin PIN: a 4-digit second step after password login, for staff only.
-- PINs are stored as bcrypt hashes; 5 wrong tries locks PIN entry for 15 minutes.
-- To reset a forgotten PIN: delete from public.staff_pins where user_id = '<id>';

begin;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.staff_pins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- No policies: only the server (service role) can touch this table.
alter table public.staff_pins enable row level security;

-- Set a PIN the first time. Refuses to overwrite an existing PIN.
create or replace function public.set_staff_pin(p_user uuid, p_pin text)
returns text language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_pin !~ '^[0-9]{4}$' then return 'invalid'; end if;
  if not exists (select 1 from public.profiles where id = p_user and role in ('support', 'owner')) then return 'not_staff'; end if;
  insert into public.staff_pins (user_id, pin_hash) values (p_user, crypt(p_pin, gen_salt('bf', 10)))
    on conflict (user_id) do nothing;
  if not found then return 'exists'; end if;
  return 'ok';
end;
$$;

-- Check a PIN with lockout. Returns 'ok', 'wrong', 'locked' or 'not_set'.
create or replace function public.verify_staff_pin(p_user uuid, p_pin text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  r public.staff_pins;
  attempts int;
begin
  select * into r from public.staff_pins where user_id = p_user for update;
  if not found then return 'not_set'; end if;
  if r.locked_until is not null and r.locked_until > now() then return 'locked'; end if;

  -- A lock that has expired starts a fresh set of tries.
  attempts := case when r.locked_until is not null then 0 else r.failed_attempts end;

  if p_pin ~ '^[0-9]{4}$' and r.pin_hash = crypt(p_pin, r.pin_hash) then
    update public.staff_pins set failed_attempts = 0, locked_until = null, updated_at = now() where user_id = p_user;
    return 'ok';
  end if;

  attempts := attempts + 1;
  update public.staff_pins
    set failed_attempts = attempts,
        locked_until = case when attempts >= 5 then now() + interval '15 minutes' else null end,
        updated_at = now()
    where user_id = p_user;
  return case when attempts >= 5 then 'locked' else 'wrong' end;
end;
$$;

create or replace function public.staff_pin_status(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.staff_pins where user_id = p_user) then 'not_set'
    when exists (select 1 from public.staff_pins where user_id = p_user and locked_until > now()) then 'locked'
    else 'set' end;
$$;

revoke all on function public.set_staff_pin(uuid, text) from public, anon, authenticated;
revoke all on function public.verify_staff_pin(uuid, text) from public, anon, authenticated;
revoke all on function public.staff_pin_status(uuid) from public, anon, authenticated;
grant execute on function public.set_staff_pin(uuid, text) to service_role;
grant execute on function public.verify_staff_pin(uuid, text) to service_role;
grant execute on function public.staff_pin_status(uuid) to service_role;

commit;
