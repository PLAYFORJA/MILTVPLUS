-- MILTVPLUS production schema (PostgreSQL + Supabase Auth + RLS)
-- Apply in the Supabase SQL Editor. The same schema is deployed in project
-- hmqaysxtnrtxcgqrbywo. All exposed public tables enable RLS.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'MILTVPLUS',
  email text not null,
  profiles_json jsonb not null default '[]'::jsonb,
  active_profile_id text not null default 'main',
  updated_at timestamptz not null default now()
);

create table if not exists public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id text not null,
  channel_name text not null,
  stream_url text not null,
  channel_group text not null default 'En Vivo',
  country text,
  logo_text text,
  logo_url text,
  logo_bg text,
  is_adult boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, channel_id)
);

create table if not exists public.app_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'azul-neon' check (theme in ('azul-neon', 'morado', 'oscuro')),
  screen_mode text not null default 'dark' check (screen_mode in ('auto', 'light', 'dark')),
  font_size text not null default 'normal' check (font_size in ('normal', 'large', 'xlarge')),
  visual_effects boolean not null default true,
  two_factor_enabled boolean not null default false,
  data_analytics_enabled boolean not null default false,
  parental_lock_enabled boolean not null default true,
  cookies_accepted boolean not null default false,
  remote_navigation_hints boolean not null default true,
  auto_play_on_select boolean not null default true,
  language text not null default 'Español',
  country text not null default 'Argentina',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  updated_at timestamptz not null default now()
);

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
drop policy if exists "No direct access to parental PIN credentials" on private.parental_pin_credentials;
create policy "No direct access to parental PIN credentials"
  on private.parental_pin_credentials for all to authenticated
  using (false) with check (false);



create table if not exists public.watch_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id text not null,
  channel_name text not null,
  stream_url text not null default '',
  watched_at timestamptz not null default now()
);

create table if not exists public.custom_channels (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  stream_url text not null,
  channel_group text not null default 'Entretenimiento',
  country text not null default 'Global',
  is_adult boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists watch_history_user_watched_idx
  on public.watch_history (user_id, watched_at desc);

-- Provision the user-owned rows after Supabase Auth registration.
create or replace function public.handle_new_miltv_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  initial_name text;
begin
  initial_name := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, ''), '@', 1),
    'MILTVPLUS'
  );

  insert into public.users (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;

  insert into public.profiles (id, username, email, profiles_json, active_profile_id)
  values (
    new.id,
    initial_name,
    coalesce(new.email, ''),
    jsonb_build_array(jsonb_build_object(
      'id', 'main', 'name', initial_name, 'email', coalesce(new.email, '')
    )),
    'main'
  )
  on conflict (id) do nothing;

  insert into public.app_settings (user_id, cookies_accepted)
  values (new.id, false)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_miltv on auth.users;
create trigger on_auth_user_created_miltv
  after insert on auth.users
  for each row execute function public.handle_new_miltv_user();

-- RLS is mandatory for every exposed application table.
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.app_settings enable row level security;
alter table private.parental_pin_credentials enable row level security;
alter table public.watch_history enable row level security;
alter table public.custom_channels enable row level security;

-- RLS policies enforce row ownership AND MFA assurance (AAL2) when enrolled.
-- Replaced at the bottom once private.mfa_assurance_ok() and all tables exist.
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

create or replace function private.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_enabled is null then return false; end if;
  if not p_enabled and not private.verify_parental_pin(p_pin) then return false; end if;
  update public.app_settings
    set parental_lock_enabled = p_enabled, updated_at = now()
    where user_id = v_user_id;
  return found;
end;
$$;

revoke all on function private.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function private.set_parental_lock_enabled(boolean, text) to authenticated;

create or replace function private.mfa_assurance_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    not exists (
      select 1
      from auth.mfa_factors
      where user_id = auth.uid()
        and status::text = 'verified'
    )
    or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

revoke all on function private.mfa_assurance_ok() from public, anon;
grant execute on function private.mfa_assurance_ok() to authenticated;

create or replace function public.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language sql
set search_path = ''
as $ select private.mfa_assurance_ok() and private.set_parental_lock_enabled(p_enabled, p_pin); $;

revoke all on function public.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function public.set_parental_lock_enabled(boolean, text) to authenticated;

revoke insert (parental_lock_enabled) on table public.app_settings from authenticated;
revoke update (parental_lock_enabled) on table public.app_settings from authenticated;

-- Public RPC entry points are SECURITY INVOKER wrappers only.
create or replace function public.set_parental_pin(
  p_pin text,
  p_current_pin text default null
)
returns boolean
language plpgsql
set search_path = ''
as $
begin
  if not private.mfa_assurance_ok() then return false; end if;
  return private.set_parental_pin(p_pin, p_current_pin);
end;
$;

create or replace function public.has_parental_pin()
returns boolean
language sql
set search_path = ''
as $ select private.mfa_assurance_ok() and private.has_parental_pin(); $;

create or replace function public.verify_parental_pin(p_pin text)
returns boolean
language sql
set search_path = ''
as $ select private.mfa_assurance_ok() and private.verify_parental_pin(p_pin); $;

revoke all on function public.set_parental_pin(text, text) from public, anon;
revoke all on function public.has_parental_pin() from public, anon;
revoke all on function public.verify_parental_pin(text) from public, anon;
grant execute on function public.set_parental_pin(text, text) to authenticated;
grant execute on function public.has_parental_pin() to authenticated;
grant execute on function public.verify_parental_pin(text) to authenticated;

-- Explicit Data API privileges. RLS continues to enforce row ownership.
grant usage on schema public to authenticated;
revoke all on public.users, public.profiles, public.favorites, public.app_settings,
  public.watch_history, public.custom_channels
  from public, anon, authenticated;
grant select on public.users to authenticated;
grant select, insert, update, delete on public.profiles, public.favorites,
  public.watch_history, public.custom_channels to authenticated;
-- The application no longer needs to read or write this legacy plaintext field.
revoke all on public.app_settings from public, anon, authenticated;
grant select (
  user_id, theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, parental_lock_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;
grant insert (
  user_id, theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;
grant update (
  theme, screen_mode, font_size, visual_effects, two_factor_enabled,
  data_analytics_enabled, cookies_accepted,
  remote_navigation_hints, auto_play_on_select, language, country, timezone, updated_at
) on public.app_settings to authenticated;

grant usage, select on all sequences in schema public to authenticated;

-- Trigger-only functions are not callable as public RPC endpoints.
revoke execute on function public.handle_new_miltv_user() from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- Reference-design settings: playback, notifications and registered devices.
-- Kept idempotent so the baseline schema can be re-applied safely.
-- ---------------------------------------------------------------------------

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS playback_quality text NOT NULL DEFAULT 'auto'
    CHECK (playback_quality IN ('auto', '1080p', '720p', '480p')),
  ADD COLUMN IF NOT EXISTS subtitles_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS audio_language text NOT NULL DEFAULT 'Español'
    CHECK (audio_language IN ('Español', 'English', 'Português', 'Original')),
  ADD COLUMN IF NOT EXISTS playback_speed numeric(3,2) NOT NULL DEFAULT 1.00
    CHECK (playback_speed IN (0.50, 0.75, 1.00, 1.25, 1.50, 2.00)),
  ADD COLUMN IF NOT EXISTS subtitle_language text NOT NULL DEFAULT 'original'
    CHECK (subtitle_language IN ('original', 'es', 'en', 'pt', 'fr', 'de', 'it', 'ja'));

GRANT SELECT (playback_quality, subtitles_enabled, audio_language, playback_speed),
      INSERT (playback_quality, subtitles_enabled, audio_language, playback_speed),
      UPDATE (playback_quality, subtitles_enabled, audio_language, playback_speed)
ON TABLE public.app_settings TO authenticated;

GRANT SELECT (subtitle_language), INSERT (subtitle_language), UPDATE (subtitle_language)
ON TABLE public.app_settings TO authenticated;

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  new_releases boolean NOT NULL DEFAULT true,
  new_movies boolean NOT NULL DEFAULT true,
  new_series boolean NOT NULL DEFAULT true,
  reminders boolean NOT NULL DEFAULT true,
  app_updates boolean NOT NULL DEFAULT false,
  account_activity boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.notification_preferences FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notification_preferences'
      AND policyname = 'Users manage own notification preferences'
  ) THEN
    CREATE POLICY "Users manage own notification preferences"
    ON public.notification_preferences
    FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_key text NOT NULL CHECK (length(device_key) BETWEEN 16 AND 128),
  device_name text NOT NULL CHECK (length(device_name) BETWEEN 1 AND 120),
  device_type text NOT NULL CHECK (device_type IN ('desktop', 'mobile', 'tablet', 'tv', 'unknown')),
  platform text NOT NULL CHECK (length(platform) BETWEEN 1 AND 120),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_key)
);

CREATE INDEX IF NOT EXISTS user_devices_user_last_seen_idx
ON public.user_devices (user_id, last_seen_at DESC);

alter table public.user_devices enable row level security;
revoke all on table public.user_devices from anon, authenticated;
grant select, insert, update, delete on table public.user_devices to authenticated;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (length(endpoint) between 1 and 2048),
  p256dh text not null check (length(p256dh) between 1 and 256),
  auth text not null check (length(auth) between 1 and 256),
  expiration_time timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

-- ---------------------------------------------------------------------------
-- MFA Assurance (AAL2) enforcement across all user-owned public tables.
-- ---------------------------------------------------------------------------

drop policy if exists "Users read own record" on public.users;
create policy "Users read own record"
  on public.users for select to authenticated
  using ((select auth.uid()) = id and (select private.mfa_assurance_ok()));

-- No user-facing UPDATE policy on users: a member cannot promote their own role.
drop policy if exists "Users update own record" on public.users;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles for all to authenticated
  using ((select auth.uid()) = id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
  on public.favorites for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own app_settings" on public.app_settings;
create policy "Users manage own app_settings"
  on public.app_settings for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own history" on public.watch_history;
create policy "Users manage own history"
  on public.watch_history for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own custom channels" on public.custom_channels;
create policy "Users manage own custom channels"
  on public.custom_channels for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own notification preferences" on public.notification_preferences;
create policy "Users manage own notification preferences"
  on public.notification_preferences for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own registered devices" on public.user_devices;
create policy "Users manage own registered devices"
  on public.user_devices for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions"
  on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
  with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

-- RLS does not replace least-privilege table grants.
revoke truncate, trigger, references
on all tables in schema public
from anon, authenticated;


-- Restrictive MFA guards cannot be bypassed by adding another permissive ownership policy.
DO $mfa_guard$
DECLARE
  target_table text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'users', 'profiles', 'app_settings', 'favorites', 'watch_history',
    'custom_channels', 'notification_preferences', 'user_devices', 'push_subscriptions'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Require MFA assurance for account data', target_table);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT private.mfa_assurance_ok())) WITH CHECK ((SELECT private.mfa_assurance_ok()))',
      'Require MFA assurance for account data', target_table
    );
  END LOOP;
END
$mfa_guard$;


-- Cookie consent is opt-in; never infer consent from a database default.
ALTER TABLE public.app_settings
  ALTER COLUMN cookies_accepted SET DEFAULT false;


-- MFA-protected parental PIN recovery RPC.
create or replace function private.reset_parental_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if not private.mfa_assurance_ok() then
    return false;
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return false;
  end if;

  insert into private.parental_pin_credentials
    (user_id, pin_hash, failed_attempts, locked_until, updated_at)
  values (
    v_user_id,
    extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
    0, null, now()
  )
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash,
        failed_attempts = 0,
        locked_until = null,
        updated_at = excluded.updated_at;
  return true;
end;
$$;

create or replace function private.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.reset_parental_pin(p_pin);
$$;

create or replace function public.reset_parental_pin(p_pin text)
returns boolean
language sql
set search_path = ''
as $$
  select private.reset_parental_pin(p_pin);
$$;

create or replace function public.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language sql
set search_path = ''
as $$
  select private.reset_parental_pin_after_recovery(p_pin);
$$;

revoke all on function private.reset_parental_pin(text) from public, anon;
revoke all on function private.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function private.reset_parental_pin(text) to authenticated;
grant execute on function private.reset_parental_pin_after_recovery(text) to authenticated;

revoke all on function public.reset_parental_pin(text) from public, anon;
revoke all on function public.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function public.reset_parental_pin(text) to authenticated;
grant execute on function public.reset_parental_pin_after_recovery(text) to authenticated;
