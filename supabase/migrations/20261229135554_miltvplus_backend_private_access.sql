-- Grant backend-only access to provider and stream records.
-- service_role bypasses RLS, but needs explicit schema and table privileges.
GRANT USAGE ON SCHEMA private TO service_role;
GRANT ALL PRIVILEGES ON TABLE
  private.content_sources,
  private.content_streams
TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA private
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA private
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;

-- Remove table-wide SELECT inherited by public client roles and expose only safe catalogue fields.
REVOKE SELECT ON TABLE public.content_items FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, category_id, title, description, artwork_url, country_code, language_code,
  is_featured, is_active, sort_order, created_at, updated_at,
  display_number, content_rating, is_premium, available_from, available_until, timezone
) ON TABLE public.content_items TO anon, authenticated;
