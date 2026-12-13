-- The client reads public.users only. New rows are provisioned by the
-- SECURITY DEFINER auth.users trigger, so authenticated clients do not need
-- direct INSERT, UPDATE, or DELETE privileges on this table.
REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.users TO authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.users FROM anon, authenticated;
