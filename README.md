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
- `npm test`: suite automatizada de utilidades, seguridad, API Express y pruebas unitarias de los helpers de empaquetado Smart TV. Estas pruebas verifican la transformación HTML y los archivos ZIP; no sustituyen la validación ni certificación en televisores Samsung Tizen o LG webOS físicos.
- `npm run validate:iptv`: muestreo y validación de listas públicas y clasificación de flujos.
- `npm run build` / `npm run build:vercel`: compilación web PWA y salida pública.
- `npm run package:smart-tv && npm run validate:smart-tv`: generación y validación de paquetes staging para Tizen y webOS.

## Arquitectura de plataformas y publicación

- **Web / PWA / Vercel**: SPA React + Tailwind + Express (`server.ts`) con proxy anti-SSRF, limitación de tasa, TMDB servidor y estado explícito del proveedor VOD (`CINE_PLAYBACK_PROVIDER_URL`).
- **Supabase**: autenticación, MFA TOTP (`AAL2` obligatorio en tablas de usuario cuando hay factor verificado), PIN parental con hash `bcrypt` en esquema `private`, preferencias, dispositivos registrados y suscripciones Web Push (`supabase/schema.sql` y `supabase/migrations/`).
- **Windows Escritorio (`desktop/README.md`)**: Electron + servidor local `127.0.0.1` + instalador NSIS (`electron-builder`). Las releases firmadas por etiqueta `vX.Y.Z` exigen `WINDOWS_CERTIFICATE_BASE64` y `WINDOWS_CERTIFICATE_PASSWORD`.
- **Android / Android TV (`android/`)**: Capacitor + soporte Leanback y control remoto. Las releases firmadas exigen `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`.
- **Smart TV (`tv/README.md`)**: paquetes staging para Samsung Tizen y LG webOS con rutas relativas (`./`) y soporte `tv-remote.js`. Requieren firma con Tizen Studio / webOS CLI y pruebas en televisores físicos antes de publicar.

Ver detalles completos de certificados, claves VAPID y pruebas físicas requeridas en [`docs/RELEASE-SIGNING.md`](./docs/RELEASE-SIGNING.md).
