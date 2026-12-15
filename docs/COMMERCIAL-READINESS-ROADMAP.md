# MILTVPLUS — hoja de ruta de preparación comercial

**Estado:** documento de planificación. Las capacidades marcadas como pendientes NO están implementadas ni deben anunciarse como disponibles.

## Objetivo del producto

Construir MILTVPLUS como software multiplataforma de PLAYFORJA que pueda:
- Mantener una edición comunitaria gratuita para adopción, pruebas y crecimiento de marca.
- Ofrecer instalaciones/licencias comerciales a clientes sin entregarles acceso a datos de otros clientes.
- Mantener una única base de producto, con actualizaciones, soporte, seguridad y trazabilidad.
- Respetar los derechos y condiciones de cada proveedor de contenido. Una lista pública o técnicamente accesible no implica autorización para redistribuirla.

## Estado de partida observado en el repositorio

- La aplicación ya dispone de autenticación Supabase, perfiles y datos por usuario, MFA TOTP/AAL2, PIN parental, preferencias, dispositivos y suscripciones Web Push.
- El servidor Express contiene rutas para IPTV, TMDB, estado de proveedor VOD, versión y prueba Push.
- Windows utiliza Electron y un instalador NSIS; Android/Android TV utiliza Capacitor.
- El README describe Modo Cine como informativo con proveedor VOD autorizado opcional.
- El esquema actual contiene tablas centradas en usuario (por ejemplo `profiles`, `favorites`, `app_settings`, `watch_history`, `user_devices` y `push_subscriptions`).
- No se observa todavía un modelo completo de clientes/organizaciones, licencias comerciales, asignación de instalaciones, panel de administración de clientes ni aprovisionamiento comercial.
- El emisor Web Push `supabase/functions/send-push/index.ts` sí existe en el repositorio y exige token `service_role`; la entrega real sigue dependiendo de que la función esté desplegada y configurada con claves VAPID/secretos correctos y de una prueba de recepción en dispositivo.

Este diagnóstico es una lectura del código y la documentación actual; no es una auditoría legal ni una prueba de despliegue.


## Bloqueos operativos confirmados — 14 de diciembre de 2026

La revisión actual del repositorio y de Supabase confirma estos puntos. **Vercel queda fuera de la ruta de trabajo y no es un requisito del producto.** No se iniciarán despliegues, pruebas ni configuraciones en ese servicio. La plataforma de hosting/dominio público se decidirá por separado cuando PLAYFORJA disponga de una opción adecuada.

### Dominio y recuperación de cuenta
- No hay un origen público HTTPS propio confirmado como destino de los enlaces de autenticación.
- `src/utils/authRedirect.ts` bloquea correctamente hosts locales, IP privadas y alias de Preview que no son destinos válidos para correos de confirmación o recuperación.
- El flujo de recuperación de contraseña está implementado en el cliente, pero no debe anunciarse como operativo hasta disponer de un origen HTTPS controlado por PLAYFORJA, registrarlo en Supabase Auth (Site URL y Redirect URLs) y completar una prueba desde otro dispositivo.
- No se debe inventar un dominio ni habilitar comodines de redirección.

### Web Push y Android nativo
- La Edge Function `send-push` está activa en Supabase (versión 4, `verify_jwt=true`). Exige autorización de servicio y las variables VAPID del servidor; si falta alguna, devuelve 503.
- La consulta de base de datos del 14/12/2026 encontró **0 filas en `push_subscriptions` y 0 en `notification_preferences`**. Por lo tanto, no hay actualmente dispositivos Web Push registrados ni preferencias de notificación persistidas para probar una entrega real.
- RLS está activado en ambas tablas y sus políticas restringen la gestión al usuario autenticado con el nivel MFA requerido.
- La función activa no demuestra que las claves VAPID estén configuradas correctamente ni que una notificación llegue al dispositivo. La recepción sigue sin verificarse.
- Android no tiene todavía integración nativa Capacitor Push Notifications/FCM ni permiso nativo `POST_NOTIFICATIONS`; Web Push no sustituye a FCM en Android.

### Seguridad de cuentas
- El control de Supabase Auth sigue informando que la protección de contraseñas filtradas está deshabilitada. Activarla antes de abrir el registro público.
- La revisión de código confirma enrolamiento/verificación TOTP real mediante Supabase Auth y bloqueo de sincronización privada hasta AAL2 cuando hay un factor verificado. Aun así, faltan pruebas de inicio de sesión y segundo factor con una cuenta temporal real.
- La recuperación por correo y la recuperación del PIN no se consideran probadas hasta completar el recorrido con una cuenta real y el origen HTTPS configurado.

### Acciones de desbloqueo
1. Elegir una plataforma de hosting y un dominio HTTPS bajo control de PLAYFORJA; no tiene que ser Vercel.
2. Configurar el origen exacto en Supabase Auth y en la compilación de la aplicación.
3. Configurar y verificar las claves VAPID del servidor y la clave pública del cliente sin exponer la privada.
4. Registrar un navegador compatible y comprobar recepción real de Web Push.
5. Crear el proyecto/configuración Firebase y completar FCM nativo para Android, incluida la solicitud de permiso en Android 13+.
6. Probar registro, confirmación, recuperación, inicio de sesión, TOTP y persistencia con una cuenta temporal real.
7. Activar la protección de contraseñas filtradas en Supabase Auth.

Hasta completar estos pasos, los flujos dependientes deben permanecer bloqueados de forma explícita y no deben figurar como listos para clientes.

## Modelo recomendado para la primera oferta

Empezar con **licencias por cliente e instalación controlada**, no con una plataforma SaaS multi-tenant compleja desde el primer día:

1. **Comunidad:** acceso gratuito a la edición pública de PLAYFORJA, con límites y prestaciones documentados de forma transparente.
2. **Cliente comercial:** contrato/licencia de uso para una instalación identificada, con marca MILTVPLUS y configuración acordada.
3. **Servicio gestionado opcional:** instalación, actualizaciones, soporte y configuración administrada por PLAYFORJA.
4. **Personalización:** cualquier marca blanca o cambio de identidad se ofrece solo si se define contractualmente; no debe fragmentar el producto ni crear forks imposibles de mantener.

No definir precios, límites de dispositivos ni promesas de servicio hasta estimar infraestructura, soporte, costes de proveedores y obligaciones legales.

## Fases de implementación y criterios de aceptación

### Fase 0 — cerrar estabilidad y derechos (bloqueante)
- Corregir y validar builds de Web/PWA, Android y Windows.
- Probar en dispositivos físicos, incluidos Android TV/TV Box y Windows.
- Completar pruebas reales de registro, recuperación, TOTP, persistencia de sesión, preferencias y notificaciones.
- Mantener Samsung Tizen y LG webOS pausados; mantener Modo Cine para el final.
- Crear inventario de fuentes IPTV/VOD con titular, permiso/condiciones, país, tipo de uso y fecha de revisión.
- No comercializar acceso a canales, películas o series sin derechos/licencia verificables.

**Aceptación:** no quedan errores críticos abiertos; cada función comercial anunciada tiene evidencia de prueba; las fuentes distribuidas tienen procedencia y permiso revisados.

### Fase 1 — licenciamiento de instalación (primera capacidad comercial)
- Definir un identificador de instalación/cliente que no dependa de secretos embebidos en el frontend.
- Diseñar activación, renovación, suspensión y revocación de licencias desde un servicio seguro.
- Firmar o autenticar respuestas de licencia; incluir expiración, tolerancia temporal y política offline documentada.
- No incluir claves maestras ni credenciales de servidor en APK, instalador, JavaScript o repositorio.
- Registrar eventos mínimos de activación y cambios administrativos, evitando recopilar datos innecesarios.
- Definir recuperación ante reinstalación, cambio de hardware y pérdida de conectividad.

**Aceptación:** una licencia válida activa solo la instalación autorizada; una licencia revocada no se reactiva al borrar almacenamiento local; las pruebas cubren reloj alterado, desconexión, reinstalación, expiración y reintentos.

### Fase 2 — separación de clientes y administración
- Introducir entidades `organizations/tenants` y membresías con roles explícitos.
- Asociar cada dato comercial a un tenant cuando corresponda; conservar los datos personales por usuario cuando el producto lo requiera.
- Aplicar RLS y pruebas negativas que demuestren que un cliente no puede leer ni modificar datos de otro.
- Crear panel administrativo protegido para clientes, licencias, instalaciones, versiones y auditoría.
- Separar permisos de propietario PLAYFORJA, soporte y administrador del cliente.
- No confiar en `tenant_id` enviado por el navegador: derivar autorización de la sesión y las membresías verificadas en servidor.

**Aceptación:** suite automatizada de aislamiento multi-tenant, pruebas de escalamiento de privilegios, auditoría de accesos y restauración probada.

### Fase 3 — operación y soporte comercial
- Canal estable de releases, firma de Windows y firma Android.
- Política de actualizaciones, compatibilidad, rollback y fin de soporte.
- Backups, restauración ensayada, monitorización y alertas.
- Manual de instalación para clientes, requisitos mínimos, privacidad, términos, soporte y SLA realista.
- Procedimiento de incidentes y comunicación de vulnerabilidades.
- Inventario de dependencias, licencias de software y obligaciones de terceros.

**Aceptación:** una instalación cliente puede actualizarse y recuperarse sin pérdida de datos; el soporte dispone de registros suficientes sin exponer secretos.

### Fase 4 — crecimiento de comunidad y marca
- Página oficial con descargas verificadas, novedades, requisitos, ayuda y estado del servicio.
- Canal de feedback y reporte de problemas.
- Analítica opcional y respetuosa de privacidad, desactivada por defecto cuando corresponda.
- Proceso de beta pública y notas de versión.
- Programa de referencias/comunidad solo después de disponer de métricas y reglas transparentes.

**Aceptación:** onboarding, actualización y soporte se pueden completar sin intervención manual del desarrollador para las tareas habituales.

## Reglas de seguridad y producto no negociables

- Nunca distribuir claves Supabase service-role, claves privadas VAPID, tokens TMDB privados ni certificados de firma.
- RLS debe proteger cada dato; ocultar botones en la UI no es control de acceso.
- MFA y recuperación de cuenta deben probarse con cuentas reales antes de producción.
- No afirmar que Push fue recibido solo porque el proveedor aceptó el envío.
- No afirmar que un canal reproduce solo porque aparece en un catálogo.
- No distribuir contenido de terceros sin autorización.
- No fusionar migraciones de seguridad sin revisión y ejecución en un entorno de prueba.

## Próximos entregables concretos

1. Cerrar los PR de estabilidad actuales sin saltarse las puertas de validación.
2. Completar inventario de derechos y disponibilidad de fuentes.
3. Definir contrato técnico de licencias de instalación y modelo de amenazas.
4. Implementar licencia mínima en un entorno de staging, con pruebas automatizadas.
5. Solo después diseñar la separación multi-tenant y el panel de clientes.

## Qué NO significa este documento

Esta hoja de ruta no crea licencias, no habilita cobros, no añade multi-tenancy, no concede derechos sobre contenido y no convierte una build de CI en una release lista para vender. Cada fase requiere implementación, pruebas y aprobación independiente.
