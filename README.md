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



## Aplicación nativa para Android TV y TV Box

MILTVPLUS usa Capacitor 8.7.2 como contenedor nativo Android. Se eligió esta línea porque mantiene compatibilidad desde Android 7 (API 24); Capacitor 9 requiere Android 8 (API 26) y Node 24. El proyecto utiliza SDK de compilación y destino 36.

### Requisitos de desarrollo

- Node.js 22 o superior.
- Android Studio 2025.2.1 o superior.
- Android SDK Platform 36 y Build Tools 36.0.0.
- JDK 21.

### Crear y abrir el proyecto Android

1. Configurar \`.env.local\` con la URL y la publishable key real de Supabase.
2. Ejecutar \`npm install\`.
3. Ejecutar \`npm run android:add\` una sola vez para generar el proyecto Android.
4. Ejecutar \`npm run android:open\` para abrirlo en Android Studio.
5. Para sincronizar cambios posteriores: \`npm run android:sync\`.

El generador \`scripts/prepare-android-tv.mjs\` configura el launcher Leanback, el banner de 320×180, pantalla horizontal, pantalla completa, navegación por control remoto y reproducción multimedia. La pantalla táctil y la característica Leanback no son obligatorias para admitir TV Box Android que no declaran esa característica.

### Compilar un APK de prueba

\`\`\`bash
npm run android:sync
cd android
./gradlew assembleDebug
\`\`\`

El APK de depuración queda en \`android/app/build/outputs/apk/debug/app-debug.apk\`. No está firmado como lanzamiento de Play Store; antes de distribuir una versión pública se debe configurar una clave de firma propia y probarla en los modelos reales de TV y TV Box.

### Validación automática

Las cuatro ejecuciones obligatorias siguen primero: (1) historial de migraciones, (2) seguridad de cliente y backend, (3) TypeScript y (4) compilación web. Solo cuando las cuatro terminan correctamente se habilita el quinto trabajo, que genera y compila el APK Android TV y lo publica como artefacto de GitHub Actions durante 14 días.

El APK generado por CI no incluye una clave de firma de producción. Además, el runtime requiere la publishable key activa del proyecto; nunca se incorpora una clave \`service_role\` o \`sb_secret\` al dispositivo.

## Configuración web

1. Copiar \`.env.example\` como \`.env.local\`.
2. Reemplazar \`sb_publishable_REPLACE_ME\` por la publishable key activa de Supabase.
3. Ejecutar \`npm install\` y luego \`npm run dev\`.

No usar \`service_role\` ni una secret key en el navegador o en variables \`VITE_*\`.


La CI inyecta la URL del proyecto y su publishable API key activa tanto en la compilación web como en el APK Android. La publishable key es pública por diseño y se protege mediante RLS y permisos mínimos; las claves secretas y `service_role` nunca entran al paquete.
