# MILTVPLUS

Base inicial de la plataforma de entretenimiento para **Smart TV con Android y TV Box**. El alcance contiene exclusivamente **TV en vivo, Radios y Música**.

## Arquitectura de datos

Supabase (Postgres 17) es el backend. Las nueve migraciones de `supabase/migrations/` están alineadas con el historial remoto del proyecto `jubarndejgkwmwovqmzt`.

| Área | Tablas | Uso |
|---|---|---|
| Catálogo | `content_categories`, `content_items` | Tres módulos y elementos de contenido |
| Clasificación | `content_genres`, `content_item_genres` | Géneros compartidos |
| TV | `epg_programs` | Guía electrónica de programación |
| Cuenta | `user_profiles`, `user_preferences` | Perfil y preferencias |
| Actividad | `user_favorites`, `playback_history`, `device_sessions` | Favoritos, reanudación y dispositivos |
| Proveedores | `private.content_sources`, `private.content_streams` | Proveedores y rutas internas |
| Auditoría | `private.admin_audit_log` | Registro de altas, verificaciones y publicaciones |

Las tablas expuestas en `public` tienen RLS y permisos limitados. El esquema `private` no está expuesto al cliente; sus tablas tienen RLS y permisos explícitos reservados al backend confiable.

**El catálogo sigue vacío:** no hay canales, emisoras, canciones, programas EPG ni proveedores cargados. No se importan listas o enlaces de terceros sin autorización para distribuir ese contenido.

## Panel administrativo

El panel está disponible en `/admin`. No hay registro público: se necesita una cuenta Supabase Auth a la que un operador autorizado haya asignado `app_metadata.role = "admin"`. El backend vuelve a verificar el JWT y el rol en cada operación; no utiliza `user_metadata`.

El panel permite registrar proveedores, confirmar expresamente los derechos de distribución, crear borradores para los tres módulos, publicar o retirar contenido y revisar el catálogo. Una fuente nueva queda deshabilitada hasta su verificación. Una pieza nueva queda como borrador con su stream deshabilitado; solo se publica si la fuente está habilitada y tiene una fecha de verificación de derechos.

Las rutas de reproducción se guardan en `private.content_streams`. La interfaz registra únicamente rutas relativas; no recibe URLs completas con tokens, contraseñas ni credenciales. Las claves secretas permanecen en variables del entorno Edge Function y nunca se incluyen en `VITE_*` ni en el repositorio.

La verificación de derechos es una declaración expresa del operador y queda auditada; no sustituye una revisión contractual o legal independiente.

## Configuración local

1. Copiar `.env.example` como `.env.local`.
2. Reemplazar `sb_publishable_REPLACE_ME` por la publishable key activa de Supabase.
3. Ejecutar `npm install`.
4. Ejecutar `npm run dev`.

No usar `service_role` ni una secret key en el navegador o en GitHub.

## Comprobaciones y ejecuciones programadas

- `npm run typecheck`: comprueba TypeScript del frontend y de la Edge Function.
- `npm run build`: compila la aplicación de producción.
- GitHub Actions mantiene cuatro trabajos separados: historial de migraciones, seguridad de cliente y administración, TypeScript de frontend/backend y compilación de producción.
- El workflow corre al publicar en `main`, al abrir o actualizar un pull request, manualmente y cuatro veces por día (cada seis horas, UTC).

El arranque secuencial de la app ejecuta comprobaciones reales de entorno, almacenamiento, configuración, módulos, catálogo/EPG y registro del diagnóstico. El porcentaje solo aumenta después de completar cada comprobación.

## Estado de entrega

Backend administrativo: la Edge Function `admin-content` está desplegada en Supabase, versión 3, con JWT obligatorio. Incluye verificación expresa de proveedores, alta de contenido como borrador y acciones de publicación y retirada.

La infraestructura y el backend administrativo están desplegados; todavía no existe un APK de Android TV ni un reproductor de streams en producción. La siguiente fase debe implementar y probar la reproducción real en Smart TV Android y TV Box con fuentes autorizadas.
