# MILTVPLUS

Aplicación de entretenimiento para **Smart TV con Android y TV Box**. El alcance se mantiene limitado a **TV en vivo, Radios y Música**.

## Arquitectura de datos

Supabase (Postgres 17) es el backend. Las diez migraciones de `supabase/migrations/` están alineadas con el ledger remoto del proyecto `jubarndejgkwmwovqmzt`.

| Área | Tablas | Uso |
|---|---|---|
| Catálogo | `content_categories`, `content_items` | Los tres módulos y sus elementos |
| Clasificación | `content_genres`, `content_item_genres` | Géneros |
| TV | `epg_programs` | Guía electrónica de programación |
| Cuenta | `user_profiles`, `user_preferences` | Perfil y preferencias |
| Actividad | `user_favorites`, `playback_history`, `device_sessions` | Favoritos, reanudación y dispositivos |
| Proveedores | `private.content_sources`, `private.content_streams` | Fuentes y rutas de señal privadas |
| Auditoría | `private.admin_audit_log` | Altas, verificaciones y publicaciones |

Las tablas expuestas en `public` tienen RLS. El esquema `private` no está expuesto a los clientes. El resolver SQL de reproducción es `SECURITY INVOKER` y solo puede ejecutarlo `service_role`.

**El catálogo sigue vacío:** no hay canales, emisoras, canciones, programas EPG ni proveedores cargados. No se importan listas o enlaces de terceros sin autorización para distribuir ese contenido.

## Panel administrativo

El panel está disponible en `/admin`. No hay registro público: se necesita una cuenta Supabase Auth a la que un operador autorizado haya asignado `app_metadata.role = "admin"`. El backend valida el JWT y el rol en cada operación; no utiliza `user_metadata`.

Permite registrar proveedores, confirmar expresamente derechos de distribución, crear borradores, publicar o retirar contenido y revisar el catálogo. Un proveedor nuevo queda deshabilitado hasta su verificación. Un elemento nuevo queda como borrador con el stream deshabilitado.

La verificación de derechos es una declaración expresa del operador y queda auditada; no sustituye una revisión contractual independiente.

## Reproducción

Al seleccionar un canal o contenido publicado, el frontend llama a la Edge Function `public-playback`. Esta función está configurada con `verify_jwt = false` porque sirve señales públicas ya publicadas; aun así, exige el encabezado `apikey` con la publishable key del proyecto. Esa clave identifica el proyecto, no es una credencial secreta.

El backend utiliza `service_role` únicamente dentro de la Edge Function para llamar a `resolve_public_content_stream`. El resolver solo devuelve elementos activos, con stream habilitado y fuente con derechos verificados. El navegador recibe la URL final de señal solo cuando la fuente usa `auth_method = none`. Las fuentes protegidas con Vault devuelven un error controlado hasta que exista un proxy de reproducción del lado servidor; no se exponen credenciales.

El reproductor integrado utiliza HLS.js para HLS, dash.js para MPEG-DASH y el reproductor multimedia HTML5 para audio y señales directas. En dispositivos Android TV/TV Box se utilizan los controles multimedia del navegador y navegación con mando. Las señales HLS/DASH y sus segmentos deben permitir CORS desde el origen donde se publique MILTVPLUS.

## Configuración local

1. Copiar `.env.example` como `.env.local`.
2. Reemplazar `sb_publishable_REPLACE_ME` por la publishable key activa de Supabase.
3. Ejecutar `npm install`.
4. Ejecutar `npm run dev`.

No usar `service_role` ni una secret key en el navegador, variables `VITE_*` o GitHub.

## Comprobaciones y ejecuciones

- `npm run typecheck`: comprueba TypeScript de la aplicación y las dos Edge Functions.
- `npm run build`: compila la aplicación de producción.
- GitHub Actions mantiene cuatro ejecuciones obligatorias: (1) historial de migraciones, (2) seguridad de cliente y autorización, (3) TypeScript de frontend/backend y (4) compilación de producción.
- El workflow corre al publicar en `main`, al abrir o actualizar un pull request, manualmente y cuatro veces por día (cada seis horas, UTC).

El arranque secuencial de la aplicación realiza comprobaciones de entorno, almacenamiento, configuración, módulos, catálogo/EPG y registro del diagnóstico. El porcentaje aumenta solo después de completar cada comprobación.

## Estado de entrega

Las diez migraciones figuran en el historial remoto de Supabase. `admin-content` y `public-playback` están desplegadas. La reproducción ya está conectada a la selección de contenido publicada en la aplicación web.

**Todavía no existe un APK nativo de Android TV ni hay contenido activo para probar señales reales.** La siguiente fase debe empaquetar y probar la aplicación en dispositivos Android TV/TV Box y habilitar el proxy para fuentes que necesiten credenciales.

