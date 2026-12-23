# Validación física de MILTVPLUS

Este checklist complementa GitHub Actions. Una compilación correcta no demuestra reproducción real ni navegación correcta en un dispositivo físico.

## Artefactos de la última tanda de plataforma validada (970fe980)

- Windows x64: [instalador CI 2.6.1](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393809/artifacts/17335725634). ZIP de 99.618.001 bytes; EXE de 99.619.580 bytes; Authenticode `NotSigned`.
- Android: [APK Debug](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393777/artifacts/17335033708). ZIP de 9.346.834 bytes; APK interno de 9.822.307 bytes; no es release firmada.
- Web/PWA: [paquete PWA](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393779/artifacts/17335525562) y [preview completo](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393779/artifacts/17334419413).
- IPTV: no se generó un informe nuevo para 970fe980 porque el workflow quedó fuera de su filtro de rutas. El [informe anterior](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897358/artifacts/17335391292) pertenece al SHA 6192cc0 y no valida 970fe980.

Los cuatro ZIP de plataforma Web/Android/Windows disponibles para 970fe980 se descargaron y superaron `unzip -t`; sus hashes coinciden con GitHub. No hay ZIP IPTV de este SHA. Descargar el ZIP correspondiente y extraerlo antes de instalar. No publicar estos paquetes como releases de distribución: Windows no está firmado comercialmente y Android es Debug.

## Estado de la tanda `eb31a0f` — incompleta 3/4

- Web/PWA: CI aprobado; PWA y preview disponibles en [51078513783](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513783).
- Android: CI aprobado; [APK Debug 17556285502](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513221/artifacts/17556285502). No es una release firmada.
- IPTV: CI aprobado; informe [17556545069](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513011/artifacts/17556545069).
- Windows: no se creó una ejecución válida porque el YAML tenía dos jobs de publicación con la misma clave y un bloque PowerShell truncado. No hay instalador de este commit que pueda instalarse o distribuirse.

La reparación restaura el workflow desde la última versión válida y agrega una prueba estructural. La prueba CI de actualización entre versiones no sustituye una instalación física en la PC del titular. La firma comercial Authenticode sigue pendiente.

---

## Estado de artefactos por validar — commit 7904a58

- Web/PWA, Android Debug e IPTV aprobaron y sus ZIP se descargaron e inspeccionaron.
- Windows generó el instalador 2.6.3 pero falló el smoke test de versión API porque el servidor empaquetado devolvía 2.6.1. El EXE no se publicó como artefacto validado.
- La corrección de versión del servidor está en la siguiente tanda. No usar un EXE de diagnóstico como release.

## Estado de artefactos por validar — commit 36b0435

- Web/PWA y Android Debug tienen artefactos de CI descargables.
- IPTV generó un informe y decodificó las cuatro señales destacadas durante cinco segundos.
- Windows no tiene un artefacto verificable asociado a ese commit. No instalar un EXE anterior creyendo que corresponde a esta tanda.

## Windows x64

- [ ] Si ya existe una instalación anterior, anotar su versión y probar la actualización encima, sin desinstalar primero.
- [ ] Confirmar que la app abre y muestra la versión 2.6.3 cuando se genere un instalador validado de ese build. La actualización automatizada 2.5.9 → 2.6.1 de CI no reemplaza esta prueba física.
- [ ] Abrir TV en Vivo y probar una señal destacada.
- [ ] Probar reproducción, pausa, reanudación y pantalla completa.
- [ ] Cambiar velocidad desde el reproductor y confirmar que se aplica.
- [ ] Cambiar volumen y silencio; comprobar el volumen real del medio, no solo el icono.
- [ ] Probar audio automático y las pistas disponibles.
- [ ] Activar/desactivar subtítulos cuando la señal tenga pistas.
- [ ] Guardar volumen, silencio, velocidad, calidad, audio y subtítulos; cerrar y volver a abrir.
- [ ] Confirmar que favoritos y preferencias siguen presentes después del reinicio.
- [ ] Si se está probando una actualización, confirmar que los datos locales anteriores se conservaron.

## Android teléfono

- [ ] Instalar la APK Debug por sideload.
- [ ] Abrir la app y recorrer Inicio, TV en Vivo, Favoritos y Ajustes.
- [ ] Reproducir una señal destacada y probar pausa/reanudación.
- [ ] Cambiar velocidad, idioma de audio y subtítulos disponibles.
- [ ] Cerrar y volver a abrir; verificar que las preferencias locales se mantienen.
- [ ] Cambiar entre Wi-Fi y datos móviles o simular una interrupción de red.
- [ ] Confirmar que la app se recupera sin quedarse en un estado de carga permanente.

## Android TV / TV Box con mando

- [ ] Instalar la APK Debug por sideload.
- [ ] Navegar sin mouse ni pantalla táctil: D-pad arriba/abajo/izquierda/derecha y OK.
- [ ] Verificar que el foco visible no desaparece ni salta detrás de un diálogo.
- [ ] Abrir TV en Vivo, seleccionar un canal y reproducir.
- [ ] Probar Back una vez dentro del reproductor y otra dentro de un diálogo; no debe cerrar la app inesperadamente.
- [ ] Probar CH+/CH− si el mando expone esas teclas.
- [ ] Abrir Configuración → Diagnóstico del dispositivo → Prueba del mando; iniciar la prueba y usar el mando físico.
- [ ] Confirmar que registra D-pad, OK, Atrás, CH+/CH− y multimedia; comprobar volumen si el televisor entrega esas teclas al navegador.
- [ ] Verificar que Atrás finaliza la prueba sin cerrar la pantalla de diagnóstico.
- [ ] Recordar que el navegador no distingue entre una tecla del mando y una del teclado; esta comprobación debe hacerse con el mando real.
- [ ] Cambiar velocidad, audio y subtítulos usando solo el mando.
- [ ] Pausar, reanudar, apagar/encender la pantalla y volver a la app.
- [ ] Interrumpir Wi-Fi brevemente y comprobar la recuperación.

## Qué registrar si algo falla

Anotar modelo del dispositivo, versión de Windows/Android, versión de MILTVPLUS, pantalla/acción realizada, nombre visible del canal y mensaje exacto. Para IPTV, indicar si falló al cargar el manifiesto, al descargar segmentos o al decodificar. No copiar URLs con tokens, credenciales ni parámetros privados.

No considerar un canal validado solo porque aparezca en el catálogo o responda HTTP: la prueba real requiere manifiesto, segmentos y decodificación en el dispositivo.
