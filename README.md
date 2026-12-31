# MILTVPLUS

Aplicación de entretenimiento con una identidad visual propia y una biblioteca central para **TV en Vivo**, **RADIOS** y **Música**. No incluye películas, series ni VOD.

## Estado y alcance

- Frontend web: React 19, TypeScript y Vite.
- Backend: Supabase sobre PostgreSQL 17.12.
- El catálogo público usa una sola base central; los dispositivos no almacenan ni importan listas M3U por separado.
- Las categorías permitidas son `live_tv`, `radio` y `music`.
- El catálogo no se rellena con señales ficticias. Si todavía no existe una fuente autorizada cargada, las secciones muestran el estado vacío real.
- La conexión con Supabase y las funciones administrativas/de reproducción forman parte de la aplicación. Las claves privilegiadas permanecen en el servidor.
- El reproductor conserva HLS, DASH y reproducción directa de audio/video, sujeto al formato, al soporte del dispositivo, a CORS y a la disponibilidad del proveedor.

## Arquitectura

**Frontend:** React 19, TypeScript y Vite. La navegación tiene tres secciones, favoritos locales de usuario, búsqueda, guía EPG central y manejo de control remoto/teclas de dirección.

**Backend:** Supabase y PostgreSQL.

| Área | Tablas |
|---|---|
| Catálogo | `content_categories`, `content_items` |
| Clasificación | `content_genres`, `content_item_genres` |
| Guía de TV | `epg_programs` |
| Cuenta y actividad | `user_profiles`, `user_preferences`, `user_favorites`, `playback_history`, `device_sessions` |
| Fuentes privadas | `private.content_sources`, `private.content_streams` |
| Auditoría | `private.admin_audit_log`, `private.catalog_sync_runs` |

Las tablas públicas tienen RLS. El esquema `private` no se expone al Data API. El catálogo público no contiene direcciones de reproducción ni credenciales. Las rutas de streams se resuelven en el backend con el RPC privado `resolve_public_content_stream`.

## Ingesta central y automática

La administración ya no expone formularios repetidos para cargar canales individualmente ni una biblioteca de listas por dispositivo.

1. Un administrador autorizado registra una única fuente HTTPS, la ruta relativa de su M3U, la ruta XMLTV opcional y la referencia de autorización.
2. El administrador confirma expresamente que tiene derechos para distribuir ese contenido. La operación queda auditada.
3. El backend descarga y analiza la lista desde la Edge Function `catalog-sync`; el navegador y los televisores no descargan ni guardan el M3U.
4. El parser compartido clasifica automáticamente los elementos en TV en Vivo, Radios o Música; excluye películas, series y VOD, y descarta duplicados y rutas no seguras.
5. Los elementos se insertan o actualizan en el catálogo central. Las señales que desaparecen de la fuente se deshabilitan.
6. Si se configuró XMLTV, la guía se asocia a los canales por `tvg-id` o por un nombre inequívoco. La guía se consulta desde Supabase y se comparte entre dispositivos.

El trabajo de cron consulta fuentes pendientes cada 15 minutos; cada fuente registrada tiene una próxima actualización con intervalo de seis horas. Los errores dejan estado, mensaje y próximo intento para poder diagnosticarlos.

**Restricciones de seguridad de la ingesta actual:** la lista y las señales deben usar HTTPS, el feed y sus streams deben pertenecer al mismo origen y ruta base autorizada, y no se admiten credenciales, parámetros de autenticación ni URLs con usuario/contraseña embebidos. Los feeds que dependan de tokens o credenciales necesitan una integración de reproducción segura específica; no se publican sus secretos en el navegador. Las fuentes remotas también deben permitir la descarga desde el backend.

### Límites de procesamiento

- M3U: máximo 10 MB y 10.000 elementos por lista.
- XMLTV: máximo 25 MB y 50.000 programas.
- DTD y ENTITY personalizados se rechazan.
- Solo se mantienen TV en Vivo, Radios y Música.
- Los enlaces externos a la base HTTPS autorizada, enlaces con credenciales y parámetros sensibles se descartan.

## Funciones de backend

- `admin-content`: requiere una sesión Supabase Auth válida y `app_metadata.role = "admin"`. Nunca confía en `user_metadata` para autorizar.
- `catalog-sync`: se ejecuta desde un cron interno, valida un token guardado en Supabase Vault y usa el rol servidor únicamente en la función. No se expone una operación de sincronización al navegador.
- `public-playback`: resuelve contenido publicado mediante un RPC que solo ejecuta el backend y valida la clave pública del proyecto. Actualmente solo devuelve rutas sin autenticación (`auth_method = none`).
- Las claves `service_role`, `sb_secret_*` y los tokens internos no pueden colocarse en variables `VITE_*`, el frontend, el APK ni el repositorio.
- El servidor de señal debe permitir CORS desde el origen de MILTVPLUS para que HLS/DASH y sus segmentos puedan reproducirse.

## Desarrollo local

1. Instalar Node.js 22 o superior.
2. Copiar `.env.example` como `.env.local`.
3. Completar `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con valores públicos del proyecto.
4. Ejecutar `npm ci`.
5. Ejecutar `npm run dev`.

Los parsers compartidos se encuentran en `supabase/functions/catalog-sync/`; las rutas de compatibilidad en `src/lib/` permiten ejecutar las pruebas existentes con el mismo código que usa la Edge Function.

Comprobaciones locales:

```bash
npm run test:m3u
npm run test:epg
npm run typecheck
npm run build
```

## Android TV

La configuración de Capacitor se conserva: paquete `com.miltvplus.tv`, orientación horizontal, launcher Leanback, modo inmersivo y navegación inicial por control remoto. El proyecto `android/` se genera y no se versiona; `scripts/prepare-android-tv.mjs` aplica la configuración de televisión.

Requisitos de compilación: Node.js 22+, JDK 21 y Android SDK Platform 36 con Build Tools 36.0.0.

```bash
npm ci
npm run android:add
npm run android:open
```

Para sincronizar cambios y compilar:

```bash
npm run android:sync
cd android
./gradlew assembleDebug
```

El APK de depuración no está firmado para Play Store y debe probarse en modelos físicos de Smart TV y TV Box antes de considerar una distribución de producción.

## Las cuatro ejecuciones obligatorias

El workflow de GitHub Actions conserva este orden secuencial y no omite etapas:

1. **Historial y nombres de migraciones:** verifica versiones con formato de 14 dígitos, unicidad, las diez migraciones base y la migración nueva de sincronización.
2. **Seguridad de cliente, autorización administrativa y reproducción:** analiza secretos, rol administrativo, confirmación de derechos, resolución de streams, autorización del cron, parser M3U/XMLTV, capacidades del reproductor y seguridad de Android; también ejecuta las pruebas de ambos parsers.
3. **TypeScript:** comprueba el frontend y todas las Edge Functions, incluida la sincronización central.
4. **Compilación web de producción:** ejecuta la compilación optimizada de Vite.

Solo después de que las cuatro terminen correctamente se habilita la quinta tarea de compilación del APK Android TV. El workflow se ejecuta en cambios de `main`, pull requests, de forma manual y cuatro veces al día.

## Pruebas en dispositivos

La compilación automatizada no reemplaza una prueba física. Antes de distribuir una versión final, comprobar:

- Navegación completa con flechas, OK y Atrás del control remoto.
- Foco visible en tarjetas, controles y formularios.
- Inicio horizontal, entrada directa al reproductor de TV y retorno correcto al catálogo.
- Reproducción HLS, DASH, audio y URLs directas en redes/dispositivos compatibles.
- Recuperación ante pérdida de red, señales no disponibles y catálogo vacío.
- Reinicio, suspensión y reanudación del dispositivo.

Ver las ejecuciones en [GitHub Actions](https://github.com/PLAYFORJA/MILTVPLUS/actions).
