-- Move parental PIN credentials out of exposed public schema.
-- Known default 1818 is intentionally not migrated.
-- Private implementation: the PIN hash table and privileged functions are
-- outside PostgREST's exposed schemas. Only thin invoker RPC wrappers live in public.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table if not exists private.parental_pin_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table private.parental_pin_credentials enable row level security;
revoke all on private.parental_pin_credentials from public, anon, authenticated;

insert into private.parental_pin_credentials
  (user_id, pin_hash, failed_attempts, locked_until, updated_at)
select user_id, extensions.crypt(parental_pin, extensions.gen_salt('bf', 12)), 0, null, now()
from public.app_settings
where parental_pin ~ '^[0-9]{4}$'
  and parental_pin <> '1818'
on conflict (user_id) do nothing;

drop function if exists public.set_parental_pin(text);
drop function if exists public.set_parental_pin(text, text);
drop function if exists public.has_parental_pin();
drop function if exists public.verify_parental_pin(text);
drop function if exists private.set_parental_pin(text, text);
drop function if exists private.has_parental_pin();
drop function if exists private.verify_parental_pin(text);

create or replace function private.set_parental_pin(
  p_pin text,
  p_current_pin text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_pin_hash text;
  v_failed_attempts integer;
  v_locked_until timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must contain exactly four digits';
  end if;

  select pin_hash, failed_attempts, locked_until
    into v_pin_hash, v_failed_attempts, v_locked_until
    from private.parental_pin_credentials
    where user_id = v_user_id
    for update;

  if found then
    if v_locked_until is not null and v_locked_until > now() then
      return false;
    end if;

    if p_current_pin is null or p_current_pin !~ '^[0-9]{4}$' then
      v_failed_attempts := v_failed_attempts + 1;
    elsif extensions.crypt(p_current_pin, v_pin_hash) <> v_pin_hash then
      v_failed_attempts := v_failed_attempts + 1;
    else
      update private.parental_pin_credentials
        set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
            failed_attempts = 0,
            locked_until = null,
            updated_at = now()
        where user_id = v_user_id;
      return true;
    end if;

    update private.parental_pin_credentials
      set failed_attempts = v_failed_attempts,
          locked_until = case
            when v_failed_attempts >= 5 then now() + interval '15 minutes'
            else null
          end,
          updated_at = now()
      where user_id = v_user_id;
    return false;
  end if;

  insert into private.parental_pin_credentials
    (user_id, pin_hash, failed_attempts, locked_until, updated_at)
  values (
    v_user_id,
    extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
    0, null, now()
  );
  return true;
end;
$$;

create or replace function private.has_parental_pin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.parental_pin_credentials
    where user_id = auth.uid()
  );
$$;

create or replace function private.verify_parental_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_pin_hash text;
  v_failed_attempts integer;
  v_locked_until timestamptz;
begin
  if v_user_id is null or p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return false;
  end if;

  select pin_hash, failed_attempts, locked_until
    into v_pin_hash, v_failed_attempts, v_locked_until
    from private.parental_pin_credentials
    where user_id = v_user_id
    for update;

  if not found then
    return false;
  end if;
  if v_locked_until is not null and v_locked_until > now() then
    return false;
  end if;

  if extensions.crypt(p_pin, v_pin_hash) = v_pin_hash then
    update private.parental_pin_credentials
      set failed_attempts = 0, locked_until = null, updated_at = now()
      where user_id = v_user_id;
    return true;
  end if;

  v_failed_attempts := v_failed_attempts + 1;
  update private.parental_pin_credentials
    set failed_attempts = v_failed_attempts,
        locked_until = case
          when v_failed_attempts >= 5 then now() + interval '15 minutes'
          else null
        end,
        updated_at = now()
    where user_id = v_user_id;
  return false;
end;
$$;

revoke all on function private.set_parental_pin(text, text) from public, anon;
revoke all on function private.has_parental_pin() from public, anon;
revoke all on function private.verify_parental_pin(text) from public, anon;
grant execute on function private.set_parental_pin(text, text) to authenticated;
grant execute on function private.has_parental_pin() to authenticated;
grant execute on function private.verify_parental_pin(text) to authenticated;

-- Public RPC entry points are SECURITY INVOKER wrappers only.
create or replace function public.set_parental_pin(
  p_pin text,
  p_current_pin text default null
)
returns boolean
language sql
set search_path = ''
as $$ select private.set_parental_pin(p_pin, p_current_pin); $$;

create or replace function public.has_parental_pin()
returns boolean
language sql
set search_path = ''
as $$ select private.has_parental_pin(); $$;

create or replace function public.verify_parental_pin(p_pin text)
returns boolean
language sql
set search_path = ''
as $$ select private.verify_parental_pin(p_pin); $$;

revoke all on function public.set_parental_pin(text, text) from public, anon;
revoke all on function public.has_parental_pin() from public, anon;
revoke all on function public.verify_parental_pin(text) from public, anon;
grant execute on function public.set_parental_pin(text, text) to authenticated;
grant execute on function public.has_parental_pin() to authenticated;
grant execute on function public.verify_parental_pin(text) to authenticated;

-- The application no longer needs to read or write this legacy plaintext field.
revoke all on public.app_settings from public, anon, authenticated;
grant select (
  user_id, theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, parental_lock_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;
grant insert (
  user_id, theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, parental_lock_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;
grant update (
  theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, parental_lock_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;

alter table public.app_settings drop column parental_pin;
