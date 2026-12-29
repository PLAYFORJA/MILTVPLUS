# Historial sincronizado

Estas versiones coinciden con el ledger remoto de Supabase. No renumerar ni volver a aplicar sobre la base remota.

1. 20261229131503_mil_tvplus_core_schema.sql
2. 20261229132900_miltvplus_security_hardening.sql
3. 20261229133018_miltvplus_catalog_and_stream_security.sql
4. 20261229133119_miltvplus_private_source_indexes.sql
5. 20261229133209_miltvplus_catalog_metadata_privacy.sql
6. 20261229135554_miltvplus_backend_private_access.sql
7. 20261229140258_miltvplus_private_tables_rls.sql
8. 20261229140944_miltvplus_admin_source_onboarding.sql

La sexta migración reserva el acceso a proveedores y streams al rol de backend service_role. La séptima activa RLS en ambas tablas privadas y niega acceso a roles cliente. La octava crea la auditoría privada, evita nombres duplicados de proveedores y añade RPC administrativos ejecutables exclusivamente por service_role.

La octava migración no crea proveedores, canales, emisoras, canciones ni streams. El registro de una fuente exige una referencia de derechos de distribución y crea la fuente deshabilitada, sin credenciales y sin licencia verificada.

La Edge Function admin-content valida el JWT y el rol administrado app_metadata.role = admin antes de llamar a esos RPC.

Al desarrollar una nueva modificación, crear una migración nueva y versionada; no editar una migración que ya se aplicó en producción.
