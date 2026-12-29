# Historial sincronizado

Estas versiones coinciden con el ledger remoto de Supabase. No renumerar ni volver a aplicar sobre la base remota.

1. `20261229131503_mil_tvplus_core_schema.sql`
2. `20261229132900_miltvplus_security_hardening.sql`
3. `20261229133018_miltvplus_catalog_and_stream_security.sql`
4. `20261229133119_miltvplus_private_source_indexes.sql`
5. `20261229133209_miltvplus_catalog_metadata_privacy.sql`
6. `20261229135554_miltvplus_backend_private_access.sql`
7. `20261229140258_miltvplus_private_tables_rls.sql`
8. `20261229140944_miltvplus_admin_source_onboarding.sql`
9. `20261229142631_miltvplus_catalog_management.sql`

La octava migración crea auditoría privada y RPC de registro de proveedores. La novena añade la verificación expresa de derechos de distribución, el alta de contenido como borrador, la publicación y retirada, y una consulta privada del catálogo administrativo.

Los RPC administrativos son SECURITY INVOKER y solo se pueden ejecutar con service_role. La Edge Function valida JWT y `app_metadata.role = admin` antes de llamar esos RPC. Las funciones de registro crean streams deshabilitados; la publicación exige una fuente habilitada y con `license_verified_at` registrado.

La novena migración no carga canales, radios, canciones, proveedores ni programas EPG. Solo añade operaciones y controles para registrar datos autorizados.

Al desarrollar una nueva modificación, crear una migración nueva y versionada; no editar una migración que ya se aplicó en producción.
