# Preparación de releases firmadas de MILTVPLUS

Los builds de ramas y PR son artefactos de validación. No se deben distribuir como producción. Los flujos de release por etiqueta `vX.Y.Z` exigen certificados privados y fallan deliberadamente si faltan.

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

## Notificaciones Web Push

- `VITE_WEB_PUSH_PUBLIC_KEY`: clave pública VAPID en los entornos de build de Vercel y CI.
- `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT`: secretos exclusivamente del emisor servidor; nunca deben tener prefijo `VITE_`, entrar al bundle del navegador ni guardarse en Git.
- La suscripción del navegador se guarda en `public.push_subscriptions` con RLS por usuario. El servicio emisor debe filtrar por preferencias, eliminar endpoints caducados y enviar solo eventos autorizados.

La interfaz ya puede solicitar permiso y registrar/cancelar una suscripción cuando se configure la clave pública. Sin un emisor y sus claves privadas, todavía no hay entrega automática de notificaciones.

## Samsung Tizen y LG webOS

Los paquetes de staging se generan con `npm run package:smart-tv`. Para instalarlos y distribuirlos se requieren Tizen Studio, certificado Samsung de distribución, webOS TV CLI y el proceso de firma/publicación de LG. Los ZIP de staging no son WGT/IPK firmados.

## Pruebas físicas requeridas antes de producción

- Android TV / TV Box: navegación D-pad, botón Back, audio, HLS, suspensión/reanudación, Wi-Fi inestable y memoria.
- Samsung Tizen: modelos/versiones objetivo, mando, HLS y codecs realmente soportados.
- LG webOS: modelos/versiones objetivo, Magic Remote, HLS y codecs realmente soportados.
- Windows: instalación, actualización desde una versión anterior, firma del actualizador y desinstalación.
- Cuentas/MFA: alta, confirmación de email, recuperación de contraseña, TOTP, challenge AAL2, cierre de sesión y RLS.
- Push: permiso, alta, entrega real desde el servidor, clic en notificación, revocación y limpieza de endpoints caducados.

No marcar un canal como reproducible solo porque aparece en una lista ni una plataforma como probada solo porque compila.
