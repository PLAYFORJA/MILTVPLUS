# MILTVPLUS para Windows

El paquete de escritorio usa Electron y empaqueta la interfaz compilada junto con el servidor Express local que atiende las rutas `/api`. El instalador NSIS es por usuario y conserva los datos de usuario al actualizar.

## Plataforma objetivo

- Windows 10/11 de 64 bits (x64).
- Instalación por usuario, acceso directo de escritorio y menú Inicio.
- Motor local enlazado solamente a `127.0.0.1`; la ventana no habilita Node.js en el renderer, usa aislamiento de contexto y bloquea navegación fuera del origen local.

## Compilación y distribución sin costo de certificado

Las compilaciones de ramas/PR validan TypeScript, ESLint, el build web y el empaquetado del servidor local. Las versiones públicas se generan con una etiqueta `vX.Y.Z`, se suben primero como borrador a GitHub Releases y se publican después de comprobar que existen el instalador NSIS, el ejecutable principal y el manifiesto de actualización con hash SHA-512 y tamaño.

**No se requiere comprar un certificado ni configurar secretos de firma.** El instalador y el ejecutable se distribuyen sin firma Authenticode. Por eso Windows puede mostrar “Editor desconocido” o una advertencia de Microsoft Defender SmartScreen. No se desactivan ni se eluden las protecciones de Windows.

## Actualizaciones

La aplicación consulta GitHub Releases mediante `electron-updater`. Las versiones posteriores se descargan en segundo plano y se instalan al reiniciar o al cerrar la aplicación. Para permitir actualizaciones sin certificado comercial, la aplicación no puede validar la identidad Authenticode del publicador. El manifiesto de actualización incluye hashes SHA-512 para detectar archivos incompletos o alterados respecto del manifiesto recibido; esto no equivale a una firma digital del publicador. Por eso las actualizaciones deben publicarse exclusivamente desde el repositorio oficial PLAYFORJA/MILTVPLUS y protegerse con las credenciales de GitHub.

## Datos y desinstalación

Las preferencias y datos locales se mantienen al actualizar y no se eliminan al desinstalar. La actualización reemplaza los archivos del programa sin exigir una desinstalación manual.
