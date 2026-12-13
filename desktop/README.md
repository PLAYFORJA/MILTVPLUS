# MILTVPLUS para Windows

El paquete de escritorio usa Electron y empaqueta la interfaz compilada junto con el servidor Express local que atiende las rutas `/api`. El instalador NSIS es por usuario y conserva los datos de usuario al actualizar.

## Plataforma objetivo

- Windows 10/11 de 64 bits (x64).
- Instalación por usuario, acceso directo de escritorio y menú Inicio.
- Motor local enlazado solamente a `127.0.0.1`; la ventana no habilita Node.js en el renderer, usa aislamiento de contexto y bloquea navegación fuera del origen local.

## Compilación de validación vs. releases firmadas

Las compilaciones de ramas y PR validan TypeScript, ESLint, pruebas automatizadas, el build web, el servidor Express empaquetado, el arranque de `MILTVPLUS.exe` y la instalación/desinstalación silenciosa del instalador NSIS. Esos artefactos de CI se generan **sin firma Authenticode comercial** (`forceCodeSigning: false`) únicamente para validación técnica.

Para publicar una versión distribuible mediante una etiqueta `vX.Y.Z`, el workflow de Windows **exige obligatoriamente** los secretos `WINDOWS_CERTIFICATE_BASE64` y `WINDOWS_CERTIFICATE_PASSWORD` (certificado Authenticode PFX vigente), activa `forceCodeSigning: true`, verifica que tanto `MILTVPLUS.exe` como `MILTVPLUS-Setup-*.exe` informen estado `Valid` en `Get-AuthenticodeSignature` y crea un borrador en GitHub Releases con el manifiesto `latest.yml` (hash SHA-512 y tamaño). Si no existen credenciales válidas, el flujo de publicación falla intencionalmente.

## Configuración opcional en escritorio

El proceso principal carga de forma opcional un archivo `.env` desde la carpeta de datos del usuario (`%APPDATA%\miltvplus-desktop\.env`) antes de iniciar el motor local `127.0.0.1`, permitiendo configurar credenciales privadas de servidor como `TMDB_API_READ_TOKEN`, `TMDB_API_KEY` o `CINE_PLAYBACK_PROVIDER_URL` sin exponerlas en el frontend.

## Actualizaciones

La aplicación consulta GitHub Releases mediante `electron-updater` al iniciar y cada seis horas. Desde Ajustes, el usuario puede comprobar manualmente, iniciar la descarga y elegir cuándo reiniciar para instalar. La descarga automática y la instalación al cerrar están desactivadas para evitar reinicios o cambios inesperados. `electron-updater` verifica la firma digital Authenticode y los hashes SHA-512 del manifiesto oficial de `PLAYFORJA/MILTVPLUS` antes de aplicar el paquete.

## Datos y desinstalación

Las preferencias y datos locales se mantienen al actualizar y no se eliminan al desinstalar. La actualización reemplaza los archivos del programa sin exigir una desinstalación manual.
