-- MILTVPLUS: authenticated clients must not receive schema-management privileges.
-- RLS controls row access; these table-level privileges are separate from RLS
-- and are not required by the app's CRUD flows.
REVOKE TRUNCATE, TRIGGER, REFERENCES
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;
