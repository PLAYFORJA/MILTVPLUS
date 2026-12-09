-- Esquema SQL completo de producción para MILTVPLUS en Supabase (PostgreSQL + Auth + RLS JWT)
-- Ejecutar en el SQL Editor de tu proyecto Supabase

create extension if not exists "pgcrypto";

-- 1. Tabla pública de usuarios vinculada a auth.users (tokens JWT de Supabase Auth)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Perfiles de usuario (cuenta principal y subperfiles)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'MILTVPLUS',
  email text not null,
  profiles_json jsonb not null default '[]'::jsonb,
  active_profile_id text not null default 'main',
  updated_at timestamptz not null default now()
);

-- 3. Favoritos (canales en vivo y películas/series de Modo Cine)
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

-- 4. Configuración de la aplicación (Tema, PIN parental/adultos, fuente, verificación 2FA)
create table if not exists public.app_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'azul-neon' check (theme in ('azul-neon', 'morado', 'oscuro')),
  screen_mode text not null default 'dark' check (screen_mode in ('auto', 'light', 'dark')),
  font_size text not null default 'normal' check (font_size in ('normal', 'large', 'xlarge')),
  visual_effects boolean not null default true,
  two_factor_enabled boolean not null default true,
  data_analytics_enabled boolean not null default false,
  parental_lock_enabled boolean not null default true,
  parental_pin text not null default '1818' check (parental_pin ~ '^[0-9]{4}$'),
  cookies_accepted boolean not null default true,
  remote_navigation_hints boolean not null default true,
  auto_play_on_select boolean not null default true,
  language text not null default 'Español',
  country text not null default 'Argentina',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  updated_at timestamptz not null default now()
);

-- 5. Historial de reproducción reciente
create table if not exists public.watch_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id text not null,
  channel_name text not null,
  stream_url text not null default '',
  watched_at timestamptz not null default now()
);

-- 6. Listas M3U y canales personalizados del usuario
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

-- Trigger automático para poblar users, profiles y app_settings al registrarse
create or replace function public.handle_new_miltv_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  initial_name text;
begin
  initial_name := coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'MILTVPLUS');

  insert into public.users (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;

  insert into public.profiles (id, username, email, profiles_json, active_profile_id)
  values (
    new.id,
    initial_name,
    coalesce(new.email, ''),
    jsonb_build_array(jsonb_build_object('id', 'main', 'name', initial_name, 'email', coalesce(new.email, ''))),
    'main'
  )
  on conflict (id) do nothing;

  insert into public.app_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_miltv on auth.users;
create trigger on_auth_user_created_miltv
  after insert on auth.users
  for each row execute procedure public.handle_new_miltv_user();

-- Activación obligatoria de Row Level Security (RLS)
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.app_settings enable row level security;
alter table public.watch_history enable row level security;
alter table public.custom_channels enable row level security;

-- Políticas JWT estrictas: solo el usuario autenticado (auth.uid() desde el JWT) accede a sus filas
drop policy if exists "Users read own record" on public.users;
create policy "Users read own record"
  on public.users for select
  using ((select auth.uid()) = id);

drop policy if exists "Users update own record" on public.users;
create policy "Users update own record"
  on public.users for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles for all
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
  on public.favorites for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own app_settings" on public.app_settings;
create policy "Users manage own app_settings"
  on public.app_settings for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own history" on public.watch_history;
create policy "Users manage own history"
  on public.watch_history for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own custom channels" on public.custom_channels;
create policy "Users manage own custom channels"
  on public.custom_channels for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
