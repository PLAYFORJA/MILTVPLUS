# MILTVPLUS

Base inicial de la plataforma de entretenimiento para Android, Android TV, TV Box y Web. El alcance de esta etapa contiene exclusivamente **TV en vivo, Radios y Música**.

## Arquitectura de datos

Supabase (Postgres 17) es el backend. Las migraciones de `supabase/migrations/` están alineadas con las siete versiones que figuran en el historial remoto del proyecto `jubarndejgkwmwovqmzt`.

| Área | Tablas | Uso |
|---|---|---|
| Catálogo | `content_categories`, `content_items` | Tres módulos y elementos de contenido |
| Clasificación | `content_genres`, `content_item_genres` | Géneros compartidos por los módulos |
| TV | `epg_programs` | Guía electrónica de programación |
| Cuenta | `user_profiles`, `user_preferences` | Perfil y preferencias del usuario |
| Actividad | `user_favorites`, `playback_history`, `device_sessions` | Favoritos, reanudación y dispositivos |
| Proveedores | `private.content_sources`, `private.content_streams` | Proveedores y rutas internas de streams; no expuestos al cliente |

Las tablas del esquema `public` tienen RLS activado. Las tablas de usuario se filtran por `auth.uid()`. Los clientes públicos solo leen las columnas de catálogo autorizadas. Las dos tablas del esquema `private` también tienen RLS activado, no poseen políticas para roles cliente y conceden permisos explícitos exclusivamente a `service_role`, que opera como backend confiable con BYPASSRLS.

**No hay canales, emisoras, canciones, EPG ni proveedores cargados todavía.** No se importan listas de terceros o credenciales sin confirmar que existe autorización para distribuir ese contenido. Las credenciales de proveedores deben guardarse como secretos en Supabase Vault y nunca en el frontend.

## Configuración local

1. Copiar `.env.example` como `.env.local`.
2. Reemplazar `sb_publishable_REPLACE_ME` por la publishable key activa del proyecto Supabase.
3. Ejecutar `npm install`.
4. Ejecutar `npm run dev`.

No usar `service_role` ni una secret key en `VITE_*`, en el navegador o en GitHub.

## Comprobaciones y ejecuciones programadas

- `npm run typecheck`
- `npm run build`
- GitHub Actions ejecuta cuatro trabajos independientes: control del historial de migraciones, seguridad de configuración cliente, TypeScript y compilación de producción.
- El workflow corre al publicar en `main`, al abrir o actualizar un pull request contra `main`, manualmente y cuatro veces por día (cada seis horas, UTC).

El arranque secuencial ejecuta comprobaciones reales de entorno, almacenamiento, configuración, lectura de categorías, catálogo/EPG y registro de diagnóstico. El porcentaje solo aumenta después de que la comprobación correspondiente finaliza correctamente.

## Estado de validación

Las siete migraciones fueron aplicadas y consultadas directamente en Supabase. La ejecución de GitHub Actions `#8` aprobó los cuatro trabajos: historial de migraciones, seguridad de configuración cliente, TypeScript y compilación de producción.
