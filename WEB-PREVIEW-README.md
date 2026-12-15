# MILTVPLUS — Vista previa web local

Este paquete permite probar la interfaz web y las rutas del servidor Express en una PC con Windows antes de publicar la aplicación.

## Requisitos

- Node.js 24.x (la misma versión usada por los workflows de CI)
- Conexión a Internet para descargar dependencias y listas IPTV

## Iniciar en Windows PowerShell

1. Extraé el ZIP en una carpeta.
2. Abrí PowerShell dentro de esa carpeta.
3. Copiá el archivo de ejemplo:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Abrí `.env` y, si querés activar el catálogo TMDB, agregá tu **TMDB API Read Access Token** en `TMDB_API_READ_TOKEN`. No lo compartas ni lo pongas en una variable `VITE_*`.
5. Instalá las dependencias:

   ```powershell
   npm ci
   ```

6. Iniciá el servidor:

   ```powershell
   $env:NODE_ENV = "production"
   npm start
   ```

7. Abrí [http://localhost:3000](http://localhost:3000).

Para detener el servidor, presioná `Ctrl+C`.

## Qué se está probando

- Interfaz PWA y navegación adaptable.
- API Express local.
- Datos y preferencias locales del dispositivo; esta versión no usa cuentas ni sincroniza datos entre equipos.
- Catálogo TMDB cuando se configura el token privado.
- Carga de listas M3U mediante el proxy local.

La disponibilidad de cada canal depende de la fuente pública/autorizada, la región y el estado del servidor de origen. Este paquete es una vista previa de pruebas; no es un despliegue de producción ni reemplaza los paquetes Android/Android TV. Samsung Tizen y LG webOS están pausados y fuera del alcance activo.
