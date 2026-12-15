-- Restore the notification tables still used by the main application.
-- The previous removal migration deleted these tables while main retained the
-- preferences and Web Push client. Recreate empty tables with the same MFA/RLS
-- boundary used by the other private account tables.
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  new_releases boolean NOT NULL DEFAULT true,
  new_movies boolean NOT NULL DEFAULT true,
  new_series boolean NOT NULL DEFAULT true,
  reminders boolean NOT NULL DEFAULT true,
  app_updates boolean NOT NULL DEFAULT false,
  account_activity boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (length(endpoint) BETWEEN 1 AND 2048),
  p256dh text NOT NULL CHECK (length(p256dh) BETWEEN 1 AND 256),
  auth text NOT NULL CHECK (length(auth) BETWEEN 1 AND 256),
  expiration_time timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx
  ON public.push_subscriptions(user_id);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.notification_preferences FROM public, anon, authenticated;
REVOKE ALL ON TABLE public.push_subscriptions FROM public, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated;

DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences"
  ON public.notification_preferences
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id AND (SELECT private.mfa_assurance_ok()))
  WITH CHECK ((SELECT auth.uid()) = user_id AND (SELECT private.mfa_assurance_ok()));

DROP POLICY IF EXISTS "Users manage own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users manage own push subscriptions"
  ON public.push_subscriptions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id AND (SELECT private.mfa_assurance_ok()))
  WITH CHECK ((SELECT auth.uid()) = user_id AND (SELECT private.mfa_assurance_ok()));

REVOKE TRUNCATE, TRIGGER, REFERENCES
  ON TABLE public.notification_preferences, public.push_subscriptions
  FROM anon, authenticated;
