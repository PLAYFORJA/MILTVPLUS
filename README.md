# MILTVPLUS

Aplicación multiplataforma de entretenimiento con TV en vivo por país y categoría, Modo Cine informativo, favoritos y Zona Privada (+18) protegida por PIN local.

Los favoritos, el historial, las preferencias de reproducción y el PIN parental se guardan localmente en cada dispositivo.

## Desarrollo y validación local

```bash
npm ci
cp .env.example .env
npm run dev
```

Comandos de verificación:

- `npx tsc --noEmit`: verificación de tipos TypeScript.
- `npm run lint`: ESLint en frontend, backend y scripts.
- `npm test`: suite automatizada de utilidades, seguridad, API y runtime Android/Android TV.
- `npm run validate:iptv`: validación de listas públicas y clasificación de flujos.
- `npm run build` / `npm run build:vercel`: compilación web PWA y salida pública.

## Plataformas activas

- **Web / PWA / Vercel**: React, Tailwind y Express con proxy anti-SSRF, limitación de tasa y servicios de catálogo.
- **Windows**: Electron, servidor local y NSIS. La distribución firmada requiere certificado comercial.
- **Android / Android TV**: Capacitor, soporte Leanback y navegación con control remoto. El cliente nativo usa el backend HTTPS público verificado por defecto y CapacitorHttp para solicitudes HTTP nativas de HLS; `VITE_API_BASE_URL` permite sobrescribir el backend.
- **Samsung Tizen / LG webOS**: trabajo pausado por alcance actual.

Las preferencias de reproducción y los datos de uso de MILTVPLUS permanecen en el almacenamiento del dispositivo y no se sincronizan entre equipos.
