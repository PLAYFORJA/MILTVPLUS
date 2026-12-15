# MILTVPLUS — autenticación y MFA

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
- No colocar `SUPABASE_SERVICE_ROLE_KEY` ni otros secretos de servidor en el archivo local del cliente.
- El proveedor Cine/VOD sigue sin estar configurado en el proyecto conectado: `CINE_PLAYBACK_PROVIDER_URL` y `CINE_PLAYBACK_PROVIDER_TOKEN` deben corresponder a un proveedor autorizado. Sin ellos, el endpoint devuelve `available=false`; no se inventan enlaces de reproducción.

## MFA

- La aplicación implementa enrolamiento TOTP, QR/secreto, challenge, verify, consulta de factores, comprobación de AAL2 y baja de factores.
- Con una sesión AAL2 verificada, Ajustes permite registrar un segundo autenticador TOTP independiente como respaldo y verificarlo antes de usarlo. Recomendación: mantenerlo en otro dispositivo seguro.
- Este segundo autenticador reduce el riesgo de bloqueo, pero no equivale a códigos de recuperación. Si se pierden todos los autenticadores, la recuperación todavía requiere un procedimiento de soporte con verificación de identidad; no se debe prometer recuperación autónoma ni desactivar MFA sin ese control.
- Las sesiones que tienen un factor TOTP verificado no restauran ni sincronizan caché privada local/remota hasta alcanzar AAL2; si no se puede comprobar el nivel de seguridad, la carga y el guardado privado se bloquean. Al reabrir la app, Ajustes reanuda el desafío TOTP de una sesión AAL1 guardada sin exigir volver a escribir la contraseña.
- Las operaciones de PIN parental, cambios de correo, preferencias de cuenta y dispositivos también verifican la sesión antes de leer o modificar datos privados. Los RPC públicos del PIN aplican `private.mfa_assurance_ok()` además de las políticas RLS.
- Las políticas RLS de `app_settings` y `user_devices` requieren que el usuario acceda solo a sus filas y que alcance AAL2 cuando tiene un factor verificado.
- En Supabase Auth, mantener habilitados el enrolamiento y la verificación TOTP. Probar alta, código incorrecto, código correcto, nuevo inicio de sesión que exige MFA, baja de factor y recuperación de sesión.
- La migración `20261212172447_add_subtitle_language_and_restrictive_mfa.sql` está aplicada en el proyecto conectado: añade `app_settings.subtitle_language` y políticas RLS restrictivas AAL2 en las nueve tablas privadas.

## Estado de verificación del entorno conectado

Al revisar el proyecto conectado, las migraciones de MFA y dispositivos estaban aplicadas y las tablas privadas tenían RLS habilitado. Eso verifica la infraestructura base, no un login real de extremo a extremo.
