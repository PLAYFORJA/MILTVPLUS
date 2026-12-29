-- Enable row-level security on private provider and stream tables.
-- No policies are created for client roles: access is denied by default.
-- The trusted service_role has BYPASSRLS and receives explicit table privileges.

ALTER TABLE private.content_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.content_streams ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;

REVOKE ALL PRIVILEGES ON TABLE
  private.content_sources,
  private.content_streams
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  private.content_sources,
  private.content_streams
TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA private
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA private
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA private
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;
