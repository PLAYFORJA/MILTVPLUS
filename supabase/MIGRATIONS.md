# Historial sincronizado

Estas diez versiones coinciden con el ledger remoto de Supabase. No renumerar ni volver a aplicarlas sobre la base remota.

1. `20261229131503_mil_tvplus_core_schema.sql`
2. `20261229132900_miltvplus_security_hardening.sql`
3. `20261229133018_miltvplus_catalog_and_stream_security.sql`
4. `20261229133119_miltvplus_private_source_indexes.sql`
5. `20261229133209_miltvplus_catalog_metadata_privacy.sql`
6. `20261229135554_miltvplus_backend_private_access.sql`
7. `20261229140258_miltvplus_private_tables_rls.sql`
8. `20261229140944_miltvplus_admin_source_onboarding.sql`
9. `20261229142631_miltvplus_catalog_management.sql`
10. `20261229143757_miltvplus_public_playback_resolution.sql`

La octava migración crea auditoría privada y RPC de registro de proveedores. La novena agrega verificación expresa de derechos, alta de contenido como borrador, publicación y retirada, y consulta del catálogo administrativo.

La décima crea `public.resolve_public_content_stream`. La función es `SECURITY INVOKER`, fija `search_path` vacío y solo concede `EXECUTE` a `service_role`; `anon` y `authenticated` no pueden ejecutarla.

El resolver entrega la señal solo cuando el elemento está activo, el módulo está habilitado, el stream está habilitado y el proveedor tiene licencia verificada. La Edge Function `public-playback` usa ese RPC de forma privada y no devuelve secretos Vault al navegador.

El repositorio ahora debe conservar este archivo de migración y las fuentes de las dos Edge Functions. No volver a aplicar la migración décima: ya figura en la base remota.

Al desarrollar una nueva modificación, crear una migración nueva y versionada; no editar migraciones ya aplicadas en producción.
