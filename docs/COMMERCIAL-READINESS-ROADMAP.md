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

La revisión de la configuración conectada de Vercel y Supabase confirmó estos puntos. No son supuestos ni deben confundirse con funcionalidades completadas:

### Dominio y recuperación de cuenta
- El proyecto Vercel `miltvplus-preview` solo tiene asociado `miltvplus-preview.vercel.app`; no hay un dominio personalizado asociado.
- La variable `VITE_AUTH_REDIRECT_URL` está configurada actualmente con ese alias `vercel.app`. La utilidad `src/utils/authRedirect.ts` rechaza correctamente los alias Vercel porque los previews pueden requerir SSO.
- Por tanto, registro/confirmación y recuperación por correo no deben anunciarse como operativos hasta conectar un dominio HTTPS propio, quitar el alias Preview de la configuración, configurar el mismo origen en Supabase Auth (Site URL y allow list) y verificar el flujo completo desde otro dispositivo.
- No se debe reemplazar el valor por un dominio inventado ni permitir comodines de redirección.

### Web Push y Android nativo
- `VITE_WEB_PUSH_PUBLIC_KEY` está vacío en Vercel para Production, Preview y Development. No se debe activar el botón ni declarar Push listo hasta configurar la clave pública correcta y comprobar que coincide con `VAPID_PUBLIC_KEY` en la Edge Function.
- `send-push` aparece activa en Supabase con `verify_jwt=true`. La existencia de la función no demuestra que los secretos VAPID sean correctos ni que un dispositivo reciba la notificación.
- La configuración de Vercel incluye variables sensibles de servidor en Production; su presencia no permite afirmar que los valores sean válidos. Nunca se deben leer, copiar o exponer en frontend ni en artefactos.
- Android no tiene todavía integración nativa Capacitor Push Notifications/FCM ni permiso nativo `POST_NOTIFICATIONS`; Web Push compartido no sustituye a FCM en Android.

### Seguridad de cuentas
- La protección de contraseñas filtradas de Supabase Auth figura como deshabilitada en la revisión anterior. Activarla antes de abrir el registro público.
- No se observaron factores TOTP verificados ni suscripciones/dispositivos Push registrados en la revisión anterior. Repetir la comprobación y ejecutar pruebas con cuenta temporal después de habilitar el dominio.

### Acciones de desbloqueo
1. Elegir y conectar un dominio que PLAYFORJA controle; verificar DNS y HTTPS.
2. Configurar Supabase Auth Site URL/redirect allow list y Vercel `VITE_AUTH_REDIRECT_URL` con el mismo origen exacto.
3. Configurar la clave pública VAPID en el cliente y validar coincidencia con la clave pública del emisor, sin exponer la privada.
4. Probar registro, confirmación, recuperación y TOTP con una cuenta temporal real.
5. Registrar un navegador compatible, enviar Push desde el servidor y comprobar recepción física; implementar FCM nativo por separado para Android.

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
