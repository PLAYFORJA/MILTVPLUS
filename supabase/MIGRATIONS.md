# Historial sincronizado

Estas versiones coinciden con el ledger remoto de Supabase. No renumerar ni volver a aplicar sobre la base remota.

1. `20261229131503_mil_tvplus_core_schema.sql`
2. `20261229132900_miltvplus_security_hardening.sql`
3. `20261229133018_miltvplus_catalog_and_stream_security.sql`
4. `20261229133119_miltvplus_private_source_indexes.sql`
5. `20261229133209_miltvplus_catalog_metadata_privacy.sql`

Al desarrollar una nueva modificación, crear una migración nueva y versionada; no editar una migración que ya se aplicó en producción.
