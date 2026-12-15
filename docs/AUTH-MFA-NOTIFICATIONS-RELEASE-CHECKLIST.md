# MILTVPLUS — autenticación, MFA y notificaciones

Este documento separa lo que ya está implementado de los requisitos que dependen de la configuración del proyecto y de credenciales externas.

## Autenticación y recuperación

- El cliente usa Supabase Auth para registro, inicio de sesión, confirmación de correo y recuperación de contraseña.
- El trigger `on_auth_user_created_miltv` crea los registros iniciales de usuario, perfil y preferencias en una transacción.
- `VITE_AUTH_REDIRECT_URL` debe apuntar a un dominio web público y sin SSO; no fijar el instalador a un alias Preview de Vercel.
- El proyecto Vercel conectado tiene SSO habilitado para todos los dominios `vercel.app` y no tiene un dominio público personalizado asociado. `miltvplus-preview.vercel.app` requiere SSO y no sirve como destino de correos de recuperación para usuarios normales.
- Los builds Android no fijan `VITE_API_BASE_URL` al preview privado; mantenerla vacía hasta configurar un backend público sin SSO. Sin ese backend, las funciones que dependen del API Express (por ejemplo TMDB y el proveedor Cine) no estarán disponibles en el APK nativo.
- Los flujos de correo requieren `VITE_AUTH_REDIRECT_URL` con un origen HTTPS público accesible desde cualquier dispositivo que abra el enlace. El cliente bloquea todos los alias `*.vercel.app`, incluido `miltvplus-preview.vercel.app`, porque el proyecto está protegido por SSO y no sirve como destino público de recuperación. Los workflows Android y Windows no deben introducir un fallback de Preview: si la variable no está configurada, el cliente debe bloquear los correos de confirmación/recuperación hasta que exista un dominio público.
- Los logs de Auth de una prueba anterior registraron `redirect_to=http://localhost:3000` y el enlace se abrió desde un cliente de correo móvil. Ese destino no puede volver al navegador local del PC. El dominio público todavía no está conectado: al incorporarlo, configurar el mismo origen como Site URL de Supabase, añadirlo a la allow list de Auth y establecer `VITE_AUTH_REDIRECT_URL` en Vercel y en los builds de escritorio/Android. No usar el preview protegido por SSO ni permitir comodines amplios.
- Revisar las plantillas de confirmación y recuperación: si usan un destino explícito, debe respetar `{{ .RedirectTo }}` cuando corresponda.
- Probar registro con confirmación habilitada y deshabilitada, inicio de sesión, enlace vencido, enlace reutilizado y cambio de contraseña con una cuenta temporal.

## Configuración del backend local Windows

- El proceso Electron carga opcionalmente un archivo `.env` desde `app.getPath('userData')` antes de iniciar el Express local. En Windows, el archivo queda junto a `local-server-port.json` dentro de la carpeta de datos de Electron (normalmente `%APPDATA%\\miltvplus-desktop\\.env`, según el nombre del paquete de escritorio).
- Para habilitar consultas TMDB en el escritorio, configurar en ese archivo `TMDB_API_READ_TOKEN` o `TMDB_API_KEY` con credenciales propias. No se incrustan tokens privados en el instalador.
- No colocar `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY` ni otros secretos de servidor en el archivo local del cliente. El endpoint de push usa un backend remoto confiable.
- El proveedor Cine/VOD sigue sin estar configurado en el proyecto conectado: `CINE_PLAYBACK_PROVIDER_URL` y `CINE_PLAYBACK_PROVIDER_TOKEN` deben corresponder a un proveedor autorizado. Sin ellos, el endpoint devuelve `available=false`; no se inventan enlaces de reproducción.

## MFA

- La aplicación implementa enrolamiento TOTP, QR/secreto, challenge, verify, consulta de factores, comprobación de AAL2 y baja de factores.
- Con una sesión AAL2 verificada, Ajustes permite registrar un segundo autenticador TOTP independiente como respaldo y verificarlo antes de usarlo. Recomendación: mantenerlo en otro dispositivo seguro.
- Este segundo autenticador reduce el riesgo de bloqueo, pero no equivale a códigos de recuperación. Si se pierden todos los autenticadores, la recuperación todavía requiere un procedimiento de soporte con verificación de identidad; no se debe prometer recuperación autónoma ni desactivar MFA sin ese control.
- Las sesiones que tienen un factor TOTP verificado no restauran ni sincronizan caché privada local/remota hasta alcanzar AAL2; si no se puede comprobar el nivel de seguridad, la carga y el guardado privado se bloquean. Al reabrir la app, Ajustes reanuda el desafío TOTP de una sesión AAL1 guardada sin exigir volver a escribir la contraseña.
- Las operaciones de PIN parental, cambios de correo, preferencias de cuenta, dispositivos y suscripciones push también verifican la sesión antes de leer o modificar datos privados. Los RPC públicos del PIN aplican `private.mfa_assurance_ok()` además de las políticas RLS.
- Las políticas RLS de `app_settings`, `notification_preferences`, `user_devices` y `push_subscriptions` requieren que el usuario acceda solo a sus filas y que alcance AAL2 cuando tiene un factor verificado.
- En Supabase Auth, mantener habilitados el enrolamiento y la verificación TOTP. Probar alta, código incorrecto, código correcto, nuevo inicio de sesión que exige MFA, baja de factor y recuperación de sesión.
- La migración `20261212172447_add_subtitle_language_and_restrictive_mfa.sql` está aplicada en el proyecto conectado: añade `app_settings.subtitle_language` y políticas RLS restrictivas AAL2 en las nueve tablas privadas.

## Notificaciones push

### Cliente y base de datos

- El service worker `/push-sw.js` recibe eventos push y abre únicamente rutas del mismo origen.
- El cliente solicita permiso, crea la suscripción con la clave pública VAPID y guarda endpoint/keys en `push_subscriptions`.
- La tabla tiene RLS y una restricción única por `(user_id, endpoint)`.
- La baja intenta cancelar primero la suscripción local, incluso si la sesión no tiene AAL2, y después elimina el registro remoto.

### Variables necesarias

En el entorno del servidor Express/Vercel, configurar:

- `SUPABASE_SERVICE_ROLE_KEY`: JWT privado del rol `service_role` (debe contener el claim `role=service_role`, que valida la Edge Function) para el backend. No usar la clave publicable ni una clave opaca que no sea JWT. Nunca usar una variable `VITE_*`, incluirla en el frontend ni copiarla al repositorio.
  - En Vercel, limitar esta variable al entorno Production. No asociar la clave de producción a Preview/Development ni a builds de ramas no confiables; para probar en Preview usar un proyecto Supabase de staging y su propia clave de servicio.

En builds web/Windows, configurar:

- `VITE_WEB_PUSH_PUBLIC_KEY`: clave pública VAPID.

En los secretos de la Edge Function `send-push`, configurar:

- `SUPABASE_SERVICE_ROLE_KEY`: solo del lado servidor; nunca usar una variable `VITE_*`.
- `VAPID_PUBLIC_KEY`.
- `VAPID_PRIVATE_KEY`.
- `VAPID_SUBJECT`: identificador de contacto válido, normalmente `mailto:...`.
- `ALLOWED_ORIGINS`: orígenes web autorizados separados por comas; para producción incluir únicamente el dominio público personalizado que no requiera SSO; no usar alias `vercel.app` protegidos.

La función `send-push` debe permanecer con verificación JWT activada y solo aceptar llamadas con token de rol `service_role`. La función está desplegada actualmente con `verify_jwt=true`; la entrega real depende de que existan los secretos VAPID y un emisor de confianza del lado servidor.

El backend incluye `POST /api/notifications/push-test`: valida el token Supabase del usuario y envía un mensaje fijo únicamente a su propio `user_id`. El endpoint está limitado por IP y nunca acepta destinatario, título, cuerpo ni URL arbitrarios desde el cliente. Para habilitarlo, configurar `SUPABASE_SERVICE_ROLE_KEY` en el entorno server-side de Vercel/Express. El botón aparece en Ajustes > Notificaciones cuando existe una suscripción local activa y un backend API accesible. El modo de prueba puede saltar las preferencias de categoría solo para este mensaje explícito; los envíos normales siguen respetándolas.

### Prueba de entrega antes de anunciar la función como operativa

1. Confirmar que la clave pública del build coincide con la clave pública configurada en la Edge Function.
2. Registrar una suscripción con una cuenta temporal que haya completado MFA si tiene un factor inscrito.
3. Enviar una notificación de prueba desde un proceso servidor autorizado usando `send-push`.
4. Confirmar recepción con la app cerrada, abrir el destino al tocar la notificación y comprobar que una suscripción vencida se elimina.
5. Repetir en Chrome/Windows y al menos un navegador móvil compatible.

### Estado real pendiente de configuración

- En el proyecto Vercel conectado, `VITE_WEB_PUSH_PUBLIC_KEY` está vacío para Production, Preview y Development. Existe una variable `WEB_PUSH_PUBLIC_KEY` de tipo secreto solo en Production, pero no está expuesta al cliente; no se ha verificado que coincida con `VAPID_PUBLIC_KEY` de la Edge Function.
- En Supabase no hay suscripciones push ni dispositivos registrados en este momento y no aparecen invocaciones de `send-push` en los logs consultados. La función activa y las tablas preparadas no equivalen a entrega recibida.
- El APK Android usa el service worker Web Push compartido, pero no incluye `@capacitor/push-notifications` ni configuración Firebase/FCM ni permiso nativo `POST_NOTIFICATIONS`. No anunciar push nativo en Android hasta implementar y probar ese flujo con credenciales Firebase del proyecto.
- La protección contra contraseñas filtradas de Supabase Auth aparece deshabilitada. Activarla en Authentication > Settings > Security antes de habilitar registros públicos.
- El proyecto tiene un usuario confirmado registrado, pero no hay factores TOTP verificados. No se ha completado una prueba integral de enrolamiento, login MFA y recuperación con una cuenta temporal controlada.

### Verificación operativa — 15/12/2026

- La Edge Function `send-push` fue desplegada nuevamente desde `main` como versión 6 y conserva `verify_jwt=true`. El código activo ya no responde `NOTIFICATIONS_RETIRED`.
- Esta corrección restaura el endpoint del servidor, pero **no confirma una entrega**: la tabla `push_subscriptions` estaba vacía al auditar el proyecto. La recepción necesita una suscripción real, una clave pública VAPID coincidente en el cliente y las claves privadas VAPID en el servidor.
- Android todavía no tiene un flujo nativo FCM/FCM credentials (`@capacitor/push-notifications`, Firebase config y permiso Android `POST_NOTIFICATIONS)); Web Push del service worker no demuestra notificaciones nativas Android.
- Supabase mantiene una alerta de seguridad porque la protección de contraseñas filtradas está desactivada. Debe habilitarse en Authentication > Settings > Security antes de abrir el registro público.

## Distribución firmada

### Windows

El workflow de release exige `WINDOWS_CERTIFICATE_BASE64` y `WINDOWS_CERTIFICATE_PASSWORD`, fuerza firma Authenticode y verifica el instalador y el ejecutable. Si falta el certificado o la verificación no es válida, el workflow debe detenerse; no publicar un instalador sin firma como si fuera una release comercial.

### Android

El workflow de tags exige:

- `ANDROID_KEYSTORE_BASE64`.
- `ANDROID_KEYSTORE_PASSWORD`.
- `ANDROID_KEY_ALIAS`.
- `ANDROID_KEY_PASSWORD`.

En tags `vX.Y.Z` genera APK y AAB release, verifica sus firmas con `apksigner` y `jarsigner`, publica los artefactos como workflow artifacts y elimina el keystore temporal al finalizar. La compilación debug de CI no sustituye una prueba de instalación del APK firmado en un dispositivo físico.

## Estado de verificación del entorno conectado

Al revisar el proyecto conectado, las migraciones de MFA, dispositivos y push estaban aplicadas; las tablas de preferencias/dispositivos/suscripciones tenían RLS habilitado; y `send-push` estaba activa con `verify_jwt=true`. Eso verifica la infraestructura base, no una entrega push real ni un login real de extremo a extremo.
