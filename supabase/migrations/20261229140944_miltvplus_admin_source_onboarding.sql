-- Secure provider onboarding for the MILTVPLUS admin backend.
-- New providers remain disabled until a human verifies distribution rights.
-- Secrets and stream URLs never enter the client catalog.

CREATE TABLE private.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('content_source_registered')),
  resource_id uuid NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.admin_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE private.admin_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE private.admin_audit_log TO service_role;

CREATE INDEX admin_audit_log_resource_created_idx
  ON private.admin_audit_log (resource_id, created_at DESC);

CREATE UNIQUE INDEX content_sources_provider_name_lower_uidx
  ON private.content_sources (lower(provider_name));

CREATE OR REPLACE FUNCTION public.admin_list_content_sources()
RETURNS TABLE (
  id uuid,
  provider_name text,
  base_url text,
  auth_method text,
  license_reference text,
  license_verified_at timestamptz,
  is_enabled boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    s.id,
    s.provider_name,
    s.base_url,
    s.auth_method,
    s.license_reference,
    s.license_verified_at,
    s.is_enabled,
    s.created_at,
    s.updated_at
  FROM private.content_sources AS s
  ORDER BY s.created_at DESC, s.provider_name ASC;
$function$;

CREATE OR REPLACE FUNCTION public.admin_register_content_source(
  p_provider_name text,
  p_base_url text,
  p_license_reference text,
  p_actor_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_source_id uuid;
  v_provider_name text := pg_catalog.btrim(p_provider_name);
  v_base_url text := pg_catalog.btrim(p_base_url);
  v_license_reference text := pg_catalog.btrim(p_license_reference);
BEGIN
  IF p_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A verified administrator identity is required.';
  END IF;

  IF v_provider_name IS NULL OR pg_catalog.char_length(v_provider_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Provider name must contain between 2 and 120 characters.';
  END IF;

  IF v_base_url IS NULL
     OR pg_catalog.char_length(v_base_url) > 500
     OR v_base_url !~* '^https://[^/?#@]+(/[^?#]*)?$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Provider URL must be HTTPS and cannot contain credentials, query parameters, or fragments.';
  END IF;

  IF v_license_reference IS NULL OR pg_catalog.char_length(v_license_reference) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A license or distribution-rights reference is required.';
  END IF;

  INSERT INTO private.content_sources (
    provider_name, base_url, auth_method, license_reference, license_verified_at, is_enabled
  )
  VALUES (
    v_provider_name, v_base_url, 'none', v_license_reference, NULL, false
  )
  RETURNING id INTO v_source_id;

  INSERT INTO private.admin_audit_log (actor_user_id, action, resource_id, details)
  VALUES (
    p_actor_user_id, 'content_source_registered', v_source_id,
    pg_catalog.jsonb_build_object('provider_name', v_provider_name)
  );

  RETURN v_source_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_content_sources() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_register_content_source(text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_content_sources() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_register_content_source(text, text, text, uuid) TO service_role;
