-- Cookie consent must be explicit. The previous true default was applied
-- automatically by the auth.users trigger, so existing true values cannot be
-- treated as verified user consent. Ask users to opt in again.
UPDATE public.app_settings
SET cookies_accepted = false,
    updated_at = now()
WHERE cookies_accepted IS DISTINCT FROM false;

ALTER TABLE public.app_settings
  ALTER COLUMN cookies_accepted SET DEFAULT false;
