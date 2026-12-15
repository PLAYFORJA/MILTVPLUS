-- MILTVPLUS no longer supports notifications or Web Push.
-- Both tables were verified empty before this migration was prepared.
DROP TABLE IF EXISTS public.push_subscriptions;
DROP TABLE IF EXISTS public.notification_preferences;
