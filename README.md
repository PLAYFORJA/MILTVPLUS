# MILTVPLUS

Base inicial de la plataforma de entretenimiento para **Smart TV con Android y TV Box**. El alcance contiene exclusivamente **TV en vivo, Radios y Música**.

## Arquitectura de datos

Supabase (Postgres 17) es el backend. Las ocho migraciones de supabase/migrations están alineadas con el historial remoto del proyecto jubarndejgkwmwovqmzt.

| Área | Tablas | Uso |
|---|---|---|
| Catálogo | content_categories, content_items | Tres módulos y elementos de contenido |
| Clasificación | content_genres, content_item_genres | Géneros compartidos por los módulos |
| TV | epg_programs | Guía electrónica de programación |
| Cuenta | user_profiles, user_preferences | Perfil y preferencias |
| Actividad | user_favorites, playback_history, device_sessions | Favoritos, reanudación y dispositivos |
| Proveedores | private.content_sources, private.content_streams | Proveedores y rutas internas de reproducción |
| Auditoría | private.admin_audit_log | Registro de altas administrativas |

Las tablas de public tienen RLS activado y políticas acordes al tipo de dato. El esquema private no está expuesto a los clientes. Sus tablas tienen RLS activado y solo el backend confiable recibe permisos explícitos.

**El catálogo todavía está vacío:** no hay canales, emisoras, canciones, programas EPG ni proveedores cargados. No se importan listas o enlaces de terceros sin autorización para distribuir ese contenido.

## Backend administrativo

La Edge Function admin-content está desplegada en Supabase, versión 1, con validación JWT obligatoria. Además de validar la sesión contra Supabase Auth, exige app_metadata.role = admin. No utiliza user_metadata, porque el usuario puede modificarlo.

Endpoint: https://jubarndejgkwmwovqmzt.supabase.co/functions/v1/admin-content

Acciones disponibles (POST JSON):
- source.list: consulta proveedores registrados sin revelar identificadores de secretos.
- source.register: registra un proveedor con providerName, baseUrl HTTPS y licenseReference (referencia contractual o de distribución).

El registro valida que la URL sea HTTPS y no contenga credenciales ni parámetros de consulta, y crea el proveedor **deshabilitado y sin licencia verificada**. No activa reproducción, no acepta contraseñas ni tokens y deja una entrada de auditoría privada. La activación requiere una verificación posterior explícita.

Todavía no hay usuarios Auth registrados. Para habilitar el acceso administrativo, primero debe crearse una cuenta y un operador autorizado debe asignarle app_metadata.role = admin mediante el mecanismo administrativo seguro de Supabase Auth. Nunca debe asignarse desde el frontend ni mediante user_metadata.

Las claves secretas se leen exclusivamente desde variables de entorno reservadas de Edge Functions. No se incluyen en el repositorio ni en variables VITE_*. 

## Panel administrativo\n\nEl panel privado de proveedores está disponible en la ruta `/admin` de la aplicación. No dispone de registro público: exige una cuenta Supabase Auth con `app_metadata.role = admin`, y la función del backend vuelve a verificar ese rol en cada petición. La cuenta inicial debe ser creada y autorizada desde los controles administrativos de Supabase.\n\n## Configuración local

1. Copiar .env.example como .env.local.
2. Reemplazar sb_publishable_REPLACE_ME por la publishable key activa del proyecto Supabase.
3. Ejecutar npm install.
4. Ejecutar npm run dev.

No usar service_role ni una secret key en el navegador o en GitHub.

## Comprobaciones y ejecuciones programadas

- npm run typecheck: comprueba TypeScript de la aplicación y de la Edge Function.
- npm run build: compila la aplicación de producción.
- GitHub Actions mantiene cuatro trabajos independientes: historial de migraciones, seguridad de configuración y autorización administrativa, TypeScript de frontend/backend y compilación de producción.
- El workflow corre al publicar en main, al abrir o actualizar un pull request contra main, manualmente y cuatro veces por día (cada seis horas, UTC).

El arranque secuencial de la app ejecuta comprobaciones reales de entorno, almacenamiento, configuración, lectura de categorías, catálogo/EPG y registro del diagnóstico. El porcentaje solo aumenta después de que la comprobación correspondiente finaliza correctamente.

## Estado de validación

Las ocho migraciones aparecen en el historial remoto de Supabase. La Edge Function está activa con JWT obligatorio. La base confirma que anon y authenticated no pueden ejecutar los RPC administrativos; service_role sí. La revisión de seguridad crítica de Supabase no devuelve hallazgos críticos.
