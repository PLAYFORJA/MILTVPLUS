# Referencia visual y funcional de MILTVPLUS

Este documento convierte la referencia visual compartida en un contrato de implementación para Web/PWA, Windows y Android/Android TV/TV Box. Mantener el lenguaje visual negro profundo + dorado metálico + ámbar, fondos temáticos por categoría, tarjetas premium legibles a distancia y foco dorado visible para control remoto. La imagen de referencia del usuario define la composición objetivo; los recursos de terceros se sustituyen por arte original o licenciado. Samsung Tizen y LG webOS permanecen fuera del alcance activo.

## 1. Inicio
- Componente: `src/components/HomeView.tsx`.
- Marca y portada panorámica MILTVPLUS con ilustración original de TV/señal; CTAs "Empezar a ver" y "Más información".
- Seis tarjetas principales en este orden: Canales en Vivo, Modo Cine, Deportes, Infantil, Radios y Solo Adultos (+18). La tarjeta +18 aparece en la cuadrícula de inicio, pero su acción siempre pasa por el control parental/PIN existente. Música permanece como acceso secundario; no reemplaza Radios en la cuadrícula principal.
- Cada tarjeta lleva icono propio, imagen de fondo temática, sombreado para contraste, borde dorado, contraste alto y foco remoto dorado evidente. Usar seis columnas en desktop amplio, tres en pantallas medianas y dos en móvil.
- +18 conserva su flujo protegido existente; el fondo decorativo no sustituye, omite ni debilita el PIN. No cargar contenido adulto sin una sesión autorizada.
- Accesos secundarios: favoritos/biblioteca, Música, privacidad/control parental, Información y Configuración.
- Mostrar el estado real del directorio de canales (cargando, parcial, vacío, error o disponible); nunca inventar canales.

## 2. Canales en Vivo
- Componente: `src/components/LiveTvView.tsx`; reproducción: `src/components/HlsPlayer.tsx`.
- Cabecera panorámica con arte de noticias/transmisión, distintivo EN VIVO y reproductor principal.
- Categorías/filtros, selector de país, búsqueda y tarjetas de señales con logo, país/grupo y estado de comprobación.
- Mantener EPG cuando la fuente lo ofrezca, favoritos, selección de señal y navegación CH+/CH− o Page Up/Page Down.
- Diferenciar una señal reproducible de una URL meramente listada o de un sondeo inconcluso.

## 3. Modo Cine
- Componentes: `src/components/CineView.tsx`, `CineDetailModal.tsx` y `CineArtwork.tsx`.
- Portada destacada, catálogo de películas/series, carriles por categoría y póster vertical.
- La ficha debe mostrar metadatos disponibles, favoritos y detalles; usar arte alternativo cuando falte un póster.
- No mostrar un botón de reproducción funcional ni afirmar disponibilidad de películas mientras no exista un proveedor de reproducción independiente y autorizado. Hasta entonces, Modo Cine es informativo/de catálogo.

## 4. Deportes
- Componente: `src/components/CategoryChannelsView.tsx`, sección `deportes`.
- Hero propio de estadio/competición, subcategorías y tarjetas de canales.
- Conservar selección de país, favoritos, estado de fuente y reproductor HLS real.
- No afirmar que un partido se transmite en vivo si no hay una señal verificada y decodificable.

## 5. Infantil
- Componente: `src/components/CategoryChannelsView.tsx`, sección `infantil`.
- Fondo ilustrado colorido propio, subcategorías de dibujos/animación y tarjetas aptas para navegación con mando.
- Mantener exclusión de canales marcados como adultos y reproductor real para las señales compatibles.

## 6. Radios
- Componente: `src/components/RadioView.tsx`.
- Hero con micrófono/onda sonora, géneros, búsqueda y cuadrícula de emisoras.
- Reproductor de audio persistente en pantalla, favoritos, metadatos de emisora y mensajes claros de error.
- No confundir la presencia de una emisora en el directorio con reproducción confirmada.

## 7. Solo Adultos (+18)
- Componentes: `src/components/PinGateModal.tsx`, `src/components/ZonaPrivadaView.tsx` y protección en `src/App.tsx`.
- Acceso independiente +18 con arte abstracto propio; mantener el PIN parental y sus acciones de bloqueo, sin imágenes explícitas como fondo de navegación.
- Entrada, desbloqueo, cierre y cambio de sección conservan la comprobación del PIN.
- Bloquear de nuevo al salir, al ocultar/minimizar la app o al perder el foco, según la protección actual.
- Nunca hacer accesible la ruta saltando la puerta de PIN ni eliminar el bloqueo para resolver un fallo local.

## 8. Información
- Componente: `src/components/InformationView.tsx`.
- Hero de marca y accesos Acerca de, Novedades, Ayuda y Contacto.
- Ayuda con instrucciones reales para TV en vivo, Modo Cine, radios, mando y privacidad.
- La información de versión debe venir del backend/paquete cuando esté disponible; no inventar estado de servicios.

## Navegación, mandos y persistencia
- Escritorio/TV: `Sidebar.tsx`, `Layout.tsx` y `tvSpatialNavigation.ts`; flechas para mover foco, OK/Enter para activar, Atrás/Escape para volver.
- Móvil: navegación inferior y barra superior con búsqueda, instalación PWA y reloj.
- Ajustar columnas, tamaños y áreas activas para pantallas grandes y móviles; respetar el modo de rendimiento ligero.
- Favoritos, historial y preferencias son locales a cada dispositivo. No prometer sincronización de cuenta si el backend no la implementa.
- Preferencias de reproducción (velocidad, audio y subtítulos) solo se consideran completas cuando afectan al reproductor y sobreviven al reinicio.
- Cada build de CI debe validarse por plataforma. Un APK Debug no equivale a release firmada; un EXE sin Authenticode no equivale a distribución firmada.

## Arte de categoría
| Sección | Recurso actual / requerido |
|---|---|
| Canales en Vivo | `channel_news_studio_1796848327868.jpg` |
| Modo Cine | `channel_cinema_backdrop_1796848328139.jpg` |
| Deportes | `hero_sports_stadium_1796848327618.jpg` |
| Infantil | `kids_category_backdrop.svg` |
| Radios | `radio_category_backdrop.svg` |
| Música (categoría pública) | `music_category_backdrop.svg` |
| Solo Adultos (+18) | `adult_category_backdrop.svg` (arte abstracto dedicado) |

La referencia visual es una guía de composición y estilo, no autorización para usar marcas, posters, logotipos de terceros o material audiovisual sin derechos.
