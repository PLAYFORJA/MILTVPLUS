# MILTVPLUS OFICIAL — matriz de experiencia y capacidades

Esta matriz toma como referencia patrones generales de TV gratuita —portada centrada en contenido, navegación por secciones, carruseles y acceso directo a canales—, pero mantiene marca, interfaz y recursos propios de MILTVPLUS. No se copian logotipos, arte, contenido ni estructura propietaria de Pluto TV.

## Estado de la experiencia

**Interfaz activa:** MILTVPLUS Live Interface v5, una experiencia TV-first original para Web/PWA, Windows y Android/Android TV. Inicio mantiene cuatro señales destacadas y seis categorías con arte local. El commit 2455303 añadió en código estado de carga/error, reintento y un rail de hasta ocho canales adicionales reales. El commit 3603bbc corrigió el error de TypeScript y completó la auditoría IPTV exhaustiva, pero Web/Android/Windows quedaron bloqueados por una prueba de texto: la etiqueta accesible `Más señales disponibles` colisionó con una aserción que exige que esa frase no aparezca en `HomeView`. El despliegue Vercel quedó READY, pero el rail aún no está validado por CI. La siguiente tanda cambia la etiqueta a `Canales adicionales`.

| Área | Estado verificado en el repositorio | Próximo paso real |
|---|---|---|
| Inicio | Hero de marca, cuatro señales destacadas y seis categorías con arte local. Rail adicional real, estado de carga/error y reintento implementados; CI quedó bloqueado por la colisión de etiqueta accesible documentada en el commit 3603bbc. | Corregir la etiqueta a «Canales adicionales», validar los cuatro workflows y luego revisar en equipos físicos. |
| TV en Vivo | 249 directorios de país/territorio, 6 listas globales y 19 categorías; Teleonline; deduplicación; metadatos `tvg-id`/`tvg-name`; búsqueda; favoritos; HLS. Auditoría exhaustiva válida 3603bbc: 274 listas, 50.433 entradas, 10.087 streams únicos; 7.199 correctos, 752 fallidos y 2.136 inconclusos. Las cuatro señales destacadas decodificaron 5 s (4/4). Dieciocho entradas argentinas pasan a revalidación dirigida; no se eliminan por una sola observación. | Revalidar las 18 entradas argentinas y probar reproducción real en redes/dispositivos. |
| Navegación Android TV | Compatibilidad Leanback, foco y navegación espacial por control remoto. | Prueba de uso prolongado con mando físico. |
| Modo Cine | Catálogo TMDB únicamente cuando el servidor tiene credenciales configuradas. `src/server/cineRegional.ts` contiene código iTunes/TVMaze, pero no está conectado a `server.ts`: no hay fallback regional activo. El APK Android no contiene una URL pública de API configurada. | Mantenerlo informativo; proveedor de reproducción autorizado antes de habilitar reproducción bajo demanda. Se mantiene para el final. |
| Guía de programación (EPG) | No hay proveedor EPG, endpoint de programación ni modelo de horarios/programas. Se conservan `tvg-id` y `tvg-name` de M3U para una futura vinculación. | Integrar una fuente EPG autorizada y validar correspondencia de canales antes de mostrar horarios. |
| Búsqueda global | Implementada en esta tanda: catálogo TV cargado + TMDB para Cine + RadioBrowser; acceso desde topbar/sidebar, atajo `Ctrl+K`, filtro de contenido adulto y estados explícitos si un proveedor no está configurado. | Validar navegación con mando físico y estados offline/proveedor no configurado. |
| Radio | Servicio de emisoras y reproducción de streams. | Verificar estabilidad y metadatos de emisoras. |
| Favoritos | Biblioteca local de señales y títulos guardados. | Validar persistencia entre reinicios y actualización. |
| Zona Privada | Acceso protegido por PIN local y controles de sesión. | Mantener pruebas de seguridad y navegación. |
| Cuentas, perfiles y notificaciones | Fuera de alcance: retirados por decisión explícita del titular el 16/12/2026. La persistencia admitida es local. | No reintroducir sin una nueva instrucción explícita. |
| Plataformas | Web/PWA, Android APK y Windows x64 se compilan en CI. | Pruebas físicas de instalación, actualización, reproducción y persistencia. |

## Dependencias que no se deben simular

- **EPG:** sin fuente de programación no se deben inventar títulos, horarios ni progreso de programas.
- **Modo Cine:** el servidor indica que el catálogo TMDB puede funcionar como catálogo informativo cuando no hay un proveedor de reproducción configurado. No se debe mostrar una película como reproducible si no existe una fuente autorizada.
- **Cuentas, perfiles y notificaciones:** están retirados del alcance actual por decisión del titular; no deben recrearse a partir de mockups antiguos.

## Dirección visual vigente

- Identidad MILTVPLUS: tinta azul noche y aqua/turquesa como acento funcional; coral solo en estados puntuales.
- Inicio TV-first con arte local, señales configuradas y categorías reales.
- Canales con logos de su fuente o fallback de marca MILTVPLUS.
- Navegación lateral agrupada y navegación móvil desplazable; acceso con mando, teclado y tacto.
- Contraste, foco visible, movimiento reducido y menos efectos para equipos modestos.
- TV en Vivo y Cine conservan sus rails; Favoritos, Radio y Configuración mantienen superficies coherentes.
- Arranque con progreso real y diagnósticos plegados.

## Alcance de plataformas

- Mantener Android, Android TV/TV Box, Windows y Web/PWA en el trabajo activo.
- Samsung Tizen y LG webOS permanecen pausados.
- Dejar la implementación de reproducción completa de Modo Cine para el final, hasta contar con un proveedor autorizado.
