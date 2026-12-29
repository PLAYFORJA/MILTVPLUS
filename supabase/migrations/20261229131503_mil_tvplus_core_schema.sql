-- MILTVPLUS core schema; RLS enabled on every exposed public table.
create extension if not exists pgcrypto;
create table if not exists public.content_categories (
 id uuid primary key default gen_random_uuid(), slug text not null unique check (slug in ('live_tv','radio','music')),
 title text not null, sort_order integer not null default 0, is_enabled boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.content_items (
 id uuid primary key default gen_random_uuid(), category_id uuid not null references public.content_categories(id) on delete restrict,
 title text not null, description text, artwork_url text, stream_url text,
 stream_type text not null default 'hls' check (stream_type in ('hls','dash','mp3','aac','direct')),
 country_code char(2), language_code text, is_featured boolean not null default false,
 is_active boolean not null default false, sort_order integer not null default 0,
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint content_stream_url_https check (stream_url is null or stream_url like 'https://%')
);
create table if not exists public.user_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade, display_name text, avatar_url text,
 preferred_language text not null default 'es', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.user_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade, autoplay boolean not null default true,
 startup_sound boolean not null default false, preferred_quality text not null default 'auto' check (preferred_quality in ('auto','low','medium','high')),
 updated_at timestamptz not null default now()
);
create table if not exists public.user_favorites (
 user_id uuid not null references auth.users(id) on delete cascade, content_item_id uuid not null references public.content_items(id) on delete cascade,
 created_at timestamptz not null default now(), primary key (user_id,content_item_id)
);
create table if not exists public.playback_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 content_item_id uuid not null references public.content_items(id) on delete cascade,
 last_position_seconds integer not null default 0 check (last_position_seconds >= 0), played_at timestamptz not null default now()
);
create table if not exists public.device_sessions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 device_label text, platform text not null check (platform in ('android_mobile','android_tablet','android_tv','android_tv_box','web')),
 last_seen_at timestamptz not null default now(), created_at timestamptz not null default now()
);
insert into public.content_categories(slug,title,sort_order) values ('live_tv','TV en vivo',1),('radio','Radios',2),('music','Música',3)
on conflict(slug) do update set title=excluded.title,sort_order=excluded.sort_order;
alter table public.content_categories enable row level security;
alter table public.content_items enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_favorites enable row level security;
alter table public.playback_history enable row level security;
alter table public.device_sessions enable row level security;
create policy "Anyone can read enabled categories" on public.content_categories for select to anon,authenticated using(is_enabled=true);
create policy "Anyone can read active catalog" on public.content_items for select to anon,authenticated using(is_active=true);
create policy "Users read own profile" on public.user_profiles for select to authenticated using((select auth.uid())=user_id);
create policy "Users insert own profile" on public.user_profiles for insert to authenticated with check((select auth.uid())=user_id);
create policy "Users update own profile" on public.user_profiles for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users read own preferences" on public.user_preferences for select to authenticated using((select auth.uid())=user_id);
create policy "Users insert own preferences" on public.user_preferences for insert to authenticated with check((select auth.uid())=user_id);
create policy "Users update own preferences" on public.user_preferences for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users manage own favorites" on public.user_favorites for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users manage own playback history" on public.playback_history for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Users manage own device sessions" on public.device_sessions for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create index if not exists content_items_category_active_order_idx on public.content_items(category_id,is_active,sort_order);
create index if not exists playback_history_user_played_idx on public.playback_history(user_id,played_at desc);
create index if not exists device_sessions_user_seen_idx on public.device_sessions(user_id,last_seen_at desc);
