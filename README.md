# MILTVPLUS

Aplicación de entretenimiento para **Smart TV con Android y Android TV Box**. La navegación principal tiene únicamente tres módulos: **TV en vivo**, **Radios** y **Música**. No incluye películas ni series.

## Estado real del proyecto

- Backend Supabase operativo y con las diez migraciones de este repositorio aplicadas.
- Las tres categorías (\`live_tv\`, \`radio\`, \`music\`) están creadas y habilitadas.
- Las tablas del catálogo siguen vacías: todavía no hay canales, emisoras, música, EPG ni proveedores autorizados cargados.
- El panel administrativo y las Edge Functions están desplegados.
- La aplicación web compila correctamente.
- La compilación de prueba Android TV genera un APK de depuración; falta probarlo en modelos físicos de Smart TV y TV Box.
- El APK de depuración no es una versión de producción ni está firmado para Play Store.

## Arquitectura

**Frontend:** React 19, TypeScript y Vite.

**Android TV / TV Box:** Capacitor 8.7.2. El paquete Android usa el identificador \`com.miltvplus.tv\`, orientación horizontal, launcher Leanback, modo inmersivo y soporte inicial para navegación por control remoto. El proyecto \`android/\` se genera con Capacitor y no se versiona; el script \`scripts/prepare-android-tv.mjs\` aplica la configuración de televisión después de generarlo.

**Backend:** Supabase sobre PostgreSQL 17.12.

| Área | Tablas |
|---|---|
| Catálogo | \`content_categories\`, \`content_items\` |
| Clasificación | \`content_genres\`, \`content_item_genres\` |
| Guía de TV | \`epg_programs\` |
| Cuenta | \`user_profiles\`, \`user_preferences\` |
| Actividad | \`user_favorites\`, \`playback_history\`, \`device_sessions\` |
| Fuentes privadas | \`private.content_sources\`, \`private.content_streams\` |
| Auditoría | \`private.admin_audit_log\` |

Las tablas públicas tienen RLS y el esquema \`private\` no está expuesto al Data API. El catálogo público no contiene URLs ni credenciales de reproducción. Las diez migraciones remotas están registradas en \`supabase/MIGRATIONS.md\`; no se deben volver a aplicar ni modificar. Los cambios nuevos requieren una migración adicional y versionada.

## Funciones de backend

- \`admin-content\`: exige una sesión Supabase Auth válida y \`app_metadata.role = "admin"\`. No utiliza \`user_metadata\` para autorizar. Permite registrar proveedores, verificar derechos, crear borradores y publicar o retirar contenido.
- \`public-playback\`: resuelve únicamente contenido publicado mediante un RPC de base de datos que solo ejecuta el backend. La función valida la publishable API key del proyecto.
- Los proveedores nuevos comienzan deshabilitados. La confirmación de derechos es una declaración del operador y queda auditada; no sustituye una revisión contractual.
- En este momento se admiten rutas de reproducción sin autenticación (\`auth_method = none\`). Las fuentes que requieren credenciales Vault necesitan todavía un proxy de reproducción del lado servidor. Sus credenciales no se envían al cliente.
- El servidor de señal debe permitir CORS desde el origen de MILTVPLUS para que HLS/DASH y sus segmentos puedan reproducirse.

## Motor de listas M3U (primera etapa)

- La app permite importar varias listas M3U por URL o pegando su contenido.
- Las listas, URLs de origen y canales se guardan en IndexedDB del dispositivo; no se envían a Supabase ni se sincronizan con otros dispositivos.
- Cada actualización reemplaza los canales de esa lista y conserva los favoritos que siguen existiendo.
- Se admiten únicamente las secciones TV en vivo, Radios y Música; las entradas identificadas como películas, series o VOD se excluyen.
- Límites iniciales: 10 MB por lista, 10.000 canales y 25 segundos para descargar una URL.
- La descarga remota requiere que el proveedor permita CORS desde la aplicación. Si no lo permite, se puede pegar el contenido M3U. Las URL importadas pueden contener credenciales; permanecen en el dispositivo y no se sincronizan.
- La importación M3U no incluye todavía Xtream Codes nativo, EPG/XMLTV ni sincronización QR; esas etapas vienen después del motor base.

## Guía EPG/XMLTV (segunda etapa)

- Cada lista M3U de TV en vivo puede tener una URL XMLTV propia o recibir contenido XML pegado.
- La programación se asocia primero por `tvg-id`; cuando no existe, se intenta por `tvg-name` o título del canal.
- Se muestran los programas actuales y el siguiente programa, con progreso calculado usando la hora local del dispositivo.
- La guía se guarda en IndexedDB del dispositivo junto a la lista; no se envía a Supabase ni se sincroniza todavía.
- Límites iniciales: 25 MB y 50.000 programas. Se rechazan DTD/ENTITY; se admiten entidades XML predefinidas y numéricas.
- La descarga remota requiere CORS. Las guías `.gz` comprimidas no se admiten todavía; pegá XMLTV sin comprimir.

## Configuración local

1. Instalar Node.js 22 o superior.
2. Copiar \`.env.example\` como \`.env.local\`.
3. Completar \`VITE_SUPABASE_URL\` y \`VITE_SUPABASE_PUBLISHABLE_KEY\` con los valores públicos del proyecto Supabase.
4. Ejecutar \`npm ci\`.
5. Ejecutar \`npm run dev\`.

No introducir \`service_role\`, \`sb_secret_*\` ni ninguna otra clave privilegiada en variables \`VITE_*\`, el frontend, el APK o el repositorio. La publishable key es pública por diseño y los permisos se limitan con grants y RLS.

## Generar la aplicación Android

Requisitos de compilación: Node.js 22+, JDK 21 y Android SDK Platform 36 con Build Tools 36.0.0.

\`\`\`bash
npm ci
npm run android:add
npm run android:open
\`\`\`

Para sincronizar cambios de la app y compilar localmente:

\`\`\`bash
npm run android:sync
cd android
./gradlew assembleDebug
\`\`\`

El APK queda en \`android/app/build/outputs/apk/debug/app-debug.apk\`. También se genera automáticamente como artefacto de GitHub Actions, con retención temporal. Es un APK de depuración: antes de distribuir una versión pública hay que configurar firma de lanzamiento y probarla en dispositivos reales.

## Las cuatro ejecuciones obligatorias

El workflow de GitHub Actions ejecuta **en este orden y de forma secuencial**:

1. Historial y nombres de migraciones.
2. Seguridad de cliente, autorización administrativa y reproducción.
3. TypeScript de frontend y Edge Functions.
4. Compilación web de producción.

Solo cuando las cuatro terminan correctamente se habilita la quinta tarea, que genera y compila el APK Android TV. El workflow también se ejecuta al hacer push a \`main\`, al abrir o actualizar pull requests, manualmente y cuatro veces por día (cada seis horas UTC).

## Comprobación de la aplicación en TV

Antes de considerar el APK listo para producción, probar en varios modelos reales:

- Navegación completa con flechas, OK y Atrás del control remoto.
- Foco visible en todas las tarjetas, controles y formularios.
- Inicio en horizontal, pantalla completa y retorno correcto entre catálogo y reproductor.
- Reproducción HLS, DASH, audio y URLs directas en redes/dispositivos compatibles.
- Recuperación ante pérdida de red, streams no disponibles y catálogo vacío.
- Reinicio, suspensión y reanudación del dispositivo.

Ver el estado y los artefactos disponibles en [GitHub Actions](https://github.com/PLAYFORJA/MILTVPLUS/actions).


## Interfaz Android TV y catálogos

La pantalla principal utiliza navegación lateral y accesos directos a TV en vivo, Radios y Música. Las listas M3U se presentan en catálogos independientes según el atributo `group-title` (con `General` como grupo de respaldo), con filtros por categoría y recuentos de señales. La interfaz conserva navegación por flechas y foco para mandos de Android TV. La compilación y las pruebas obligatorias se ejecutan en GitHub Actions antes de habilitar la etapa Android.
