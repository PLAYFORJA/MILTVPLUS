# Estado de MILTVPLUS

**Última auditoría completa de archivos:** 15 de diciembre de 2026  
**Commit validado:** 723412aad9138889b2a9388d8f6bbc994d9f9c7a

El árbol auditado contiene 158 archivos: 135 archivos de texto (código, configuración, workflows, pruebas y documentación) y 23 imágenes/recursos gráficos. Las imágenes se han inventariado por ruta y tamaño; la revisión visual por dispositivo sigue siendo una validación separada.

## Última tanda de CI: commit 723412a

Las tres ejecuciones terminaron en éxito y no quedaron ejecuciones activas ni canceladas:

| Plataforma | Run | Resultado | Evidencia |
|---|---:|---|---|
| Web PWA | 49670440736 | Éxito | TypeScript, ESLint sin errores, 101 tests, build PWA, verificación de archivos y smoke test de API Express v2.6.0. |
| Android | 49670440723 | Éxito | 101 tests y APK Debug compilado/subido. Release APK/AAB omitido porque no se ejecutó una etiqueta de release. |
| Windows x64 | 49670440678 | Éxito | Tests, instalador NSIS, smoke test de API, actualización 2.5.9 → 2.6.0, persistencia del perfil de Chromium/origen local y desinstalación. |

Artefactos generados:
- `MILTVPLUS-web-PWA`: 5.125.088 bytes.
- `MILTVPLUS-web-preview`: 5.165.996 bytes.
- `MILTVPLUS-debug.apk`: 9.306.413 bytes. **Es Debug, no release firmada.**
- `MILTVPLUS-Windows-x64-Installer`: 99.594.849 bytes. Firma Authenticode: **NotSigned**; es un artefacto de validación, no un instalador de distribución firmado.

La validación IPTV informó 273 listas configuradas, 4 canales destacados y pruebas de parser. Eso no equivale a la auditoría exhaustiva de todas las señales. El test runner ejecutó 19 archivos activos y 101 pruebas; el paquete de tests de Samsung Tizen/LG webOS permanece pausado junto con esas plataformas.

El build todavía informa un warning de ESLint en `StartupScreen.tsx` por exportar una función auxiliar junto al componente y avisos de tamaño de chunk de Vite. La siguiente tanda separa la lógica de inicialización para eliminar el warning de Fast Refresh.

Enlaces de ejecución:
- [Web PWA](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49670440736)
- [Android APK](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49670440723)
- [Windows x64](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49670440678)

## Estado de alcance

- **Web / PWA:** pipeline de CI valida tipos, lint, tests, build, salida PWA y smoke test de la API Express.
- **Windows x64:** Electron + servidor local + instalador NSIS. La prueba de actualización de CI usa una fixture 2.5.9 generada desde el código; no sustituye una actualización desde una release histórica real en la PC del usuario. La validación CI es sin firma Authenticode comercial.
- **Android / Android TV / TV Box:** proyecto Capacitor con launcher Leanback y navegación por control remoto. El pipeline normal genera un APK Debug, no un paquete para distribución. La publicación de APK/AAB de release requiere un keystore persistente y sus secretos.
- **Samsung Tizen / LG webOS:** pausados y fuera del alcance activo.
- **Modo Cine:** catálogo informativo con metadatos. La reproducción requiere un proveedor de video independiente y autorizado, configurado aparte; se mantiene como etapa posterior.
- **IPTV:** cuatro canales destacados y directorios M3U globales, por país y categoría. El control periódico usa una muestra; la auditoría exhaustiva es una ejecución separada. No se debe confundir una entrada listada, una respuesta HTTP, un segmento accesible y una reproducción decodificada.

## Funciones y datos

La versión actual no tiene cuentas, perfiles, recuperación de cuenta, MFA, notificaciones push ni sincronización entre equipos. Favoritos, historial, preferencias, canales personalizados y PIN parental se gestionan localmente en cada dispositivo. El PIN +18 es obligatorio y debe conservarse durante el restablecimiento general de datos.

La configuración de idioma no implica una traducción integral: la interfaz disponible sigue siendo principalmente español. Las pistas de audio/subtítulos y la calidad dependen de lo que ofrezca cada flujo y del dispositivo.

## Pendientes reales por orden de trabajo

### 1. CI y Windows
- Corregir la advertencia de Fast Refresh en el componente de inicio (incluida en el lote actual).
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
