-- MILTVPLUS catalogue expansion. No third-party streams or credentials are imported.
ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS display_number integer,
  ADD COLUMN IF NOT EXISTS content_rating text,
  ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS available_from timestamptz,
  ADD COLUMN IF NOT EXISTS available_until timestamptz,
  ADD COLUMN IF NOT EXISTS timezone text;

ALTER TABLE public.content_items
  ADD CONSTRAINT content_items_display_number_positive
    CHECK (display_number IS NULL OR display_number > 0),
  ADD CONSTRAINT content_items_availability_window
    CHECK (available_until IS NULL OR available_from IS NULL OR available_until > available_from);

ALTER TABLE public.content_items DROP COLUMN IF EXISTS stream_url;
ALTER TABLE public.content_items DROP COLUMN IF EXISTS stream_type;

CREATE TABLE IF NOT EXISTS public.content_genres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category_id uuid REFERENCES public.content_categories(id) ON DELETE CASCADE,
  is_enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_genres_slug_format CHECK (slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$')
);

CREATE TABLE IF NOT EXISTS public.content_item_genres (
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  genre_id uuid NOT NULL REFERENCES public.content_genres(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_item_id, genre_id)
);

CREATE TABLE IF NOT EXISTS public.epg_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  poster_url text,
  content_rating text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT epg_programs_valid_interval CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS content_genres_category_enabled_order_idx
  ON public.content_genres(category_id, is_enabled, sort_order);
CREATE INDEX IF NOT EXISTS content_item_genres_genre_id_idx
  ON public.content_item_genres(genre_id);
CREATE INDEX IF NOT EXISTS epg_programs_item_starts_idx
  ON public.epg_programs(content_item_id, starts_at);
CREATE INDEX IF NOT EXISTS epg_programs_ends_idx
  ON public.epg_programs(ends_at);

CREATE TABLE IF NOT EXISTS private.content_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_name text NOT NULL,
  base_url text NOT NULL,
  auth_method text NOT NULL DEFAULT 'none'
    CHECK (auth_method IN ('none', 'vault')),
  vault_secret_id uuid REFERENCES vault.secrets(id) ON DELETE RESTRICT,
  license_reference text,
  license_verified_at timestamptz,
  is_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_sources_https_only CHECK (base_url LIKE 'https://%'),
  CONSTRAINT content_sources_no_url_userinfo CHECK (base_url !~* '^https://[^/]*@'),
  CONSTRAINT content_sources_vault_required CHECK (
    (auth_method = 'vault' AND vault_secret_id IS NOT NULL)
    OR (auth_method = 'none' AND vault_secret_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS private.content_streams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES private.content_sources(id) ON DELETE RESTRICT,
  relative_path text NOT NULL,
  stream_type text NOT NULL CHECK (stream_type IN ('hls', 'dash', 'mp3', 'aac', 'direct')),
  is_primary boolean NOT NULL DEFAULT false,
  is_enabled boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_streams_relative_path_only CHECK (
    relative_path !~* '^https?://'
    AND relative_path !~* '(^|[?&])(username|password|token|access_token|auth|api_key|key)='
    AND relative_path !~* '(^|/)\.\.(/|$)'
  )
);

CREATE INDEX IF NOT EXISTS content_streams_item_enabled_order_idx
  ON private.content_streams(content_item_id, is_enabled, sort_order);
CREATE INDEX IF NOT EXISTS content_streams_source_id_idx
  ON private.content_streams(source_id);

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS subtitles_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'es',
  ADD COLUMN IF NOT EXISTS startup_section text NOT NULL DEFAULT 'live_tv';

ALTER TABLE public.user_preferences
  ADD CONSTRAINT user_preferences_startup_section_check
    CHECK (startup_section IN ('live_tv', 'radio', 'music'));

ALTER TABLE public.device_sessions
  ADD COLUMN IF NOT EXISTS app_version text,
  ADD COLUMN IF NOT EXISTS os_version text,
  ADD COLUMN IF NOT EXISTS device_model text;

ALTER TABLE public.content_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_item_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epg_programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read enabled genres" ON public.content_genres;
CREATE POLICY "Anyone can read enabled genres"
ON public.content_genres FOR SELECT TO anon, authenticated
USING (
  is_enabled = true
  AND (category_id IS NULL OR EXISTS (
    SELECT 1 FROM public.content_categories AS category
    WHERE category.id = content_genres.category_id
      AND category.is_enabled = true
  ))
);

DROP POLICY IF EXISTS "Anyone can read genres for active content" ON public.content_item_genres;
CREATE POLICY "Anyone can read genres for active content"
ON public.content_item_genres FOR SELECT TO anon, authenticated
USING (EXISTS (
  SELECT 1 FROM public.content_items AS item
  JOIN public.content_categories AS category ON category.id = item.category_id
  WHERE item.id = content_item_genres.content_item_id
    AND item.is_active = true
    AND category.is_enabled = true
));

DROP POLICY IF EXISTS "Anyone can read active TV guide" ON public.epg_programs;
CREATE POLICY "Anyone can read active TV guide"
ON public.epg_programs FOR SELECT TO anon, authenticated
USING (EXISTS (
  SELECT 1
  FROM public.content_items AS item
  JOIN public.content_categories AS category ON category.id = item.category_id
  WHERE item.id = epg_programs.content_item_id
    AND item.is_active = true
    AND category.slug = 'live_tv'
    AND category.is_enabled = true
));

REVOKE ALL ON TABLE public.content_genres, public.content_item_genres, public.epg_programs FROM anon, authenticated;
GRANT SELECT ON TABLE public.content_genres, public.content_item_genres, public.epg_programs TO anon, authenticated;
REVOKE ALL ON TABLE private.content_sources, private.content_streams FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id, category_id, title, description, artwork_url, country_code, language_code,
  is_featured, is_active, sort_order, metadata, created_at, updated_at,
  display_number, content_rating, is_premium, available_from, available_until, timezone
) ON TABLE public.content_items TO anon, authenticated;

DROP TRIGGER IF EXISTS content_sources_set_updated_at ON private.content_sources;
CREATE TRIGGER content_sources_set_updated_at
BEFORE UPDATE ON private.content_sources
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
