-- Admin catalogue lifecycle: rights attestation, private streams, drafts and publication.
-- All RPCs are SECURITY INVOKER and executable only by service_role.

ALTER TABLE private.admin_audit_log
  DROP CONSTRAINT admin_audit_log_action_check;

ALTER TABLE private.admin_audit_log
  ADD CONSTRAINT admin_audit_log_action_check
  CHECK (action IN (
    'content_source_registered',
    'content_source_verified',
    'content_item_registered',
    'content_item_published',
    'content_item_unpublished'
  ));

GRANT SELECT, INSERT, UPDATE ON TABLE public.content_items TO service_role;
GRANT SELECT ON TABLE public.content_categories TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE private.content_streams TO service_role;
GRANT SELECT, INSERT ON TABLE private.admin_audit_log TO service_role;

CREATE OR REPLACE FUNCTION public.admin_verify_content_source(
  p_source_id uuid,
  p_license_reference text,
  p_actor_user_id uuid,
  p_confirm_distribution_rights boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_license_reference text := pg_catalog.btrim(p_license_reference);
  v_provider_name text;
BEGIN
  IF p_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A verified administrator identity is required.';
  END IF;
  IF p_confirm_distribution_rights IS DISTINCT FROM true THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Explicit confirmation of distribution rights is required.';
  END IF;
  IF p_source_id IS NULL OR v_license_reference IS NULL
     OR pg_catalog.char_length(v_license_reference) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid source and license reference are required.';
  END IF;

  UPDATE private.content_sources AS source
  SET license_reference = v_license_reference,
      license_verified_at = pg_catalog.now(),
      is_enabled = true,
      updated_at = pg_catalog.now()
  WHERE source.id = p_source_id
  RETURNING source.provider_name INTO v_provider_name;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Provider not found.';
  END IF;

  INSERT INTO private.admin_audit_log (actor_user_id, action, resource_id, details)
  VALUES (
    p_actor_user_id, 'content_source_verified', p_source_id,
    pg_catalog.jsonb_build_object('provider_name', v_provider_name, 'license_reference', v_license_reference)
  );
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_register_content_item(
  p_actor_user_id uuid,
  p_category_slug text,
  p_title text,
  p_source_id uuid,
  p_relative_path text,
  p_stream_type text,
  p_description text DEFAULT NULL,
  p_artwork_url text DEFAULT NULL,
  p_display_number integer DEFAULT NULL,
  p_is_featured boolean DEFAULT false,
  p_sort_order integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_category_id uuid;
  v_item_id uuid;
  v_source_name text;
  v_title text := pg_catalog.btrim(p_title);
  v_path text := pg_catalog.btrim(p_relative_path);
  v_artwork text := NULLIF(pg_catalog.btrim(p_artwork_url), '');
  v_description text := NULLIF(pg_catalog.btrim(p_description), '');
BEGIN
  IF p_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A verified administrator identity is required.';
  END IF;
  IF p_category_slug NOT IN ('live_tv', 'radio', 'music') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Only TV en vivo, Radios and Música are allowed.';
  END IF;
  IF v_title IS NULL OR pg_catalog.char_length(v_title) NOT BETWEEN 1 AND 140 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Content title must contain between 1 and 140 characters.';
  END IF;
  IF v_description IS NOT NULL AND pg_catalog.char_length(v_description) > 2000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Description cannot exceed 2000 characters.';
  END IF;
  IF p_display_number IS NOT NULL AND p_display_number <= 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Display number must be positive.';
  END IF;
  IF p_sort_order IS NULL OR p_sort_order < 0 OR p_sort_order > 1000000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Sort order must be between 0 and 1000000.';
  END IF;
  IF v_artwork IS NOT NULL AND (
    pg_catalog.char_length(v_artwork) > 1000
    OR v_artwork !~* '^https://[^/?#@]+(/[^?#]*)?$'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Artwork URL must be HTTPS without credentials, query parameters or fragments.';
  END IF;
  IF v_path IS NULL
     OR pg_catalog.char_length(v_path) > 1000
     OR v_path ~* '^https?://'
     OR v_path ~* '(^|[?&])(username|password|token|access_token|auth|api_key|key)='
     OR v_path ~ '(^|/)\.\.(/|$)'
     OR v_path ~ '[[:cntrl:]]'
     OR v_path ~ '#'
     OR v_path ~ '^[[:space:]]' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Stream path must be relative and cannot contain full URLs, credentials, traversal or fragments.';
  END IF;
  IF p_stream_type NOT IN ('hls', 'dash', 'mp3', 'aac', 'direct') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unsupported stream type.';
  END IF;
  IF p_category_slug = 'live_tv' AND p_stream_type NOT IN ('hls', 'dash', 'direct') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'TV en vivo requires HLS, DASH or direct video.';
  END IF;
  IF p_category_slug IN ('radio', 'music') AND p_stream_type NOT IN ('hls', 'mp3', 'aac', 'direct') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Radios and Música require HLS or an audio-compatible stream type.';
  END IF;

  SELECT category.id INTO v_category_id
  FROM public.content_categories AS category
  WHERE category.slug = p_category_slug AND category.is_enabled = true;
  IF v_category_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The selected module is not enabled.';
  END IF;

  SELECT source.provider_name INTO v_source_name
  FROM private.content_sources AS source
  WHERE source.id = p_source_id
    AND source.is_enabled = true
    AND source.license_verified_at IS NOT NULL;
  IF v_source_name IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The provider must be enabled and have verified distribution rights.';
  END IF;

  INSERT INTO public.content_items (
    category_id, title, description, artwork_url, display_number,
    is_featured, is_active, sort_order
  )
  VALUES (
    v_category_id, v_title, v_description, v_artwork, p_display_number,
    COALESCE(p_is_featured, false), false, p_sort_order
  )
  RETURNING id INTO v_item_id;

  INSERT INTO private.content_streams (
    content_item_id, source_id, relative_path, stream_type,
    is_primary, is_enabled, sort_order
  )
  VALUES (v_item_id, p_source_id, v_path, p_stream_type, true, false, 0);

  INSERT INTO private.admin_audit_log (actor_user_id, action, resource_id, details)
  VALUES (
    p_actor_user_id, 'content_item_registered', v_item_id,
    pg_catalog.jsonb_build_object(
      'category_slug', p_category_slug, 'title', v_title,
      'provider_name', v_source_name, 'stream_type', p_stream_type
    )
  );
  RETURN v_item_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_publish_content_item(
  p_content_item_id uuid,
  p_actor_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_title text;
  v_enabled_streams integer;
BEGIN
  IF p_actor_user_id IS NULL OR p_content_item_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Administrator and content identifiers are required.';
  END IF;

  SELECT item.title INTO v_title
  FROM public.content_items AS item
  WHERE item.id = p_content_item_id;
  IF v_title IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Content item not found.';
  END IF;

  UPDATE private.content_streams AS stream
  SET is_enabled = true
  FROM private.content_sources AS source
  WHERE stream.content_item_id = p_content_item_id
    AND source.id = stream.source_id
    AND source.is_enabled = true
    AND source.license_verified_at IS NOT NULL;
  GET DIAGNOSTICS v_enabled_streams = ROW_COUNT;

  IF v_enabled_streams = 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'No stream has a currently verified and enabled provider.';
  END IF;

  UPDATE public.content_items SET is_active = true WHERE id = p_content_item_id;
  INSERT INTO private.admin_audit_log (actor_user_id, action, resource_id, details)
  VALUES (p_actor_user_id, 'content_item_published', p_content_item_id, pg_catalog.jsonb_build_object('title', v_title));
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_unpublish_content_item(
  p_content_item_id uuid,
  p_actor_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_title text;
BEGIN
  IF p_actor_user_id IS NULL OR p_content_item_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Administrator and content identifiers are required.';
  END IF;

  UPDATE public.content_items SET is_active = false
  WHERE id = p_content_item_id
  RETURNING title INTO v_title;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Content item not found.';
  END IF;

  UPDATE private.content_streams SET is_enabled = false WHERE content_item_id = p_content_item_id;
  INSERT INTO private.admin_audit_log (actor_user_id, action, resource_id, details)
  VALUES (p_actor_user_id, 'content_item_unpublished', p_content_item_id, pg_catalog.jsonb_build_object('title', v_title));
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_content_items()
RETURNS TABLE (
  item_id uuid,
  category_slug text,
  title text,
  description text,
  artwork_url text,
  display_number integer,
  is_featured boolean,
  is_active boolean,
  source_id uuid,
  source_name text,
  stream_type text,
  stream_enabled boolean,
  created_at timestamptz
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    item.id,
    category.slug,
    item.title,
    item.description,
    item.artwork_url,
    item.display_number,
    item.is_featured,
    item.is_active,
    stream.source_id,
    source.provider_name,
    stream.stream_type,
    COALESCE(stream.is_enabled, false),
    item.created_at
  FROM public.content_items AS item
  JOIN public.content_categories AS category ON category.id = item.category_id
  LEFT JOIN LATERAL (
    SELECT candidate.source_id, candidate.stream_type, candidate.is_enabled
    FROM private.content_streams AS candidate
    WHERE candidate.content_item_id = item.id
    ORDER BY candidate.is_primary DESC, candidate.sort_order ASC, candidate.created_at DESC
    LIMIT 1
  ) AS stream ON true
  LEFT JOIN private.content_sources AS source ON source.id = stream.source_id
  ORDER BY category.sort_order ASC, item.sort_order ASC, item.title ASC;
$function$;

REVOKE ALL ON FUNCTION public.admin_verify_content_source(uuid, text, uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_register_content_item(uuid, text, text, uuid, text, text, text, text, integer, boolean, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_publish_content_item(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_unpublish_content_item(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_list_content_items() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_verify_content_source(uuid, text, uuid, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_register_content_item(uuid, text, text, uuid, text, text, text, text, integer, boolean, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_publish_content_item(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_unpublish_content_item(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_content_items() TO service_role;
