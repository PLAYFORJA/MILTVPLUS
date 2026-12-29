-- Least-privilege grants, category-aware catalogue visibility, FK indexes and timestamps.
REVOKE ALL PRIVILEGES ON TABLE
  public.content_categories, public.content_items, public.user_profiles,
  public.user_preferences, public.user_favorites, public.playback_history,
  public.device_sessions
FROM anon, authenticated;

GRANT SELECT ON TABLE public.content_categories, public.content_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_profiles, public.user_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_favorites, public.playback_history, public.device_sessions
TO authenticated;

DROP POLICY IF EXISTS "Anyone can read active catalog" ON public.content_items;
CREATE POLICY "Anyone can read active catalog"
ON public.content_items FOR SELECT TO anon, authenticated
USING (
  is_active = true
  AND EXISTS (
    SELECT 1 FROM public.content_categories AS category
    WHERE category.id = content_items.category_id
      AND category.is_enabled = true
  )
);

CREATE INDEX IF NOT EXISTS playback_history_content_item_id_idx
  ON public.playback_history (content_item_id);
CREATE INDEX IF NOT EXISTS user_favorites_content_item_id_idx
  ON public.user_favorites (content_item_id);

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.set_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS content_items_set_updated_at ON public.content_items;
CREATE TRIGGER content_items_set_updated_at BEFORE UPDATE ON public.content_items
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS user_profiles_set_updated_at ON public.user_profiles;
CREATE TRIGGER user_profiles_set_updated_at BEFORE UPDATE ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS user_preferences_set_updated_at ON public.user_preferences;
CREATE TRIGGER user_preferences_set_updated_at BEFORE UPDATE ON public.user_preferences
FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
