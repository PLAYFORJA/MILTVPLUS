# Auditoría exhaustiva de IPTV

## Alcance
El modo exhaustivo recorre todas las listas configuradas en `GLOBAL_PLAYLISTS`, `COUNTRY_PLAYLISTS` y `CATEGORY_PLAYLISTS`. Deduplica las URLs de streams antes de probarlas, para no volver a comprobar la misma señal por aparecer en varias listas.

El control periódico usa una muestra limitada por lista. No debe confundirse con la auditoría exhaustiva.

## Cómo ejecutarla
- En GitHub, abrir **Actions → Check IPTV Sources → Run workflow** y activar `full_audit`.
- Desde el repositorio local, ejecutar `npm run validate:iptv:full` para recorrer todas las URLs únicas configuradas.
- También existe un disparador controlado por commit: un push a `main` cuyo mensaje comience exactamente con `audit: full IPTV audit`. El workflow solo se dispara si el commit también modifica una ruta incluida en su filtro `paths` (por ejemplo, `package.json`).

La auditoría completa puede tardar bastante más que el control periódico y consume solicitudes hacia los servidores públicos configurados.

El workflow publica el artefacto `MILTVPLUS-iptv-health-report` con el modo de auditoría, fuentes recorridas, canales parseados, streams únicos comprobados, resultados y desglose de fallos/inconclusos.

- **passed:** la comprobación HTTP/manifest/media alcanzó el criterio de disponibilidad.
- **failed:** existe una señal concreta de URL o manifest inválido, recurso inexistente o segmento no disponible.
- **inconclusive:** bloqueo regional, rate limit, respuesta 5xx, timeout, DNS/TLS o referencia externa que no se pudo comprobar con seguridad.
- **empty / deduplicated:** lista sin canales compatibles o URLs ya comprobadas desde otra lista.

Las cuatro señales destacadas también se someten a una prueba separada de decodificación FFmpeg. Una respuesta HTTP por sí sola no equivale a reproducción real.

## Privacidad del informe
Las comprobaciones usan las URLs originales solo en memoria durante la ejecución. Los informes y logs sustituyen las URLs por su origen y `/[redacted]`; no guardan credenciales, rutas, parámetros de consulta ni fragmentos. Los detalles de error también se sanean antes de publicarse.

## Criterio de mantenimiento
No eliminar ni bloquear una fuente por un único fallo. Un 403/451, rate limit, timeout o error regional no demuestra que la señal esté muerta. Revisar 404/410 repetidos y manifests/segmentos inválidos en ejecuciones separadas antes de retirar una URL. Incorporar únicamente fuentes públicas cuya autorización y disponibilidad hayan sido verificadas; que una lista sea accesible públicamente no prueba por sí solo derechos de retransmisión.

## Seguimiento del comprobador HLS — 13/12/2026
La auditoría de muestra detectó segmentos HLS que respondían correctamente a una petición `Range: bytes=0-2047`, pero algunos servidores ignoraban el rango y devolvían segmentos completos de varios megabytes. El límite anterior de 256 KiB los clasificaba como inconclusos aunque el origen sí estuviera entregando datos.

El comprobador ahora puede truncar de forma explícita la respuesta del primer segmento a 2 KiB, solo en esa petición y después de validar el destino público y los redirects. Las descargas de playlists/manifiestos mantienen sus límites estrictos; no se desactiva la protección de tamaño general. Esta prueba confirma accesibilidad de los primeros bytes del segmento, no decodificación completa: la decodificación de video sigue reservada a las pruebas de reproducción con FFmpeg.

La ejecución completa se activa cuando el título del commit comienza con `audit: full IPTV audit`; esto también funciona con commits squash que agregan un cuerpo al mensaje.

## Progressive media — respuesta acotada
El control de archivos de video progresivo solicita `Range: bytes=0-2047` y conserva como máximo 2 KiB cuando el servidor ignora el rango. La respuesta confirma únicamente que los primeros bytes del archivo son accesibles; **no** confirma que el archivo completo se descargue, que su códec sea compatible ni que el reproductor lo pueda decodificar. La prueba de reproducción sigue siendo la decodificación FFmpeg de las señales destacadas y, para el resto, la prueba real en el dispositivo.
