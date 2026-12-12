-- Persist a preferred subtitle language and enforce MFA as a restrictive RLS guard.
-- Existing playback preferences are preserved; the new field defaults to the same original-track behavior.

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS subtitle_language text NOT NULL DEFAULT 'original'
    CHECK (subtitle_language IN ('original', 'es', 'en', 'pt', 'fr', 'de', 'it', 'ja'));

GRANT SELECT (subtitle_language), INSERT (subtitle_language), UPDATE (subtitle_language)
ON TABLE public.app_settings TO authenticated;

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
