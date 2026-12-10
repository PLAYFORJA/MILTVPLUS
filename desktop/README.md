# MILTVPLUS para Windows

El paquete de escritorio usa Electron y empaqueta la interfaz compilada junto con el servidor Express local que atiende las rutas `/api`. El instalador NSIS es por usuario y conserva los datos de usuario al actualizar.

## Plataforma objetivo

- Windows 10/11 de 64 bits (x64).
- Instalación por usuario, acceso directo de escritorio y menú Inicio.
- Motor local enlazado solamente a `127.0.0.1`; la ventana no habilita Node.js en el renderer, usa aislamiento de contexto y bloquea navegación fuera del origen local.

## Compilación y distribución firmada

Las compilaciones de ramas/PR validan TypeScript, ESLint, el build web y el empaquetado del servidor local. **No publican instaladores ejecutables sin firma.**

Las versiones públicas se publican únicamente con una etiqueta `vX.Y.Z`. El workflow exige un certificado Authenticode de firma de código válido en formato PFX/P12 y comprueba su uso extendido Code Signing y vencimiento. Después firma con electron-builder, verifica Authenticode en el instalador, el ejecutable principal y los binarios nativos incluidos; solo entonces convierte el borrador de GitHub Release en una publicación pública.

Configurar en GitHub → Settings → Secrets and variables → Actions estos secretos:

- `WINDOWS_CSC_PFX_BASE64`: contenido del archivo PFX/P12 codificado en Base64.
- `WINDOWS_CSC_PFX_PASSWORD`: contraseña del PFX/P12.

No guardar el certificado, la contraseña ni archivos privados en el repositorio. El certificado debe ser emitido por una autoridad certificadora reconocida y estar autorizado para firma de código. La persona o entidad que figura como titular debe coincidir con el editor que se desea mostrar en Windows.

## Advertencias de Windows

Una firma Authenticode válida identifica al editor y permite verificar que el archivo no fue alterado. No garantiza que SmartScreen nunca muestre una advertencia: la reputación de una aplicación nueva se construye con el tiempo. No se eluden ni desactivan las protecciones de Windows.

## Actualizaciones

La aplicación consulta GitHub Releases mediante `electron-updater`. Las versiones posteriores se descargan en segundo plano y se instalan al reiniciar o al cerrar la aplicación. La firma del publicador se valida antes de aceptar el actualizador. Para publicar una versión, crear y enviar una etiqueta `vX.Y.Z`; el workflow solo publica si la firma de todos los binarios se valida.

## Datos y desinstalación

Las preferencias y datos locales se mantienen al actualizar y no se eliminan al desinstalar. La actualización reemplaza los archivos del programa sin exigir una desinstalación manual.
