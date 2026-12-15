# Estado de MILTVPLUS

**Última auditoría completa de archivos:** 15 de diciembre de 2026  
**Último commit validado:** 2a00d0e2d3369ab3b055296cfb51db0defdefd8d

El árbol auditado contiene 158 archivos: 135 archivos de texto (código, configuración, workflows, pruebas y documentación) y 23 imágenes/recursos gráficos. Los recursos gráficos están inventariados por ruta y tamaño; la comprobación visual por dispositivo sigue siendo una validación separada.

## Última tanda de CI: commit 2a00d0e

Las tres ejecuciones finalizaron correctamente y no quedaron ejecuciones activas, canceladas ni fallidas:

| Plataforma | Run | Resultado | Evidencia |
|---|---:|---|---|
| Web PWA | 49672260685 | Éxito | TypeScript, ESLint sin advertencia de Fast Refresh, 103 tests, build PWA, verificación de archivos y smoke test Express API v2.6.0. |
| Android | 49672260624 | Éxito | TypeScript, ESLint, 103 tests, sincronización Capacitor y APK Debug compilado/subido. |
| Windows x64 | 49672260656 | Éxito | 103 tests, instalador NSIS, smoke test de API local, actualización 2.5.9 → 2.6.0 conservando datos locales/origen estable y desinstalación. |

Artefactos de la tanda:
- `MILTVPLUS-web-PWA`: 5.125.104 bytes.
- `MILTVPLUS-web-preview`: 5.166.012 bytes.
- `MILTVPLUS-debug.apk`: 9.306.456 bytes. **Es Debug, no release firmada.**
- `MILTVPLUS-Windows-x64-Installer`: 99.595.612 bytes. El instalador generado midió 99.596.856 bytes. Firma Authenticode: **NotSigned**; solo es un artefacto de validación, no de distribución final.

La prueba Windows es automatizada en Windows Server y usa una fixture 2.5.9 con datos sintéticos de localStorage. **No sustituye** la actualización desde un instalador histórico real en la PC física del usuario. Tampoco prueba firma comercial. El instalador de CI no debe distribuirse.

Los tests ejecutados fueron 103/103, en 20 archivos activos; `smartTvPackaging.test.ts` sigue pausado junto a Samsung Tizen y LG webOS. El warning de Fast Refresh de `StartupScreen.tsx` quedó eliminado. Permanece un warning de Vite por el chunk HLS (~599 kB sin comprimir; ~187 kB gzip); no se ha ocultado elevando el límite.

Android Debug creó un APK. Los pasos de release APK/AAB quedaron omitidos porque no fue una ejecución por etiqueta y no se instalaron secretos de firma. Los warnings Gradle/Android SDK no impidieron la compilación.

Enlaces de ejecución:
- [Web PWA](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49672260685)
- [Android APK](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49672260624)
- [Windows x64](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49672260656)

## Estado de alcance

- **Web / PWA:** pipeline de CI valida tipos, lint, tests, build, salida PWA y smoke test de API Express.
- **Windows x64:** Electron + servidor local + instalador NSIS. La prueba automatizada conserva localStorage/origen entre una fixture 2.5.9 y 2.6.0; la prueba física con un instalador anterior real sigue pendiente. La validación CI es sin firma Authenticode.
- **Android / Android TV / TV Box:** proyecto Capacitor con launcher Leanback y navegación por control remoto. El pipeline normal genera un APK Debug, no un paquete de distribución. La publicación de APK/AAB de release requiere keystore persistente y secretos.
- **Samsung Tizen / LG webOS:** pausados y fuera del alcance activo.
- **Modo Cine:** catálogo informativo con metadatos. No debe simular reproducción si no hay proveedor de video independiente y autorizado; continúa como etapa final.
- **IPTV:** 4 canales destacados y directorios M3U globales, por país y categoría. El control periódico prueba una muestra y decodifica los 4 destacados con FFmpeg; la auditoría exhaustiva de todas las listas es otra ejecución. Una entrada listada, un manifiesto accesible y una reproducción decodificada son estados diferentes.

## Funciones y datos

La versión actual no tiene cuentas, perfiles, recuperación, MFA, push ni sincronización entre equipos. Favoritos, historial, preferencias, canales personalizados y PIN parental se guardan localmente. El PIN +18 es obligatorio y debe sobrevivir al restablecimiento general de datos.

La configuración de idioma no es una traducción integral: la interfaz disponible sigue siendo principalmente español. Audio, subtítulos y calidad dependen de las pistas publicadas por cada flujo y del dispositivo.

## Pendientes reales por orden de trabajo

### 1. Windows y distribución
- En una PC física: instalación limpia, actualización desde un instalador histórico real, conservación de datos/preferencias y desinstalación.
- Para distribución: certificado Authenticode válido, secretos persistentes y release firmada. No distribuir el instalador de CI sin firma.

### 2. Android y Android TV / TV Box
- Generar APK y AAB de release con un keystore persistente del titular.
- Probar en dispositivo físico: navegación D-pad, Back, HLS, audio, subtítulos disponibles, suspensión/reanudación, memoria y Wi-Fi inestable.
- Verificar instalación y actualización con conservación de datos locales. No entregar un APK Debug como versión final.

### 3. Favoritos, Modo Cine y reproducción
- El siguiente lote corrige que los favoritos de Cine reabran la ficha en vez de enviar metadatos sin URL al reproductor, y preserva el CineItem completo al guardar.
- Probar con fichas TMDB, Apple/iTunes y TVMaze; no declarar reproducibles las que carezcan de fuente audiovisual autorizada.
- Validar velocidad, calidad, audio/subtítulos y persistencia con flujos que sí publiquen esas pistas.

### 4. Almacenamiento y control parental
- Añadir pruebas de limpieza de artefactos legacy y restablecimiento para garantizar que el PIN +18 se mantiene y las preferencias previstas se eliminan.
- Verificar en Windows/Android/PWA que el reinicio del app conserva los favoritos y la configuración local.

### 5. IPTV
- Mejorar el muestreo de archivos progresivos: leer un prefijo acotado cuando el servidor ignora Range, sin descargar el medio completo ni llamarlo reproducción decodificada.
- Revisar el artefacto de salud de la próxima tanda; clasificar resultados como passed, failed, inconclusive, empty o deduplicated.
- Ejecutar la auditoría exhaustiva cuando sea posible y solo incorporar fuentes con procedencia y autorización verificadas.

### 6. Web / producción
- Verificar dominio HTTPS estable, API sin SSO de Preview, variables y actualización PWA en navegadores reales.
- Probar persistencia tras actualizar la PWA.

### 7. Modo Cine — última etapa
- Se mantiene informativo mientras no existan proveedor de reproducción y fuentes audiovisuales autorizadas.
- No crear botones falsos ni presentar fichas, pósters o tráilers como si fueran video reproducible.

## Requisitos externos no reemplazables por código

- Android release: keystore persistente del titular y las credenciales de firma.
- Windows release: certificado Authenticode PFX válido y contraseña.
- Pruebas físicas: PC Windows y dispositivo Android TV/TV Box.
- IPTV: fuentes con procedencia, derechos y disponibilidad regional verificados.
- Modo Cine reproducible: proveedor autorizado de películas/episodios y credenciales propias.
