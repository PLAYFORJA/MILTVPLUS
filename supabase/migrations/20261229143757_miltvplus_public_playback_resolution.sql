-- Public playback resolver.
-- Only the trusted Edge Function role can execute this function.
-- The function itself remains SECURITY INVOKER and does not bypass RLS.

CREATE OR REPLACE FUNCTION public.resolve_public_content_stream(p_content_item_id uuid)
RETURNS TABLE (
  item_id uuid,
  title text,
  category_slug text,
  description text,
  artwork_url text,
  stream_type text,
  base_url text,
  relative_path text,
  auth_method text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    item.id,
    item.title,
    category.slug,
    item.description,
    item.artwork_url,
    stream.stream_type,
    source.base_url,
    stream.relative_path,
    source.auth_method
  FROM public.content_items AS item
  JOIN public.content_categories AS category
    ON category.id = item.category_id
  JOIN LATERAL (
    SELECT
      candidate.source_id,
      candidate.relative_path,
      candidate.stream_type
    FROM private.content_streams AS candidate
    WHERE candidate.content_item_id = item.id
      AND candidate.is_enabled = true
    ORDER BY candidate.is_primary DESC, candidate.sort_order ASC, candidate.created_at DESC
    LIMIT 1
  ) AS stream ON true
  JOIN private.content_sources AS source
    ON source.id = stream.source_id
  WHERE item.id = p_content_item_id
    AND item.is_active = true
    AND category.is_enabled = true
    AND source.is_enabled = true
    AND source.license_verified_at IS NOT NULL
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.resolve_public_content_stream(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_public_content_stream(uuid) TO service_role;
