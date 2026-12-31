# Historial de migraciones

Las diez primeras versiones coinciden con el ledger remoto original. No renumerar, editar ni volver a aplicar esas diez migraciones sobre la base remota.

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

## Migración adicional de sincronización central

11. `20261231100000_miltvplus_automatic_catalog_sync.sql`

La undécima migración es aditiva. Añade rutas relativas de feed M3U/XMLTV y estado de sincronización a `private.content_sources`, historial privado de ejecuciones, índices de unicidad, RPCs exclusivos de `service_role`, secretos internos en Supabase Vault y un trabajo `pg_cron` que despierta la Edge Function `catalog-sync` cada 15 minutos. Cada fuente se agenda para volver a consultarse cada seis horas.

El RPC `admin_register_automated_source` utiliza las funciones preexistentes para registrar el proveedor, confirmar los derechos declarados y dejar la fuente habilitada en una única operación transaccional. La función de sincronización reclama fuentes vencidas con `FOR UPDATE SKIP LOCKED`, procesa M3U/XMLTV en el servidor y escribe en el catálogo central; nunca entrega URLs de streams al cliente público.

La ingesta solo acepta HTTPS sin credenciales, feeds y streams de la misma base de origen, rutas relativas y categorías `live_tv`, `radio` y `music`. No se cargan películas, series ni VOD. Los errores quedan registrados y se reintentan con un intervalo de una hora.

La Edge Function `catalog-sync` debe desplegarse junto con sus archivos compartidos de parser. La función `admin-content` también debe actualizarse para incluir el registro de fuente automatizada y el estado de sincronización. La función `public-playback` y su resolver no se sustituyen.

No modificar las diez migraciones existentes ni borrar historial de migraciones. Los cambios futuros deben crear otra migración con timestamp único.
