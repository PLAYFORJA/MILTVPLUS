# MILTVPLUS para Windows

El instalador empaqueta la interfaz web compilada y el servidor Express local que atiende las rutas `/api`. No depende de una pestaña del navegador ni de un servidor Vite en desarrollo.

## Requisitos de compilación

- Windows 10/11 de 64 bits para el instalador x64.
- Node.js 24 y npm.
- Dependencias principales instaladas desde la raíz con `npm ci`.

## Compilar

Desde la raíz del repositorio:

```bash
npm ci
npm run build
npx esbuild server.ts --bundle --platform=node --format=esm --packages=bundle --external:vite --outfile=desktop/server.mjs
npm install --prefix desktop
cd desktop
npx electron-builder --win nsis --x64 --publish never
```

El instalador queda en `desktop/release/`.

## Actualizaciones

La aplicación consulta las versiones publicadas en GitHub Releases mediante `electron-updater`. Cuando detecta una versión posterior, la descarga en segundo plano y solicita reiniciar para aplicarla. También instala la actualización al cerrar la aplicación si el usuario eligió posponer el reinicio.

Para publicar una actualización, crear y enviar una etiqueta Git `vX.Y.Z`. El workflow de Windows compila y publica el instalador y los metadatos de actualización en GitHub Releases. El número de versión de escritorio se toma de la etiqueta.

## Firma y reputación de Windows

El workflow admite un certificado de firma de código en los secretos `WINDOWS_CSC_LINK` y `WINDOWS_CSC_KEY_PASSWORD`. Sin un certificado válido, el instalador de prueba se genera sin firma. SmartScreen puede mostrar una advertencia a pesar de que el proyecto sea legítimo. No se intenta ocultar ni eludir esa protección: para una distribución pública de confianza se necesita firmar el instalador y el ejecutable con un certificado válido y mantener una publicación consistente.

## Datos y desinstalación

La instalación es por usuario y no requiere privilegios de administrador de forma predeterminada. Las preferencias y datos locales de la aplicación se mantienen al actualizar y no se eliminan al desinstalar. La actualización reemplaza los archivos de programa; no exige desinstalar manualmente cada versión.
