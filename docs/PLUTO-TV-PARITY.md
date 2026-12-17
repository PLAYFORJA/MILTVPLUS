# MILTVPLUS OFICIAL — matriz de experiencia y capacidades

Esta matriz toma como referencia patrones de navegación de plataformas de TV gratuitas, pero mantiene marca, interfaz y recursos propios de MILTVPLUS. No se copian logotipos, arte ni contenido de Pluto TV.

## Estado de la experiencia

**Interfaz activa:** Editorial System v4, publicada como sistema TV-first para Web/PWA, Windows y Android/Android TV. La portada y el layout usan Editorial v4 como único sistema activo; se retiraron las clases v2/v3 del componente y se elimina el CSS heredado que quedó desconectado. La validación de este ajuste debe confirmarse en CI. La capa editorial incluye arte local original para TV en Vivo, Cine y Deportes y acabados coherentes para canales, pósteres, radios y favoritos. Las rutas de las imágenes se resolvieron y se verificaron en los tres builds. La pantalla de arranque prioriza marca y progreso real, con diagnósticos técnicos plegados. Se conserva el rótulo accesible «Detalles de inicialización» para mantener compatibilidad con las pruebas de identidad. La validación visual física sigue pendiente.

| Área | Estado verificado en el repositorio | Próximo paso real |
|---|---|---|
| Inicio | Hero de marca, carruseles de señales, categorías, biblioteca y privacidad. | Validación visual en equipos físicos y ajuste con capturas reales. |
| TV en Vivo | Canales por listas, países y categorías; búsqueda local; favoritos; comprobación de accesibilidad; reproductor HLS. | Prueba de reproducción en diferentes redes y dispositivos. |
| Navegación Android TV | Compatibilidad Leanback, foco y navegación espacial por control remoto. | Prueba de uso prolongado con mando físico. |
| Modo Cine | Catálogo y fichas informativas basadas en TMDB; búsqueda y filtros. | Proveedor de reproducción autorizado antes de habilitar reproducción bajo demanda. |
| Guía de programación (EPG) | No se encontró proveedor EPG, endpoint de programación ni modelo de horarios/programas en el código inspeccionado. | Integrar una fuente EPG autorizada y validar correspondencia de canales antes de mostrar horarios. |
| Búsqueda global | Hay búsquedas locales en TV en Vivo y Modo Cine; no hay una búsqueda global de toda la aplicación. | Diseñar búsqueda unificada sobre datos reales. |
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

- Identidad original MILTVPLUS: azul medianoche, aqua/turquesa y acentos coral.
- Portada editorial con carruseles horizontales y tarjetas panorámicas.
- TV en Vivo y categorías con carruseles de señales reales.
- Modo Cine con pósteres y fichas de catálogo.
- Reproductor con controles y colores consistentes.
- Inicio de marca simplificado, con progreso real y diagnósticos disponibles bajo demanda.
- Navegación móvil desplazable con acceso a todas las secciones.

## Alcance de plataformas

- Mantener Android, Android TV/TV Box, Windows y Web/PWA en el trabajo activo.
- Samsung Tizen y LG webOS permanecen pausados.
- Dejar la implementación de reproducción completa de Modo Cine para el final, hasta contar con un proveedor autorizado.
