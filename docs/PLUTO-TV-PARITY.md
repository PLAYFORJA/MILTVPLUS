# MILTVPLUS OFICIAL — matriz de experiencia y capacidades

Esta matriz toma como referencia patrones generales de TV gratuita —portada centrada en contenido, navegación por secciones, carruseles y acceso directo a canales—, pero mantiene marca, interfaz y recursos propios de MILTVPLUS. No se copian logotipos, arte, contenido ni estructura propietaria de Pluto TV.

## Estado de la experiencia

**Interfaz activa:** MILTVPLUS Live Interface v5, una experiencia TV-first original para Web/PWA, Windows y Android/Android TV. Inicio prioriza señales configuradas y categorías disponibles. La navegación agrupa Inicio, descubrimiento y biblioteca; las tarjetas comparten jerarquía, contraste y foco. Los canales sin logo reciben una marca MILTVPLUS, nunca un logotipo comercial inventado. Se retiran la portada promocional y sus adornos v4. La revisión visual en hardware sigue pendiente.

| Área | Estado verificado en el repositorio | Próximo paso real |
|---|---|---|
| Inicio | Hero de marca, carruseles de señales, categorías, biblioteca y privacidad. | Validación visual en equipos físicos y ajuste con capturas reales. |
| TV en Vivo | Canales por listas, países y categorías; fuente curada Teleonline; deduplicación; metadatos `tvg-id`/`tvg-name`; búsqueda global; favoritos; comprobación de accesibilidad; reproductor HLS. | Prueba de reproducción en diferentes redes y dispositivos; revalidar 6PR, 6 TV Telugu y 7TV Jerez. |
| Navegación Android TV | Compatibilidad Leanback, foco y navegación espacial por control remoto. | Prueba de uso prolongado con mando físico. |
| Modo Cine | Catálogo y fichas informativas basadas en TMDB; búsqueda y filtros. | Proveedor de reproducción autorizado antes de habilitar reproducción bajo demanda. |
| Guía de programación (EPG) | No hay proveedor EPG, endpoint de programación ni modelo de horarios/programas. Se conservan `tvg-id` y `tvg-name` de M3U para una futura vinculación. | Integrar una fuente EPG autorizada y validar correspondencia de canales antes de mostrar horarios. |
| Búsqueda global | Implementada en esta tanda: catálogo TV cargado + TMDB para Cine + RadioBrowser; acceso desde topbar/sidebar, atajo `Ctrl+K`, filtro de contenido adulto y estados explícitos si un proveedor no está configurado. | Validar navegación con mando físico y estados offline/proveedor no configurado. |
| Radio | Servicio de emisoras y reproducción de streams. | Verificar estabilidad y metadatos de emisoras. |
| Favoritos | Biblioteca local de señales y títulos guardados. | Validar persistencia entre reinicios y actualización. |
| Zona Privada | Acceso protegido por PIN local y controles de sesión. | Mantener pruebas de seguridad y navegación. |
| Cuentas, recuperación y TOTP | No se identificaron endpoints de autenticación, recuperación por correo o TOTP en el servidor Express inspeccionado. | Definir backend de identidad real y probar con cuenta temporal. |
| Push real | No se identificó un servicio de entrega push/VAPID en el servidor inspeccionado. | Configurar proveedor, registrar dispositivos y verificar recepción real. |
| Plataformas | Web/PWA, Android APK y Windows x64 se compilan en CI. | Pruebas físicas de instalación, actualización, reproducción y persistencia. |

## Dependencias que no se deben simular

- **EPG:** sin fuente de programación no se deben inventar títulos, horarios ni progreso de programas.
- **Modo Cine:** el servidor indica que el catálogo TMDB puede funcionar como catálogo informativo cuando no hay un proveedor de reproducción configurado. No se debe mostrar una película como reproducible si no existe una fuente autorizada.
- **Cuentas y segundo factor:** una pantalla de login o TOTP no equivale a autenticación real; hace falta backend, persistencia segura, recuperación y pruebas.
- **Notificaciones:** guardar preferencias no demuestra que una notificación llegue al dispositivo.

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
