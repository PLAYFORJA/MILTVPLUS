# Auditoría exhaustiva de IPTV

## Muestra programada 50346947327 — commit 9054d61 (18/12/2026)

La ejecución [50346947327](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50346947327) terminó correctamente en modo `scheduled-sample`:

- 16 listas; 41.177 entradas parseadas.
- 188 streams únicos de directorio + 4 señales destacadas: 192 comprobaciones.
- 114 aprobados, 18 fallidos y 60 inconclusos.
- Argentina: 62 comprobaciones, 19 aprobadas, 15 fallidas y 28 inconclusas.
- Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).

Revalidaciones:
- `ATV Andorra` y `ATV Web Andorra`: HTTP 403, por lo tanto inconclusos en esta muestra; sus dos auditorías exhaustivas previas habían dado HTTP 404.
- `Antena TV (1080p)`: pasó en esta muestra, pese a los HTTP 404 de las dos auditorías exhaustivas.
- `9 Plus News (1080p)`: pasó; también había pasado las dos auditorías exhaustivas y ya no se prioriza para revalidación.

Los resultados demuestran que una señal puede alternar entre HTTP 404, HTTP 403 y accesibilidad. No retirar canales solo por nombre o por un único probe; mantener seguimiento y exigir evidencia estable antes de excluir una URL.

---


## Auditoría exhaustiva 50341606743 — commit 58464a9 (18/12/2026)

La ejecución [50341606743](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50341606743) terminó correctamente en modo `exhaustive-all-directories`:

- 274 listas; 50.392 entradas parseadas.
- 10.079 streams únicos de directorio y 4 señales destacadas: 10.083 comprobaciones.
- 7.151 aprobados, 755 fallidos y 2.177 inconclusos.
- 66 directorios vacíos y 205 deduplicados; 182 países/territorios con resultados.
- Argentina: 154 comprobaciones, 103 aprobadas, 14 fallidas y 37 inconclusas.
- Por fuente: Todos los canales mundiales 8.703 (6.509/555/1.639); Free-TV 1.075 (527/155/393); Teleonline 301 (111/45/145); señales destacadas 4 (4/0/0). Los valores son aprobados/fallidos/inconclusos.
- FFmpeg decodificó cinco segundos de las cuatro señales destacadas (4/4).

Frente a la auditoría exhaustiva anterior 50330468088, el total cambió de 7.164/751/2.168 a 7.151/755/2.177 (aprobados/fallidos/inconclusos). La variación confirma que las listas públicas y respuestas de red cambian; no se deben eliminar canales por una sola muestra. Los errores HTTP 403, TLS, DNS y timeout siguen clasificados como inconclusos.

### Revalidaciones comparadas entre dos auditorías exhaustivas

- `ATV Andorra` y `ATV Web Andorra` (Teleonline, Andorra) devolvieron HTTP 404 en ambas auditorías.
- `Antena TV (1080p)` (Todos los canales mundiales, México) devolvió HTTP 404 en ambas auditorías.
- `9 Plus News (1080p)` (India) pasó en ambas auditorías, aunque una muestra programada intermedia la había marcado como 404. Se retira del matcher prioritario; es un ejemplo de por qué no hay que tratar una sola observación como definitiva.

Las tres URLs con 404 repetido siguen en revalidación por nombre exacto; el informe oculta las rutas por seguridad y no habilita excluir una URL sin recuperar su dirección exacta de la lista original y comprobar que no haya una alternativa válida.

---


## Muestra programada del 18/12/2026 — ejecución 50336734278

La ejecución [50336734278](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50336734278), commit `fe1ce2e`, fue una `scheduled-sample`, no una auditoría exhaustiva:

- 16 listas consultadas; 41.177 entradas parseadas.
- 185 streams únicos de directorio y 4 señales destacadas: 189 comprobaciones.
- 112 aprobados, 20 fallidos y 57 inconclusos.
- Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).
- Argentina: 62 comprobaciones, 20 aprobadas, 14 fallidas y 28 inconclusas.
- Desglose por fuente: Todos los canales mundiales 57 (17/16/24); Free-TV 14 (4/0/10); Teleonline 10 (4/2/4); señales destacadas 4 (4/0/0). Los valores entre paréntesis son aprobados/fallidos/inconclusos.

Los 20 fallos incluyeron HTTP 404 en 6 TV Telugu, 7 News, varias señales argentinas, TV27 News, ATV Andorra, 9 Plus News y Antena TV; también hubo un segmento ausente y una variante HLS inválida de El Trece. Los 57 inconclusos incluyen HTTP 403, certificados TLS, errores DNS y timeouts. No se retiran señales por un único resultado; HTTP 403, TLS, DNS y timeout no demuestran que la señal esté permanentemente caída.

La revalidación dirigida ya cubría los fallos argentinos y la mayoría de los nombres conocidos. Esta tanda añade al matcher exacto `ATV Andorra`, `9 Plus News` y `Antena TV`, con pruebas negativas para evitar coincidencias por subcadena. La auditoría exhaustiva siguiente volverá a consultar todas las listas y no debe confundirse con una prueba de decodificación FFmpeg de cada canal: FFmpeg solo decodifica las cuatro señales destacadas.

---


## Ejecución 50328644177 — muestra programada con desglose por país

La muestra programada consultó 16 listas, parseó 41.177 entradas y comprobó 153 streams únicos de directorio más 4 señales destacadas (157 comprobaciones). Resultado: 109 aprobados, 16 fallidos y 32 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos de vídeo.

El nuevo `countryBreakdown` agrupa por 31 países/territorios y sus totales suman 157. Argentina: 31 comprobaciones, 16 aprobadas, 12 fallidas y 3 inconclusas. La tanda siguiente añade `sourceBreakdown` para agrupar por lista de origen y lanza una auditoría exhaustiva de todas las listas.

---


## Muestra programada del 18/12/2026 — ejecución 50296380980

La ejecución [50296380980](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50296380980) terminó en modo `scheduled-sample`; no fue una auditoría exhaustiva:

- 16 listas consultadas; 41.177 entradas parseadas.
- 153 streams únicos de directorio y 4 señales destacadas (157 comprobaciones).
- 107 aprobados, 17 fallidos y 33 inconclusos.
- Fallos: 13 manifiestos, 2 segmentos y 2 variantes. Inconclusos: 16 manifiestos, 9 peticiones, 6 timeouts y 2 segmentos.
- FFmpeg decodificó cinco segundos de las cuatro señales destacadas.

Argentina aportó 31 resultados: 16 aprobados, 13 fallidos y 2 inconclusos. En comparación con la muestra anterior del mismo día, Canal 5 Santa Fe y Mercurio Noticias pasaron a correctos. El Trece conserva una variante válida y otra con manifiesto hijo inválido; se mantiene la alternativa funcional. Bayres TV (TLS) y Bragado TV (timeout) siguen inconclusos. No retirar canales por una muestra aislada ni confundir los errores transitorios con señales muertas.

El informe de esta ejecución no contiene todavía un resumen agregado por país. La tanda actual añade `countryBreakdown` al JSON, contando únicamente filas de canal destacado/directorio y separando aprobados, fallidos e inconclusos; la validación queda pendiente de CI.

---


## Auditoría exhaustiva del commit 3603bbc — válida

Ejecución [50185853729](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185853729), artefacto `iptv-health-report-3603.zip`:

- 274 listas recorridas; 50.433 entradas parseadas.
- 10.087 streams únicos de directorio comprobados: 7.199 pasaron, 752 fallaron y 2.136 quedaron inconclusos.
- Sumadas las cuatro señales destacadas, el informe totaliza 7.203 resultados correctos. FFmpeg decodificó cinco segundos de las cuatro señales destacadas (4/4).
- 66 directorios vacíos y 205 directorios deduplicados.
- Desglose de los fallos: 619 HTTP 404, 4 HTTP 410, 86 manifiestos inválidos, 24 manifiestos hijos inválidos, 17 sin segmento multimedia y 2 respuestas HTTP 421.
- Desglose de inconclusos: 850 HTTP 403, 300 tiempos de espera, 166 HTTP 404 clasificados como inconclusos por etapa/respuesta, 55 errores TLS internos, 50 certificados expirados y otros errores de red/protocolo.

Por fuente, los streams de directorio quedaron así:
- Todos los canales mundiales: 6.137 correctos, 509 fallidos y 1.509 inconclusos.
- Free-TV (Alta Calidad): 955 correctos, 194 fallidos y 482 inconclusos.
- Teleonline · Canales abiertos: 107 correctos, 49 fallidos y 145 inconclusos.

### Revalidación prioritaria de Argentina

El informe marcó 18 entradas: El Trece (variante HLS inválida en Teleonline); Bravo TV; Canal 2 de Ushuaia; Canal 3 Las Heras; Canal 4 Jujuy; Canal 4 Villa Dolores; Canal 5 Santa Fe; Canal 5 TV Chepes; Canal 6 Viento Recio; Canal 9 Litoral; Canal 10 Córdoba; Canal 12 Venado Tuerto; Mercurio Noticias; Radio Yguazu TV; Sion TV; Telecinco; TIV Television; TV Pública Marcos Paz. Quince dieron HTTP 404 y dos no entregaron segmento multimedia. El Trece tuvo una fuente alternativa correcta en Free-TV: conservar el canal y revalidar solo la variante fallida.

No se eliminan canales por una falla de nombre ni se bloquean todas las variantes. La siguiente muestra añade estos nombres a revalidaciones dirigidas; solo se considerarán exclusiones de URLs exactas tras confirmar el resultado y conservar cualquier alternativa que funcione.

La comprobación de directorios valida solicitudes/manifiestos/segmentos HTTP según la etapa reportada; la decodificación FFmpeg de cinco segundos se aplica a las cuatro señales destacadas, no a cada uno de los 10.087 streams.

---


## Auditoría del commit 2455303 — resultado inválido pese a estado verde

La ejecución [50185023778](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023778) terminó con conclusión GitHub `success`, pero el informe `iptv-health-report.json` no acredita una auditoría de streams: recorrió 274 listas y parseó 50.433 entradas, seleccionó 0 streams únicos de directorio para comprobar, comprobó únicamente las 4 señales destacadas y registró 213 errores de procesamiento en etapa `playlist`. El detalle de error fue `isPreviouslyFailedChannel is not defined`.

Esto es un fallo del script, no 213 streams confirmados como caídos. La ejecución no se considera válida y no debe usarse para eliminar canales ni afirmar disponibilidad. La siguiente tanda:
- Reemplaza la referencia residual por `isTargetedIptvRecheckChannel(channel.name)`.
- Propaga `ReferenceError` en vez de convertir un defecto de código en un fallo de fuente.
- Rechaza una auditoría exhaustiva que haya parseado entradas pero no haya seleccionado ningún stream de directorio.
- Añade una prueba que verifica el cableado del matcher y la protección de cero probes.

La comprobación de streams de directorio será HTTP/manifiesto/segmento según la etapa reportada; la decodificación FFmpeg de cinco segundos de esta workflow se aplica a las cuatro señales destacadas, no a cada canal del directorio.


## Muestra de validación del commit 097503f — 17/12/2026

Ejecución [50181285828](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50181285828): 16 listas consultadas, 41.220 entradas de directorio parseadas, 128 streams únicos de directorios y 4 señales destacadas (132 pruebas); 99 pasaron, 4 fallaron y 29 quedaron inconclusos.

Resultado del saneamiento anterior:
- 6PR, 7TV Jerez y la URL de manifiesto inválido de Abai TV ya no aparecen como fallos; el parser excluye solo esas direcciones exactas.
- La URL alternativa de Abai TV se conserva y sigue siendo elegible para revalidación.
- 7S Music y 7X Music pasaron la comprobación dirigida y salen de la lista prioritaria.
- 6 TV Telugu, 7 News, TV27 News y Adult Swim Robot Chicken fallaron en esta muestra. No se eliminan por una sola observación; se mantienen en seguimiento.
- El matcher anterior usaba coincidencias por subcadena y confundía `7 News` con `JK 24x7 News`. Esta tanda cambia a secuencias de tokens completas, añade un caso específico para TV27 News y conserva Adult Swim Robot Chicken como revalidación, no como bloqueo.
- La siguiente tanda (commit 2455303) disparó la auditoría exhaustiva, pero el script tenía un `ReferenceError` y no comprobó ningún stream de directorio; el fallo quedó documentado arriba. La auditoría válida se completó después en el commit 3603bbc.


## Muestras del 17/12/2026 y mantenimiento de fuentes

La ejecución programada [50058022320](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50058022320) consultó 15 listas, parseó 40.751 entradas y comprobó 120 streams de directorios más 4 señales destacadas: 95 pasaron, 4 fallaron y 25 quedaron inconclusos.

La siguiente ejecución programada [50167723032](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50167723032) volvió a consultar 15 listas y 120 streams de directorios más 4 señales destacadas: 95 pasaron, 3 fallaron y 26 quedaron inconclusos. En ambas muestras fallaron las mismas tres fuentes:

- 6PR (Australia): HTTP 404 al cargar la variante HLS.
- 7TV Jerez (España): HTTP 404 en el manifiesto.
- Abai TV (Kazajistán): respuesta que no contiene un manifiesto HLS válido.

La muestra posterior asociada al commit [6b5835d](https://github.com/PLAYFORJA/MILTVPLUS/commit/6b5835dfccb7b664eb0ae415b55b8ac92fce28a9), ejecución [50179041094](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50179041094), volvió a encontrar esas tres fuentes y detectó cuatro fallos adicionales: 6 TV Telugu, 7 News, 7S Music y 7X Music. En total: 16 listas, 41.235 entradas parseadas, 128 streams únicos de directorios más 4 destacadas, 96 aprobados, 7 fallidos y 29 inconclusos. FFmpeg decodificó cinco segundos de las cuatro señales destacadas.

El mantenimiento aplica un criterio conservador:

- Se excluyen solo las tres URLs exactas confirmadas en dos muestras programadas consecutivas; no se bloquean nombres de canales ni posibles URLs alternativas.
- 6 TV Telugu, 7 News, 7S Music y 7X Music no se eliminan todavía: no fallaron en las dos muestras programadas consecutivas. Se añaden a las revalidaciones dirigidas de próximas muestras.
- Si una URL cambia, el nombre del canal seguirá entrando en las comprobaciones dirigidas; un nuevo stream no se hereda como fallido por compartir el nombre.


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

## Auditoría exhaustiva más reciente — 16/12/2026

La ejecución [49688355496](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49688355496) terminó correctamente en modo `exhaustive-all-directories`:

- 273 listas únicas consultadas y 50.159 entradas de canales parseadas.
- 9.823 URLs únicas de directorios comprobadas más 4 señales destacadas (9.827 comprobaciones de streams en total).
- 7.077 pasaron, 730 fallaron y 2.020 quedaron inconclusas.
- Desglose de fallos: manifiesto 521, variante 80, segmento 129.
- Desglose de inconclusos: petición 596, manifiesto 1.047, timeout 291, segmento 61, variante 25.
- FFmpeg decodificó cinco segundos de las cuatro señales destacadas.

No interpretar los fallos de directorios como autorización para eliminar fuentes automáticamente: contrastar 404/410 persistentes y separar bloqueos regionales, errores transitorios y problemas de segmentos.

## Muestra programada más reciente — 16/12/2026

La ejecución [49693379540](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49693379540) fue `scheduled-sample`, no una auditoría exhaustiva:

- 15 listas consultadas; 40.891 entradas parseadas.
- 120 URLs únicas de directorio más 4 señales destacadas.
- 92 pasaron, 6 fallaron y 26 quedaron inconclusas.
- FFmpeg decodificó cinco segundos de las cuatro señales destacadas.
- Artefacto `MILTVPLUS-iptv-health-report`: 4.706 bytes.

## Auditoría exhaustiva completada — 16/12/2026

La ejecución [49683776377](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49683776377) terminó correctamente en modo `exhaustive-all-directories`:

- 273 listas únicas consultadas.
- 50.159 entradas de canales procesadas.
- 9.823 URLs únicas de directorios comprobadas y 4 señales destacadas (9.827 streams en total).
- 7.107 pasaron, 746 fallaron y 1.974 quedaron inconclusas.
- 66 listas estaban vacías y 205 no agregaron URLs nuevas por deduplicación.
- Fallos: manifiesto 539, variante 84, segmento 123.
- Inconclusos: manifiesto 996, petición 613, timeout 274, segmento 60, variante 31.
- Las cuatro señales destacadas pasaron la comprobación HLS y FFmpeg decodificó cinco segundos de las cuatro, sin reintentos.

El artefacto `MILTVPLUS-iptv-health-report` fue publicado (229.726 bytes). Las 746 fallas pertenecen a URLs de directorios y no deben provocar una eliminación automática: contrastar 404/410 repetidos y separar los fallos definitivos de bloqueos regionales o respuestas transitorias. Las cuatro señales destacadas permanecen aprobadas en esta ejecución.

## Observabilidad y límites de ejecución

El modo exhaustivo informa el avance cada diez listas y muestra un resumen compacto al finalizar. El detalle completo permanece en el artefacto JSON redactado, evitando volcar miles de registros al log de Actions. El workflow dispone de 120 minutos para permitir el crecimiento de las listas sin cortar una auditoría completa.
