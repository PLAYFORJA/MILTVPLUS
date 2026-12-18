# MILTVPLUS OFICIAL — matriz de experiencia y capacidades

Esta matriz toma como referencia patrones generales de TV gratuita —portada centrada en contenido, navegación por secciones, carruseles y acceso directo a canales—, pero mantiene marca, interfaz y recursos propios de MILTVPLUS. No se copian logotipos, arte, contenido ni estructura propietaria de Pluto TV.

## Estado de la experiencia

**Interfaz activa:** MILTVPLUS Live Interface v5, una experiencia TV-first original para Web/PWA, Windows y Android/Android TV. Inicio mantiene cuatro señales destacadas, seis categorías con arte local y un rail de canales adicionales con estados de carga/error y reintento; la tanda 932479d pasó los cuatro workflows. La tanda 8831caa pasó también los cuatro workflows e hizo una auditoría exhaustiva real de 274 listas y 10.079 streams únicos de directorio. La versión 2.6.1 corrige la conectividad nativa de Android y amplía las revalidaciones dirigidas. El commit 28349b2 añade el parser XMLTV y la lectura de programa actual/siguiente en tarjetas compatibles; la actualización posterior incorpora tiempos, progreso y refresco periódico de la guía.

| Área | Estado verificado en el repositorio | Próximo paso real |
|---|---|---|
| Inicio | Hero de marca, cuatro señales destacadas y seis categorías con arte local. Rail adicional real, estados de carga/error y reintento validados por CI en 932479d y 8831caa. | Prueba visual y navegación con mando en equipos físicos. |
| TV en Vivo | 249 directorios de país/territorio, 6 listas globales y 19 categorías; Teleonline; deduplicación; metadatos `tvg-id`/`tvg-name`; búsqueda; favoritos; HLS. Auditorías exhaustivas 8831caa y 58464a9: 274 listas, 50.392 entradas, 10.079 streams únicos; la más reciente registró 7.151 aprobados, 755 fallidos y 2.177 inconclusos. 182 países/territorios; Argentina 154 comprobaciones (103/14/37). Las cuatro señales destacadas decodificaron 5 s (4/4). 44 señales argentinas quedan en revalidación dirigida, sin retirar canales por una sola observación. | Revalidar las 44 señales argentinas y probar reproducción real en redes/dispositivos. |
| Navegación Android TV | Compatibilidad Leanback, foco y navegación espacial por control remoto. | Prueba de uso prolongado con mando físico. |
| Modo Cine | Catálogo TMDB real disponible mediante el backend público verificado. La ruta de reproducción responde `available: false`: no hay proveedor autorizado configurado. `src/server/cineRegional.ts` no está conectado y no es un fallback operativo. La versión 2.6.1 añade el backend público predeterminado para Android nativo. | Mantenerlo informativo; proveedor de reproducción autorizado antes de habilitar reproducción bajo demanda. Se mantiene para el final. |
| Guía de programación (EPG) | Parser XMLTV, proxy HTTPS `/api/epg`, caché por fuente y tarjetas con programa actual/siguiente, horarios locales, descripción y progreso. Solo se activa cuando la lista importada aporta `tvg-id` y `x-tvg-url`/`epgUrl`; las cuatro señales destacadas aún no tienen guía predeterminada. | Verificar una fuente EPG autorizada y correspondencia de IDs por canal; no presentar la función como guía global disponible. |
| Búsqueda global | Implementada en esta tanda: catálogo TV cargado + TMDB para Cine + RadioBrowser; acceso desde topbar/sidebar, atajo `Ctrl+K`, filtro de contenido adulto y estados explícitos si un proveedor no está configurado. | Validar navegación con mando físico y estados offline/proveedor no configurado. |
| Radio | Servicio de emisoras y reproducción de streams. | Verificar estabilidad y metadatos de emisoras. |
| Favoritos | Biblioteca local de señales y títulos guardados. | Validar persistencia entre reinicios y actualización. |
| Zona Privada | Acceso protegido por PIN local y controles de sesión. | Mantener pruebas de seguridad y navegación. |
| Cuentas, perfiles y notificaciones | Fuera de alcance: retirados por decisión explícita del titular el 16/12/2026. La persistencia admitida es local. | No reintroducir sin una nueva instrucción explícita. |
| Plataformas | Web/PWA, Android APK y Windows x64 se compilan en CI. | Pruebas físicas de instalación, actualización, reproducción y persistencia. |

## Dependencias que no se deben simular

- **EPG:** el componente solo presenta títulos, horarios y progreso leídos de una guía XMLTV válida asociada al canal. Las listas M3U sin `tvg-id` y URL EPG no muestran programación; no se inventan datos.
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
