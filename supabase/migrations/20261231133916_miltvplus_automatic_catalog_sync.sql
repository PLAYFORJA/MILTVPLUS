-- Centralized, scheduled catalogue ingestion for authorized HTTPS playlist feeds.
-- The ten baseline migrations are intentionally left unchanged.

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;

alter table private.content_sources
  add column if not exists playlist_path text,
  add column if not exists epg_path text,
  add column if not exists last_sync_status text not null default 'pending',
  add column if not exists last_sync_at timestamptz,
  add column if not exists next_sync_at timestamptz not null default now(),
  add column if not exists last_sync_error text,
  add column if not exists last_sync_counts jsonb not null default '{}'::jsonb;

alter table private.content_sources
  add constraint content_sources_playlist_path_relative
  check (
    playlist_path is null or (
      playlist_path <> ''
      and playlist_path !~ '^/'
      and playlist_path !~ '(^|/)\.\.(/|$)'
      and playlist_path !~ '[?#]'
      and playlist_path !~* '^https?://'
      and length(playlist_path) <= 1000
    )
  );

alter table private.content_sources
  add constraint content_sources_epg_path_relative
  check (
    epg_path is null or (
      epg_path <> ''
      and epg_path !~ '^/'
      and epg_path !~ '(^|/)\.\.(/|$)'
      and epg_path !~ '[?#]'
      and epg_path !~* '^https?://'
      and length(epg_path) <= 1000
    )
  );

alter table private.content_sources
  add constraint content_sources_sync_status_check
  check (last_sync_status = any (array['pending','running','success','error']));

alter table private.content_sources
  add constraint content_sources_sync_counts_object
  check (jsonb_typeof(last_sync_counts) = 'object');

create index if not exists content_sources_due_sync_idx
  on private.content_sources (next_sync_at)
  where is_enabled = true and license_verified_at is not null and playlist_path is not null;

create unique index if not exists content_streams_source_relative_path_uidx
  on private.content_streams (source_id, relative_path);

create unique index if not exists epg_programs_channel_time_uidx
  on public.epg_programs (content_item_id, starts_at, ends_at);

create table if not exists private.catalog_sync_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references private.content_sources(id) on delete cascade,
  status text not null default 'running' check (status = any (array['running','success','error'])),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  channels_seen integer not null default 0 check (channels_seen >= 0),
  channels_added integer not null default 0 check (channels_added >= 0),
  channels_updated integer not null default 0 check (channels_updated >= 0),
  channels_removed integer not null default 0 check (channels_removed >= 0),
  programs_imported integer not null default 0 check (programs_imported >= 0),
  parser_stats jsonb not null default '{}'::jsonb check (jsonb_typeof(parser_stats) = 'object'),
  error_message text
);

alter table private.catalog_sync_runs enable row level security;
revoke all on private.catalog_sync_runs from public, anon, authenticated;
grant all on private.catalog_sync_runs to service_role;

create or replace function public.admin_register_automated_source(
  p_provider_name text,
  p_base_url text,
  p_playlist_path text,
  p_epg_path text,
  p_license_reference text,
  p_actor_user_id uuid,
  p_confirm_distribution_rights boolean
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_source_id uuid;
begin
  if p_confirm_distribution_rights is distinct from true then
    raise exception using errcode = '22023', message = 'distribution_rights_confirmation_required';
  end if;
  if p_playlist_path is null or p_playlist_path = '' or length(p_playlist_path) > 1000
    or p_playlist_path ~ '^/' or p_playlist_path ~ '(^|/)\.\.(/|$)'
    or p_playlist_path ~ '[?#]' or p_playlist_path ~* '^https?://' then
    raise exception using errcode = '22023', message = 'playlist_path_invalid';
  end if;
  if p_epg_path is not null and (
    p_epg_path = '' or length(p_epg_path) > 1000 or p_epg_path ~ '^/'
    or p_epg_path ~ '(^|/)\.\.(/|$)' or p_epg_path ~ '[?#]'
    or p_epg_path ~* '^https?://'
  ) then
    raise exception using errcode = '22023', message = 'epg_path_invalid';
  end if;
  if p_base_url !~ '^https://[^/]+/?$' then
    raise exception using errcode = '22023', message = 'provider_url_must_be_https_without_credentials_or_query';
  end if;
  if length(coalesce(p_license_reference, '')) < 3 then
    raise exception using errcode = '22023', message = 'license_reference_required';
  end if;

  v_source_id := public.admin_register_content_source(
    p_provider_name, p_base_url, p_license_reference, p_actor_user_id
  );

  update private.content_sources
    set playlist_path = p_playlist_path,
        epg_path = p_epg_path,
        next_sync_at = now(),
        last_sync_status = 'pending',
        updated_at = now()
    where id = v_source_id;

  perform public.admin_verify_content_source(
    v_source_id, p_license_reference, p_actor_user_id, true
  );

  return v_source_id;
end;
$$;

revoke all on function public.admin_register_automated_source(text,text,text,text,text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_register_automated_source(text,text,text,text,text,uuid,boolean) to service_role;

create or replace function public.admin_list_catalog_sync_status()
returns table (
  id uuid,
  playlist_path text,
  epg_path text,
  last_sync_status text,
  last_sync_at timestamptz,
  next_sync_at timestamptz,
  last_sync_error text,
  last_sync_counts jsonb
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.playlist_path, s.epg_path, s.last_sync_status,
         s.last_sync_at, s.next_sync_at, s.last_sync_error, s.last_sync_counts
  from private.content_sources s
  order by s.created_at desc;
$$;

revoke all on function public.admin_list_catalog_sync_status() from public, anon, authenticated;
grant execute on function public.admin_list_catalog_sync_status() to service_role;

create or replace function public.catalog_sync_validate_secret(p_secret text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_secret is not null and length(p_secret) >= 32 and exists (
    select 1 from vault.decrypted_secrets
    where name = 'miltvplus_catalog_sync_token'
      and decrypted_secret = p_secret
  );
$$;

revoke all on function public.catalog_sync_validate_secret(text) from public, anon, authenticated;
grant execute on function public.catalog_sync_validate_secret(text) to service_role;

create or replace function public.catalog_sync_claim_due_sources()
returns table (
  run_id uuid,
  source_id uuid,
  provider_name text,
  base_url text,
  playlist_path text,
  epg_path text
)
language sql
set search_path = ''
as $$
  with due as (
    select s.id
    from private.content_sources s
    where s.is_enabled = true
      and s.license_verified_at is not null
      and s.playlist_path is not null
      and s.next_sync_at <= now()
      and s.last_sync_status <> 'running'
    order by s.next_sync_at, s.created_at
    for update skip locked
    limit 20
  ),
  claimed as (
    update private.content_sources s
      set next_sync_at = now() + interval '6 hours',
          last_sync_status = 'running',
          last_sync_error = null,
          updated_at = now()
    from due d
    where s.id = d.id
    returning s.id, s.provider_name, s.base_url, s.playlist_path, s.epg_path
  ),
  runs as (
    insert into private.catalog_sync_runs (source_id, status)
    select c.id, 'running' from claimed c
    returning id, source_id
  )
  select r.id, c.id, c.provider_name, c.base_url, c.playlist_path, c.epg_path
  from claimed c join runs r on r.source_id = c.id;
$$;

revoke all on function public.catalog_sync_claim_due_sources() from public, anon, authenticated;
grant execute on function public.catalog_sync_claim_due_sources() to service_role;

create or replace function public.catalog_sync_apply_source_result(
  p_run_id uuid,
  p_source_id uuid,
  p_items jsonb,
  p_programs jsonb,
  p_parser_stats jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_item jsonb;
  v_program jsonb;
  v_category_id uuid;
  v_item_id uuid;
  v_path text;
  v_title text;
  v_category_slug text;
  v_stream_type text;
  v_order integer := 0;
  v_added integer := 0;
  v_updated integer := 0;
  v_removed integer := 0;
  v_programs integer := 0;
  v_source_enabled boolean;
  v_starts timestamptz;
  v_ends timestamptz;
  v_counts jsonb;
begin
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) = 0
    or jsonb_array_length(p_items) > 10000 then
    raise exception using errcode = '22023', message = 'invalid_catalog_items_array';
  end if;
  if p_programs is not null and (
    jsonb_typeof(p_programs) <> 'array' or jsonb_array_length(p_programs) > 50000
  ) then
    raise exception using errcode = '22023', message = 'invalid_epg_programs_array';
  end if;

  select s.is_enabled and s.license_verified_at is not null
    into v_source_enabled
  from private.content_sources s
  where s.id = p_source_id
  for update;
  if v_source_enabled is distinct from true then
    raise exception using errcode = 'P0002', message = 'verified_source_not_found';
  end if;

  update private.content_streams cs
    set is_enabled = false
  where cs.source_id = p_source_id
    and not exists (
      select 1 from jsonb_array_elements(p_items) as item(value)
      where item.value->>'relativePath' = cs.relative_path
    );
  get diagnostics v_removed = row_count;

  update public.content_items ci
    set is_active = exists (
      select 1 from private.content_streams cs
      where cs.content_item_id = ci.id and cs.is_enabled = true
    ),
    updated_at = now()
  where ci.id in (select cs.content_item_id from private.content_streams cs where cs.source_id = p_source_id);

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_order := v_order + 1;
    v_path := btrim(coalesce(v_item->>'relativePath', ''));
    v_title := btrim(coalesce(v_item->>'title', ''));
    v_category_slug := v_item->>'categorySlug';
    v_stream_type := v_item->>'streamType';

    if v_path = '' or length(v_path) > 1000 or v_path ~ '^/'
      or v_path ~ '(^|/)\.\.(/|$)' or v_path ~ '[?#]'
      or v_path ~* '^https?://' or v_path ~* '(^|[?&])(username|password|token|access_token|auth|api_key|key)=' then
      raise exception using errcode = '22023', message = 'unsafe_relative_stream_path';
    end if;
    if v_title = '' or length(v_title) > 200 then
      raise exception using errcode = '22023', message = 'invalid_channel_title';
    end if;
    if v_category_slug not in ('live_tv','radio','music') then
      raise exception using errcode = '22023', message = 'invalid_content_category';
    end if;
    if v_stream_type not in ('hls','dash','mp3','aac','direct') then
      raise exception using errcode = '22023', message = 'invalid_stream_type';
    end if;

    select c.id into v_category_id
    from public.content_categories c
    where c.slug = v_category_slug and c.is_enabled = true;
    if v_category_id is null then
      raise exception using errcode = '22023', message = 'content_category_disabled';
    end if;

    select cs.content_item_id into v_item_id
    from private.content_streams cs
    where cs.source_id = p_source_id and cs.relative_path = v_path;

    if v_item_id is null then
      insert into public.content_items (
        category_id, title, description, artwork_url, display_number,
        country_code, language_code, is_featured, is_active, sort_order
      ) values (
        v_category_id,
        v_title,
        nullif(left(coalesce(v_item->>'description',''), 2000), ''),
        case
          when coalesce(v_item->>'artworkUrl','') ~ '^https://'
            and coalesce(v_item->>'artworkUrl','') !~ '[?#]'
            and coalesce(v_item->>'artworkUrl','') !~* '^https://[^/]*@'
          then left(v_item->>'artworkUrl', 1000)
          else null
        end,
        case when coalesce(v_item->>'displayNumber','') ~ '^[1-9][0-9]{0,4}$' then (v_item->>'displayNumber')::integer else v_order end,
        case when upper(coalesce(v_item->>'countryCode','')) ~ '^[A-Z]{2}$' then upper(v_item->>'countryCode')::character(2) else null end,
        case when coalesce(v_item->>'languageCode','') ~ '^[A-Za-z0-9-]{2,12}$' then left(v_item->>'languageCode',12) else null end,
        false, true, v_order
      ) returning id into v_item_id;
      v_added := v_added + 1;
    else
      update public.content_items
      set category_id = v_category_id,
          title = v_title,
          description = nullif(left(coalesce(v_item->>'description',''), 2000), ''),
          artwork_url = case
            when coalesce(v_item->>'artworkUrl','') ~ '^https://'
              and coalesce(v_item->>'artworkUrl','') !~ '[?#]'
              and coalesce(v_item->>'artworkUrl','') !~* '^https://[^/]*@'
            then left(v_item->>'artworkUrl', 1000)
            else null
          end,
          display_number = case when coalesce(v_item->>'displayNumber','') ~ '^[1-9][0-9]{0,4}$' then (v_item->>'displayNumber')::integer else v_order end,
          country_code = case when upper(coalesce(v_item->>'countryCode','')) ~ '^[A-Z]{2}$' then upper(v_item->>'countryCode')::character(2) else null end,
          language_code = case when coalesce(v_item->>'languageCode','') ~ '^[A-Za-z0-9-]{2,12}$' then left(v_item->>'languageCode',12) else null end,
          is_active = true,
          sort_order = v_order,
          updated_at = now()
      where id = v_item_id;
      v_updated := v_updated + 1;
    end if;

    insert into private.content_streams (
      content_item_id, source_id, relative_path, stream_type, is_primary, is_enabled, sort_order
    ) values (
      v_item_id, p_source_id, v_path, v_stream_type, true, true, v_order
    )
    on conflict (source_id, relative_path) do update
      set content_item_id = excluded.content_item_id,
          stream_type = excluded.stream_type,
          is_primary = true,
          is_enabled = true,
          sort_order = excluded.sort_order;

    update public.content_items set is_active = true, updated_at = now() where id = v_item_id;
  end loop;

  if p_programs is not null then
    delete from public.epg_programs ep
    where ep.content_item_id in (
      select cs.content_item_id from private.content_streams cs
      where cs.source_id = p_source_id and cs.is_enabled = true
    );

    for v_program in select value from jsonb_array_elements(p_programs)
    loop
      v_path := btrim(coalesce(v_program->>'relativePath',''));
      v_title := btrim(coalesce(v_program->>'title',''));
      if v_path = '' or v_title = '' or length(v_title) > 250 then continue; end if;
      select cs.content_item_id into v_item_id
      from private.content_streams cs
      where cs.source_id = p_source_id and cs.relative_path = v_path and cs.is_enabled = true;
      if v_item_id is null then continue; end if;
      begin
        v_starts := (v_program->>'startsAt')::timestamptz;
        v_ends := (v_program->>'endsAt')::timestamptz;
      exception when others then
        continue;
      end;
      if v_starts is null or v_ends is null or v_ends <= v_starts
        or v_ends - v_starts > interval '24 hours' then continue; end if;
      insert into public.epg_programs (content_item_id, title, description, starts_at, ends_at)
      values (v_item_id, v_title, nullif(left(coalesce(v_program->>'description',''), 2000), ''), v_starts, v_ends)
      on conflict (content_item_id, starts_at, ends_at) do update
        set title = excluded.title, description = excluded.description;
      v_programs := v_programs + 1;
    end loop;
  end if;

  v_counts := jsonb_build_object(
    'channels', v_added + v_updated,
    'added', v_added,
    'updated', v_updated,
    'removed', v_removed,
    'programs', v_programs
  );

  update private.catalog_sync_runs
    set status = 'success',
        finished_at = now(),
        channels_seen = v_added + v_updated,
        channels_added = v_added,
        channels_updated = v_updated,
        channels_removed = v_removed,
        programs_imported = v_programs,
        parser_stats = case when jsonb_typeof(p_parser_stats) = 'object' then p_parser_stats else '{}'::jsonb end
    where id = p_run_id and source_id = p_source_id;

  update private.content_sources
    set last_sync_status = 'success',
        last_sync_at = now(),
        next_sync_at = now() + interval '6 hours',
        last_sync_error = null,
        last_sync_counts = v_counts,
        updated_at = now()
    where id = p_source_id;

  return v_counts;
end;
$$;

revoke all on function public.catalog_sync_apply_source_result(uuid,uuid,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.catalog_sync_apply_source_result(uuid,uuid,jsonb,jsonb,jsonb) to service_role;

create or replace function public.catalog_sync_fail_run(
  p_run_id uuid,
  p_source_id uuid,
  p_error text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update private.catalog_sync_runs
    set status = 'error',
        finished_at = now(),
        error_message = left(coalesce(p_error, 'catalog_sync_failed'), 500)
    where id = p_run_id and source_id = p_source_id;

  update private.content_sources
    set last_sync_status = 'error',
        last_sync_at = now(),
        next_sync_at = now() + interval '1 hour',
        last_sync_error = left(coalesce(p_error, 'catalog_sync_failed'), 500),
        updated_at = now()
    where id = p_source_id;
end;
$$;

revoke all on function public.catalog_sync_fail_run(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.catalog_sync_fail_run(uuid,uuid,text) to service_role;

-- A secret is generated inside Vault. Only the cron job and service-role-only
-- validator can use it; it never enters the browser or the Git repository.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'miltvplus_catalog_sync_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'miltvplus_catalog_sync_token', 'Internal token for the MILTVPLUS scheduled catalogue sync');
  end if;
  if not exists (select 1 from vault.secrets where name = 'miltvplus_catalog_sync_url') then
    perform vault.create_secret('https://jubarndejgkwmwovqmzt.supabase.co/functions/v1/catalog-sync', 'miltvplus_catalog_sync_url', 'MILTVPLUS catalogue sync Edge Function URL');
  end if;
  if not exists (select 1 from vault.secrets where name = 'miltvplus_catalog_sync_apikey') then
    perform vault.create_secret('sb_publishable_6vd9PsUmCcAj_Bkd86pfWw_XkZi-CWN', 'miltvplus_catalog_sync_apikey', 'Public API key for the MILTVPLUS scheduled sync gateway');
  end if;
end;
$$;

grant usage on schema vault to service_role;
grant select on vault.decrypted_secrets to service_role;

select cron.schedule(
  'miltvplus-catalog-refresh',
  '*/15 * * * *',
  $cron$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'miltvplus_catalog_sync_url'),
      body := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'miltvplus_catalog_sync_apikey'),
        'x-miltvplus-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'miltvplus_catalog_sync_token')
      ),
      timeout_milliseconds := 5000
    );
  $cron$
)
where not exists (select 1 from cron.job where jobname = 'miltvplus-catalog-refresh');
