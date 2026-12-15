# Estado de MILTVPLUS

**Auditoría inicial:** 15 de diciembre de 2026  
**Commit de referencia de la auditoría:** 37fc98a352fb2814b21f5bc167c1bc8711369712

Este documento distingue lo que el código implementa de lo que todavía exige credenciales, proveedores o pruebas en equipos físicos. No debe usarse una compilación como sustituto de una prueba funcional.

## Estado de alcance

- **Web / PWA:** pipeline de CI valida tipos, lint, tests, build, salida PWA y smoke test de la API Express.
- **Windows x64:** Electron + servidor local + instalador NSIS. El pipeline incluye pruebas de instalación, actualización entre dos versiones de fixture, persistencia de datos locales, arranque y desinstalación. La fixture de actualización estaba desalineada con la eliminación de cuentas/notificaciones; esa prueba se corrige en el lote actual. La validación CI es sin firma Authenticode comercial.
- **Android / Android TV / TV Box:** proyecto Capacitor con launcher Leanback y navegación por control remoto. El pipeline normal genera un APK Debug, no un paquete para distribución. La publicación de APK/AAB de release requiere un keystore persistente y sus secretos.
- **Samsung Tizen / LG webOS:** pausados y fuera del alcance activo.
- **Modo Cine:** catálogo informativo con metadatos. La reproducción requiere un proveedor de video independiente y autorizado, configurado aparte; se mantiene como etapa posterior.
- **IPTV:** cuatro canales destacados y directorios M3U globales, por país y categoría. El control periódico usa una muestra; la auditoría exhaustiva es una ejecución separada. No se debe confundir una entrada listada, una respuesta HTTP, un segmento accesible y una reproducción decodificada.

## Funciones y datos

La versión actual no tiene cuentas, perfiles, recuperación de cuenta, MFA, notificaciones push ni sincronización entre equipos. Favoritos, historial, preferencias, canales personalizados y PIN parental se gestionan localmente en cada dispositivo. El PIN +18 es obligatorio y debe conservarse durante el restablecimiento general de datos.

La configuración de idioma no implica una traducción integral: la interfaz disponible sigue siendo principalmente español. Las pistas de audio/subtítulos y la calidad dependen de lo que ofrezca cada flujo y del dispositivo.

## Pendientes reales por orden de trabajo

### 1. CI y Windows
- Cerrar la prueba de actualización Windows con la fixture antigua adaptada a la limpieza real de cuentas/notificaciones.
- Confirmar que el workflow Windows se dispara para cada commit de código que lo debe activar; no marcar un lote completo cuando falta esa ejecución.
- Revisar artefacto del instalador, logs de todos los pasos y prueba de actualización 2.5.9 → 2.6.0 en CI.
- En una PC física: instalación limpia, actualización desde un instalador anterior real, conservación de preferencias/datos locales y desinstalación.
- Para distribución: certificado Authenticode válido y release firmada. No distribuir el instalador de CI sin firma.

### 2. Android y Android TV / TV Box
- Generar APK y AAB de release con un keystore persistente del titular del proyecto.
- Probar en dispositivo físico: navegación D-pad, Back, HLS, audio, pistas de subtítulos disponibles, suspensión/reanudación, memoria y Wi-Fi inestable.
- Verificar instalación y actualización conservando datos locales.
- No entregar un APK Debug como versión final de usuarios.

### 3. Reproductor y preferencias
- Validar velocidad, calidad, selección de audio/subtítulos y persistencia con flujos que realmente publiquen esas pistas.
- Verificar comportamiento en dispositivos de baja memoria y navegadores con soporte HLS distinto.
- Diferenciar historial de intentos de reproducción y reproducción efectivamente iniciada.

### 4. IPTV
- Ejecutar la auditoría exhaustiva de listas configuradas y decodificación FFmpeg de señales destacadas.
- Clasificar los resultados como disponibles, fallidos o inconclusos; respetar geobloqueos, rate limits y fallos temporales.
- Incorporar solo fuentes con procedencia y autorización verificadas; retirar una fuente muerta tras fallos repetidos, no por un solo timeout.

### 5. Web / producción
- Verificar dominio público estable, API accesible sin SSO de Preview, configuración de variables y actualización PWA en navegadores reales.
- Probar persistencia de favoritos, historial, canales personalizados y preferencias después de actualizar la PWA.

### 6. Modo Cine — última etapa
- Se mantiene informativo mientras no existan servidor/proveedor de reproducción y fuentes audiovisuales autorizadas.
- No crear botones falsos ni presentar fichas TMDB, pósters o tráilers como si fueran video reproducible.
