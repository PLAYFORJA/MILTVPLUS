# Preparación de releases firmadas de MILTVPLUS

Los builds de ramas y PR son artefactos de validación. No se deben distribuir como producción. Los flujos de release por etiqueta `vX.Y.Z` exigen certificados privados y fallan deliberadamente si faltan.

### Alcance de la prueba de actualización de Windows en CI

El workflow de validación genera un instalador de prueba con versión `2.5.9` a partir del código Electron disponible en la propia rama y después instala `2.6.0` sobre el mismo directorio de datos de Windows. Esto verifica el comportamiento de NSIS, la continuidad de `localStorage` de Chromium y la persistencia del origen local entre dos instalaciones versionadas. **No equivale a actualizar desde un instalador histórico distribuido a usuarios**, porque el instalador anterior es una fixture de CI y no una release publicada. Antes de declarar compatibilidad con una versión pública anterior, hay que repetir la prueba con su instalador oficial y en una PC Windows física. Actualmente no hay releases oficiales publicadas en GitHub.

## Android / Android TV / TV Box

Configurar estos secretos en GitHub → Settings → Secrets and variables → Actions:

- `ANDROID_KEYSTORE_BASE64`: archivo JKS/PKCS12 codificado en Base64.
- `ANDROID_KEYSTORE_PASSWORD`: contraseña del keystore.
- `ANDROID_KEY_ALIAS`: alias de la clave de publicación.
- `ANDROID_KEY_PASSWORD`: contraseña de la clave.

La clave de publicación debe ser propiedad del titular de MILTVPLUS, estar respaldada de forma segura y conservarse para todas las actualizaciones futuras. No generar un keystore nuevo para cada versión. No subir el archivo ni las contraseñas al repositorio.

Al crear una etiqueta `vX.Y.Z`, el flujo compila APK y AAB de release, verifica las firmas y publica ambos como artefactos de GitHub Actions. El código de versión Android se deriva de la versión semántica para mantenerlo monotónico dentro del rango admitido.

## Windows

Configurar:

- `WINDOWS_CERTIFICATE_BASE64`: certificado de firma de código Authenticode en formato PFX, codificado en Base64.
- `WINDOWS_CERTIFICATE_PASSWORD`: contraseña del PFX.

El flujo de release por etiqueta `vX.Y.Z` exige ambos secretos, firma el ejecutable y el instalador, comprueba que Authenticode informe `Valid`, exige verificación de firma para las actualizaciones y recién entonces crea un borrador de release de Windows. La publicación pública queda pendiente de aprobación explícita. Los builds normales de CI siguen siendo unsigned y solo sirven para validar el instalador.

El certificado debe identificar al editor real de la aplicación y estar vigente. No se puede fabricar una firma comercial válida desde el repositorio.


## Samsung Tizen y LG webOS — pausado

Estas plataformas están fuera del alcance activo por decisión del proyecto. No generar, firmar ni distribuir paquetes Tizen/webOS hasta que se reactive expresamente ese trabajo. Los archivos y requisitos históricos se conservan como referencia.

## Pruebas físicas requeridas antes de producción

- Android TV / TV Box: navegación D-pad, botón Back, audio, HLS, suspensión/reanudación, Wi-Fi inestable y memoria.
- Samsung Tizen y LG webOS: pruebas pausadas; no son criterios de aceptación de esta etapa.
- Windows: instalación, actualización desde una versión anterior, firma del actualizador y desinstalación.

No marcar un canal como reproducible solo porque aparece en una lista ni una plataforma como probada solo porque compila.
