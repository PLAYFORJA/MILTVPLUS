# MILTVPLUS

Aplicación multiplataforma de entretenimiento con TV en vivo por país y categoría, Modo Cine informativo (TMDB + proveedor VOD autorizado opcional), favoritos, perfiles, notificaciones Web Push y Zona Privada (+18) protegida por PIN parental en servidor.

## Desarrollo y validación local

```bash
npm ci
cp .env.example .env
npm run dev
```

Comandos de verificación:

- `npx tsc --noEmit`: verificación de tipos TypeScript.
- `npm run lint`: ESLint en frontend, backend y scripts.
- `npm test`: suite automatizada de utilidades, seguridad, API Express y runtime Android/Android TV. Las pruebas de Samsung Tizen y LG webOS están pausadas y excluidas del flujo activo.
- `npm run validate:iptv`: muestreo y validación de listas públicas y clasificación de flujos.
- `npm run build` / `npm run build:vercel`: compilación web PWA y salida pública.

## Arquitectura de plataformas y publicación

- **Web / PWA / Vercel**: SPA React + Tailwind + Express (`server.ts`) con proxy anti-SSRF, limitación de tasa, TMDB servidor y estado explícito del proveedor VOD (`CINE_PLAYBACK_PROVIDER_URL`).
- **Supabase**: autenticación, MFA TOTP (`AAL2` obligatorio en tablas de usuario cuando hay factor verificado), PIN parental con hash `bcrypt` en esquema `private`, preferencias, dispositivos registrados y suscripciones Web Push (`supabase/schema.sql` y `supabase/migrations/`).
- **Windows Escritorio (`desktop/README.md`)**: Electron + servidor local `127.0.0.1` + instalador NSIS (`electron-builder`). Las releases firmadas por etiqueta `vX.Y.Z` exigen `WINDOWS_CERTIFICATE_BASE64` y `WINDOWS_CERTIFICATE_PASSWORD`.
- **Android / Android TV (`android/`)**: Capacitor + soporte Leanback y control remoto. Las releases firmadas exigen `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` y `VITE_API_BASE_URL` con un backend HTTPS público sin SSO.
- **Samsung Tizen / LG webOS**: trabajo pausado por alcance actual. Se conservan archivos históricos, pero no se generan ni validan paquetes en los flujos activos.

Ver detalles completos de certificados, claves VAPID y pruebas físicas requeridas en [`docs/RELEASE-SIGNING.md`](./docs/RELEASE-SIGNING.md).
