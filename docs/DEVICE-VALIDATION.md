# Validación física de MILTVPLUS

Este checklist complementa GitHub Actions. Una compilación correcta no demuestra reproducción real ni navegación correcta en un dispositivo físico.

## Artefactos de la última tanda validada

- Windows x64: [instalador CI 2.6.1](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923127/artifacts/17334223949). ZIP de 99.618.495 bytes; EXE de 99.619.851 bytes; sin firma Authenticode comercial.
- Android: [APK Debug](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923268/artifacts/17334866657). ZIP de 9.344.730 bytes; APK interno de 9.819.551 bytes; no es release firmada.
- Web/PWA: [paquete PWA](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923169/artifacts/17334781521) y [preview completo](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923169/artifacts/17334911069).
- IPTV: [informe de salud y decodificación](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923134/artifacts/17334522281); 4/4 señales destacadas decodificaron cinco segundos.

Los artefactos Web, Android, Windows e IPTV fueron descargados y verificados con `unzip -t`. Descargar el ZIP correspondiente y extraerlo antes de instalar. No publicar estos paquetes como releases de distribución: Windows no está firmado comercialmente y Android es Debug.

## Windows x64

- [ ] Si ya existe una instalación anterior, anotar su versión y probar la actualización encima, sin desinstalar primero.
- [ ] Confirmar que la app abre y muestra la versión 2.6.1. La actualización automatizada 2.5.9 → 2.6.1 de CI no reemplaza esta prueba física.
- [ ] Abrir TV en Vivo y probar una señal destacada.
- [ ] Probar reproducción, pausa, reanudación y pantalla completa.
- [ ] Cambiar velocidad desde el reproductor y confirmar que se aplica.
- [ ] Probar audio automático y las pistas disponibles.
- [ ] Activar/desactivar subtítulos cuando la señal tenga pistas.
- [ ] Guardar un favorito y una preferencia local, cerrar y volver a abrir.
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
