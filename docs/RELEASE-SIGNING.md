# Distribución de MILTVPLUS sin presupuesto para certificados comerciales

MILTVPLUS mantiene una vía de distribución gratuita. No se exige pagar suscripciones ni comprar certificados comerciales para compilar o instalar la aplicación.

## Windows x64 — instalador sin Authenticode

El workflow de etiqueta `vX.Y.Z` prepara un borrador de GitHub Release con el instalador NSIS x64 sin firma comercial y su checksum SHA-256. El titular puede revisar el borrador y publicarlo cuando la versión esté aceptada.

- Windows puede mostrar una advertencia de SmartScreen porque el editor no está identificado mediante Authenticode. Esto no significa por sí solo que el archivo sea malware; verificá que provenga del repositorio oficial y compará su SHA-256.
- Para evitar actualizaciones automáticas de paquetes sin firma comercial, el build de distribución establece `manual-unsigned`. La app enlaza a las descargas oficiales y no instala actualizaciones automáticas.
- Para actualizar, descargar el nuevo instalador oficial y ejecutarlo sobre la instalación existente. No desinstalar antes; NSIS conserva los datos de usuario.
- El build de CI de cada commit sigue siendo solo validación interna. El borrador de release requiere revisión explícita antes de hacerse público.

No se intenta fabricar ni simular una firma Authenticode.

## Android / Android TV / TV Box — clave de publicación gratuita

La firma de Android no requiere una suscripción ni un certificado comercial: se genera una clave local con `keytool`, incluido en Java/JDK. La clave debe generarse una sola vez, guardarse fuera del repositorio y conservarse para todas las actualizaciones.

Para generarla en Windows:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\generate-android-release-keystore.ps1
```

El script crea un almacén PKCS#12 en `%USERPROFILE%\.miltvplus\` y un archivo Base64 local para configurar GitHub Actions. No subas el keystore, el Base64 ni las contraseñas al repositorio.

Configurar una sola vez estos secretos en GitHub → Settings → Secrets and variables → Actions:
- `ANDROID_KEYSTORE_BASE64`: contenido del archivo `.p12.base64` generado.
- `ANDROID_KEYSTORE_PASSWORD`: contraseña elegida al generar el almacén.
- `ANDROID_KEY_ALIAS`: `miltvplus-release`.
- `ANDROID_KEY_PASSWORD`: la misma contraseña si se aceptó la opción predeterminada de keytool.

Conservar una copia de seguridad cifrada del archivo P12. Si se pierde, no se podrán publicar actualizaciones compatibles con instalaciones firmadas con esa clave. Los secretos de Actions se pueden usar en el repositorio sin contratar una suscripción.

Las etiquetas `vX.Y.Z` compilan APK y AAB de release y verifican sus firmas. La APK Debug generada en CI sigue siendo solo de validación; su clave temporal no sirve como identidad persistente de actualización. No se exige un dominio propio ni una variable `VITE_API_BASE_URL` para compilar Android: la app usa el endpoint nativo predeterminado si no se configura esa variable.

## Pruebas de actualización de Windows en CI

El workflow genera una fixture 2.5.9 a partir del código Electron actual y después instala 2.6.1 sobre el mismo directorio. Verifica continuidad de `localStorage`, origen local estable, segundo inicio y desinstalación NSIS. No equivale a actualizar desde una versión histórica distribuida a usuarios ni sustituye la prueba física en Windows.

## Samsung Tizen y LG webOS — pausado

Fuera del alcance activo por decisión del proyecto. No generar ni distribuir paquetes Tizen/webOS.

## Pruebas físicas antes de considerar cerrada la plataforma

- Windows: instalar en el PC objetivo, probar reproducción, preferencias y actualización encima de la versión anterior; confirmar que los datos siguen presentes.
- Android teléfono y Android TV/TV Box: instalar APK, probar D-pad, Back, audio, HLS, suspensión/reanudación, Wi-Fi inestable y persistencia local.
- No marcar un canal como reproducible solo porque aparece en una lista o responde HTTP.
