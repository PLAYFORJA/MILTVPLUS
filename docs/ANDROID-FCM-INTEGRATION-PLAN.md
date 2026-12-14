# Plan de integración FCM nativa — MILTVPLUS Android

Estado: preparación técnica; todavía no instalar dependencias ni activar envíos.

## Alcance

- Plataformas objetivo: Android móvil/tablet y Android TV / TV Box.
- Fuera de alcance: iOS, Samsung Tizen y LG webOS.
- Mantener el Web Push actual (VAPID + `push_subscriptions` + `send-push`) como canal separado. Los endpoints Web Push no son tokens FCM y no deben reutilizarse como tales.
- No activar notificaciones automáticas de catálogo hasta que exista un productor de eventos y se validen las preferencias del usuario.

## Estado comprobado en el repositorio y Supabase

- Capacitor está en la línea 9.x; el identificador Android configurado es `com.playforja.miltvplus`.
- `@capacitor/push-notifications` todavía no figura en las dependencias.
- `android/app/build.gradle` no declara integración Firebase propia y `AndroidManifest.xml` no declara actualmente `POST_NOTIFICATIONS`.
- La app ya tiene registro Web Push basado en Service Worker y claves VAPID; la Edge Function `send-push` versión 4 envía exclusivamente Web Push.
- Las tablas `push_subscriptions` y `notification_preferences` existen y tienen RLS activo; al revisar el proyecto había cero filas en ambas. No hay dispositivos Web Push registrados.
- La tabla `user_devices` identifica equipos, pero no sustituye un registro de tokens de notificación.

## Arquitectura propuesta

### 1. Cliente Android

1. Crear/confirmar el proyecto Firebase de PLAYFORJA y registrar la app Android con el package name exacto `com.playforja.miltvplus`.
2. Obtener `google-services.json` y colocarlo en `android/app/google-services.json`; validar que el archivo corresponda al package name y al proyecto Firebase elegido.
3. Añadir `@capacitor/push-notifications` en una versión compatible con Capacitor 9, fijar versión exacta y actualizar el lockfile en el mismo commit. No añadir Firebase SDK manualmente si el plugin ya lo aporta.
4. Ejecutar sincronización Capacitor y verificar el árbol Gradle resultante antes de cambiar código de UI.
5. Registrar listeners de `registration`, `registrationError`, `pushNotificationReceived` y `pushNotificationActionPerformed` antes de solicitar el registro.
6. Solicitar permiso explícito mediante el API del plugin; comprobar y solicitar permiso en Android 13 o posterior. No registrar el dispositivo si el permiso no fue concedido.
7. Manejar rotación de token y re-registro después de reinstalación o restauración. Al cerrar sesión, desvincular el token de la cuenta sin borrar la identidad local del dispositivo.
8. Al tocar una notificación, aceptar únicamente rutas internas permitidas de MILTVPLUS; nunca navegar a URLs arbitrarias recibidas en el payload.

### 2. Firebase y backend

- Mantener `send-push` para Web Push. No enviar tokens FCM a esa función ni rellenar `endpoint/p256dh/auth` con campos FCM.
- Crear un registro separado para dispositivos nativos (por ejemplo, `push_devices`): usuario, plataforma, package/app id, token FCM, identificador estable del dispositivo, fecha de alta/última actividad y estado.
- El cliente no debe poder leer tokens de otros usuarios. Preferir un endpoint de registro autenticado que valide el JWT con Supabase Auth y realice el upsert con privilegios de servidor; exponer al usuario solo metadatos de su dispositivo.
- Mantener RLS y ownership por `auth.uid()` como defensa adicional. No permitir que un usuario elija el `user_id` de otra cuenta.
- Crear un sender separado (por ejemplo, Edge Function `send-fcm`) que valide el JWT de servicio en el gateway y vuelva a verificar autorización en la función. Usar Firebase Cloud Messaging HTTP v1 con credenciales de cuenta de servicio guardadas como secretos del entorno Supabase.
- Nunca incluir service-account JSON, private keys, access tokens ni la clave service-role en Git, variables Vite, archivos Android distribuidos o el cliente.
- El sender debe validar categoría, contenido y ruta interna; consultar las preferencias del usuario; borrar tokens que FCM reporte como no registrados y registrar resultados sin guardar secretos.
- El envío de prueba debe dirigirse únicamente a la cuenta/dispositivo autenticado y distinguir entre aceptación de FCM y recepción confirmada en el equipo.

### 3. Compatibilidad de ciclo de vida

- Probar app abierta, en segundo plano y terminada. Para Android, usar payloads de notificación visibles cuando se requiera que el sistema muestre el aviso en segundo plano; no asumir que los callbacks de datos se ejecutan después de que Android mata el proceso.
- Comprobar comportamiento en Android TV/TV Box: permisos, canal de notificación, foco del mando y apertura de la pantalla correcta desde el aviso.
- Los avisos automáticos de estrenos, películas, series y recordatorios siguen desactivados hasta conectar productores de eventos reales.

## Puertas de entrada antes de implementar

- [ ] PLAYFORJA confirma el proyecto Firebase que se usará.
- [ ] Se dispone de `google-services.json` para `com.playforja.miltvplus`.
- [ ] Se define el método seguro para guardar la cuenta de servicio FCM como secreto de Supabase.
- [ ] Se acuerda el esquema de registro de tokens y las reglas de retención/revocación.
- [ ] Se elige el alcance de permisos y la experiencia de consentimiento.
- [ ] Se implementa cliente, esquema, endpoint de registro y sender en un PR separado y coherente.
- [ ] CI compila Android y valida permisos/listeners; después se instala en un teléfono Android 13+ y en Android TV/TV Box.
- [ ] Se confirma recepción real en primer plano, segundo plano y tras reinicio; se verifica rotación de token, logout, revocación y aislamiento entre cuentas.

## Criterio de finalización

FCM solo se considerará operativo cuando un token emitido por el dispositivo se registre para el usuario correcto, el servidor envíe un mensaje dirigido a ese token y el aviso se reciba realmente en un dispositivo físico. La compilación del APK, por sí sola, no prueba entrega.
