-- MILTVPLUS settings shown in the approved reference design.
ALTER TABLE public.app_settings
  ADD COLUMN playback_quality text NOT NULL DEFAULT 'auto'
    CHECK (playback_quality IN ('auto', '1080p', '720p', '480p')),
  ADD COLUMN subtitles_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN audio_language text NOT NULL DEFAULT 'Español'
    CHECK (audio_language IN ('Español', 'English', 'Português', 'Original')),
  ADD COLUMN playback_speed numeric(3,2) NOT NULL DEFAULT 1.00
    CHECK (playback_speed IN (0.50, 0.75, 1.00, 1.25, 1.50, 2.00));

GRANT SELECT (playback_quality, subtitles_enabled, audio_language, playback_speed),
      INSERT (playback_quality, subtitles_enabled, audio_language, playback_speed),
      UPDATE (playback_quality, subtitles_enabled, audio_language, playback_speed)
ON TABLE public.app_settings TO authenticated;

CREATE TABLE public.notification_preferences (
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

CREATE POLICY "Users manage own notification preferences"
ON public.notification_preferences
FOR ALL TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TABLE public.user_devices (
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

CREATE INDEX user_devices_user_last_seen_idx
ON public.user_devices (user_id, last_seen_at DESC);

ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_devices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_devices TO authenticated;

CREATE POLICY "Users manage own registered devices"
ON public.user_devices
FOR ALL TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

REVOKE TRUNCATE, TRIGGER, REFERENCES
ON TABLE public.notification_preferences, public.user_devices
FROM anon, authenticated;
