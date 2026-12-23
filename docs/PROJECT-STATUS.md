## Cierre de auditoría — lote `eb31a0f` incompleto (3/4) — 22 de diciembre de 2026

La revisión directa de GitHub confirmó que esta tanda terminó con **3 de 4 workflows reales**. Web/PWA, Android Debug e IPTV finalizaron correctamente. Windows no creó una ejecución ni un check-run válido; la tanda no se considera 4/4 ni habilita una distribución Windows.

| Workflow | Ejecución | Resultado y artefactos |
|---|---:|---|
| Web/PWA | [51078513783](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513783) | `success`; PWA [17556061573](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513783/artifacts/17556061573) y preview [17555507531](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513783/artifacts/17555507531). |
| Android Debug | [51078513221](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513221) | `success`; APK Debug [17556285502](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513221/artifacts/17556285502). No es release firmada. |
| Salud IPTV | [51078513011](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513011) | `success`; informe [17556545069](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51078513011/artifacts/17556545069). Se ejecutaron sondeos y decodificación FFmpeg de señales destacadas. |
| Windows x64 | Sin ejecución | No se creó un run ni un check-run Windows asociado al SHA. No existe un EXE validado para esta tanda. |

**Causa atribuible al repositorio:** `.github/workflows/build-windows.yml` tenía dos claves `publish-windows-release`, un bloque de PowerShell truncado al insertar la preservación diagnóstica y un fragmento de cierre suelto. El error de edición impidió que GitHub interpretara el workflow correctamente. No se atribuye a un fallo del runner; es un error de mantenimiento del proyecto y queda asumido.

La tanda correctiva restaura el workflow Windows completo desde la última definición válida, añade una prueba de unicidad/estructura y conserva la comprobación real de versión del servidor empaquetado. También amplía la prueba del generador `BUILD_VERSION` dentro del filtro de rutas IPTV para validar los cambios de versión junto con el lote. Al revisar `eb31a0f`, no quedaban ejecuciones activas ni en cola.

Los artefactos Web y Android son resultados de CI, no pruebas en hardware físico. El APK es Debug. Windows queda pendiente hasta obtener un workflow válido y un instalador generado y validado; Authenticode comercial y pruebas físicas siguen siendo tareas separadas.

---

## Cierre de la tanda — Persistencia de reproducción y diagnóstico Windows — commit 7904a58 — 22 de diciembre de 2026

Las cuatro ejecuciones de esta tanda terminaron. Web/PWA, Android e IPTV aprobaron; Windows generó el instalador 2.6.3, pero falló en el smoke test de la API local. No se hicieron reintentos ni otro push durante la tanda.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [51075744898](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744898) | success. PWA y preview generados y descargados. Artefactos [17554368003](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744898/artifacts/17554368003) y [17554077392](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744898/artifacts/17554077392). |
| Android Debug | [51075744735](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744735) | success. APK Debug generado y descargado; paquete interno de 9.846.420 bytes. Artefacto [17554630884](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744735/artifacts/17554630884). |
| Salud IPTV | [51075744803](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744803) | success. 16 listas, 41.138 canales parseados, 188 streams únicos de directorio, 192 sondeos totales; 119 accesibles, 21 fallidos y 52 inconclusos. Cuatro señales destacadas decodificadas cinco segundos cada una, sin reintentos. Informe [17555195378](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744803/artifacts/17555195378). |
| Windows x64 | [51075744872](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744872) | failure en el smoke test de /api/app/version. TypeScript, ESLint, todas las pruebas y los dos empaquetados NSIS terminaron correctamente. El fixture 2.5.9 y el instalador actual 2.6.3 se generaron; el smoke test rechazó la respuesta de versión y no se publicó un artefacto Windows validado. |

### Causa raíz del fallo Windows

El servidor Express tenía un fallback literal 2.6.1 cuando se inicia fuera del proceso npm. El smoke test inicia el bundle server.mjs con node, por lo que no recibe npm_package_version; el instalador empaquetado era 2.6.3, pero la API reportó 2.6.1. La discrepancia fue detectada correctamente y no se debilitó la comprobación.

El artefacto de diagnóstico [17555000853](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51075744872/artifacts/17555000853) se descargó y revisó. Contiene logs del instalador 2.5.9 y 2.6.3, stdout/stderr de la API local, contexto del run e inventario de archivos. Confirma que MILTVPLUS-Setup-2.6.3-x64.exe se generó dentro del runner, pero el EXE no quedó publicado como artefacto porque la validación falló. No debe tratarse como instalador final.

### Artefactos inspeccionados

Los ZIP de Web/PWA, preview, Android Debug e IPTV superaron unzip -t. El APK es Debug, no release firmada. Los artefactos de esta tanda no sustituyen pruebas físicas ni constituyen una distribución firmada. Windows sigue sin firma Authenticode comercial.

---
## Revisión de la tanda anterior — commit 36b0435 — 22 de diciembre de 2026

La revisión posterior al lote encontró tres ejecuciones verificables y una anomalía en Windows. El estado final de la rama contiene estas ejecuciones asociadas al commit:

| Workflow | Ejecución | Resultado comprobado |
|---|---:|---|
| Web/PWA | [51070238722](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238722) | success; PWA y preview generados. Artefactos [17551472790](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238722/artifacts/17551472790) y [17550898955](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238722/artifacts/17550898955). |
| Android Debug | [51070238568](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238568) | success; APK Debug generado. Artefacto [17552920579](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238568/artifacts/17552920579). |
| Salud IPTV | [51070238687](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238687) | success; cuatro señales destacadas decodificadas durante cinco segundos. Informe [17552291432](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51070238687/artifacts/17552291432). |
| Windows x64 | 51070238657 (observado transitoriamente) | El run se observó en curso y luego como failure, pero GitHub dejó de resolver su ID y no fue posible recuperar job, pasos, logs ni artefacto. No existe un check-run Windows persistido en la lista final asociada al SHA. **No se considera validado ni se afirma que haya generado un EXE.** |

La definición del workflow Windows sigue activa y declara push para main; la falta del resultado recuperable no se atribuye a un cambio de filtros sin evidencia. Se añadió captura de logs y un artefacto de diagnóstico en la siguiente ejecución para conservar la causa de cualquier fallo de empaquetado.

Los ZIP Web, Android e IPTV de esa tanda se descargaron para inspección. El APK es Debug; no se trata de una release Android firmada. El build Web desplegó el preview; no sustituye la validación física. Los cuatro workflows no se consideran 4/4 aprobados porque Windows quedó sin resultado verificable.

---

## Cierre del lote — Cuenta, recuperación, TOTP y auditoría IPTV — 22 de diciembre de 2026

El commit `7b312a9b654222add95d0e202dc7fda5d6ceac42` incorporó la pantalla Cuenta, el cliente de Supabase Auth, registro, inicio de sesión, recuperación de contraseña, perfil, persistencia/renovación de sesión y flujos TOTP de inscripción y desafío de inicio de sesión. Las cuatro ejecuciones terminaron; no hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50943872921](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50943872921) | TypeScript y ESLint correctos; 278/279 pruebas. Falló una aserción del test de recuperación antes de construir la PWA. |
| Android Debug | [50943872809](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50943872809) | TypeScript y ESLint correctos; misma prueba fallida. No se compiló APK. |
| Windows x64 | [50943872890](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50943872890) | TypeScript y ESLint correctos; misma prueba fallida. No se empaquetó EXE. |
| Salud IPTV | [50943872851](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50943872851) | Correcto: 16 listas, 41.139 canales parseados, 188 streams de directorio y 192 sondeos. 111 aprobados, 21 fallidos y 60 inconclusos. Las 4 señales destacadas decodificaron 5 segundos cada una, sin reintentos. |

### Causa única de los tres builds fallidos y corrección

El test `registration requests email confirmation and password recovery uses a same-origin callback` esperaba `redirect_to` al ejecutarse en Node, donde no existe `window`. El cliente de producción solo agrega el redirect automático cuando se ejecuta en el navegador; el fallo estaba en la expectativa de la prueba, no en TypeScript ni ESLint. La corrección expone un argumento opcional `redirectTo` para probar explícitamente el callback sin simular el navegador y agrega el comando `npm run test:account`.

### Artefacto IPTV inspeccionado

- [17498358964](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50943872851/artifacts/17498358964): ZIP de 17.918 bytes, SHA-256 `e1faf448260f74b0887125a4193cae2b54f7eefd3bf68fa09ac38037f8ef8e6e`. ZIP íntegro; contiene los dos informes JSON. Playback: 4/4 señales destacadas decodificadas durante cinco segundos, cero reintentos.

### Validación pendiente de cuenta real

El proyecto Supabase conectado no tenía usuarios Auth registrados al inspeccionarlo. El cliente usa la clave publishable pública; no incorpora `service_role`. El envío SMTP de confirmación/recuperación y la allowlist de URLs de redirección todavía deben comprobarse con una cuenta temporal real. No se inventó ni se creó una cuenta de prueba. El backend de push sigue pendiente y no se considera terminado.

---

## Cierre del lote — Corrección de Información, build multiplataforma y auditoría IPTV — 22 de diciembre de 2026

El commit `3fef816bde7ede0863f26bf2a2d8c318579309c5` corrigió el error TypeScript del lote anterior, la clasificación de respuestas XML y la estructura de la pantalla Información. Las cuatro ejecuciones del commit finalizaron con `success`; no hubo reintentos, cancelaciones ni ejecuciones activas al cierre.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50933015966](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015966) | TypeScript, ESLint, pruebas, build PWA/Vercel y smoke test correctos. |
| Android Debug | [50933015963](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015963) | TypeScript, ESLint, pruebas, sincronización Capacitor y APK Debug correctos. |
| Windows x64 | [50933015962](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015962) | Build NSIS, smoke test local, arranque Electron, actualización 2.5.9 → 2.6.1, persistencia de datos y desinstalación correctos. |
| Salud IPTV | [50933015898](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015898) | 16 listas, 192 streams sondeados: 111 aprobados, 21 fallidos y 60 inconclusos. Las 4 señales destacadas decodificaron 5 segundos cada una, sin reintentos. |

### Artefactos descargados e inspeccionados

- Web/PWA [17494601518](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015966/artifacts/17494601518): ZIP de 5.166.926 bytes, SHA-256 `29009c91240c407fb36614b4d2b4bd11fb9d53ae2f7f2283d2c406d6ac5fcc7d`. ZIP íntegro; bundle incluye Información v6 y Zona Privada v6.
- Android Debug [17495210310](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015963/artifacts/17495210310): ZIP de 9.359.965 bytes, SHA-256 `5009e3dd3a061cf0e87919a37ed48aee477a96b6a245f5b12753a6643d929562`. APK interno de 9.834.225 bytes; contiene DEX, recursos y assets web. Es Debug, no release firmada.
- Windows x64 [17493214602](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015962/artifacts/17493214602): ZIP de 99.625.251 bytes, SHA-256 `9ac6bee62028aab2eecab871233994bc5ab44a2aa77a0c4b912071c17b0f82f4`. Contiene `MILTVPLUS-Setup-2.6.1-x64.exe` de 99.627.058 bytes; PE32/NSIS x86. Authenticode: `NotSigned`.
- Informe IPTV [17495065736](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50933015898/artifacts/17495065736): ZIP de 17.925 bytes, SHA-256 `3e4dff744b653c738bc1d85b16c8ae62772adb498ac31b6a5fc5fb9fb759d4e4`. Ambos JSON se descargaron y leyeron; 4/4 señales destacadas decodificaron cinco segundos.

Los cuatro ZIP pasaron `unzip -t` y sus SHA-256 coinciden con los digests publicados por GitHub. La prueba Windows es automatizada en CI, no sustituye la instalación física en el equipo del titular. El instalador sigue sin firma Authenticode comercial y el APK es Debug.

---

## Cierre del lote — Información y Zona Privada — 22 de diciembre de 2026

El commit `47a6d6961e231ba6d336f58a5c61a4177546c96b` agregó la pestaña Información con Acerca de, Novedades, Ayuda y Contacto, y pulió la presentación de Zona Privada. Las cuatro ejecuciones terminaron: tres builds fallaron por un error de TypeScript y la auditoría IPTV terminó correctamente. No hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50932328664](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50932328664) | Falló en validación TypeScript: `Trophy` estaba importado sin uso en `InformationView.tsx`. No se ejecutaron tests ni build PWA; no se generó artefacto. |
| Android | [50932328639](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50932328639) | Falló en la misma validación TypeScript por el import `Trophy` sin uso. No se generó APK. |
| Windows x64 | [50932328605](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50932328605) | Falló en la misma validación TypeScript por el import `Trophy` sin uso. No se generó EXE. |
| Salud IPTV | [50932328557](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50932328557) | Correcto: 16 listas, 41.118 canales parseados, 188 URLs de directorio y 192 sondeos. 112 aprobados, 21 fallidos y 59 inconclusos; 4/4 señales destacadas decodificadas durante cinco segundos. |

### Causa y correcciones preparadas

Los tres logs de build coinciden: TypeScript `TS6133` señaló el import `Trophy` sin uso en `src/components/InformationView.tsx`. La revisión estática también detectó que el clasificador de salud reconocía el detalle `Non-media HTML/JSON response`, pero no el nuevo detalle `Non-media XML/JSON response`; se amplía esa expresión antes de repetir los builds. La pantalla Información también se cambia a un `section` para evitar un landmark `main` anidado.

### Artefacto disponible

- Informe IPTV [17492649365](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50932328557/artifacts/17492649365): ZIP de 17.935 bytes, SHA-256 `389d919e1b0d6fb9341fbf5988b5bcbbcd2aa67740132fdb657c2a03e375dd9b`. ZIP íntegro; ambos JSON se descargaron y leyeron. Las cuatro señales destacadas decodificaron cinco segundos.
- No hay artefactos Web, APK ni EXE de esta tanda porque los tres workflows de build se detuvieron en TypeScript antes de empaquetar.

---

## Cierre del lote — Home v6, Live TV, Deportes, Infantil y Radios — 21 de diciembre de 2026

El commit `375245ddb5637ef3dec5d2368a4cab72558e7b6d` incorporó las pantallas v6 de Canales en Vivo, Deportes, Infantil y Radios, conservando el HLS real, filtros, selector de país, emisoras, favoritos y controles. Las cuatro ejecuciones terminaron con `success`; no hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50930300228](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300228) | TypeScript, ESLint, pruebas, build PWA y smoke test de API correctos. |
| Android | [50930300176](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300176) | TypeScript, ESLint, pruebas, sincronización Capacitor y APK Debug correctos. |
| Windows x64 | [50930300227](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300227) | Build Electron/NSIS x64, smoke test local, actualización 2.5.9 → 2.6.1, persistencia de datos y desinstalación correctos. |
| Salud IPTV | [50930300238](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300238) | 16 listas, 41.118 canales parseados, 188 URLs de directorio y 192 sondeos. 111 aprobados, 19 fallidos y 62 inconclusos; 4/4 señales destacadas decodificadas durante cinco segundos. |

### Artefactos descargados e inspeccionados

- Web/PWA [17494236204](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300228/artifacts/17494236204): ZIP de 5.163.895 bytes, SHA-256 `7a3c820a75bfd4d6774c9381d4c8b918aaab05ee8b4fef3dc9267422bcd62157`. ZIP íntegro; el bundle contiene `live-tv-v6-heading`, `category-v6-hero` y `radio-v6-hero`.
- Android Debug [17494255232](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300176/artifacts/17494255232): ZIP de 9.356.282 bytes, SHA-256 `df272eaa55b66945194112078e900717ebdcf94d04f26f300f5e4695572e24dd`. APK interno de 9.830.579 bytes; paquete Debug, no release comercial firmada.
- Windows x64 [17492549665](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300227/artifacts/17492549665): ZIP de 99.622.812 bytes, SHA-256 `1aad7f383e071c47689d14f8fcfdaf0531f961935a076a496d48fd9ee5b8d281`. Contiene `MILTVPLUS-Setup-2.6.1-x64.exe` de 99.624.633 bytes. Firma Authenticode: `NotSigned`.
- Informe IPTV [17491744428](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50930300238/artifacts/17491744428): ZIP de 17.935 bytes, SHA-256 `7a8206bce52533800c8d28b494fc293c7aba0c864bff2d8fb5b7d8048b601eeb`. Ambos JSON se descargaron y leyeron.

Los cuatro ZIP se probaron con `unzip -t` y sus SHA-256 coinciden con los digests publicados por GitHub. La prueba Windows confirmó actualización in-place 2.5.9 → 2.6.1, datos de usuario conservados, segundo inicio correcto y origen local estable en el puerto 52554; NSIS desinstaló el ejecutable. El instalador sigue sin firma Authenticode comercial y el APK es Debug. La prueba automatizada no sustituye la instalación física en el equipo del titular.

---

## Cierre del lote — Home Premium Gold, compatibilidad visual y builds multiplataforma — 21 de diciembre de 2026

El commit `604b070fc23c9cfaa09c3b5cc7a226ee5a9e05b4` restauró los hooks de compatibilidad visual v5 que exigían las pruebas antiguas sin revertir el Home v6, y amplió la clasificación de errores HTML/JSON progresivos. Las cuatro ejecuciones terminaron con `success`; no hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50928495185](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928495185) | TypeScript, ESLint, pruebas, build PWA, verificación de salida y smoke test de API correctos. |
| Android | [50928494881](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494881) | TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. |
| Windows x64 | [50928494906](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494906) | TypeScript, ESLint, pruebas, build Electron/NSIS x64, smoke test de API, actualización entre versiones, persistencia de localStorage y desinstalación correctos. |
| Salud IPTV | [50928494956](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494956) | 16 listas, 41.118 canales parseados, 188 URLs de directorio y 192 sondeos. 111 aprobados, 21 fallidos y 60 inconclusos; 4/4 señales destacadas decodificadas durante cinco segundos. |

### Prueba de actualización Windows en CI

El workflow construyó un instalador fixture 2.5.9 (no implica que 2.5.9 se haya publicado) y lo instaló. La versión 2.6.1 se instaló encima sin desinstalar la anterior. El smoke test verificó la marca de `localStorage` creada por 2.5.9, su recuperación en el primer y segundo inicio de 2.6.1, la conservación de los datos de usuario y el mismo origen local en el puerto 52955. La desinstalación silenciosa NSIS eliminó el ejecutable. El instalador de validación permanece sin firma Authenticode comercial (`NotSigned`).

### Artefactos descargados e inspeccionados

- Web/PWA [17490509931](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928495185/artifacts/17490509931): ZIP de 5.160.674 bytes, SHA-256 `c8bbfac5dbeafac784ba6d84cbc947a8fa9e5ca932977096e1cd5fed6d39d394`. ZIP íntegro; el bundle contiene los seis accesos del Home v6 y sus reglas de estilo negro/dorado.
- Android Debug [17493062216](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494881/artifacts/17493062216): ZIP de 9.351.572 bytes, SHA-256 `1ce239f8bfe2cef9c00ac7e369622bacdf8254458e85b4960785869809a28c7b`. APK interno de 9.826.503 bytes; paquete Debug, no release comercial firmada.
- Windows x64 [17493280866](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494906/artifacts/17493280866): ZIP de 99.621.297 bytes, SHA-256 `65f91273dcd83e512ac63878eae0646dc374b3c8bdf62c8deefc4d11b0d13a2b`. Contiene `MILTVPLUS-Setup-2.6.1-x64.exe` de 99.623.047 bytes; verificado como instalador NSIS PE32 bootstrapper. Firma Authenticode: `NotSigned`.
- Informe IPTV [17493020990](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50928494956/artifacts/17493020990): ZIP de 17.929 bytes, SHA-256 `6e5215d1ebc669c12cdc5d19ca4ce9ad78d42c27ddfdcd15552f5d9423204771`. Ambos JSON se descargaron y leyeron; ZIP íntegro.

Los cuatro ZIP se verificaron con prueba de integridad y sus SHA-256 coinciden con los digests publicados por GitHub. La validación Windows fue automatizada en CI; todavía requiere instalación física en el PC del titular. El APK de distribución firmado y la firma Authenticode comercial siguen pendientes de sus certificados.

---

## Cierre del lote — Home Premium Gold y validación de fuentes IPTV progresivas — 21 de diciembre de 2026

El commit `4e28219ccec5921082e921c763c39e98ba4bc060` reconstruyó la pantalla de inicio con seis accesos principales en estilo negro/dorado y reforzó el sondeo de medios progresivos para no aceptar páginas HTML/JSON como contenido audiovisual. Se dispararon exactamente cuatro workflows naturales; las cuatro ejecuciones terminaron. No hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50927752414](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50927752414) | Falló en `npm test`: diez pruebas de compatibilidad visual antiguas esperan hooks CSS v5 y el antiguo atributo `data-category`; TypeScript y ESLint finalizaron correctamente. El build y la subida PWA se omitieron por el fallo de pruebas. |
| Android | [50927752395](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50927752395) | Falló en `npm test` por las mismas diez pruebas de compatibilidad; TypeScript, ESLint y validación IPTV previas pasaron. No se generó APK en esta ejecución. |
| Windows x64 | [50927752388](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50927752388) | Falló en `npm test` por las mismas diez pruebas; no se ejecutó el empaquetado Windows ni se generó EXE en esta ejecución. |
| Salud IPTV | [50927752411](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50927752411) | Correcto: 16 listas, 41.118 canales parseados, 188 URLs de directorio y 192 sondeos. 113 aprobados, 20 fallidos y 59 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos. |

### Causa de los tres fallos de build

Los registros de Web, Android y Windows muestran la misma causa: el rediseño cambió los selectores `home-v5-*`, quitó la importación del fondo local de Música y sustituyó el atributo derivado de `item.label`. Diez pruebas de `tests/brandIdentity.test.ts` y `tests/channelFiltersAndPlayback.test.ts` detectaron esa ruptura de contratos visuales existentes. No hubo fallos de TypeScript ni ESLint. La siguiente tanda restaura compatibilidad de selectores sin revertir el diseño Premium Gold y amplía la cobertura del estado IPTV `media`.

### Artefacto de la ejecución IPTV

- Informe [17492797564](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50927752411/artifacts/17492797564): ZIP de 17.891 bytes, SHA-256 `d88c512861bdb4a75c5fa176936eb49deb56d0f07f2f142b2a431daa73932355`. Se descargó, se comprobó la integridad del ZIP y se inspeccionaron los dos JSON. Playback: 4/4 señales destacadas decodificadas, sin reintentos.
- No se generaron artefactos Web, APK ni EXE porque los tres workflows de build terminaron antes de sus pasos de empaquetado.

El informe es una muestra programada, no certifica disponibilidad permanente, cobertura geográfica ni derechos de retransmisión. No se eliminan fuentes automáticamente por estados inconclusos.

---

## Cierre del lote — Android TV remoto, validación HLS y artefactos multiplataforma — 20 de diciembre de 2026

El commit `686a3353a30e8095a33599e1644ae53561007623` normalizó los códigos Android legacy para las acciones reales de Atrás y del reproductor, y rechazó respuestas HTML/JSON servidas como segmentos HLS con HTTP exitoso. Las cuatro ejecuciones naturales del mismo SHA finalizaron con `success`; se revisaron los jobs, pasos y artefactos. No hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50557441156](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441156) | TypeScript, ESLint, pruebas, build PWA/Vercel, verificación de salida y smoke test Express API correctos. |
| Android | [50557441188](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441188) | TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. Release APK/AAB firmada omitida por falta de keystore de distribución. |
| Windows x64 | [50557441210](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441210) | TypeScript, ESLint, pruebas, runtime Electron/API, instaladores fixture 2.5.9 y 2.6.1, smoke test, actualización entre versiones, segundo inicio, desinstalación NSIS y subida correctos. |
| Salud IPTV | [50557441153](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441153) | 16 listas, 41.133 canales parseados, 188 URLs de directorio y 192 sondeos. 115 aprobados, 19 fallidos y 58 inconclusos; las cuatro señales destacadas decodificaron cinco segundos. |

### Artefactos inspeccionados

- Windows x64 [17338125495](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441210/artifacts/17338125495): ZIP de 99.618.137 bytes, SHA-256 `7e2eb7cfa82786497b8dc05ac2b0e3989af12d79c8beaab25568b14973f63971`. Contiene `MILTVPLUS-Setup-2.6.1-x64.exe` de 99.619.741 bytes; se verificó como PE32/NSIS x86 para Windows. El instalador no tiene firma Authenticode comercial.
- Android Debug APK [17336919744](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441188/artifacts/17336919744): ZIP de 9.347.305 bytes, SHA-256 `43f0829f977d90aba32412a6c11de2bdcf1bbb0cb36f39fba244ec321284d2ac`. El APK interno mide 9.822.691 bytes y contiene DEX, configuración Capacitor y recursos web. Es Debug, no release firmada.
- Web PWA [17338060016](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441156/artifacts/17338060016): ZIP de 5.158.223 bytes, SHA-256 `9cbcccf706a02415f2f58ac63327f3efa53f24dde1c8316c120d8596474e4c95`; contiene los módulos de las pantallas y el service worker.
- Informe IPTV [17337059485](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50557441153/artifacts/17337059485): ZIP de 17.925 bytes, SHA-256 `de2b393b7a59b4961dbb6f8b54340255de8241e8d71b78537e82d36c892e24cc`. Ambos JSON se inspeccionaron. La auditoría fue una muestra programada, no certifica disponibilidad permanente ni derechos de retransmisión.

Los cuatro ZIP pasaron la comprobación de integridad y sus SHA-256 coinciden con los digests publicados por GitHub. La prueba Windows es automatizada en CI, no instalación física en la PC del titular. Siguen pendientes la firma Authenticode, el keystore Android persistente y las pruebas físicas con mando en Android TV/TV Box.

---

## Cierre del lote — respuesta IPTV con contenido y verificación Windows — 19 de diciembre de 2026

El commit `2ef46491c90fe22ee0744e05ad4ccadd54c854bd` aplicó una misma regla de respuesta HTTP con representación a las cinco etapas del auditor IPTV: playlist, manifiesto HLS, variante, segmento y medio progresivo. HTTP 204/205 ya no se acepta como evidencia de contenido. Las cuatro ejecuciones naturales del SHA terminaron en `success`; se revisaron los jobs, pasos, logs y artefactos. No hubo reintentos ni cancelaciones.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50555933044](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933044) | 258/258 pruebas, TypeScript, ESLint, build PWA/Vercel, validación de salida y smoke test Express API correctos. |
| Android | [50555933094](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933094) | 258/258 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. No se generó release firmada porque falta keystore de distribución. |
| Windows x64 | [50555933138](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933138) | 258/258 pruebas, TypeScript, ESLint, runtime Electron/API, instaladores 2.5.9 y 2.6.1, smoke test, actualización entre versiones, segundo inicio, desinstalación NSIS y subida correctos. |
| Salud IPTV | [50555933092](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933092) | 16 listas, 41.133 canales parseados, 188 URLs únicas de directorios y 192 sondeos totales. 114 aprobados, 20 fallidos y 58 inconclusos; las cuatro señales destacadas decodificaron cinco segundos cada una. |

### Artefactos de 2ef4649

- Web PWA [17336304313](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933044/artifacts/17336304313).
- Web preview [17337490484](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933044/artifacts/17337490484).
- Android Debug APK [17336633720](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933094/artifacts/17336633720). Es Debug, no release firmada.
- Windows x64 [17336634546](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933138/artifacts/17336634546): ZIP de 99.618.973 bytes, SHA-256 `d5135b4d31e7183c0d179d28a53f12e420f69936010f6e96baf921c43c15d30c`. Contiene `MILTVPLUS-Setup-2.6.1-x64.exe` de 99.620.533 bytes; Authenticode `NotSigned`.
- Informe IPTV [17337112402](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50555933092/artifacts/17337112402).

El ZIP de Windows se descargó, pasó la comprobación de integridad y su SHA-256 coincide con el digest de GitHub. El runner verificó API local, HTML, JavaScript principal, arranque Electron, actualización fixture 2.5.9 → 2.6.1, conservación de datos y localStorage real de Chromium, segundo inicio con el mismo origen local (puerto 51013) y desinstalación NSIS. Es validación automatizada en CI, no instalación física en el equipo del titular. El instalador sigue sin firma Authenticode comercial.

El informe IPTV se descargó y sus dos JSON se inspeccionaron. De los 192 sondeos, 114 pasaron, 20 fallaron y 58 quedaron inconclusos. Los fallos observados fueron principalmente HTTP 404; los inconclusos incluyeron HTTP 403, timeouts y errores TLS/DNS. No se eliminan fuentes automáticamente: un estado inconcluso no demuestra que esté apagada. La muestra programada no certifica disponibilidad permanente, cobertura geográfica ni derechos de retransmisión.

### Próximo trabajo de software

- Normalizar códigos Android legacy en las acciones reales de Atrás y del reproductor, no solo en la pantalla de diagnóstico.
- Evitar que una página HTML/JSON de error servida con HTTP 200 se cuente como segmento HLS accesible.
- Mantener Android TV/TV Box y Windows dentro del alcance. Samsung Tizen y LG webOS continúan pausados; Modo Cine queda para el final.

### Pendientes físicos y de distribución

- Instalar el EXE 2.6.1 en la PC del titular y comprobar navegación y reproducción reales.
- Instalar el APK Debug en Android TV/TV Box y probar D-pad, Atrás, reproducción, audio/subtítulos y velocidad con mando físico.
- Android requiere keystore de publicación persistente para APK/AAB de distribución; Windows requiere firma Authenticode comercial.
- No presentar una prueba CI como instalación física ni afirmar disponibilidad universal o derechos de retransmisión.

---

## Cierre del lote — Android TV keys, estados HTTP IPTV y builds multiplataforma — 19 de diciembre de 2026

El commit `d51e51f14e6b23b665bf933c3dddaaee77f87057` agregó compatibilidad con códigos Android legacy de control remoto cuando WebView no informa `key`/`code`, y clasificó HTTP 205 como inconcluso en el clasificador de estados. Las cuatro ejecuciones naturales del mismo SHA finalizaron con `success`; se revisaron los jobs, pasos, logs y artefactos. No hubo reintentos ni cancelaciones y no quedaron ejecuciones queued o in_progress.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50554221965](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221965) | 256/256 pruebas, TypeScript, ESLint, build PWA/Vercel, verificación de salida y smoke test Express API correctos. |
| Android | [50554221977](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221977) | 256/256 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. La release APK/AAB firmada se omitió en el build de rama. |
| Windows x64 | [50554222014](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554222014) | 256/256 pruebas, runtime Electron/API, instaladores de fixture 2.5.9 y actual 2.6.1, smoke test, actualización entre versiones, segundo inicio, desinstalación NSIS y subida del instalador correctos. |
| Salud IPTV | [50554221932](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221932) | 16 listas, 41.133 entradas, 192 sondeos y decodificación 4/4 de las señales destacadas. Informe descargado, ZIP íntegro y JSON internos inspeccionados. |

### Artefactos de d51e51f1

- Web PWA [17336437235](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221965/artifacts/17336437235).
- Web preview [17335909730](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221965/artifacts/17335909730).
- Android Debug APK [17336427743](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221977/artifacts/17336427743). Es Debug, no release firmada.
- Windows x64 [17336263757](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554222014/artifacts/17336263757): ZIP de 99.618.813 bytes, SHA-256 `6c65801265b33b2aea0879916779d13f296b55e7c6f2d8cce16206c069f7b774`. Instalador `MILTVPLUS-Setup-2.6.1-x64.exe`: 99.620.427 bytes; Authenticode `NotSigned`.
- Informe IPTV [17336705712](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50554221932/artifacts/17336705712).

Windows actualizó una instalación fixture 2.5.9 a 2.6.1 conservando los datos locales y el `localStorage` real de Chromium, mantuvo el origen local en el puerto `55651`, completó un segundo inicio, validó API/HTML/JavaScript y desinstaló NSIS correctamente. Es una prueba automatizada en runner CI, no una instalación física en el equipo del titular.

La auditoría IPTV registró 115 aprobados, 18 fallidos y 59 inconclusos; los cuatro canales destacados decodificaron cinco segundos cada uno. Un estado inconcluso no demuestra que el canal esté apagado y la muestra no certifica disponibilidad permanente, cobertura geográfica ni derechos de retransmisión.

### Hallazgo para la tanda siguiente

La clasificación unitaria ya marcaba HTTP 205 como inconcluso, pero la auditoría de red aceptaba cualquier estado 2xx antes de examinar el cuerpo. Como HTTP 205 pertenece a ese rango, un sondeo podía marcar como correcto un manifiesto o medio sin representación. La siguiente tanda debe aplicar una única regla de respuesta con contenido a playlist, manifiesto HLS, variante, segmento y medio progresivo, con pruebas de regresión. Las rutas están incluidas en el filtro natural del workflow IPTV; el commit debe producir las cuatro ejecuciones de plataforma sin disparadores artificiales.

### Pendientes físicos y de distribución

- Instalar el EXE 2.6.1 en la PC del titular y probar navegación y reproducción.
- Instalar el APK Debug en Android TV/TV Box y probar navegación y reproducción con mando físico.
- Android requiere keystore de publicación persistente para APK/AAB de distribución; Windows requiere firma Authenticode comercial.
- La prueba de diagnóstico de mando en navegador no demuestra funcionamiento con un mando físico.
- No afirmar disponibilidad universal ni derechos de retransmisión de streams.

---

## Validación parcial de la corrección — commit 970fe980 — 19 de diciembre de 2026

El commit `970fe980526507953fb7b790815d3d18df7c9a27` corrigió la aserción de JSX del test del mando usando una comparación literal y agregó una prueba para XMLTV transmitido en streaming por encima de 3,5 MB cuando no existe `Content-Length`. Las tres ejecuciones de plataforma que GitHub disparó naturalmente finalizaron con `success`; no hubo reintentos ni cancelaciones. No quedó ninguna ejecución activa.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50551393779](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393779) | 254/254 pruebas, TypeScript, ESLint, build PWA/Vercel, validación de salida y smoke test Express API 2.6.1 correctos. |
| Android | [50551393777](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393777) | 254/254 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. La release firmada APK/AAB se omitió en el build de rama. |
| Windows x64 | [50551393809](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393809) | 254/254 pruebas, TypeScript, ESLint, runtime Electron/API, instaladores de fixture 2.5.9 y actual 2.6.1, smoke test, actualización in-place, segundo inicio, desinstalación y subida del instalador correctos. |
| Salud IPTV | No se disparó | El commit no modificó rutas incluidas en el filtro `push.paths` de `.github/workflows/check-iptv-sources.yml`. |

**Esta tanda no obtuvo cuatro validaciones:** se completaron correctamente las tres plataformas; no existe una cuarta ejecución IPTV para este SHA. Se comprobó el filtro exacto del workflow: incluye `src/utils/iptvHealthStatus.ts` y `tests/iptvHealthStatus.test.ts`, pero el commit 970fe980 solo cambió `tests/remoteControlDiagnostics.test.ts`, `tests/epgService.test.ts` y `docs/PROJECT-STATUS.md`. No se usó `workflow_dispatch`, no se fabricó un resultado y la auditoría IPTV de otro SHA no se atribuye a esta tanda.

### Artefactos de 970fe980

- Web PWA [17335525562](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393779/artifacts/17335525562): ZIP de 5.157.915 bytes; SHA-256 `7a04322fe568b006057bbf760394cf4c9968c32c000c2cd291fc813cb978ef64`.
- Web preview [17334419413](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393779/artifacts/17334419413): ZIP de 5.199.331 bytes; SHA-256 `073533e57d10af22263253ebf7ecfbaba1b8e1eb4b129206763c04abdef2fe10`.
- Android Debug APK [17335033708](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393777/artifacts/17335033708): ZIP de 9.346.834 bytes; SHA-256 `e81a5cdd22231078649c686f5f4efc034e128b8a068ca21414323afed54b7b89`; APK interno de 9.822.307 bytes. Es Debug, no release firmada.
- Windows x64 [17335725634](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50551393809/artifacts/17335725634): ZIP de 99.618.001 bytes; SHA-256 `b4b4de7e61df146a380f5f2371643ffe34108a0c821f178f2a83b8ec05ab3bbe`. Instalador `MILTVPLUS-Setup-2.6.1-x64.exe`: 99.619.580 bytes; Authenticode `NotSigned`.

Los cuatro ZIP se descargaron y pasaron `unzip -t`; sus SHA-256 coinciden con los digests de GitHub. Se inspeccionó el APK interno y el instalador EXE. Web y Android registraron 254 pruebas, cero fallos. Los avisos restantes fueron el límite informativo de tamaño de chunk Vite y avisos deprecados de sdkmanager/Gradle/flatDir; no bloquearon las compilaciones.

Windows instaló la fixture 2.5.9 y actualizó encima a 2.6.1 sin desinstalar: conservó el marcador de datos de usuario y el `localStorage` real de Chromium, mantuvo el origen local en el puerto `50324`, completó un segundo arranque, verificó la API/HTML/JavaScript y desinstaló NSIS correctamente. Es una prueba automatizada en runner CI, no una instalación física en el equipo del titular.

No se generó informe IPTV para 970fe980. El último informe IPTV independiente pertenece al SHA `6192cc0`; no se debe presentar como si auditara el código de 970fe980.

### Pendientes físicos y de distribución

- Instalar el EXE 2.6.1 en la PC del titular y probar navegación y reproducción allí.
- Instalar el APK Debug en Android TV/TV Box y hacer la prueba con el mando físico; el test de navegador solo registra eventos de teclado y no identifica su dispositivo de origen.
- Android requiere un keystore de publicación persistente para APK/AAB de distribución; Windows requiere firma Authenticode comercial.
- No afirmar que los streams son universalmente disponibles ni que existe autorización de retransmisión; el muestreo de otro commit no sustituye la auditoría de este SHA.

## Próxima corrección funcional — HTTP 405 y clasificación IPTV — 19 de diciembre de 2026

El workflow de salud IPTV no se disparó para 970fe980 porque sus rutas filtradas no estaban modificadas. Para cerrar esa brecha con un cambio real y no un disparador artificial, la siguiente tanda clasifica HTTP 405 (Method Not Allowed) como inconcluso, tanto para manifiestos como para listas. Rechazar el método usado por el sondeo no demuestra que un canal esté apagado; HTTP 404/410 sigue distinguiéndose como señal de URL ausente. Esta modificación toca `src/utils/iptvHealthStatus.ts` y `tests/iptvHealthStatus.test.ts`, rutas incluidas en el filtro natural de IPTV, además de volver a disparar las tres plataformas. Las cuatro ejecuciones nuevas quedan pendientes y deberán finalizar antes de otra tanda.

---

## Cierre de validación — prueba de mando, EPG acotada y estados IPTV — 19 de diciembre de 2026

El commit `6192cc0af53e056ab495b2a3d033a54e8fb64e1b` incorporó una prueba interactiva de entradas del control remoto en Diagnóstico, límites reales de bytes y timeout abortable para XMLTV, dependencias explícitas del bloque EPG y clasificación IPTV conservadora para códigos HTTP adicionales. Las cuatro ejecuciones naturales del mismo SHA finalizaron; no hubo reintentos ni cancelaciones y no quedaron ejecuciones activas.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50550897364](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897364) | TypeScript y validación del catálogo IPTV correctos. ESLint falló al parsear `tests/remoteControlDiagnostics.test.ts:73:45` (`Unterminated regular expression literal`). Las pruebas, build PWA, smoke test API y artefactos quedaron omitidos. |
| Android | [50550897351](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897351) | TypeScript y catálogo correctos. ESLint falló en la misma línea 73:45; las pruebas, sincronización Capacitor y APK Debug quedaron omitidos. Se registraron avisos no bloqueantes del SDK Manager Preview/deprecado. |
| Windows x64 | [50550897357](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897357) | TypeScript y catálogo correctos. ESLint falló en la misma línea 73:45; las pruebas, empaquetado Electron, actualización entre versiones, smoke test e instalador quedaron omitidos. |
| Salud IPTV | [50550897358](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897358) | Éxito: 16 listas, 41.133 entradas, 192 sondeos; FFmpeg instalado; decodificación 4/4; informe publicado. |

El error fue una expresión regular de aserción de JSX mal escapada; no fue un error de TypeScript ni de la implementación React. La suite de pruebas de plataforma no llegó a ejecutarse en Web, Android ni Windows. Por ello no hay PWA, APK ni instalador generados para este SHA.

### Informe IPTV descargado y verificado

- Artifact [17335391292](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50550897358/artifacts/17335391292): ZIP de 17.872 bytes, SHA-256 `ac580fcbd8215e5ba414fe60e55df4b2643f119e8729c38a3908b49c7216adab`.
- El ZIP superó `unzip -t`; se inspeccionaron `iptv-health-report.json` e `iptv-playback-report.json`.
- 113 aprobados, 19 fallidos y 60 inconclusos. Fallos: 13 de manifiesto, 5 de segmento y 1 de variante. Inconclusos: 21 de petición, 13 timeouts, 24 de manifiesto y 2 de segmento.
- DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros decodificaron cinco segundos cada uno: 4/4 correctas, 4 intentos y cero reintentos.

Esta muestra temporal no garantiza disponibilidad permanente, cobertura geográfica ni derechos de retransmisión. No se inventaron ni agregaron proveedores.

### Autocorrección aplicada en 970fe980

La aserción de JSX se reemplazó por una comparación literal para evitar el error de parseo ESLint. Se añadió una prueba de cuerpo XMLTV transmitido que excede el límite de 3,5 MB aun sin encabezado `Content-Length`. La suite verificó ambos casos en Web, Android y Windows: 254/254 pruebas en cada entorno.

---

## Cierre de validación — fallback HLS, subtítulos nativos y estados IPTV — 19 de diciembre de 2026

El commit `bad23b17887c391b9a1faa282510ec40799ed9c7` endureció la selección de motor HLS para elegir HLS nativo solo cuando el elemento de video informa que lo soporta, dejó las pistas nativas de subtítulos en modo `disabled` cuando se desactivan y amplió la clasificación de HTTP 407, 421, 431 y 499 como inconclusos. Las cuatro ejecuciones naturales del mismo SHA finalizaron con conclusión `success`; se revisaron jobs, pasos, logs y artefactos. No hubo reintentos ni cancelaciones y no quedaron ejecuciones queued o in_progress.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50549923169](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923169) | 245/245 pruebas, TypeScript, ESLint, build PWA, verificación de salida y smoke test Express API correctos. |
| Android | [50549923268](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923268) | 245/245 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. La release APK/AAB firmada se omitió en el build de rama. |
| Windows x64 | [50549923127](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923127) | 245/245 pruebas, runtime Electron/API local, instaladores anterior y actual, smoke test, actualización entre versiones, segundo inicio, desinstalación NSIS y subida del instalador correctos. |
| Salud IPTV | [50549923134](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923134) | 16 listas auditadas, 41.133 entradas, 192 sondeos y decodificación 4/4 de las señales destacadas. |

### Artefactos de bad23b17

- Web PWA [17334781521](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923169/artifacts/17334781521): ZIP de 5.155.675 bytes, SHA-256 `74dd5492f79432f1f945f9d8e0e5d544bcca95931a1240c8f06eeacd5bce4178`.
- Web preview [17334911069](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923169/artifacts/17334911069): ZIP de 5.197.091 bytes, SHA-256 `3d476a7015489a8434b05cb8eefbcc272336975669442b5a7540cbf079350101`.
- Android Debug APK [17334866657](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923268/artifacts/17334866657): ZIP de 9.344.730 bytes, SHA-256 `5476bcf261815fb598306d36bbfe63eb9eff38578ff38ea5ce0728fc1e3e00e4`; APK interno de 9.819.551 bytes. Es Debug, no release firmada.
- Windows x64 [17334223949](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923127/artifacts/17334223949): ZIP de 99.618.495 bytes, SHA-256 `ad95e4a67e2068745a9a06528789609ed921104fd633b36ac6306da997f780d0`. Instalador `MILTVPLUS-Setup-2.6.1-x64.exe`: 99.619.851 bytes; Authenticode `NotSigned`.
- Informe IPTV [17334522281](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50549923134/artifacts/17334522281): ZIP de 17.881 bytes, SHA-256 `dd25f50810382dec3b068424dbc25353a1e56a37584b59e1d195bdb004f13bb8`.

Los cinco ZIP se descargaron y superaron `unzip -t`; se inspeccionaron el APK interno y los dos JSON del informe IPTV. La auditoría registró 117 aprobados, 16 fallidos y 59 inconclusos. Los fallos fueron 13 de manifiesto, 2 de variante y 1 de segmento; los inconclusos fueron 23 de petición, 11 de timeout, 23 de manifiesto y 2 de segmento. DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros decodificaron cinco segundos cada uno (4/4). El muestreo no certifica disponibilidad permanente ni derechos de retransmisión.

La prueba Windows instaló 2.5.9 y actualizó encima a 2.6.1 conservando datos locales y `localStorage`, mantuvo el origen local en el puerto `60651`, validó un segundo inicio, smoke test de API y desinstalación NSIS. Es una prueba automatizada en runner CI, no una instalación física en el equipo del titular. El instalador no está firmado comercialmente.

Advertencias no bloqueantes encontradas en las plataformas: tres advertencias preexistentes de React Hooks en `LiveTvView.tsx`, warning de tamaño de chunk Vite, avisos deprecados de sdkmanager/Gradle y repositorio flatDir. No hubo errores de ESLint ni de pruebas.

---

## Implementación de la tanda 6192cc0 — prueba de mando, EPG acotada y estados IPTV conservadores — 19 de diciembre de 2026

Esta tanda añadió la prueba interactiva de entradas del mando en Diagnóstico del dispositivo, lectura XMLTV acotada por bytes y timeout abortable, dependencias explícitas del bloque EPG y clasificación IPTV más conservadora para estados HTTP de acceso y negociación. Su validación se cerró con un error de sintaxis ESLint en la prueba de integración del mando; el detalle y las cuatro ejecuciones reales están documentados al comienzo de este registro.

---

## Cierre de validación — diagnóstico del dispositivo y correcciones — 19 de diciembre de 2026

El commit `cdf4994312ce0cdc8df59b63dc47cb9125e2b3e3` corrigió cinco imports sin uso de la vista de Diagnóstico y amplió las pruebas de clasificación HTTP IPTV. Las cuatro ejecuciones naturales del mismo SHA finalizaron con conclusión `success`; se revisaron sus jobs, pasos, logs y artefactos. No hubo reintentos ni cancelaciones y no quedaron ejecuciones activas.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50548741936](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741936) | 238/238 pruebas, TypeScript, ESLint, build PWA, verificación de salida y smoke test de Express API correctos. |
| Android | [50548741937](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741937) | 238/238 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. La release firmada se omitió en el build de rama. |
| Windows x64 | [50548741949](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741949) | 238/238 pruebas, runtime Electron/API local, instalador y smoke test correctos; actualización entre versiones y desinstalación NSIS exitosas. |
| Salud IPTV | [50548741969](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741969) | 16 listas auditadas, decodificación 4/4 y carga del informe correctas. |

### Artefactos de cdf49943

- Web PWA [17333214834](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741936/artifacts/17333214834): ZIP de 5.155.550 bytes, SHA-256 `44e42a1af74f6b6d8ca8208fa04a2515f2326282a6dd1b2bb3c2cecf7d7cb834`.
- Web preview [17334395997](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741936/artifacts/17334395997): ZIP de 5.196.966 bytes, SHA-256 `cb7b779ba1d921ca23dc29b79695efc869837cae59a26ebac2231b91f965cc1b`.
- Android Debug APK [17334077052](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741937/artifacts/17334077052): ZIP de 9.344.621 bytes, SHA-256 `36e42989a68d51abafef54ac804b64a52c86e2c1e001116e660d923f93818743`; APK interno comprobado. Es APK Debug, no release firmada.
- Windows x64 [17334865433](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741949/artifacts/17334865433): ZIP de 99.616.676 bytes, SHA-256 `7d7fd999355e0aa53e21873430f287bac8624a4db9246acf6bd3a13accf0c774`. Instalador 2.6.1 de 99.618.313 bytes. Authenticode `NotSigned`.
- Informe IPTV [17333523758](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548741969/artifacts/17333523758): ZIP de 17.845 bytes, SHA-256 `70fa8520c9e258e5a80f1fc3c17d3eaf14eaec901d883cd5f4cea29fa7367151`.

Los cinco ZIP se descargaron y pasaron `unzip -t`; el APK interno también pasó la comprobación de integridad. Windows instaló 2.5.9 y actualizó encima a 2.6.1 conservando datos locales y `localStorage`, mantuvo el puerto `63592`, completó un segundo inicio y la desinstalación NSIS. Es una prueba en runner CI, no instalación física del titular.

Auditoría IPTV: 16 listas, 41.133 entradas, 188 streams únicos de directorio + 4 destacados (192 sondeos); 114 aprobados, 19 fallidos, 59 inconclusos. DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros decodificaron cinco segundos cada uno (4/4). No es garantía de disponibilidad permanente ni certifica derechos de retransmisión.

Advertencias no bloqueantes: tres advertencias preexistentes de React Hooks; warning de chunk Vite; avisos del SDK/Gradle Android. ESLint terminó sin errores.

---

## Próxima tanda — fallback HLS, subtítulos nativos y estados IPTV — 19 de diciembre de 2026

La siguiente entrega corrige tres casos funcionales: escoger HLS nativo solo cuando el elemento de video informa que lo soporta, usar `hls.js` cuando el perfil prefiere nativo pero el dispositivo no lo ofrece, y poner las pistas TextTrack en modo `disabled` cuando se apagan los subtítulos para evitar mantenerlas activas en segundo plano. La auditoría IPTV clasifica HTTP 407, 421, 431 y 499 como inconclusos en la capa principal, además de las comprobaciones de cliente web.

La validación de la próxima tanda queda pendiente de GitHub Actions. No lanzar otra tanda hasta que terminen los cuatro workflows naturales y se revisen jobs, pasos, logs y artefactos.

---

## Validación y autocorrección de la tanda 87f0d1d — 19 de diciembre de 2026

El commit `87f0d1dfdf5ec56b8bcd7202396da9b009809222` incorporó la pantalla de Diagnóstico del dispositivo en Configuración y pruebas unitarias de perfil, almacenamiento del navegador, backend, PWA y privacidad del informe. Las cuatro ejecuciones naturales finalizaron; no se reintentó ni canceló ningún workflow.

### Resultado de GitHub Actions

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50548359728](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548359728) | Falló en TypeScript por cinco imports de iconos sin uso en `DeviceDiagnosticsView.tsx`. ESLint, suite de pruebas y empaquetado omitidos. |
| Windows x64 | [50548359736](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548359736) | El mismo fallo TypeScript; el job secundario de release sin firma quedó omitido. No se generó instalador. |
| Android | [50548359733](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548359733) | El mismo fallo TypeScript; ESLint, pruebas, Capacitor y APK quedaron omitidos. |
| Salud IPTV | [50548359812](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548359812) | Éxito; 16 listas sondeadas, FFmpeg instalado, decodificación 4/4 y reporte cargado. |

Los tres logs de plataforma muestran únicamente estos diagnósticos TypeScript repetidos: TS6133 para `Cpu`, `HardDrive`, `Wifi`, `WifiOff` y `Zap`. La etapa de TypeScript detuvo el pipeline antes de ESLint y de las suites; por ello no hay resultados de pruebas ni artefactos Web, APK o Windows para este commit. No se hicieron reintentos. Al cierre no quedaron ejecuciones activas.

La revisión del código también detectó que la prueba del texto `modo local` esperaba mayúscula inicial aunque el informe la emite en minúsculas. La corrección siguiente elimina los cinco imports y hace esa aserción insensible a mayúsculas; se añade además cobertura de HTTP 407/416/425/431/499 para no clasificar estados de proxy, rango o transporte como prueba de caída de señal.

### Auditoría IPTV de la tanda 87f0d1d

Informe [17333948169](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50548359812/artifacts/17333948169): ZIP de 17.924 bytes, SHA-256 `570cc28cd3c3478fc4ab444dbddd06671ec26587ce894a85be2d35dcbfa0210a`. Se descargó, pasó `unzip -t` y se inspeccionaron los dos JSON internos.

- 16 listas examinadas y 41.133 entradas de directorio analizadas.
- 188 streams únicos de directorio y 4 señales destacadas; 192 sondeos en total.
- 111 aprobados, 20 fallidos y 61 inconclusos.
- Fallos: 14 manifiesto, 5 segmento y 1 variante.
- Inconclusos: 23 errores de petición, 13 timeouts, 23 manifiestos y 2 segmentos.
- Las cuatro señales destacadas se decodificaron durante cinco segundos cada una: 4/4 correctas, cero fallos y cero reintentos.

La auditoría ejecutó una muestra temporal desde el runner CI. No garantiza disponibilidad continua, recepción desde todos los países o equipos, ni derechos de retransmisión. Los fallos e inconclusos deben mantenerse como estados distintos.

---

## Validación completa de la tanda 232a2c2 — 19 de diciembre de 2026

El commit `232a2c2ad4c7ed611b954092d3d5e1ab80dccb9b` corrigió la sintaxis de la prueba de respuestas HTTP 304. Las cuatro ejecuciones del mismo SHA finalizaron con conclusión `success`; se revisaron los jobs, pasos, logs y artefactos. No hubo reintentos ni cancelaciones y no quedaron ejecuciones activas.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50547148769](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148769) | 229/229 pruebas, TypeScript, ESLint, build PWA, comprobación de salida y smoke test de API correctos. |
| Android | [50547148580](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148580) | 229/229 pruebas, TypeScript, ESLint, build web, sincronización Capacitor y APK Debug correctos. La release firmada se omitió en la compilación de rama. |
| Windows x64 | [50547148650](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148650) | 229/229 pruebas, TypeScript, ESLint, runtime Electron/API local y prueba de actualización entre versiones correctos. |
| Salud IPTV | [50547148628](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148628) | Sondeo de 16 listas, FFmpeg, decodificación de las 4 señales destacadas y carga del informe correctos. |

### Artefactos descargados y verificados

- Web PWA [17333313505](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148769/artifacts/17333313505): ZIP de 5.152.011 bytes, 39 archivos, SHA-256 `4c25b9ec74163798d4eea3025588d0cee17161774509bfdae8d56436731d07db`.
- Web preview [17333661437](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148769/artifacts/17333661437): ZIP de 5.193.427 bytes, 43 archivos, SHA-256 `753d2bbfaf84be4e7154fc0c9f0b29ade259bebd90ac64c742882202f3c92929`.
- Android Debug APK [17333234182](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148580/artifacts/17333234182): ZIP de 9.341.031 bytes, SHA-256 `a91f208bbf0a53cb992ea963159a955d21150b27ba249fabbe716998c8619bb5`; APK interno de 9.815.011 bytes. No es release firmada.
- Windows x64 [17332929560](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148650/artifacts/17332929560): ZIP de 99.614.597 bytes, SHA-256 `b51dda901411253d0131d63a7506ad53c94f1535d0f12e09fc50c8dc708e2c44`. Instalador `MILTVPLUS-Setup-2.6.1-x64.exe`: 99.616.611 bytes. Authenticode: `NotSigned`.
- Informe IPTV [17332874176](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50547148628/artifacts/17332874176): ZIP de 17.844 bytes, SHA-256 `2c5e940ee35d1937a675503ea31d1b01e6eb36d697ca8f6bba8a6b438675f0f6`. Los ZIP fueron descargados; `unzip -t` pasó en los cuatro paquetes de plataforma y el informe. También se comprobó el APK interno.

### Actualización Windows entre versiones

El runner instaló 2.5.9, abrió MILTVPLUS y escribió una marca en el almacenamiento real de Chromium. Luego instaló 2.6.1 encima sin desinstalar previamente, verificó la conservación de la marca y el almacenamiento local, confirmó que el origen local mantuvo el puerto `63634`, comprobó un segundo inicio y completó la desinstalación NSIS. El smoke test comprobó API local, HTML y JavaScript principal. Es una prueba de CI automatizada, no una instalación física en el equipo del titular.

### Auditoría IPTV

Se inspeccionaron 16 listas y 41.133 entradas; 188 streams únicos de directorio más 4 señales destacadas (192 sondeados). Resultado: 112 aprobados, 18 fallidos y 62 inconclusos. Las cuatro destacadas —DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros— decodificaron cinco segundos cada una (4/4). Los estados fallidos e inconclusos requieren seguimiento distinto; la auditoría temporal no acredita disponibilidad permanente ni derechos de retransmisión.

### Advertencias no bloqueantes

ESLint reportó tres advertencias preexistentes de dependencias React Hooks (0 errores). El build también emitió una advertencia de tamaño de chunk. Android reportó avisos de herramientas del SDK/Gradle. No detuvieron los workflows.

---

## Nueva entrega funcional — diagnóstico del dispositivo

Se incorpora un módulo accesible desde Configuración que muestra el perfil de hardware que expone el sistema, el perfil HLS que usa MILTVPLUS para ese tipo de equipo, estado real de la API y de sus indicadores TMDB/VOD, estado del Service Worker y estimación de almacenamiento del origen del navegador. Permite repetir las comprobaciones y copiar un informe técnico limitado a datos no sensibles. El indicador `navigator.onLine` queda etiquetado como información del navegador, no como confirmación de Internet ni de reproducción.

Se agregan pruebas para estimación de almacenamiento, porcentajes, formato de informe, exclusión de datos sensibles y clasificación de respuestas IPTV de listas en caché, restringidas o retiradas. La validación GitHub Actions de esta entrega queda pendiente del nuevo commit.

---

## Validación y corrección de la tanda bf09468 — 19 de diciembre de 2026

El commit `bf094689baff35d67d1b815e1abacfad5019126d` eliminó los escapes innecesarios de las dos expresiones regulares del importador. TypeScript pasó en las tres plataformas, pero la nueva prueba de HTTP 304 de la lista IPTV tenía delimitadores de plantilla escapados como caracteres literales. ESLint detectó un carácter inválido en la línea 74 de `tests/iptvHealthStatus.test.ts`.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50546841592](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546841592) | TypeScript correcto; ESLint falló en `tests/iptvHealthStatus.test.ts:74:71`. Pruebas y empaquetado omitidos. |
| Windows x64 | [50546841584](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546841584) | TypeScript correcto; mismo error de análisis ESLint. Pruebas e instalador omitidos. |
| Android | [50546841596](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546841596) | TypeScript correcto; mismo error de análisis ESLint. Pruebas y APK omitidos. |
| Salud IPTV | [50546841663](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546841663) | Éxito; sondeo, FFmpeg, decodificación 4/4 y carga del informe completados. |

Las tres ejecuciones de plataforma informaron una sola incidencia de ESLint (carácter inválido en la prueba) y tres advertencias preexistentes de React Hooks. No se generaron artefactos Web, APK ni Windows porque las suites y el empaquetado se omitieron tras el fallo de ESLint. No hubo reintentos ni cancelaciones. Al cierre no quedaron ejecuciones activas.

### Auditoría IPTV de la tanda bf09468

Informe: [artefacto 17333174082](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546841663/artifacts/17333174082), ZIP de 17.976 bytes, SHA-256 `65318771357c1b7e4a1b61e3f6c061c40b039802fc3c07abb95ab15078ba3d01`. Se descargó, se comprobó con `unzip -t` y se inspeccionaron los dos JSON internos.

- 16 listas examinadas; 41.133 entradas analizadas.
- 188 streams únicos de directorio y 4 destacados; 192 sondeos en total.
- 115 aprobados, 18 fallidos y 59 inconclusos.
- Etapas de fallo: 13 manifiesto, 3 segmento y 2 variante.
- Inconclusos: 21 problemas de petición, 12 timeouts, 24 manifiestos y 2 segmentos.
- DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros decodificaron cinco segundos cada uno: 4/4 intentos correctos.

Esta es una muestra temporal de los streams públicos desde el runner CI. No certifica disponibilidad continua, reproducción en todos los equipos ni derechos de retransmisión. Los estados fallidos e inconclusos requieren revisión; no se deben confundir entre sí.

---

## Validación y autocorrección de la tanda cbb172e — 19 de diciembre de 2026

El commit `cbb172ee68c1a242b67fc56c874d7d5b2c640dfe` resolvió los tres errores TypeScript del importador con type guards para `qualityBadge` y `artTheme`, y eliminó la constante sin uso. Las tres plataformas superaron TypeScript, pero ESLint encontró dos escapes innecesarios de barra dentro de clases de caracteres en las expresiones regulares de `src/utils/localDataBackup.ts`.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50546633532](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546633532) | TypeScript correcto; ESLint falló en las líneas 172 y 302 (`no-useless-escape`). Pruebas y empaquetado omitidos. |
| Android | [50546633445](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546633445) | TypeScript correcto; el mismo fallo de ESLint. APK no generado. |
| Windows x64 | [50546633504](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546633504) | TypeScript correcto; el mismo fallo de ESLint. Instalador no generado. |

Los tres logs confirman exactamente dos errores ESLint en el importador y tres advertencias de React Hooks en otros componentes. Las advertencias no causaron el fallo. No se ejecutaron las suites de pruebas y no se generaron artefactos Web, Android o Windows. No quedaron ejecuciones activas y no se reintentó ningún workflow.

La siguiente corrección elimina únicamente los escapes innecesarios y añade cobertura de HTTP 304 para respuestas de listas IPTV. El archivo de prueba está dentro del filtro de rutas del workflow de salud IPTV; por eso las cuatro ejecuciones volverán a dispararse por cambios reales, sin despacho artificial.

---

## Validación y corrección de la tanda b2907fc — 19 de diciembre de 2026

El commit `b2907fcee622651c00ec5fb4a6aff8c876345cc1` corrigió la restauración de favoritos Cine en respaldos locales y clasificó HTTP 304 como inconcluso en la auditoría IPTV. Las cuatro ejecuciones naturales del commit finalizaron; no se reintentó ni canceló ningún workflow.

### Resultado de GitHub Actions

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50546209077](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546209077) | Falló en TypeScript antes de ESLint, pruebas y empaquetado. |
| Android | [50546209133](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546209133) | Falló en TypeScript antes de ESLint, pruebas, Capacitor y APK. |
| Windows x64 | [50546209149](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546209149) | Falló en TypeScript antes de ESLint, pruebas y creación del instalador. |
| Salud IPTV | [50546209223](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546209223) | Éxito; sondeo, decodificación y carga del informe completados. |

Los tres fallos de plataforma fueron el mismo problema de tipado en `src/utils/localDataBackup.ts`, no fallos específicos de plataforma:
- TS6133: `MAX_TEXT_LENGTH` declarado y no utilizado.
- TS2322: el valor desconocido de `qualityBadge` no se estrechaba al tipo literal de Cine después de comprobar el Set.
- TS2322: el valor desconocido de `artTheme` tampoco se estrechaba al tipo `CineArtTheme`.

Los tres workflows se detuvieron en el paso de TypeScript; ESLint y pruebas quedaron omitidos y no se generaron artefactos Web, APK ni Windows en esta tanda. No se hicieron reintentos. La siguiente tanda elimina la constante sobrante y usa type guards explícitos para validar y estrechar los valores antes de construir la ficha Cine, con pruebas negativas para valores desconocidos.

### Auditoría IPTV completada

Informe: [artefacto 17332543784](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50546209223/artifacts/17332543784), ZIP de 17.816 bytes, SHA-256 `2788d6316172e261bb952d4f0a60dd296ba0f0cf40fac854bb52748fc3ddfd13`. El ZIP se descargó y se inspeccionaron ambos JSON internos.

- 16 listas examinadas; 41.133 entradas analizadas.
- 188 streams únicos de directorio y 4 señales destacadas, 192 streams sondeados en total.
- 112 aprobados, 20 fallidos y 60 inconclusos.
- Etapas de fallo: 13 manifiesto, 6 segmento y 1 variante.
- Los estados inconclusos no se consideran señales caídas: 23 errores de petición, 11 timeouts, 24 respuestas de manifiesto no concluyentes y 2 respuestas de segmento no concluyentes.
- Las cuatro destacadas decodificaron cinco segundos cada una (4/4): DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros. No necesitaron reintento.

La muestra programa un subconjunto por lista y es una comprobación temporal desde el runner CI. No prueba disponibilidad continua, recepción desde Argentina en todos los dispositivos, ni derechos de retransmisión. Los 20 fallos quedan pendientes de mantenimiento/verificación; los 60 inconclusos no se deben borrar como si estuvieran muertos.

Al cierre de la tanda no quedaron ejecuciones `queued` ni `in_progress`.

---

---

## Incidencia y autocorrección — primera validación del respaldo local — 19 de diciembre de 2026

El commit `309a380ccea45000799aba8e64f8cc7735adc4f3` incorporó la restauración validada del respaldo local. En la primera validación, TypeScript pasó en las tres plataformas, pero ESLint detuvo Web, Android y Windows antes de ejecutar sus pruebas: una expresión regular de `tests/localDataBackup.test.ts` tenía un escape incorrecto de la barra en la ruta JSON. No fue un error del parser del respaldo ni de la aplicación.

La auditoría IPTV sí terminó correctamente: 16 listas, 41.133 entradas, 188 streams únicos de directorio + 4 destacados; 113 aprobados, 19 fallidos y 60 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos. Informe: [17332865585](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50544225380/artifacts/17332865585).

La corrección reemplaza esa expresión regular por una comprobación literal con `source.includes(...)` y añade una prueba para respuestas HTTP 204 en listas IPTV. Se vuelve a validar en una nueva tanda completa de cuatro ejecuciones; no se reintentaron ejecuciones anteriores.

---

## Cierre de validación — preferencias del reproductor y respaldo local — 19 de diciembre de 2026

El commit `142f78cf4577855b040ced89d74372a21753e42c` extendió la cola de persistencia al reproductor HLS: calidad, velocidad, idioma de audio y subtítulos ahora usan escrituras serializadas. Se agregó una prueba que verifica el cableado del reproductor. El estado de validación quedó registrado en este mismo commit.

Las cuatro ejecuciones terminaron correctamente. Web, Android y Windows aprobaron **213/213 pruebas (0 fallos)**, TypeScript y ESLint. Se revisaron pasos, logs y artefactos.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50543230825](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230825) | 213/213 pruebas; PWA y smoke test de API correctos. |
| Android | [50543230824](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230824) | 213/213 pruebas; APK Debug compilado. |
| Windows x64 | [50543230807](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230807) | 213/213 pruebas; instaladores anterior y actual generados, smoke test de API local correcto; actualización automatizada 2.5.9 → 2.6.1 conservó los datos y el puerto 54671. |
| Salud IPTV | [50543230851](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230851) | 16 listas, 41.133 entradas, 188 streams únicos de directorio + 4 destacados; 116 aprobados, 18 fallidos, 58 inconclusos; decodificación 4/4. |

Artefactos comprobados:
- Web PWA [17331966644](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230825/artifacts/17331966644): ZIP de 5.149.036 bytes, 40 archivos.
- Preview web [17331189995](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230825/artifacts/17331189995): ZIP de 5.190.462 bytes.
- Android Debug APK [17332215846](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230824/artifacts/17332215846): ZIP de 9.336.797 bytes; APK interno de 9.811.460 bytes.
- Windows x64 [17332082628](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230807/artifacts/17332082628): ZIP de 99.613.413 bytes; EXE de 99.614.519 bytes; Authenticode `NotSigned`.
- IPTV [17332300427](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50543230851/artifacts/17332300427): ZIP de 17.949 bytes; el informe confirma 4/4 señales destacadas decodificadas cinco segundos.

Los cuatro ZIP se descargaron y superaron `unzip -t`. Son artefactos de CI, no una release comercial ni una prueba física del dispositivo del titular.

### Próximo desarrollo funcional

- Añadir importación validada del respaldo local exportado por MILTVPLUS. Debe reemplazar solamente datos compatibles, mantener el PIN parental local y rechazar archivos ajenos, versiones no compatibles o estructuras dañadas.
- Probar la restauración en navegador, Windows y Android.
- Mantener pendiente la instalación física Windows y Android TV/TV Box, y la prueba de mando real.
- No añadir catálogos ni proveedores de contenido hasta cerrar la arquitectura y las pruebas funcionales.
- Modo Cine sigue reservado para el final; Samsung y LG permanecen pausados.

---

## Cierre de validación — persistencia ordenada de reproducción e IPTV HTTP 204 — 19 de diciembre de 2026

El commit `0e7ff8361d36ece4a862929003fc6599984556f1` corrigió las escrituras concurrentes de preferencias en Ajustes: los cambios rápidos ahora se combinan desde el último estado y se guardan en orden. También ajustó la clasificación de IPTV para que HTTP 204 sea inconcluso y no se confunda una respuesta sin cuerpo con una señal reproducible.

Las cuatro ejecuciones reales finalizaron correctamente. Web, Android y Windows aprobaron **212/212 pruebas (0 fallos)**, TypeScript y ESLint. Se revisaron todos los jobs, pasos, logs y los cuatro paquetes de artefactos.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50541214354](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214354) | 212/212 pruebas; PWA, archivos de salida y smoke test de API Express 2.6.1 correctos. |
| Android | [50541214234](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214234) | 212/212 pruebas; build web, sincronización Capacitor y APK Debug correctos. Release firmada omitida porque no fue una ejecución por tag. |
| Windows x64 | [50541214286](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214286) | 212/212 pruebas; runtime, API local y Electron correctos. Actualización automatizada de fixture 2.5.9 → 2.6.1 conservó localStorage, datos de usuario y puerto local 59451. |
| Salud IPTV | [50541214268](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214268) | 16 listas, 41.133 entradas, 188 streams únicos de directorio + 4 destacados; 117 aprobados, 14 fallidos y 61 inconclusos. Los cuatro destacados decodificaron cinco segundos. |

Artefactos internos descargados y comprobados:
- Web PWA [17331710010](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214354/artifacts/17331710010): ZIP de 5.148.561 bytes, 39 archivos.
- Preview web [17330619422](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214354/artifacts/17330619422): ZIP de 5.189.977 bytes.
- Android Debug APK [17331590326](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214234/artifacts/17331590326): ZIP de 9.336.247 bytes; APK interno de 9.810.979 bytes. No es release firmada.
- Windows x64 installer [17331357603](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214286/artifacts/17331357603): ZIP de 99.611.808 bytes; EXE de 99.612.926 bytes; Authenticode `NotSigned`.
- Informe IPTV [17331156840](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50541214268/artifacts/17331156840): ZIP de 17.925 bytes con informes de salud y decodificación. El reporte de reproducción confirma 4/4 señales destacadas decodificadas durante cinco segundos.

Los artefactos se descargaron y se verificó la integridad y el contenido de los ZIP. Son artefactos de CI, no una release comercial.

### Pendientes físicos y de configuración

- Instalar la versión Windows en el equipo del titular y probarla allí. La actualización 2.5.9 → 2.6.1 fue una prueba automatizada con fixture creada en CI, no una instalación histórica real en el equipo del titular.
- Instalar en teléfono Android y Android TV/TV Box; probar mando físico, D-pad, Back, audio, subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Android continúa como APK Debug; la distribución requiere keystore de publicación propio y persistente.
- Windows continúa sin firma Authenticode comercial.
- Verificar procedencia y autorización de las fuentes IPTV. Una auditoría puntual no acredita derechos ni disponibilidad universal; no retirar señales por una sola muestra.
- Modo Cine sigue informativo y reservado para el final, hasta contar con proveedor VOD autorizado.
- Mantener Samsung Tizen y LG webOS pausados. No reintroducir cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.

---

## Distribución gratuita sin certificados comerciales — 19 de diciembre de 2026

Se prepara un canal de distribución sin costos recurrentes:
- Windows: instalador x64 sin Authenticode, checksum SHA-256, borrador de GitHub Release para revisión manual y actualizaciones manuales. La app desactiva el auto-updater en esa distribución para no instalar paquetes sin firma comercial.
- Android: el keystore de publicación se puede generar gratis con Java `keytool`; se agregó un script PowerShell para crear una clave persistente local y preparar su Base64 para GitHub Actions. No es un certificado comercial ni requiere suscripción.
- Android deja de exigir un dominio propio/API pública configurada como condición de compilación por etiqueta; el endpoint nativo predeterminado sigue siendo el alias configurado en la app.

Validación de esta tanda: pendiente de GitHub Actions. No se creó ninguna etiqueta ni se publicó una release de usuario. Los builds de rama continúan siendo artefactos internos.

---

## Cierre de validación — huellas seguras para auditorías IPTV — 19 de diciembre de 2026

El commit `51e62301c6eb216ed5fcc7499b9fb10739087ce9` agregó `streamFingerprint` a los informes de salud y decodificación IPTV. Es una huella SHA-256 de origen+ruta; excluye usuario/contraseña, query y fragmento. Los informes pueden comparar un mismo stream entre muestras aunque roten tokens de consulta, sin publicar la URL privada. Se añadieron pruebas para estabilidad frente a tokens rotativos, rutas diferentes, HTTP no admitido y URLs inválidas.

Las cuatro ejecuciones reales terminaron correctamente. Web, Android y Windows ejecutaron **208/208 pruebas (0 fallos)**, TypeScript y ESLint aprobados; también se revisaron jobs, pasos, logs y artefactos.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50505265801](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265801) | 208/208 pruebas, build PWA, verificación de archivos de salida y smoke test de API Express 2.6.1 correctos. |
| Android | [50505265757](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265757) | 208/208 pruebas, build web, sincronización Capacitor y APK Debug correctos. La release firmada se omitió: esta ejecución no fue por tag. |
| Windows x64 | [50505265795](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265795) | 208/208 pruebas, runtime, API local y Electron correctos. Actualización automatizada 2.5.9 → 2.6.1 conservó datos/localStorage y origen local (puerto 56578), pasó segundo inicio y desinstalación NSIS. |
| Salud IPTV | [50505265777](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265777) | 16 listas, 41.119 entradas, 188 streams únicos de directorio + 4 destacados; 114 aprobados, 17 fallidos y 61 inconclusos. Los 4 destacados decodificaron cinco segundos. |

Artefactos internos de validación:
- Web PWA [17315624723](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265801/artifacts/17315624723): 5.146.354 bytes.
- Preview web [17316173372](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265801/artifacts/17316173372): 5.187.770 bytes.
- Android Debug APK [17316667077](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265757/artifacts/17316667077): 9.332.424 bytes; no es una release firmada.
- Windows x64 installer [17316149145](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265795/artifacts/17316149145): ZIP 99.612.770 bytes; EXE 99.613.851 bytes; Authenticode `NotSigned`.
- Informe IPTV [17316946426](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50505265777/artifacts/17316946426): 17.862 bytes. Se descargó y comprobó la integridad del ZIP; las 192 entradas con stream tienen huella hexadecimal SHA-256 válida.

Los ZIP de Web, Android, Windows e IPTV se descargaron y superaron la comprobación de integridad. Estos paquetes de CI son evidencia interna; **no se publican ni se entregan como versión definitiva**. El instalador Windows sigue sin firma Authenticode comercial y Android sigue siendo Debug.

### Pendientes para cerrar producción

- Prueba física en la PC Windows del titular y en Android teléfono + Android TV/TV Box con mando. La actualización 2.5.9 → 2.6.1 de CI usa una fixture, no una instalación física ni un instalador histórico real.
- Firma Authenticode comercial y keystore Android de distribución, propiedad del titular y persistentes entre versiones.
- Procedencia y autorización verificadas de fuentes IPTV. Una auditoría programada no certifica derechos ni cobertura universal; no se retiraron canales por una sola muestra.
- Modo Cine sigue informativo y reservado para el final, hasta contar con proveedor VOD autorizado.
- Arquitectura local sin cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota. Samsung Tizen y LG webOS continúan pausados.

---

## Cierre de validación — control de velocidad dentro del reproductor — 18 de diciembre de 2026

El commit `78370b89ce080efafe66c104c60b091ee4e097e9` corrigió la prueba heredada que exigía que el texto de velocidad estuviera ausente del reproductor. El selector directo de velocidad ya queda validado en los tres targets: **207/207 pruebas (0 fallos)**, TypeScript y ESLint aprobados.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50399247659](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247659) | 207/207 pruebas, build PWA, archivos de salida y smoke test de API versión 2.6.1 correctos. |
| Android | [50399247670](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247670) | 207/207 pruebas, build web, sync Capacitor y APK Debug correctos. |
| Windows x64 | [50399247754](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247754) | 207/207 pruebas, runtime, API local, arranque Electron, actualización 2.5.9 → 2.6.1 con datos conservados en puerto 52995, segundo inicio y desinstalación NSIS correctos. |

Artefactos:
- Web PWA [17271812259](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247659/artifacts/17271812259): 5.146.354 bytes.
- Preview web [17272106668](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247659/artifacts/17272106668): 5.187.770 bytes.
- Android Debug APK [17271827374](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247670/artifacts/17271827374): 9.332.422 bytes; no es una release firmada.
- Windows x64 installer [17271772546](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50399247754/artifacts/17271772546): ZIP 99.612.875 bytes; EXE 99.613.954 bytes; Authenticode `NotSigned`.

Vercel: deployment `dpl_DKwR7mjudcM6MYWfCdeM38pNGbqh` quedó `READY`, asociado al commit `78370b8`; no hubo logs de runtime en la consulta de los últimos 30 minutos.

### Próximo paso: validación física

La compilación automatizada no reemplaza la instalación real. El checklist operativo está en [DEVICE-VALIDATION.md](./DEVICE-VALIDATION.md). Deben probarse el instalador Windows en el equipo del titular, la APK Debug en teléfono y Android TV/TV Box, navegación D-pad/Back, selección de velocidad, audio/subtítulos disponibles, persistencia local, suspensión/reanudación y Wi-Fi inestable. El instalador Windows no tiene firma Authenticode comercial y la APK Android es Debug, por lo que ambos son artefactos de prueba, no paquetes de distribución final.

---

## Validación de velocidad directa en el reproductor — 18 de diciembre de 2026

El commit `0af601bdbec28ee2b8c0a4fe7d6540cb42b61800` añadió un selector de velocidad directamente a los controles del reproductor. Al elegir 0,5×, 0,75×, 1×, 1,25×, 1,5× o 2×, actualiza `video.playbackRate` y persiste la preferencia local.

Las tres validaciones de plataforma llegaron correctamente a TypeScript y ESLint, pero fallaron en la misma prueba heredada que exigía que el texto **Velocidad de reproducción** estuviera ausente del reproductor:
- Web [50398938922](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50398938922)
- Android [50398938943](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50398938943)
- Windows [50398938869](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50398938869)

Cada ejecución registró 207 pruebas: 206 correctas y 1 fallida. No se generaron artefactos de plataforma. La causa es la expectativa obsoleta en `tests/channelFiltersAndPlayback.test.ts`; la corrección actualiza esa prueba para exigir que la velocidad exista tanto en el reproductor como en Ajustes. Este cambio de prueba/documentación no dispara la auditoría IPTV; se esperan las tres validaciones de plataforma.

---

## Cierre de validación — Audio automático visible y estado de plataforma — 18 de diciembre de 2026

El commit `7dc6df8bd6fe74b65111544a1bf5e3f83dc5801a` mantuvo seleccionada visualmente la opción **Audio automático** al usar la pista original/predeterminada, aunque el reproductor conserve el índice real de la pista. Se añadió una prueba de regresión.

Las tres plataformas finalizaron correctamente: **206/206 pruebas (0 fallos)**, TypeScript y ESLint aprobados:

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50397623580](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623580) | 206/206 pruebas, build PWA, archivos de salida y smoke test de API versión 2.6.1 correctos. |
| Android | [50397623888](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623888) | 206/206 pruebas, build web, sync Capacitor y APK Debug correctos. |
| Windows x64 | [50397623493](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623493) | 206/206 pruebas, runtime, API local, arranque Electron, actualización 2.5.9 → 2.6.1 con datos conservados en puerto 50271, segundo inicio y desinstalación NSIS correctos. |

Artefactos:
- Web PWA [17271093159](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623580/artifacts/17271093159): 5.146.231 bytes.
- Preview web [17271586863](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623580/artifacts/17271586863): 5.187.647 bytes.
- Android Debug APK [17271436009](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623888/artifacts/17271436009): 9.332.299 bytes; no es una release firmada.
- Windows x64 installer [17271317528](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50397623493/artifacts/17271317528): ZIP 99.611.503 bytes; EXE 99.612.609 bytes; Authenticode `NotSigned`.

Vercel: deployment `dpl_BpXbdw9Rf25ykGwiBDqhiGCEMzRV` quedó `READY`, asociado al commit `7dc6df8`; no hubo logs de runtime en la consulta de los últimos 30 minutos.

### Próxima mejora incluida en este lote

El reproductor ya aplica la velocidad persistida, pero para cambiarla había que salir del reproductor y entrar en Ajustes. Este lote agrega un selector directo de velocidad en los controles de reproducción (0,5×, 0,75×, 1×, 1,25×, 1,5× y 2×), actualiza `video.playbackRate` al instante y guarda la preferencia local. Validación de este cambio: pendiente de las tres plataformas.

### Pendientes físicos y de distribución

- Instalar y probar Windows en el equipo del titular; la actualización 2.5.9 → 2.6.1 fue automatizada en runner con una fixture, no desde una release histórica real.
- Probar Android teléfono y Android TV/TV Box con mando: D-pad, Back, foco, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Windows sigue sin firma Authenticode comercial; Android produjo solo APK Debug, no release firmada.
- Verificar autorización/procedencia de fuentes IPTV antes de incorporarlas o redistribuirlas.
- No reintroducir cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota. Samsung Tizen y LG webOS siguen pausados; Modo Cine permanece para el final y sin proveedor configurado.

---

## Cierre de validación — selector automático de audio y auditoría IPTV — 18 de diciembre de 2026

El commit `40da3d5ca63cfbfb8204b6b10adb63f5947cc6c5` corrigió el fixture de whitespace de las pruebas de saneamiento IPTV. Las tres plataformas finalizaron correctamente: **205/205 pruebas (0 fallos)**, TypeScript y ESLint aprobados.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50396119341](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119341) | 205/205 pruebas, build PWA, archivos de salida y smoke test de API versión 2.6.1 correctos. |
| Android | [50396119405](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119405) | 205/205 pruebas, build web, sync Capacitor y APK Debug correctos. |
| Windows x64 | [50396119551](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119551) | 205/205 pruebas, runtime, API local, arranque Electron, actualización automatizada 2.5.9 → 2.6.1 con datos conservados en puerto 62914, segundo inicio y desinstalación NSIS correctos. |

Artefactos:
- Web PWA [17271091269](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119341/artifacts/17271091269): 5.146.179 bytes.
- Preview web [17270671506](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119341/artifacts/17270671506): 5.187.595 bytes.
- Android Debug APK [17269684516](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119405/artifacts/17269684516): 9.332.240 bytes; no es una release firmada.
- Windows x64 installer [17270804246](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396119551/artifacts/17270804246): ZIP 99.611.202 bytes; EXE 99.612.279 bytes; Authenticode `NotSigned`.

Auditoría IPTV programada [50396316800](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396316800) correcta: 16 listas, 41.177 entradas, 188 URLs únicas de directorio + 4 destacadas, 116 aprobadas, 19 fallidas y 57 inconclusas; las cuatro destacadas decodificaron cinco segundos (4/4). Artefacto [17271370961](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50396316800/artifacts/17271370961). Se verificó que los campos de metadatos están saneados. Dieciséis `tvg-id` aparecieron fallidos en las tres muestras recientes; como las muestras se ejecutaron con pocos minutos de diferencia y algunas fuentes son geobloqueadas o no tienen ID, no se retiraron automáticamente. Requieren una comprobación posterior antes de supresión.

Vercel: deployment `dpl_GR4AWCqaevnsHy2Djbs56UV6ErsB` quedó `READY`, asociado al commit `40da3d5`; no hubo logs de runtime en la consulta de los últimos 30 minutos. La prueba HTTP directa de las rutas API no se pudo completar desde esta sesión.

### Siguiente mejora incluida en este lote

El reproductor ya restauraba la pista predeterminada al elegir **Audio automático** y guardaba `Original`, pero el selector volvía a mostrar el nombre de la pista concreta. Este lote conserva un estado de interfaz separado para que la opción automática siga seleccionada mientras se reproduce la pista predeterminada; la preferencia persistida y la selección manual continúan independientes. Validación de este cambio: pendiente de las tres plataformas.

### Pendientes físicos y de distribución

- Instalar y probar Windows en el equipo del titular; la actualización 2.5.9 → 2.6.1 fue automatizada en runner con una fixture, no desde una release histórica real.
- Probar Android teléfono y Android TV/TV Box con mando: D-pad, Back, foco, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Windows sigue sin firma Authenticode comercial; Android produjo solo APK Debug, no release firmada.
- Verificar autorización/procedencia de fuentes IPTV antes de incorporarlas o redistribuirlas.
- No reintroducir cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota. Samsung Tizen y LG webOS siguen pausados; Modo Cine permanece para el final y sin proveedor configurado.

---

## Cierre de validación — audio original y trazabilidad IPTV — 18 de diciembre de 2026

El commit `4fccff56e169f46b1c14a430376515fd17d42b86` corrigió la acción **Audio automático** del reproductor: vuelve a la pista predeterminada/original del stream y persiste `Original`, sin reactivar el idioma preferido anterior. Añadió dos pruebas para restauración automática, selección manual y manejo seguro de índices.

Las tres ejecuciones terminaron con éxito y se revisaron jobs, pasos, logs y artefactos. Cada plataforma ejecutó **203/203 pruebas (0 fallos)**:

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50393281570](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281570) | TypeScript, ESLint, 203/203 pruebas, build PWA, verificación de salida y smoke test de API correctos. |
| Android | [50393281544](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281544) | TypeScript, ESLint, 203/203 pruebas, build web, sync Capacitor y APK Debug correctos. Release firmada omitida por no ser tag y no tener keystore configurado. |
| Windows x64 | [50393281557](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281557) | TypeScript, ESLint, 203/203 pruebas, runtime, API local, arranque Electron, actualización automatizada 2.5.9 → 2.6.1 con datos/localStorage y puerto 49901 conservados, segundo inicio y desinstalación NSIS correctos. |

Artefactos:
- Web PWA: [17270041426](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281570/artifacts/17270041426), 5.146.179 bytes.
- Preview web: [17269269113](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281570/artifacts/17269269113), 5.187.595 bytes.
- Android Debug APK: [17268288429](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281544/artifacts/17268288429), 9.332.242 bytes; no es una release firmada.
- Windows x64 installer: [17270351271](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50393281557/artifacts/17270351271), ZIP de 99.611.286 bytes; EXE de 99.612.388 bytes; Authenticode `NotSigned`.

Vercel: deployment `dpl_2KnVq4AEg6vNFdqqHSHCBa76DK6M` quedó `READY`, target `production`, asociado al mismo SHA y alias `https://miltvplus-preview.vercel.app`. No hubo logs de runtime en la consulta de los últimos 30 minutos.

### Próxima corrección incluida en este lote: trazabilidad segura del informe IPTV

El informe de salud ya identificaba el nombre del canal, pero no conservaba `tvg-id`, `tvg-name` ni grupo. Además, las etiquetas M3U son datos externos y podían incluir controles o URLs. Este lote sanea las etiquetas (caracteres de control, URLs incrustadas y límite de 120 caracteres) y agrega esos metadatos públicos al resultado, manteniendo rutas, credenciales, query y fragmentos de streams redactados. La auditoría IPTV terminó correctamente en [50395054717](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395054717): 16 listas, 41.177 entradas, 188 URLs únicas de directorio + 4 destacadas, 114 aprobadas, 19 fallidas y 59 inconclusas; las cuatro destacadas decodificaron cinco segundos (4/4). El artefacto [17269139533](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395054717/artifacts/17269139533) conserva `tvgId`, `tvgName` y grupo; se verificó que sus etiquetas no contienen controles ni rutas de URL sin redactar.

Las validaciones Web [50395054604](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395054604), Android [50395054573](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395054573) y Windows [50395054697](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395054697) fallaron en ESLint por `no-control-regex` en la limpieza de caracteres de control; TypeScript y la validación del catálogo IPTV habían pasado, pero pruebas, builds y artefactos de plataforma quedaron omitidos. La corrección del commit `b3e565ecda36715dc759d8de6883537b9be1d793` eliminó el error de ESLint y pasó TypeScript y lint, pero las tres plataformas fallaron en la misma prueba de fallback: un fixture conservaba los caracteres literales `\\n\\t` en vez de espacios en blanco reales. Runs: Web [50395620365](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395620365), Android [50395620372](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395620372) y Windows [50395620211](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395620211). Cada ejecución informó 205 pruebas y un fallo; los builds y artefactos de plataforma quedaron omitidos.

La auditoría IPTV del mismo head terminó correctamente en [50395620208](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395620208), con artifact [17270523278](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50395620208/artifacts/17270523278): 16 listas, 41.177 entradas, 188 streams únicos + 4 destacadas, 117 aprobadas, 19 fallidas y 56 inconclusas; 4/4 señales destacadas decodificadas por cinco segundos. No se retiraron fuentes por una sola muestra.

Esta tanda corrige el fixture compartiendo un único valor de whitespace real para probar tanto el resultado vacío como el fallback. Al cambiar solo la prueba y la documentación, no se espera una nueva auditoría IPTV; sí las tres validaciones de plataforma.

### Última muestra IPTV disponible (no es el head actual)

El artefacto [17256842025](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50364258197/artifacts/17256842025), generado por una muestra programada sobre el commit `cb637cd`, consultó 16 listas, parseó 41.177 entradas y sondeó 188 URLs únicas de directorio más 4 destacadas: 117 aprobadas, 17 fallidas y 58 inconclusas. Las cuatro destacadas decodificaron cinco segundos (4/4). Las 17 fallidas fueron 6 TV Telugu, 7 News, Bravo TV, Canal 2 de Ushuaia, Canal 4 Jujuy, Canal 5 TV Chepes, Canal 6 Viento Recio, Canal 9 Litoral, Canal 10 Cordoba, Celta TV, Radio Yguazu TV, Sion TV, Telecinco, TIV Television, ATV Andorra, ATV Web Andorra y El Trece. No se eliminó ninguna fuente por una sola muestra; repetir sobre el head actual antes de retirarla.

### Pendientes físicos y de distribución

- Instalar y probar Windows en la PC del titular; la actualización 2.5.9 → 2.6.1 fue automatizada en runner con una fixture, no desde una release histórica real.
- Probar Android teléfono y Android TV/TV Box con mando: D-pad, Back, foco, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Windows sigue sin firma Authenticode comercial; Android produjo solo APK Debug, no release firmada.
- Verificar autorización/procedencia de fuentes IPTV antes de incorporarlas o redistribuirlas.
- No reintroducir cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota. Samsung Tizen y LG webOS siguen pausados; Modo Cine permanece para el final y sin proveedor configurado.

---

## Cierre de tanda EPG y corrección de formato horario — 18 de diciembre de 2026

El commit `40cf3dcfba51fb8fad208a85ee18eac3aa10d60f` añadió progreso, horarios y descripción del programa actual en tarjetas EPG, además de refresco periódico de la guía. Las tres ejecuciones terminaron; las tres fallaron en la misma prueba nueva de formato horario:

| Workflow | Run | Resultado |
|---|---:|---|
| Web/PWA | [50373802551](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50373802551) | Falló únicamente `formatEpgTime`: Node mostró `06:05 p. m.` y la prueba esperaba formato de 24 horas. TypeScript, ESLint y validación IPTV pasaron. Sin artefactos. |
| Android | [50373802693](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50373802693) | Mismo fallo de prueba; TypeScript, ESLint y validación IPTV pasaron. Sin APK de artefacto. |
| Windows x64 | [50373802665](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50373802665) | Mismo fallo de prueba; TypeScript, ESLint y validación IPTV pasaron. Release firmado omitido; sin artefactos. |

Causa: `Intl.DateTimeFormat('es-AR')` puede usar ciclo de 12 horas en Node aunque la interfaz requiera reloj de 24 horas. Corrección: establecer explícitamente `hourCycle: 'h23'` y estabilizar la referencia de canal usada por el efecto EPG para evitar consultas repetidas cuando solo cambia la identidad del objeto.

### Estado de producción y distribución comprobado

- Vercel: deployment `dpl_4uEFcwgask5bHcyyFh59a1vqfdhs`, estado READY, producción desde commit `28349b2`.
- `/api/app/version`: HTTP 200, versión 2.6.1; TMDB configurado; proveedor de reproducción Cine no configurado.
- `/api/tmdb/status`: HTTP 200 y `configured: true`.
- Sin logs de runtime en los 30 minutos consultados.
- GitHub no tiene releases publicadas. El actualizador de Windows no puede entregar una versión nueva hasta publicar una release firmada; Android todavía no tiene APK/AAB de distribución firmado.
- Supabase permanece ACTIVE_HEALTHY, pero la arquitectura actual no tiene tablas de aplicación ni usuarios Auth; no reintroducir cuentas, perfiles ni push sin una nueva decisión explícita.

La próxima tanda debe validar el arreglo horario en las tres plataformas antes de cualquier commit posterior.

---

## Cierre de validación de builds y próxima función EPG — 18 de diciembre de 2026

El commit documental `1948e0585831215be4ae0d8e51ac204c73236875` cerró el registro de la tanda anterior. Sus tres ejecuciones de plataforma terminaron correctamente; no se ejecutó auditoría IPTV porque el commit solo modificó documentación y no coincidió con los filtros de rutas de ese workflow.

| Workflow | Run | Resultado |
|---|---:|---|
| Web/PWA | [50365666304](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50365666304) | Éxito; 195/195 pruebas, TypeScript, ESLint, build, smoke test API y artefactos. |
| Android | [50365666043](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50365666043) | Éxito; 195/195 pruebas, APK Debug compilada. |
| Windows x64 | [50365666114](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50365666114) | Éxito; 195/195 pruebas, instalador 2.6.1, API local, Electron y actualización 2.5.9 → 2.6.1 con datos conservados. |

Artefactos: PWA 5.144.079 bytes; preview web 5.185.495 bytes; APK Debug 9.330.046 bytes; instalador Windows EXE 99.609.595 bytes. Los artefactos ZIP se verificaron íntegros. La firma Authenticode sigue en `NotSigned` por falta de certificado comercial; la publicación release firmada quedó omitida. La actualización de Windows es una prueba automatizada, no sustituye la instalación física en el equipo del titular.

### Siguiente implementación: guía EPG en tarjetas de TV

El parser y el endpoint `/api/epg` ya conservan y sirven XMLTV, pero la interfaz todavía no consume esa información. La siguiente tanda incorpora consulta con caché, interpretación de horarios XMLTV y presentación de programa actual/próximo en las tarjetas de canales que incluyan `epgUrl` y `tvgId`. No se inventan horarios: si la lista no declara una guía compatible, la tarjeta no muestra programación.

Validación de la interfaz EPG: pendiente de las ejecuciones del commit siguiente.


## Corrección de regresión XMLTV y cierre de CI — 18 de diciembre de 2026

El commit `410905b7b431690780f725ba227f67c3918bb43c` incorporó la conservación de direcciones XMLTV en listas M3U y el endpoint de proxy `/api/epg`. La primera tanda de validación para ese commit terminó con tres compilaciones fallidas por dos pruebas nuevas mal construidas en `tests/m3uParser.test.ts`: los fixtures usaban `.join('\\\\n')`, es decir, el texto literal `\\n` en vez de saltos de línea reales. El parser recibía una sola línea y devolvía cero canales. No hubo evidencia de un fallo de compilación TypeScript o ESLint.

### Ejecuciones revisadas del commit 410905b

| Workflow | Run | Resultado |
|---|---:|---|
| Web/PWA | [50363561072](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50363561072) | Falló en las pruebas automatizadas: 192 correctas y 2 fallidas (fixtures XMLTV). |
| Android | [50363561151](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50363561151) | Falló en las mismas 2 pruebas XMLTV. |
| Windows x64 | [50363561198](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50363561198) | Falló en las mismas 2 pruebas XMLTV. |
| Auditoría IPTV | [50363561142](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50363561142) | Éxito; se revisó el artefacto de salud y el informe de decodificación. |

La auditoría IPTV comprobó 192 streams: 115 aprobados, 20 fallidos y 57 inconclusos. Las cuatro señales destacadas superaron la comprobación de manifiesto y primer segmento. FFmpeg decodificó cinco segundos de las cuatro señales destacadas (4/4). Estos resultados son una muestra programada, no una garantía universal de disponibilidad.

### Corrección incluida en el lote siguiente

- Corregir los dos fixtures para que usen saltos de línea reales.
- Rechazar credenciales embebidas en URLs XMLTV HTTPS.
- Añadir una prueba de regresión para URLs de guía con usuario/contraseña.
### Validación final del commit `cb637cd3a6098c614df4a60648660b68d07ccbbe`

Las cuatro ejecuciones terminaron correctamente:

| Workflow | Run | Resultado |
|---|---:|---|
| Web/PWA | [50364258335](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50364258335) | Éxito: TypeScript, ESLint, pruebas, build y artefactos PWA. |
| Android | [50364258215](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50364258215) | Éxito: TypeScript, ESLint, pruebas y APK Debug. |
| Windows x64 | [50364258221](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50364258221) | Éxito: TypeScript, ESLint, pruebas, instalador 2.6.1, API local, arranque Electron y actualización 2.5.9 → 2.6.1 conservando datos. |
| Auditoría IPTV | [50364258197](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50364258197) | Éxito: muestra de 192 streams y decodificación FFmpeg de las cuatro señales destacadas. |

Artefactos no expirados:
- Web PWA: 5.144.079 bytes; preview: 5.185.495 bytes.
- Android Debug APK: 9.330.046 bytes; no es una release firmada.
- Windows x64 installer: 99.608.232 bytes de artefacto; el EXE pesa 99.609.701 bytes y continúa `NotSigned` por falta de certificado Authenticode comercial.
- Informe IPTV: 7.120 bytes.

La actualización automatizada de Windows conservó los datos del perfil de prueba y dejó el origen local estable en el puerto 55737. No sustituye una instalación física en la computadora del titular.

La auditoría IPTV de esta ejecución comprobó 192 streams: 117 aprobados, 17 fallidos y 58 inconclusos. FFmpeg decodificó cinco segundos de las cuatro señales destacadas (4/4). El resultado es una muestra programada, no una garantía universal de disponibilidad. El informe todavía no identifica el nombre ni el `tvg-id` de cada resultado; no eliminar canales a partir de un informe sin esa identidad.

### Alcance EPG de esta tanda

- El parser conserva URLs XMLTV HTTPS declaradas por `x-tvg-url`, `url-tvg` o `tvg-url`, junto con `tvg-id`.
- Rechaza URL EPG con usuario/contraseña incrustados.
- `/api/epg` aplica HTTPS, protección SSRF, límite de 3,5 MB, timeout y caché.
- La lista argentina integrada no declara una URL EPG. No se ha incorporado una fuente de programación de terceros ni una guía ficticia.
- La interfaz y el servicio de consulta EPG siguen pendientes de la siguiente tanda.

Las cuatro ejecuciones terminaron antes de preparar el siguiente lote.

## Historial de reproducción basado en inicio real — cierre de lote (18 de diciembre de 2026)

El lote de código quedó validado en el commit `4e31c7e9c5e20f715a70ad0e956220f647dbb2f7`. La implementación separa selección de canal y reproducción confirmada:

- La selección solo cambia el canal activo; no agrega historial.
- HLS/TV y Cine informan al historial únicamente desde el evento nativo `playing`.
- Radio informa únicamente desde el evento nativo `playing`; el resultado de `audio.play()` ya no se toma como prueba de que el audio comenzó.
- Los eventos repetidos del mismo canal/URL se deduplican por sesión.
- Cine y Radio ya no alteran el canal activo de TV al iniciar reproducción.
- La Zona Privada (+18) permanece excluida del historial compartido.
- El texto de ayuda de Privacidad ahora explica que se registra el inicio, no la duración ni la finalización del contenido.

Se añadieron cinco pruebas en `tests/playbackSession.test.ts` para identidad de sesión, deduplicación, cambios de canal/URL, conexión de eventos de reproducción real y estado de reproducción basado en eventos multimedia.

### Historial de validación y correcciones

Se respetó la regla de no publicar otra tanda mientras alguna ejecución del lote anterior seguía activa:

1. Commit `21f614675c0e6a7567f92b670bb272818516b525`: las tres plataformas fallaron TypeScript por una llave mal formada en el callback de salida de Zona Privada. Se revisaron los tres logs; el error era el mismo en `src/App.tsx`.
2. Commit `7471b8c7ea2dd74c7cb84cc54de91a6fedc3d7b4`: corrigió la sintaxis. Las tres plataformas llegaron a ESLint y fallaron por la regla `no-regex-spaces` en el patrón de una prueba nueva.
3. Commit `4e31c7e9c5e20f715a70ad0e956220f647dbb2f7`: corrigió el patrón de prueba. Las tres ejecuciones terminaron correctamente, sin fallos ni reintentos.

### Resultado final del lote

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Android | [50359965780](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50359965780) | Éxito: TypeScript, ESLint, pruebas automatizadas, build web y APK Debug. La release firmada fue omitida porque no hay keystore configurado. |
| Web/PWA | [50359965723](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50359965723) | Éxito: TypeScript, ESLint, pruebas automatizadas, build PWA, verificación de salida y smoke test Express API. |
| Windows x64 | [50359965751](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50359965751) | Éxito: TypeScript, ESLint, pruebas, Electron, instaladores 2.5.9 y 2.6.1, API local, arranque Electron y actualización entre versiones. |

Artefactos no expirados:
- Android `MILTVPLUS-debug.apk`: 9.329.949 bytes; Debug, no release firmada.
- Web `MILTVPLUS-web-PWA`: 5.143.890 bytes.
- Web `MILTVPLUS-web-preview`: 5.184.895 bytes.
- Windows `MILTVPLUS-Windows-x64-Installer`: 99.610.666 bytes; el instalador `MILTVPLUS-Setup-2.6.1-x64.exe` quedó sin firma Authenticode comercial (`NotSigned`).

La prueba Windows actualizó el perfil de prueba 2.5.9 → 2.6.1, conservó datos de usuario/localStorage y confirmó el origen local estable en el puerto 61388. También validó la API, HTML, JavaScript principal y arranque de Electron. Es una prueba automatizada con perfil aislado, no sustituye la instalación física en la PC del titular.

El historial de TV/Cine/Radio ahora significa que el reproductor emitió el evento de inicio. No mide tiempo de visionado ni certifica disponibilidad posterior de la señal. El almacenamiento continúa local; no se agregaron cuentas ni sincronización remota.

El workflow IPTV no se disparó en este lote porque no se modificaron fuentes, parser ni scripts de auditoría IPTV.

---

## Cierre de lote de conectividad real — commit 41f2d5e (18 de diciembre de 2026)

El commit `41f2d5e55a3cd1b3abdcc733caa903ae846333ff` añade `checkBackendHealth` y sustituye la comprobación engañosa basada solo en `navigator.onLine` durante el arranque. MILTVPLUS consulta `/api/app/version`, valida que la respuesta incluya una versión y muestra la configuración real de TMDB y del proveedor Cine. Si la API no responde o devuelve un error, la aplicación continúa en modo local y muestra una advertencia. Se añadieron pruebas de éxito, HTTP 503, respuesta malformada, fallo de red y timeout.

### Validación CI y artefactos

Las tres ejecuciones naturales de plataforma finalizaron correctamente (3/3). Se revisaron todos los jobs y pasos; no hubo pasos fallidos, reintentos ni cancelaciones. El workflow IPTV dedicado no se disparó porque este commit no modificó fuentes, parser ni scripts de auditoría IPTV; no se cuenta como una ejecución esperada de este lote.

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Android | [50353573177](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50353573177) | Éxito; catálogo/parser IPTV, TypeScript, ESLint, pruebas automatizadas, build web, sincronización Capacitor y APK Debug. Release firmada omitida porque no era una etiqueta y no hay keystore de distribución configurado. |
| Web/PWA | [50353573331](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50353573331) | Éxito; TypeScript, ESLint, pruebas automatizadas, build PWA/Vercel, verificación de salida, smoke test Express API y dos artefactos web. |
| Windows x64 | [50353573515](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50353573515) | Éxito; TypeScript, ESLint, pruebas, Electron, API local, instalador anterior 2.5.9, instalador actual 2.6.1 y smoke test. La actualización 2.5.9 → 2.6.1 conservó la marca real de localStorage, los datos de usuario y el puerto local 55173; el segundo inicio también recuperó los datos. Se completó la desinstalación NSIS. Es una prueba de CI con fixture, no una instalación física en la PC del titular. |

Artefactos no expirados:
- Android `MILTVPLUS-debug.apk`: 9.329.549 bytes; es Debug, no release firmada.
- Web `MILTVPLUS-web-preview`: 5.184.286 bytes.
- Web `MILTVPLUS-web-PWA`: 5.143.291 bytes.
- Windows `MILTVPLUS-Windows-x64-Installer`: 99.607.176 bytes; instalador CI sin firma Authenticode comercial.

### Pruebas reales del backend público

El despliegue Vercel asociado al commit quedó `READY`, destino `production`, y el alias público respondió correctamente:

- `GET /api/app/version`: HTTP 200, versión 2.6.1, TMDB configurado y proveedor Cine no configurado.
- `GET /api/tmdb/status`: HTTP 200, configurado.
- `GET /api/tmdb/catalog?category=Todo&page=1`: HTTP 200, 20 elementos de catálogo.
- Las cuatro señales destacadas (DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros) respondieron HTTP 200 en la comprobación IPTV; las cuatro tuvieron manifiesto HTTP 200 y primer segmento accesible. La auditoría programada anterior también decodificó cinco segundos con FFmpeg en las cuatro (4/4).
- `GET /api/cine/playback/movie/550`: HTTP 200, `available=false`, `configured=false`. El catálogo TMDB funciona; la reproducción de películas/series no está habilitada.

### Auditoría Supabase y límites de producción

Inspección directa del proyecto Supabase `hmqaysxtnrtxcgqrbywo`:
- 17 migraciones registradas.
- Esquema `public`: 0 tablas, 0 políticas RLS y 0 triggers.
- `auth.users`: 0 usuarios.
- Una rutina pública residual: `rls_auto_enable`.
- La Edge Function `send-push` está desplegada, pero responde HTTP 410 y no envía notificaciones.
- El último conjunto de migraciones elimina tablas de cuentas/perfiles/dispositivos/notificaciones, borra usuarios Auth y elimina hooks/RPC de cuentas. La aplicación no incluye el SDK Supabase como dependencia; la persistencia admitida sigue siendo local.
- Vercel conserva variables antiguas de Supabase/Auth/Push. No se modificaron en este lote para no borrar credenciales ni alterar entornos sin una revisión específica.

### Pendientes que siguen abiertos

- Instalar MILTVPLUS físicamente en Windows y comprobar actualización desde una instalación real anterior en la PC del titular; el instalador CI sigue sin firma Authenticode.
- Probar Android TV/TV Box físico con mando, reproducción HLS, audio, subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable. El APK disponible es Debug; falta keystore de distribución.
- IPTV: la auditoría exhaustiva previa registró 755 fallidos y 2.177 inconclusos entre 10.079 streams de directorio; 4/4 señales destacadas decodificaron. Un resultado HTTP/manifest no acredita derechos de distribución. Verificar autorización y revalidar fuentes antes de promocionarlas.
- Deportes: el directorio de categoría devuelve 548 entradas M3U en la consulta actual, pero eso no demuestra licencias ni reproducción en dispositivos; no presentar esas señales como proveedor deportivo autorizado.
- EPG: no hay proveedor de programación configurado.
- Modo Cine: mantener catálogo informativo hasta disponer de proveedor de reproducción autorizado; dejarlo para el final.
- Revisar y retirar, tras confirmar su alcance, las variables antiguas de Supabase/Auth/Push en Vercel. La función `send-push` continúa inactiva (410).
- Samsung Tizen y LG webOS siguen pausados.

No declarar MILTVPLUS terminada por compilar. Las validaciones físicas, la firma de distribución y los proveedores con derechos siguen siendo criterios pendientes.

---

## Cierre de lote de rendimiento 548bffa (18/12/2026)

Las tres ejecuciones finalizaron correctamente (3/3): Web [50348849870](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50348849870) 16/16, Android [50348849731](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50348849731) 28/28 y Windows [50348849864](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50348849864) 20/20. Windows volvió a validar la actualización 2.5.9 → 2.6.1, conservación de localStorage y puerto local `57750`; el instalador de validación es de 99.608.656 bytes y Authenticode `NotSigned`.

La pantalla de inicio ahora oculta el blur ambiental cuando el dispositivo usa modo `lite` o tiene los efectos desactivados. Se añade una prueba que garantiza esa reducción de GPU. El equipo de referencia (Pentium B980 de 2 núcleos y 8 GB RAM) debe seleccionar modo `lite`; el siguiente lote extrae esa regla a una función pura y la cubre con pruebas para el perfil de dos núcleos, TV Box sin memoria reportada y ahorro de datos.

---

## Cierre de lote de revalidación IPTV — commit 9054d61 (18 de diciembre de 2026)

Las cuatro ejecuciones terminaron correctamente (4/4):

- Web/PWA [50346946568](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50346946568): 16/16 pasos correctos.
- Android [50346946653](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50346946653): 28/28 pasos correctos; APK Debug generado.
- Windows [50346946959](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50346946959): 20/20 pasos correctos; instalador 2.6.1 de 99.610.361 bytes, Authenticode `NotSigned`; API local, HTML/JS, Electron, instalación NSIS y actualización 2.5.9 → 2.6.1 correctas; localStorage y puerto `52011` conservados.
- IPTV [50346947327](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50346947327): 12/12 pasos correctos; muestra programada de 16 listas, 41.177 entradas, 188 streams únicos + 4 destacadas, 114 aprobados, 18 fallidos y 60 inconclusos. Argentina: 62 (19/15/28). FFmpeg decodificó las cuatro señales destacadas (4/4).

La revalidación de esta muestra encontró Antena TV y 9 Plus News accesibles; ATV Andorra y ATV Web Andorra respondieron HTTP 403 y se clasifican como inconclusos, no como caídos. Se mantienen las revalidaciones dirigidas porque los resultados varían entre muestra y auditoría completa.

### Optimización de dispositivos modestos

El perfil de rendimiento ya clasifica equipos con dos núcleos como `lite`; el equipo Windows de referencia usa un Pentium B980 de dos núcleos. El siguiente cambio elimina el blur ambiental de la pantalla de inicio en modo `lite` y cuando los efectos están desactivados, evitando trabajo gráfico innecesario durante el arranque. Se añade una prueba de regresión de CSS.

### Pendientes físicos y de publicación

- Repetir instalación y actualización de Windows en el PC físico del titular.
- Probar navegación D-pad y reproducción HLS en Android TV/TV Box físico.
- Firmar Windows con certificado Authenticode y Android con keystore propio para releases.
- No implementar login, MFA, push ni sincronización; el uso sigue sin registro obligatorio y con datos locales.
- Modo Cine/EPG sin proveedor autorizado; Samsung Tizen y LG webOS pausados.

---

## Cierre de auditoría exhaustiva y CI 2.6.1 — commit 58464a9 (18 de diciembre de 2026)

Las cuatro ejecuciones del lote terminaron correctamente (4/4), sin workflows activos antes de preparar la siguiente tanda:

- Windows [50341606392](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50341606392): 20/20 pasos correctos. Instalador `MILTVPLUS-Setup-2.6.1-x64.exe` generado (99.610.357 bytes; SHA-256 `752c5d12182489c5e6be37e5fca37e28efd2c24b06a783c79bc558ef42d8a3bc`), Authenticode `NotSigned`. API local empaquetada, HTML, JavaScript, arranque Electron, instalación/desinstalación NSIS y actualización 2.5.9 → 2.6.1 correctos; conservó localStorage y el puerto local `62224`. Artefacto ZIP `MILTVPLUS-Windows-x64-Installer` de 99.608.941 bytes.
- Android [50341606403](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50341606403): 28/28 pasos correctos; APK Debug generado, artefacto `MILTVPLUS-debug.apk` de 9.328.979 bytes.
- Web/PWA [50341606453](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50341606453): 16/16 pasos correctos; artefactos Web PWA y preview generados.
- IPTV exhaustivo [50341606743](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50341606743): 12/12 pasos correctos; informe `MILTVPLUS-iptv-health-report` de 238.200 bytes, SHA-256 `3135d06a2115dc847d60b1a7ee5e916365098fc9c50557f657628601d4d660ee`.

### Auditoría exhaustiva 50341606743

- 274 listas; 50.392 entradas de directorio parseadas.
- 10.079 streams únicos de directorio + 4 señales destacadas: 10.083 comprobaciones.
- 7.151 aprobados, 755 fallidos y 2.177 inconclusos; 66 directorios vacíos y 205 deduplicados.
- 182 países/territorios con resultados.
- Argentina: 154 comprobaciones, 103 aprobadas, 14 fallidas y 37 inconclusas.
- Por fuente: Todos los canales mundiales 8.703 (6.509/555/1.639); Free-TV 1.075 (527/155/393); Teleonline 301 (111/45/145); señales destacadas 4 (4/0/0).
- FFmpeg decodificó cinco segundos de cada señal destacada: 4/4 (DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros).

Comparada con la auditoría exhaustiva anterior [50330468088](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50330468088), la nueva muestra tiene 13 aprobados menos, 4 fallidos más y 9 inconclusos más. Argentina conserva 14 fallidos, pero pasa de 30 a 37 inconclusos; no debe interpretarse una variación de red como una caída permanente de canales.

### Revalidaciones dirigidas

- `ATV Andorra`, `ATV Web Andorra` y `Antena TV` devolvieron HTTP 404 en las dos auditorías exhaustivas consecutivas; permanecen en el matcher de revalidación. No se elimina el canal ni una URL sin identificar y confirmar la dirección exacta y sus alternativas.
- `9 Plus News` falló en una muestra programada, pero pasó en ambas auditorías exhaustivas consecutivas. Se quita del matcher prioritario para evitar perseguir un falso positivo transitorio.
- No se decodificó FFmpeg en los 10.079 streams del directorio; la decodificación de cinco segundos sigue limitada a las cuatro señales destacadas.

### Estado de producto

- Windows x64 está validado por CI, incluida actualización entre versiones y persistencia; falta repetir instalación/actualización en el PC físico del titular.
- Android Debug y Web/PWA compilan; faltan pruebas físicas Android/Android TV/TV Box.
- Windows sigue sin firma Authenticode; Android release requiere dominio HTTPS propio y secretos de firma.
- No reintroducir cuentas, login, MFA/TOTP, push ni sincronización. El acceso sigue sin registro obligatorio y la persistencia es local.
- Modo Cine y EPG siguen sin proveedor autorizado; Samsung Tizen y LG webOS siguen pausados.

### Próximo lote

Revisar las tres señales con 404 repetido, manteniendo el criterio de no borrar por nombre ni perder alternativas. Actualizar el matcher para seguir revalidando ATV Andorra y ATV Web Andorra, retirar 9 Plus News del seguimiento prioritario y corregir la documentación de actualización Windows a 2.6.1.

---

## Cierre de tanda Windows 2.6.1 — commit ba0671d (18 de diciembre de 2026)

Las tres ejecuciones del lote terminaron correctamente (3/3); no quedó ninguna ejecución activa antes de preparar el siguiente lote:

- Web/PWA [50339607638](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50339607638): 16/16 pasos correctos. Artefactos `MILTVPLUS-web-PWA` (5.142.864 bytes) y `MILTVPLUS-web-preview` (5.183.859 bytes).
- Android [50339607581](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50339607581): 28/28 pasos correctos; APK Debug generado. Artefacto `MILTVPLUS-debug.apk` (9.328.979 bytes comprimido; APK interno de 9.804.129 bytes), SHA-256 del APK `d491bbcf94cbbf3af553f9dff311e1b6ebb838584b89f625b7cc79e5f8008185`.
- Windows [50339607548](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50339607548): 20/20 pasos correctos; compilación Electron y validación de instalador completadas. `MILTVPLUS-Setup-2.6.1-x64.exe` generado (99.610.361 bytes; SHA-256 `6e011723d858630cfa5f90951dcde1b4fe99277f09cecb124689789e90c87397`). Authenticode: `NotSigned`. El artefacto de GitHub `MILTVPLUS-Windows-x64-Installer` pesa 99.608.927 bytes.
- El smoke test del servidor local empaquetado confirmó API, HTML y JavaScript; Electron permaneció abierto tras cinco segundos. La actualización silenciosa 2.5.9 → 2.6.1 se completó sin desinstalar: se conservó la marca real de localStorage y el puerto local persistente `63103` en ambos inicios. La instalación y desinstalación NSIS también terminaron correctamente.

El workflow de Windows ahora obtiene tanto la versión del instalador como la versión esperada del API desde los manifiestos reales; la prueba automatizada prohíbe volver a fijar una versión antigua en el workflow. La prueba de actualización se ejecutó en un runner de Windows de GitHub, no en el PC físico del titular. El instalador sigue sin firma comercial y no es todavía una release pública firmada.

### Estado de entrega y pendientes

- Web/PWA y Android Debug están compilados; falta validación física en Android/Android TV/TV Box.
- Windows x64 está validado por CI, incluida actualización entre versiones y conservación de datos; falta instalación y actualización en el PC físico del titular.
- Android release sigue requiriendo dominio HTTPS propio y los cuatro secretos de firma. Windows release requiere certificado Authenticode.
- La aplicación continúa sin registro obligatorio ni cuenta: preferencias, favoritos e historial permanecen locales. No reintroducir login, MFA/TOTP, push ni sincronización.
- Modo Cine y EPG siguen sin proveedor autorizado y quedan para el final. Samsung Tizen y LG webOS siguen pausados.

### Próximo lote — auditoría IPTV completa y revalidación dirigida

La muestra 50336734278 marcó como fallidas tres señales que aún no estaban en el matcher de revalidación: ATV Andorra, 9 Plus News y Antena TV. Se añaden al matcher por secuencia de tokens exacta y se lanza una auditoría completa de directorios para volver a medir las fuentes sin retirar canales por una sola observación.

---

## Cierre de tanda de validación 2.6.1 — commit 30b6682 (18 de diciembre de 2026)

Se publicaron tres ejecuciones y se esperó su finalización antes de preparar la corrección siguiente:

- Web/PWA [50338099061](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50338099061): 16/16 pasos correctos. Artefactos `MILTVPLUS-web-PWA` (5.142.864 bytes) y `MILTVPLUS-web-preview` (5.183.859 bytes).
- Android [50338099189](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50338099189): 28/28 pasos correctos; compiló el APK Debug. Artefacto `MILTVPLUS-debug.apk` (9.328.977 bytes comprimido; APK interno de 9.804.129 bytes). No es una release firmada ni prueba física en Android TV.
- Windows [50338099140](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50338099140): TypeScript, ESLint, tests, build web, bundle de Express y compilación Electron correctos. Se construyeron tanto el instalador anterior 2.5.9 como `MILTVPLUS-Setup-2.6.1-x64.exe` (99.610.361 bytes; Authenticode `NotSigned`). La prueba final del API local empaquetada falló porque el workflow esperaba todavía la versión fija 2.6.0; por ese fallo el instalador no se subió como artefacto.

El primer ajuste del workflow ya obtiene el nombre del instalador desde `desktop/package.json`, pero la revisión del log encontró una segunda constante antigua en la comprobación del API empaquetado y mensajes de diagnóstico todavía fijados a 2.6.0. La siguiente corrección obtiene la versión esperada del API desde `package.json`, elimina las referencias obsoletas y amplía la prueba de regresión para impedir que vuelva a quedar una versión antigua escrita en el workflow.

No se disparó una auditoría IPTV en este commit: el workflow de IPTV tiene filtros de rutas y este cambio solo tocó validación Windows y pruebas de empaquetado.

### Estado de producto confirmado

- El APK Android y la PWA compilan; el funcionamiento físico de Android TV/TV Box y del equipo Windows del titular sigue pendiente.
- El instalador Windows de validación no está firmado y aún no debe tratarse como release comercial.
- La experiencia sigue siendo local/sin cuenta. No reintroducir cuentas, perfiles, login, recuperación, MFA/TOTP, push ni sincronización.
- Modo Cine y EPG siguen sin proveedor audiovisual/guía autorizado y permanecen para el final. Samsung Tizen y LG webOS continúan pausados.

---

## Cierre de tanda 2 — commit 8831caa (18 de diciembre de 2026)

Las cuatro ejecuciones del commit terminaron correctamente (4/4); se esperó a que finalizaran todas antes de preparar la siguiente tanda:

- Windows x64 [50330468061](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50330468061): job de runtime completado con 19 pasos exitosos y uno omitido por no ser una etiqueta de release. Instalador de validación generado; artefacto ZIP de 99.608.052 bytes, SHA-256 `729355c8a0c6780eb3bd77bdcf13e8fb5cd055cea14025b39c693d6001a01a04`. El job de publicación firmada se omitió por ser un push.
- Web/PWA [50330468067](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50330468067): 16/16 pasos exitosos; artefactos `MILTVPLUS-web-PWA` (5.142.842 bytes) y `MILTVPLUS-web-preview` (5.183.803 bytes).
- IPTV exhaustivo [50330468088](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50330468088): todos los pasos exitosos, incluida la decodificación FFmpeg de las cuatro señales destacadas. Artefacto `MILTVPLUS-iptv-health-report` (235.360 bytes comprimido).
- Android [50330468325](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50330468325): 19 pasos exitosos; compiló y subió `MILTVPLUS-debug.apk` (artefacto ZIP de 9.328.968 bytes). Las etapas de backend de release, firma y APK/AAB firmado se omitieron porque el evento fue un push.

### Auditoría IPTV exhaustiva — informe 50330468088

- 274 listas únicas; 50.392 entradas parseadas.
- 10.079 streams únicos de directorio más 4 señales destacadas: 10.083 comprobaciones.
- 7.164 aprobados, 751 fallidos y 2.168 inconclusos.
- 66 directorios vacíos y 205 directorios deduplicados.
- 183 países/territorios con resultados; los totales del desglose por país suman exactamente 10.083.
- Argentina: 154 comprobaciones, 110 aprobadas, 14 fallidas y 30 inconclusas.
- Desglose por fuente primaria: Todos los canales mundiales 8.147 (6.088 aprobados, 512 fallidos, 1.547 inconclusos); Free-TV 1.631 (961/193/477); Teleonline 301 (111/46/144); señales destacadas 4 (4/0/0).
- Las cuatro señales destacadas (DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros) decodificaron cinco segundos de vídeo (4/4).
- Los estados inconclusos incluyen HTTP 403, TLS, DNS y timeout; no se deben retirar esos canales como si fueran fallos confirmados.

El informe argentino marcó 44 señales para revalidación dirigida (14 fallidas y 30 inconclusas). Se conservan todas hasta tener una segunda observación. La siguiente tanda amplía el matcher de revalidación a esas 44 señales y actualiza el filtro de rutas del workflow para que futuras modificaciones del matcher o sus pruebas disparen la auditoría IPTV.

### Backend público comprobado directamente

En `https://miltvplus-preview.vercel.app` se verificaron respuestas reales:
- `/api/app/version`: HTTP 200.
- `/api/tmdb/status`: HTTP 200, `configured: true`.
- `/api/tmdb/catalog?category=Todo&country=AR&page=1`: HTTP 200 y catálogo con resultados.
- `/api/iptv/playlist?url=...` para la lista M3U de Argentina: HTTP 200 y contenido `#EXTM3U`.
- `/api/cine/playback/movie/550`: HTTP 200, pero `available: false`; no hay proveedor de reproducción autorizado configurado.
- Vercel no registró errores runtime en las últimas 24 horas consultadas.

### Próxima tanda 2.6.1 — pendiente de CI

Se prepara una corrección de conectividad real para Android/Android TV:
- Usar el alias HTTPS público verificado como backend predeterminado solo en runtime Capacitor nativo; una `VITE_API_BASE_URL` explícita sigue teniendo prioridad y los runtimes TV aislados no reciben este fallback.
- Activar `CapacitorHttp` para que `fetch` y `XMLHttpRequest` utilicen HTTP nativo al cargar manifiestos y segmentos HLS externos.
- Corregir la versión de aplicación a 2.6.1 en web, servidor, Windows y Android; subir el versionCode Android Debug predeterminado a 2.006.001.
- Añadir pruebas para el backend nativo, CapacitorHttp y versionCode.
- Revalidar las 44 señales argentinas marcadas por la auditoría.

La API pública y el proxy M3U ya respondieron correctamente, pero la conexión del APK con el backend y la reproducción HLS nativa quedan pendientes de validar en CI y en un Android/Android TV físico. El APK de esta tanda será Debug, no una release firmada. Android release aún requiere dominio HTTPS propio y secretos de firma; Windows release aún requiere certificado Authenticode. Modo Cine seguirá informativo sin proveedor autorizado; EPG tampoco tiene proveedor configurado. No reintroducir cuentas, login, MFA, push ni sincronización; Samsung Tizen/LG webOS continúan pausados.

---

## Cierre de tanda — commit 932479d (18 de diciembre de 2026)

La tanda de cinco archivos terminó con **4/4 workflows exitosos**, sin ejecuciones activas antes de iniciar el siguiente lote:

- Web/PWA [50328644189](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50328644189): TypeScript, ESLint, suite automatizada, PWA, Express, verificación y dos artefactos correctos.
- Android [50328644069](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50328644069): TypeScript, ESLint, suite, Capacitor y APK Debug correctos. Las etapas de backend público, firma y APK/AAB de release se omitieron por ser un push a `main`.
- IPTV [50328644177](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50328644177): muestra programada y decodificación FFmpeg de las cuatro señales destacadas correctas. Informe con `countryBreakdown` validado.
- Windows [50328644037](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50328644037): 19 pasos del job de validación correctos; el job de publicación firmada se omitió por ser un push. La fixture 2.5.9 se instaló, 2.6.0 se instaló encima sin desinstalar, se conservaron localStorage y el puerto local en dos inicios y la desinstalación terminó correctamente. API local, HTML y JavaScript principal respondieron. Instalador de CI: 99.609.421 bytes, Authenticode `NotSigned`.

Artefactos del commit `932479d363271f391abbd6a02dc33088c24df18a`:
- Windows `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.609.421 bytes; SHA-256 `66823b40c2b137d24333859cedd700e3503aa8dc84128a7b7282542d2c9440ca`.
- Android `MILTVPLUS-debug.apk`: 9.804.073 bytes; SHA-256 `90c12630c620a79bf4e1add0d1805c8ec10400ba8852b8bb808759f18cb9d1bc`.
- Web/PWA ZIP: 5.142.842 bytes; SHA-256 `4a9a3fb54e834deb1851fd4228daee88c7fa36b6f8a0729de6f6bd4ab73ee1bd`.
- Vista previa Web ZIP: 5.183.803 bytes.

### Resultado de la auditoría IPTV con desglose por país

Ejecución [50328644177](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50328644177), modo `scheduled-sample` (no exhaustivo):
- 16 listas, 41.177 entradas parseadas, 153 streams únicos de directorio y 4 señales destacadas: 157 comprobaciones.
- 109 aprobados, 16 fallidos y 32 inconclusos.
- 31 países/territorios con resultados; los totales del desglose suman exactamente 157.
- Argentina: 31 comprobaciones, 16 aprobadas, 12 fallidas y 3 inconclusas.
- Las cuatro señales destacadas decodificaron cinco segundos (4/4).
- El informe conserva nombres de canal y etapa, y redacta rutas, tokens y credenciales de las URL.

La nueva tanda añade `sourceBreakdown`, separando también los resultados por lista de origen. Se ejecutará la auditoría exhaustiva completa en esta tanda para validar los dos desgloses sobre todas las listas y señales únicas.

### Estado de distribución

- La versión de aplicación continúa siendo 2.6.0; el commit actual mejora la auditoría IPTV, no cambia el número comercial.
- Android sigue siendo Debug, sin firma de distribución. Para release hacen falta dominio HTTPS público propio en `VITE_API_BASE_URL` y los cuatro secretos de firma Android.
- Windows sigue siendo un instalador de validación sin firma Authenticode. Para release hacen falta `WINDOWS_CERTIFICATE_BASE64` y `WINDOWS_CERTIFICATE_PASSWORD`.
- No se ha probado la instalación física en el PC del titular ni Android TV/TV Box real.
- Modo Cine sigue vacío/informativo hasta configurar proveedor autorizado. No añadir streams ficticios.
- Cuentas, login, MFA/TOTP, recuperación, sincronización y push siguen fuera del alcance; Samsung Tizen/LG webOS pausados.

---

## Verificación base y tanda de mejora — commit f649f7f (18 de diciembre de 2026)

La revisión se realizó directamente sobre `main` de [PLAYFORJA/MILTVPLUS](https://github.com/PLAYFORJA/MILTVPLUS). El árbol recursivo contiene 238 entradas (188 archivos); el último commit revisado fue `f649f7f875e2401d329471cd20d20cef218f6af7`. Antes de preparar esta tanda no había ejecuciones `queued` ni `in_progress`.

### Cierre CI del commit f649f7f

Las cuatro ejecuciones naturales del push terminaron correctamente y se revisaron todos sus jobs y pasos:

- Windows x64: [50191271522](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50191271522) — instalador de CI, fixture de actualización 2.5.9, verificación del paquete y smoke test de API local correctos. Artefacto ZIP `MILTVPLUS-Windows-x64-Installer`: 99.607.979 bytes. La publicación de release se omitió porque el evento fue un push; el instalador no tiene firma Authenticode comercial.
- Web/PWA: [50191271530](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50191271530) — TypeScript, ESLint, pruebas, build, verificación de PWA y smoke test Express correctos. Artefactos: `MILTVPLUS-web-PWA` (5.142.842 bytes) y `MILTVPLUS-web-preview` (5.183.803 bytes).
- IPTV: [50191271561](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50191271561) — muestra de directorios y cuatro pruebas de decodificación correctas. Informe: 5.622 bytes.
- Android: [50191271588](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50191271588) — APK Debug generado y validaciones correctas. Artefacto ZIP `MILTVPLUS-debug.apk`: 9.328.971 bytes. Las etapas de API pública, firma y APK/AAB de release se omitieron porque el evento fue un push, no una etiqueta `vX.Y.Z`.

La etiqueta accesible de Inicio quedó corregida a «Canales adicionales» y pasó la validación de los cuatro workflows. El árbol de trabajo no se considera probado físicamente por estos resultados.

### Última muestra IPTV programada

La ejecución [50296380980](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50296380980), del 18/12/2026 12:36 UTC, fue una muestra programada, no una auditoría exhaustiva:

- 16 listas consultadas; 41.177 entradas de directorio parseadas.
- 153 streams únicos de directorio más 4 señales destacadas: 157 comprobaciones.
- 107 pasaron, 17 fallaron y 33 quedaron inconclusos.
- Las cuatro señales destacadas (DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros) decodificaron cinco segundos de vídeo (4/4).
- Fallos: 13 manifiestos, 2 segmentos y 2 variantes. Inconclusos: 16 manifiestos, 9 peticiones, 6 tiempos de espera y 2 segmentos.

La muestra incluyó 31 resultados de Argentina: 16 aprobados, 13 fallidos y 2 inconclusos. Frente a la muestra anterior del mismo día, Canal 5 Santa Fe y Mercurio Noticias pasaron a estado correcto. El Trece conserva una variante funcional y otra con manifiesto hijo inválido; no se debe retirar el canal ni su alternativa válida. Bayres TV y Bragado TV quedaron inconclusos por TLS/timeout, no como fallos confirmados.

### Límites de distribución y pruebas físicas

- Android: el artefacto actual es Debug. Para release firmado se necesita configurar una URL HTTPS pública propia en `VITE_API_BASE_URL` y los secretos de firma Android; no se deben inventar ni sustituir por un Preview privado.
- Windows: el instalador de CI está sin firma Authenticode comercial. La prueba de actualización usa un fixture reproducible 2.5.9; aún falta instalación/actualización física en el PC del titular.
- Android TV/TV Box: faltan pruebas con mando y reproducción prolongada en hardware real.
- EPG: no hay proveedor de programación configurado.
- Modo Cine: mantener informativo hasta configurar un proveedor de reproducción autorizado; dejarlo para el final.
- Cuentas, perfiles, login, recuperación, MFA/TOTP, sincronización y push están fuera del alcance por decisión explícita anterior.
- Samsung Tizen y LG webOS permanecen pausados. El alcance activo es Web/PWA, Windows y Android/Android TV.

### Mejora de esta tanda — pendiente de CI

Se añade al informe IPTV un resumen por país con cantidad de señales comprobadas, aprobadas, fallidas e inconclusas. Solo cuenta resultados `featured` y `directory-channel`; excluye filas de listas y deduplicación para no inflar los totales. La prueba unitaria cubre países repetidos, espacios, países ausentes y exclusión de filas de directorio. La validación de esta mejora queda pendiente de los workflows disparados por este commit.

---

## Cierre de validación — commit 3603bbc (17 de diciembre de 2026)

La tanda tuvo cuatro ejecuciones reales y todas terminaron. No se inició otra tanda hasta revisar los jobs, los logs y el informe IPTV.

- Web/PWA: [50185853792](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185853792) — falló en `tests/channelFiltersAndPlayback.test.ts:277`: la nueva región de Inicio incluía `Más señales disponibles` en su etiqueta accesible y la prueba exige que esa frase no aparezca en `HomeView`. No se generó artefacto.
- Android: [50185853844](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185853844) — mismo fallo de prueba; no se generó APK.
- Windows x64: [50185853723](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185853723) — mismo fallo de prueba; no se generó instalador.
- IPTV: [50185853729](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185853729) — auditoría exhaustiva válida: 274 listas, 50.433 entradas parseadas, 10.087 streams únicos de directorio; 7.203 resultados correctos (incluidas las 4 señales destacadas), 752 fallos y 2.136 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4). Hubo 66 listas vacías y 205 deduplicadas.
- Vercel: la publicación correspondiente al commit 3603bbc quedó en estado READY. Esto confirma el build de despliegue, pero no sustituye las pruebas de GitHub que fallaron.

### Lectura de la auditoría IPTV

Los 752 fallos no deben convertirse en un bloqueo masivo por nombre: 619 fueron HTTP 404, 4 HTTP 410 y el resto incluyó manifiestos/variantes/segmentos inválidos. Los 2.136 inconclusos incluyen HTTP 403, tiempos de espera, errores TLS y respuestas de red; no son prueba de que el canal esté muerto.

En Argentina se marcaron 18 entradas para revalidación dirigida: El Trece; Bravo TV; Canal 2 de Ushuaia; Canal 3 Las Heras; Canal 4 Jujuy; Canal 4 Villa Dolores; Canal 5 Santa Fe; Canal 5 TV Chepes; Canal 6 Viento Recio; Canal 9 Litoral; Canal 10 Córdoba; Canal 12 Venado Tuerto; Mercurio Noticias; Radio Yguazu TV; Sion TV; Telecinco; TIV Television; TV Pública Marcos Paz. Quince respondieron HTTP 404, dos no entregaron segmento y El Trece presentó una variante HLS inválida en Teleonline. El Trece también pasó desde Free-TV, por lo que no se elimina por nombre. Esta tanda los añade a la revalidación; no bloquea nombres ni URLs todavía.

### Configuración Android y recursos visuales

`VITE_API_BASE_URL` sigue sin configurarse en GitHub; el APK no tiene una base remota para las rutas de API/proxy. El proyecto Vercel solo tiene el alias estable `miltvplus-preview.vercel.app`, sin dominio propio conectado. `apiConfig.ts` reconoce ese alias, pero las comprobaciones del workflow Android para PR/release rechazan los dominios `.vercel.app`; el release sigue requiriendo un dominio propio. No se ha cambiado esa política ni se ha inventado una URL.

Las seis categorías de Inicio sí tienen arte local. Hay cuatro imágenes en `public/assets/aistudio/` que no aparecen referenciadas en el código actual; todavía no están integradas como fondos.

La siguiente tanda corrige la etiqueta accesible de Inicio, amplía las revalidaciones dirigidas de Argentina y añade progreso visible a las auditorías largas.

---

## Cierre de validación — commit 2455303 (17 de diciembre de 2026)

La tanda tuvo cuatro ejecuciones reales y todas terminaron. No se generaron artefactos Web, Android ni Windows.

- Web/PWA: [50185023747](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023747) — falló en la validación TypeScript por la referencia eliminada `isPreviouslyFailedChannel` en `scripts/check-iptv-streams.ts:319`. Sin artefacto.
- Android: [50185023745](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023745) — mismo error de TypeScript. Sin APK/artefacto.
- Windows x64: [50185023660](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023660) — mismo error de TypeScript. Sin instalador/artefacto.
- IPTV: [50185023778](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023778) — GitHub informó `success`, pero el informe [adjunto a la ejecución](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50185023778) demuestra que la auditoría no fue válida: 274 listas recorridas, 50.433 entradas parseadas, 0 streams de directorio comprobados, 4 señales destacadas comprobadas y 213 errores de procesamiento. El error registrado fue `isPreviouslyFailedChannel is not defined`. El workflow quedó verde porque el error se convirtió en un fallo por lista y no existía una protección contra cero comprobaciones.
- Conclusión: el commit `2455303` no está validado ni es distribuible. La nueva fila de Inicio y los avisos de directorio están en el código, pero todavía no han pasado compilación/CI.

La tanda 3603bbc corrigió la referencia residual, hizo que los `ReferenceError` detengan la auditoría, añadió la protección contra cero streams y una prueba estática. La auditoría exhaustiva quedó validada en 3603bbc; los resultados y el bloqueo de CI por etiqueta accesible están documentados en el cierre superior.

### Corrección del estado de Cine

El catálogo activo está conectado a TMDB mediante `/api/tmdb/catalog`; si no hay credenciales TMDB en el servidor, la ruta informa que no está configurado. `src/server/cineRegional.ts` contiene código de iTunes/TVMaze, pero no está conectado a `server.ts` ni a la ruta de catálogo: no es un fallback operativo. Android tampoco tiene una URL pública de API embebida en el APK validado anteriormente. El Modo Cine sigue siendo informativo y permanece para el final, hasta contar con un proveedor de reproducción autorizado.

---

## Cierre de validación — commit 097503f (17 de diciembre de 2026)

La tanda `097503f739e93cc8abfc97529d0996e437e0a905` terminó con 4/4 workflows exitosos; no se inició otra tanda hasta cerrar Windows y revisar todos los artefactos.

- Web/PWA: [50181285983](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50181285983) — build, pruebas, PWA y smoke test correctos. Artefactos ZIP: `MILTVPLUS-web-PWA` (5.140.771 bytes) y `MILTVPLUS-web-preview` (5.181.732 bytes).
- Android: [50181285870](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50181285870) — pruebas y APK Debug correctos. Artefacto ZIP: 9.327.210 bytes; APK interno: 9.801.457 bytes. No se encontró una URL pública de API embebida en el bundle; las comprobaciones de API para release se omitieron por ser un push y no una etiqueta. Por tanto, endpoints de backend como catálogo Cine y consulta remota de versión no quedan validados en este APK.
- IPTV: [50181285828](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50181285828) — artefacto de informe: 4.967 bytes; 16 listas consultadas, 41.220 entradas parseadas, 128 streams únicos de directorios más 4 destacadas; 99 pasaron, 4 fallaron y 29 quedaron inconclusos. Las tres URLs exactas retiradas en la tanda anterior ya no aparecen como fallidas. 7S Music y 7X Music pasaron su revalidación; 6 TV Telugu, 7 News, TV27 News y Adult Swim Robot Chicken requieren seguimiento. El matcher anterior produjo falsos positivos con nombres que contenían `24x7`; esta tanda corrige la comparación por tokens.
- Windows x64: [50181285991](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50181285991) — actualización de fixture 2.5.9 a 2.6.0, verificación del instalador, smoke test de API local y persistencia de datos correctos. Artefacto ZIP: 99.607.557 bytes; instalador interno: 99.608.967 bytes. La firma comercial no está configurada; el instalador de CI no es una release firmada.

### Alcance vigente

Por decisión explícita del titular del 16/12/2026, cuentas, perfiles, login, recuperación por correo, MFA/TOTP, sincronización de cuentas y notificaciones/push están retirados. No deben reintroducirse ni marcarse como pendientes sin una nueva instrucción explícita. Las menciones a estas funciones en cierres anteriores son históricas y quedan supersedidas. La persistencia admitida es local: favoritos, historial, canales, PIN y preferencias.

El catálogo Cine depende de TMDB cuando el servidor tiene credenciales configuradas. El módulo regional iTunes/TVMaze existe, pero no está conectado a la ruta activa y no constituye un fallback operativo. La reproducción bajo demanda sigue pendiente de un proveedor autorizado y permanece para el final. EPG real también sigue sin proveedor. Samsung Tizen y LG webOS continúan pausados.

### Hallazgos de Inicio y directorio

Las seis categorías de Inicio ya tienen arte local y la prueba de marca lo verifica. El hero usa arte original CSS, no una foto genérica. El acceso directo de portada muestra cuatro señales; el directorio dinámico se carga aparte. En el código anterior, los errores de carga se absorbían como listas vacías y no se mostraba una advertencia, por lo que podían quedar visibles solo las señales destacadas. El commit 2455303 incorpora estado de carga/error, reintento y un rail con señales adicionales reales; queda pendiente de validación porque la compilación de esa tanda se detuvo por el error documentado arriba.

---

## Cierre de validación — commit 6b5835d (17 de diciembre de 2026)

La rama `main` quedó en `6b5835dfccb7b664eb0ae415b55b8ac92fce28a9`. Este lote añadió búsqueda global sobre los canales cargados, el catálogo TMDB cuando está configurado y el directorio RadioBrowser. La búsqueda se abre desde la barra superior, el menú lateral y el atajo `Ctrl+K`.

Las cuatro ejecuciones naturales terminaron con conclusión `success`; se revisaron todos los jobs, pasos y artefactos:

- Web/PWA: [50179040976](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50179040976) — TypeScript, ESLint, pruebas, build PWA/Vercel, verificación de archivos y smoke test Express correctos. Artefactos ZIP: `MILTVPLUS-web-PWA` (5.140.734 bytes) y `MILTVPLUS-web-preview` (5.181.695 bytes).
- Android: [50179041050](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50179041050) — validaciones, build web, sincronización Capacitor y APK Debug correctos. Artefacto ZIP `MILTVPLUS-debug.apk` (9.327.177 bytes; APK interno: 9.801.385 bytes). La etapa de release firmada se omitió porque este evento fue un push, no una etiqueta de release; la disponibilidad del keystore no se evaluó.
- IPTV: [50179041094](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50179041094) — muestra de fuentes y decodificación correctas como ejecución. Artefacto `MILTVPLUS-iptv-health-report` (5.021 bytes).
- Windows x64: [50179041032](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50179041032) — fixture de actualización 2.5.9, instalador 2.6.0, verificación de archivos, smoke test de API local empaquetada y upload correctos. Artefacto ZIP `MILTVPLUS-Windows-x64-Installer` (99.605.859 bytes; instalador interno: 99.607.233 bytes). La etapa de publicación de release se omitió porque este evento fue un push, no una etiqueta de release.

### Resultado de la muestra IPTV del commit

- 16 listas consultadas; 41.235 entradas parseadas; 128 streams únicos de directorios y 4 señales destacadas (132 pruebas).
- 96 pasaron, 7 fallaron y 29 quedaron inconclusas.
- Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).
- Los fallos incluyeron 6PR, Abai TV y 7TV Jerez, además de 6 TV Telugu, 7 News, 7S Music y 7X Music. La muestra no fue una auditoría exhaustiva de todas las listas.

### Pendientes de producto

- Prueba física de instalación y actualización Windows en el equipo del titular; certificado Authenticode para distribución.
- Pruebas físicas Android/Android TV/TV Box con mando, reproducción, audio/subtítulos, velocidad, suspensión y reanudación.
- EPG real: aún no hay proveedor ni programación conectada.
- Cuentas, recuperación por correo, TOTP y push real necesitan infraestructura/servicios verificados.
- Modo Cine sigue informativo hasta disponer de proveedor de reproducción autorizado.
- Samsung Tizen y LG webOS permanecen pausados.

### Cambios de la tanda actual (pendientes de CI)

Se retiran únicamente las URLs exactas de 6PR, 7TV Jerez y Abai TV después de comprobar el mismo fallo en dos muestras programadas consecutivas. No se bloquean nombres completos ni otras URLs alternativas. 6 TV Telugu, 7 News, 7S Music y 7X Music permanecen en el catálogo hasta completar la revalidación; se añaden a la muestra dirigida para no confundir un fallo aislado con una fuente definitivamente caída.

---

## Cierre de validación — commit f73025b (17 de diciembre de 2026)

La rama `main` quedó en `f73025b19a43220f1ad9a967aabed5da97384eeb`. Este lote corrigió la prioridad de país en listas M3U con banderas y sufijos EPG ambiguos; añadió pruebas para `ETBD.TV` y `TVE.Internacional.fr`, y amplió la muestra programada para incluir dos casos de conflicto.

Las cuatro ejecuciones naturales terminaron con conclusión `success`; se revisaron jobs, pasos y artefactos:

- Web/PWA: [50175989931](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50175989931) — TypeScript, ESLint, pruebas, build PWA/Vercel y smoke test correctos. Artefactos: `MILTVPLUS-web-PWA` (5.135.384 bytes) y `MILTVPLUS-web-preview` (5.176.315 bytes).
- Android: [50175989866](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50175989866) — TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. Artefacto `MILTVPLUS-debug.apk` (9.321.814 bytes). No se generó release firmada por falta de etiqueta de release/keystore.
- IPTV: [50175990024](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50175990024) — validación de fuentes, parseo, muestra y decodificación correctos. Artefacto `MILTVPLUS-iptv-health-report` (4.959 bytes).
- Windows x64: [50175990058](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50175990058) — fixture 2.5.9, instalador 2.6.0, verificación, actualización con persistencia y smoke test de API local correctos. Artefacto `MILTVPLUS-Windows-x64-Installer` (99.603.200 bytes). Authenticode: `NotSigned`; la publicación firmada quedó omitida.

### Resultado IPTV después de corregir países

- 16 listas; 41.235 entradas parseadas; 128 streams de directorios y 4 señales destacadas comprobadas.
- 101 aprobados, 3 fallidos y 28 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).
- En Teleonline: cinco señales aprobadas y tres inconclusas por HTTP 403; ningún fallo confirmado en la muestra.
- ETB Deportes quedó correctamente clasificado como España y aprobó la prueba de reproducción. La muestra también verificó Argentina, México, Colombia, Perú, Estados Unidos y Francia.
- Los tres fallos restantes son 6PR, 6 TV Telugu y 7TV Jerez. No se eliminan fuentes por una sola muestra; esta tanda los vuelve a incluir deliberadamente para confirmar si el fallo persiste.

Las cuatro ejecuciones terminaron y no quedan ejecuciones `queued` ni `in_progress`. La muestra programada no equivale a una auditoría exhaustiva de los 41.235 registros.

### Pendientes de producto

- Probar físicamente Windows y Android TV/TV Box; firmar los instaladores cuando existan certificados y keystore.
- Integrar EPG real: aún no hay proveedor ni agenda de horarios.
- Cuentas, recuperación por correo, TOTP y push real necesitan infraestructura verificable.
- Modo Cine necesita proveedor autorizado de reproducción.
- Samsung Tizen y LG webOS permanecen pausados.

### Cambios de la tanda actual (pendientes de CI)

Esta tanda incorpora una búsqueda global sobre el catálogo TV cargado, el catálogo TMDB de Modo Cine cuando está configurado y el directorio RadioBrowser. Incluye acceso desde la barra superior, el menú lateral para control remoto y el atajo `Ctrl+K`. También revalida automáticamente los tres canales que fallaron en la muestra anterior.

---

## Cierre de validación — commit 44f8708 (17 de diciembre de 2026)

La rama `main` quedó en `44f8708267b08cefebe0f71a198a785cc0f10c1a`. Este lote añadió la fuente curada `teleonline-open-tv`, conservó `tvg-id`/`tvg-name`, combinó la lista mundial o la lista del país con Teleonline y aplicó deduplicación por URL. Se mantuvo la regla de no presentar como funcional un stream que no haya sido comprobado.

Las cuatro ejecuciones naturales del commit terminaron con conclusión `success`; se revisaron jobs, pasos y artefactos:

- Web/PWA: [50174475162](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50174475162) — TypeScript, ESLint, pruebas, validación de catálogo IPTV, build PWA/Vercel y smoke test correctos. Artefactos: `MILTVPLUS-web-PWA` (5.135.357 bytes) y `MILTVPLUS-web-preview` (5.176.288 bytes).
- Android: [50174475151](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50174475151) — TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. Artefacto `MILTVPLUS-debug.apk` (9.321.828 bytes). No se generó release firmada porque no era una etiqueta de release ni había keystore configurado.
- IPTV: [50174475117](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50174475117) — validación de fuentes, parseo y muestra programada correctos. Artefacto `MILTVPLUS-iptv-health-report` (4.985 bytes).
- Windows x64: [50174475116](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50174475116) — fixture 2.5.9, instalador 2.6.0, verificación, actualización con persistencia de datos, reinicio y smoke test de API local correctos. Artefacto `MILTVPLUS-Windows-x64-Installer` (99.601.983 bytes). Authenticode: `NotSigned`; la publicación firmada quedó omitida.

### Resultado de la muestra IPTV de este commit

- 16 listas consultadas; 41.235 entradas de canales procesadas; 128 streams de directorios comprobados y 4 señales destacadas: 132 pruebas en total.
- 98 aprobados, 4 fallidos y 30 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).
- En Teleonline: 3 señales aprobadas, 5 inconclusas por HTTP 403 y ningún fallo confirmado en las ocho señales muestreadas.
- Los cuatro 404 de otras listas fueron Wan Luo TV (Uganda, segmento), 6PR (Australia, variante), 6 TV Telugu (India, manifiesto) y 7TV Jerez (España, manifiesto). No se eliminan fuentes por una sola muestra; se requiere revalidación.
- Los 30 inconclusos se distribuyeron entre manifiesto (12), solicitud (10), timeout (6) y segmento (2).

### Corrección de clasificación de país verificada en f73025b

La revisión de la M3U de Teleonline detectó 117 registros HTTPS `.m3u8` (de 531) cuyo sufijo de dos letras en `tvg-id` contradice el grupo con bandera; por ejemplo, `ETBD.TV` y `TVE.Internacional.fr` pertenecen al grupo España. El commit `f73025b` dio prioridad al país explícito del grupo y añadió pruebas de regresión. El informe posterior confirmó que ETB Deportes aparece como España; la próxima muestra incluye casos conflictivos para vigilar futuras regresiones.

Al cierre de este lote: 0 ejecuciones `queued` y 0 `in_progress`. La muestra es programada, no una auditoría exhaustiva de todos los streams.

---

## Cierre de validación — commit 1607f2e (17 de diciembre de 2026)

La rama `main` quedó en `1607f2e80209de9d745fcc623ff66a32d9e67930`. Este lote completó tres mejoras visibles de Inicio: fondos SVG originales para Infantil, Música y Radios (las seis categorías tienen ahora arte local), y contador de señales destacadas limitado a las cuatro tarjetas que realmente se muestran. El árbol pasó de 178 a 181 archivos y conserva 50 directorios.

Las tres ejecuciones naturales de plataforma terminaron con conclusión `success`; se revisaron jobs y pasos. No hubo fallos, reintentos ni cancelaciones:

- Web/PWA: [50172621678](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50172621678) — catálogo IPTV, TypeScript, ESLint, pruebas, build PWA/Vercel, verificación y smoke test Express correctos. Artefactos: `MILTVPLUS-web-PWA` (5.134.866 bytes) y `MILTVPLUS-web-preview` (5.175.797 bytes).
- Android: [50172621703](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50172621703) — catálogo IPTV, TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. Artefacto `MILTVPLUS-debug.apk` (9.321.191 bytes). La release APK/AAB firmada quedó omitida porque no fue una etiqueta de release ni se configuró keystore.
- Windows x64: [50172621776](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50172621776) — validaciones, fixture 2.5.9, instalador 2.6.0, verificación de archivos, smoke test de API local empaquetada y upload correctos. Artefacto `MILTVPLUS-Windows-x64-Installer` (99.602.732 bytes). Authenticode: `NotSigned`; la publicación firmada quedó omitida.

No se disparó una cuarta ejecución IPTV: este commit solo cambió arte de Inicio y pruebas visuales, fuera de los filtros del workflow de salud. No se creó una ejecución artificial para completar una cuota. Al cierre: 0 ejecuciones `queued` y 0 `in_progress`.

### Pendientes confirmados después de 1607f2e

- Instalar y probar Windows físicamente en la PC del titular; conseguir certificado Authenticode para distribución.
- Probar Android TV/TV Box físicamente con mando, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y redes inestables; conseguir keystore Android persistente para releases.
- Ampliar la validación IPTV: la muestra programada anterior (run [50167723032](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50167723032), commit anterior `e6bd580`) cubrió 15 listas y 120 streams de directorios, no todas las listas ni todos los países.
- EPG: aún no hay una guía de programación conectada ni una pantalla EPG. Las nuevas mejoras de catálogo deben conservar `tvg-id`/`tvg-name` para preparar la vinculación.
- Cuentas, recuperación por correo, TOTP y entrega push real siguen sin backend/servicio verificado.
- Modo Cine sigue informativo hasta disponer de proveedor de reproducción autorizado.
- Samsung Tizen y LG webOS siguen pausados.

### Fuente adicional integrada y validada parcialmente

Se añadió `teleonline-open-tv`, una lista M3U mantenida por [Teleonline](https://github.com/teleonline/listas). En la copia inspeccionada el 17/12/2026 había 531 registros HTTPS `.m3u8`, 484 URLs únicas y 195 registros con `tvg-id`; el contenido cambia upstream y esos números no son una garantía de disponibilidad.

MILTVPLUS conserva solo URLs HTTPS con extensión directa `.m3u8` para esta fuente, descarta HTTP, DASH, páginas y endpoints sin extensión, deduplica URLs y mapea países desde grupos con bandera o `tvg-id`. También conserva `tvg-id` y `tvg-name` para una futura guía EPG. La selección de país combina su lista IPTV-org con esta fuente curada; «Todos los países» combina el directorio mundial con Teleonline.

El README del proveedor declara que su selección procede de fuentes oficiales/autorizadas y que deben respetarse restricciones regionales; es una declaración del tercero, no una verificación independiente de cada señal. El workflow IPTV de este commit muestreó ocho señales de distintos países: tres respondieron correctamente y cinco quedaron inconclusas por HTTP 403. La muestra no equivale a comprobar los 484 streams. La revisión posterior detectó 117 sufijos de país ambiguos frente al grupo con bandera; la corrección se incorpora en esta tanda.

---


## Cierre de validación — commit ad60ad6 (17 de diciembre de 2026)

La rama `main` quedó en `ad60ad65e8b8b23e85ec3ce7473b359a639eaca1` con el primer lote de arte original por capas para las seis categorías de Inicio. El árbol Git completo se recuperó sin truncamiento: 178 archivos y 50 directorios.

Las tres ejecuciones naturales de plataforma para este commit terminaron correctamente. Se inspeccionaron los jobs y todos sus pasos; no hubo pasos fallidos ni reintentos:

- Web/PWA: [50169856207](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50169856207) — validación IPTV estructural, TypeScript, ESLint, suite automatizada, build PWA/Vercel, verificación de salida y smoke test de Express correctos. Artefactos: `MILTVPLUS-web-PWA` (5.132.980 bytes) y `MILTVPLUS-web-preview` (5.173.911 bytes).
- Android: [50169856211](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50169856211) — validación IPTV, TypeScript, ESLint, pruebas, build web, sincronización Capacitor y APK Debug correctos. Artefacto `MILTVPLUS-debug.apk` (9.317.745 bytes). La compilación firmada APK/AAB quedó omitida: no fue una etiqueta de release.
- Windows x64: [50169856050](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50169856050) — validaciones, fixture de instalador 2.5.9, instalador 2.6.0, verificación de archivos y smoke test de API local empaquetada correctos. Artefacto `MILTVPLUS-Windows-x64-Installer` (99.600.852 bytes). Authenticode: `NotSigned`; el job de publicación de release firmada quedó omitido por no tratarse de una etiqueta.

La comprobación IPTV [50167723032](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50167723032) corresponde al commit anterior `e6bd580`, no a este lote de arte. Fue una muestra programada, no una auditoría exhaustiva: 15 listas, 40.751 entradas parseadas, 120 streams de directorios y 4 señales destacadas; 95 aprobados, 3 fallidos y 26 inconclusos. FFmpeg decodificó cinco segundos de las cuatro señales destacadas. El informe está disponible como artefacto `MILTVPLUS-iptv-health-report` (4.706 bytes). No se retiraron fuentes por fallos aislados.

Al cierre de la revisión: 0 ejecuciones `queued` y 0 `in_progress`. Los artefactos de Android y Windows son paquetes de validación CI; no sustituyen la instalación física, la firma comercial ni las pruebas en Android TV/TV Box.

### Pendientes confirmados después de ad60ad6

- Instalar y probar Windows físicamente en la PC del titular; conseguir certificado Authenticode para distribución.
- Probar Android TV/TV Box con mando, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y redes inestables; conseguir keystore Android persistente para releases.
- Auditar de forma exhaustiva las listas IPTV y revisar fallos repetidos sin eliminar fuentes por un único resultado.
- No hay proveedor EPG ni búsqueda global implementados.
- Cuentas, recuperación por correo, TOTP y entrega push real siguen sin backend/servicio verificado.
- Modo Cine sigue informativo hasta disponer de proveedor de reproducción autorizado.
- Samsung Tizen y LG webOS siguen pausados.

---

## Cierre de validación — commit 0af28d7 (17 de diciembre de 2026): tanda correctiva no validada

El commit 0af28d75d98cb818253e664c1fd9dac01d143548 corrigió la referencia a la tarjeta v5 en el test de reproducción, pero quedaron cuatro expectativas visuales heredadas de v4 en tests/brandIdentity.test.ts. Los tres workflows ejecutaron 164 pruebas: 160 pasaron y 4 fallaron por esos supuestos desactualizados.

- Web/PWA: [50128854054](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128854054) — catálogo IPTV, TypeScript y ESLint correctos; 164 tests, 160 pass, 4 fail. Build PWA y uploads omitidos.
- Android Debug: [50128854071](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128854071) — catálogo IPTV, TypeScript y ESLint correctos; 164 tests, 160 pass, 4 fail. Build web, APK y uploads omitidos.
- Windows x64: [50128854343](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128854343) — catálogo IPTV, TypeScript y ESLint correctos; 164 tests, 160 pass, 4 fail. Empaquetado Electron/NSIS y upload omitidos; publicación release omitida.
- Fallaron exactamente cuatro pruebas: arte de destino esperaba home-category-card; carruseles esperaban .home-experience-v5 .home-channel-card; hero esperaba home-hero-visual; la matriz v5 esperaba selectores CSS anidados bajo clases inexistentes. La implementación v5 y sus selectores actuales son los que están activos.
- No se generaron artefactos. Los tres runs terminaron con failure; no quedan ejecuciones activas o en cola.

## Ajuste visual y de regresión — nueva tanda

El hero deja de utilizar la fotografía genérica de estudio y pasa a una composición abstracta original de MILTVPLUS, con gradientes nocturnos y anillos de señal. Las fotografías locales se reservan para las tarjetas de categoría. Se migran las cuatro expectativas visuales heredadas a selectores reales v5, sin reintroducir clases retiradas.

---

## Corrección preparada — suite de regresión de MILTVPLUS Live Interface v5

Los runs de la primera tanda v5 fallaron por una aserción de tests/channelFiltersAndPlayback.test.ts que aún exigía home-category-card. La clase fue retirada intencionalmente y la nueva tarjeta activa es home-v5-category-card. Se actualiza el test para cargar también miltvplus-tv-design.css, donde está el nuevo selector.

La batería de tests/brandIdentity.test.ts se migra desde los once casos originales del sistema v4, preservando las validaciones de arte, navegación, rails, arranque, reproductor y rutas de recursos. Se añaden comprobaciones del fallback de marca de canal y del modo claro, sin retirar las pruebas anteriores.

## Resultado de CI — commit 0f824c3 (17 de diciembre de 2026): tanda no validada

El commit 0f824c3b1b3b3cefb26daa779aeb8d9387995d96 aplicó la primera iteración de MILTVPLUS Live Interface v5. Las tres plataformas detectaron el mismo test de regresión desactualizado. La suite ejecutó 158 tests y registró 1 fallo en cada plataforma.

- Web/PWA: [50128060405](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128060405) — TypeScript y ESLint completados; la suite falló en tests/channelFiltersAndPlayback.test.ts:400 por esperar home-category-card. No se alcanzó el build PWA ni los uploads.
- Android: [50128060257](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128060257) — TypeScript y ESLint completados; el mismo test falló; no se alcanzaron el build web, APK ni uploads.
- Windows x64: [50128060370](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50128060370) — TypeScript y ESLint completados; el mismo test falló; los pasos Electron/NSIS y upload quedaron omitidos. El job de publicación de release también fue omitido.
- Los tres logs confirman la misma aserción obsoleta; los tres runs finalizaron con conclusion failure. No se generaron artefactos.
- Al cierre de la tanda: las tres ejecuciones están completas; no quedan runs activos o en cola.

---

## Cierre de validación — commit 68022b7 (17 de diciembre de 2026)

El commit 68022b7974dc072403216b179f55d4f4ddf24120 retiró el bloque CSS v3 desconectado de Inicio y eliminó el selector v2 obsoleto. Las tres ejecuciones reales terminaron correctamente; se revisaron jobs, pasos, logs y artefactos.

- Web/PWA: [50111915410](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50111915410) — catálogo IPTV, TypeScript, ESLint, 162 pruebas / 0 fallos, build PWA y smoke test Express correctos. Artefactos: PWA (5.135.643 bytes) y preview (5.176.574 bytes).
- Android Debug: [50111915496](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50111915496) — 162 pruebas / 0 fallos, build web, sincronización Capacitor y APK Debug correctos (9.322.224 bytes). No es APK/AAB firmado de distribución.
- Windows x64: [50111915519](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50111915519) — 162 pruebas / 0 fallos, Electron/API, actualización 2.5.9 → 2.6.0 con datos y localStorage conservados, segundo inicio, origen local estable, instalación y desinstalación correctos. ZIP: 99.604.159 bytes; instalador: 99.605.327 bytes. Authenticode: NotSigned.
- La prueba Windows fue automatizada en el runner; no sustituye una prueba física en el equipo del titular. No se realizaron pruebas físicas de Android TV/TV Box.
- Al cierre: 0 ejecuciones queued y 0 in_progress.

## Nueva dirección visual — MILTVPLUS Live Interface v5

Se sustituye la portada promocional por una pantalla TV-first: acceso directo a señales configuradas, categorías con identidad propia, fallback original MILTVPLUS para señales sin logo, navegación reorganizada y tarjetas más legibles. Se retira la antigua capa visual de portada v4 y los logotipos de reserva que simulaban marcas comerciales. Esta tanda queda pendiente de CI y de revisión visual en dispositivos reales.

---

## Corrección de estilos heredados — commit ebb11c7 (17 de diciembre de 2026)

El commit `ebb11c7` retiró las clases v2/v3 de `HomeView.tsx`, pero dejó el bloque CSS `.home-experience-v3` y un selector `.home-category-v2` huérfano. La prueba `retired home visual v2/v3 hooks are removed` detecta esas referencias; por lo tanto, el lote no podía considerarse validado.

**Incidencia de Actions:** se consultaron las ejecuciones por SHA mediante GitHub Actions REST. Para `ebb11c7e113c6d5848ba57a8fe653870750da6ab`, GitHub devolvió cero workflows y cero check-runs. El estado combinado del commit muestra únicamente Vercel `success` (despliegue completado); eso no sustituye TypeScript, ESLint, tests ni los tres builds. No se recibieron artefactos de Web/PWA, Android o Windows para este SHA. La ausencia quedó investigada y documentada; la causa de que los eventos `push` no generaran runs sigue pendiente de confirmación en la configuración de Actions.

Este lote elimina el CSS v3 desconectado y el selector v2 huérfano. Conserva los estilos generales de navegación compartidos y añade la comprobación automatizada ya presente. La validación de esta corrección depende de que GitHub vuelva a ejecutar los workflows esperados.

---

## Corrección de arranque — commit 971c4e9 (17 de diciembre de 2026)

Se restauró la etiqueta accesible «Detalles de inicialización» para mantener compatibilidad con la prueba de marca, sin reintroducir el panel técnico visible.

Las tres ejecuciones terminaron correctamente:
- Web/PWA: [50096876854](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096876854) — validaciones, suite automatizada, compilación PWA, verificación y smoke test Express correctos; PWA (5.136.413 bytes), preview (5.177.344 bytes).
- Android Debug: [50096876939](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096876939) — validaciones, 28 archivos de prueba, sincronización Capacitor y APK Debug correctos (9.323.360 bytes).
- Windows x64: [50096877058](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096877058) — validaciones, 28 archivos de prueba, instaladores anterior y actual, actualización 2.5.9 → 2.6.0 con datos conservados, API empaquetada, instalación y desinstalación correctas; artefacto (99.603.507 bytes). Authenticode: NotSigned.

No quedaron ejecuciones activas. La siguiente tanda elimina hooks CSS obsoletos de home v2/v3 y deja Editorial v4 como único sistema activo para Inicio.

---

## Tanda de arranque — commit 61ac934 (17 de diciembre de 2026)

Se simplificó la pantalla de inicio: marca MILTVPLUS OFICIAL en primer plano, progreso real, estado actual y diagnósticos plegados.

Las tres ejecuciones de este commit fallaron únicamente en una expectativa de texto heredada de la prueba de identidad: la prueba esperaba conservar literalmente la etiqueta «Detalles de inicialización», mientras la nueva interfaz la había renombrado como «Diagnóstico del dispositivo». TypeScript y ESLint pasaron; la suite detuvo los builds antes de generar artefactos. La corrección restaura la etiqueta comprobada sin cambiar el nuevo diseño ni el comportamiento de los detalles.

- Web/PWA: [50096386882](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096386882) — TypeScript/ESLint correctos; prueba de marca falló por la etiqueta anterior.
- Android: [50096387126](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096387126) — TypeScript/ESLint correctos; misma prueba fallida.
- Windows: [50096387248](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50096387248) — TypeScript/ESLint correctos; misma prueba fallida.

No se generaron artefactos en este lote. Se corrige el texto y se repiten los tres workflows en un nuevo commit único.

---

## Tanda de corrección de arte — commit 448f8fe (17 de diciembre de 2026)

Se corrigieron las tres rutas de imagen de categorías a referencias relativas dentro de `src/assets/images`. La suite nueva verifica que Vite pueda resolverlas.

Resultados de las ejecuciones:
- Web/PWA: [50094658827](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50094658827) — todos los pasos correctos; PWA (5.135.772 bytes) y preview (5.176.703 bytes).
- Android Debug: [50094658886](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50094658886) — TypeScript, ESLint, 28 archivos de prueba, sincronización y APK Debug correctos (9.322.347 bytes).
- Windows x64: [50094658876](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50094658876) — validaciones, 28 archivos de prueba, instaladores 2.5.9 y 2.6.0, actualización con datos conservados, API empaquetada, instalación y desinstalación correctas; artefacto (99.604.390 bytes). Authenticode: NotSigned.

Se revisaron jobs, pasos, logs y artefactos. No quedaron ejecuciones activas. Las imágenes locales se resolvieron correctamente y desaparecieron los avisos de rutas sin resolver. El próximo lote simplifica el arranque visible y mantiene los diagnósticos técnicos bajo demanda.

---

## Tanda de arte editorial — commit 3f6ac78 (17 de diciembre de 2026)

Se amplió el sistema v4 con tarjetas más ricas para TV en Vivo, Cine, Deportes, Infantil, Música y Radios, además de acabados para filtros, canales, pósteres, Favoritos, Radios y Configuración.

Resultados de las tres ejecuciones:
- Web/PWA: [50092876934](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50092876934) — todos los pasos correctos; artefactos PWA (5.135.736 bytes) y vista previa (5.176.667 bytes).
- Android Debug: [50092876911](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50092876911) — pruebas, sincronización Capacitor y APK Debug correctos; artefacto (9.322.320 bytes). Sin firma de distribución.
- Windows x64: [50092877011](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50092877011) — validaciones, instaladores 2.5.9 y 2.6.0, actualización entre versiones, persistencia local, smoke test, instalación y desinstalación correctos; artefacto (99.602.998 bytes). Authenticode: NotSigned.

La revisión de logs detectó tres rutas CSS de imágenes que Vite no pudo resolver durante la compilación. El workflow terminó correctamente, pero esas imágenes podían no mostrarse. Se corrigen en el lote siguiente mediante rutas relativas a `src/assets/images` y se añade una prueba para evitar regresiones.

---

## Tanda editorial v4 — commit 2fdcc37 (17 de diciembre de 2026)

Se activó el sistema visual Editorial v4 en Home y Layout, con jerarquía TV-first, navegación lateral y móvil refinada, tarjetas de categorías y canales más amplias, nuevos estados de foco accesibles y compatibilidad con movimiento reducido. Se añadió una prueba de identidad para verificar la activación del sistema.

Las tres ejecuciones terminaron correctamente:
- Web/PWA: [50090554897](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50090554897) — validación IPTV (273 fuentes, 4 señales destacadas), TypeScript, ESLint, suite automatizada y smoke test Express correctos; artefactos PWA (5.134.748 bytes) y vista previa (5.175.679 bytes).
- Android Debug: [50090555105](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50090555105) — validaciones, pruebas, sincronización Capacitor y APK Debug correctos; artefacto (9.320.738 bytes). No es APK firmado de distribución.
- Windows x64: [50090554852](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50090554852) — validaciones, pruebas, construcción de instaladores 2.5.9 y 2.6.0, actualización entre versiones con datos locales conservados, origen local persistente, arranque Electron, smoke test de API, instalación y desinstalación correctos; artefacto (99.601.689 bytes). Firma Authenticode: NotSigned.

Se revisaron jobs, pasos, logs y artefactos. No quedaron ejecuciones activas ni en cola. La siguiente tanda mejora las imágenes reales de las tarjetas y unifica las secciones de TV, Cine, Radio y Favoritos.
 
---

## Tanda de sistema visual y hero — commit 526180a (17 de diciembre de 2026)

La quinta tanda separó el nuevo sistema de estilos en `src/styles/miltvplus-tv-design.css`, limpió los bloques añadidos de `src/index.css`, sustituyó el fondo genérico del hero por una composición gráfica original y añadió una variante visual explícita al reproductor para mantener el progreso rojo del reproductor privado. Se actualizaron las pruebas de marca y navegación.

Las tres ejecuciones terminaron correctamente:
- Web/PWA: [50081131355](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50081131355) — éxito en IPTV, TypeScript, ESLint, pruebas, compilación PWA, verificación y smoke test de API; artefactos `MILTVPLUS-web-PWA` (5.133.084 bytes) y `MILTVPLUS-web-preview` (5.174.015 bytes).
- Android: [50081131195](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50081131195) — éxito en validaciones, pruebas, compilación y publicación del APK Debug (9.317.345 bytes).
- Windows: [50081131114](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50081131114) — éxito en validaciones, pruebas, compilación de instaladores anterior y actual, verificación y smoke test de API local; artefacto x64 publicado (99.601.958 bytes).

No quedaron ejecuciones queued ni in_progress. Se documenta por separado la matriz de capacidades y dependencias pendientes para no simular funciones que requieren proveedores reales.

---

## Tanda de arranque y reproductor — commit 55416dc (17 de diciembre de 2026)

La cuarta tanda sustituyó el panel inicial saturado por una pantalla de arranque cinematográfica, con progreso real, resumen del dispositivo y diagnóstico desplegable. También armonizó el progreso del reproductor con el aqua de MILTVPLUS. Los tres workflows terminaron correctamente:
- Web/PWA: [50079005085](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50079005085) — éxito en IPTV, TypeScript, ESLint, pruebas, compilación PWA, verificación y smoke test de API; artefactos `MILTVPLUS-web-preview` (5.173.614 bytes) y `MILTVPLUS-web-PWA` (5.132.683 bytes).
- Android: [50079004912](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50079004912) — éxito en validaciones, pruebas, compilación y publicación del APK Debug (9.316.675 bytes).
- Windows: [50079005157](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50079005157) — éxito en validaciones, pruebas, instaladores anterior y actual, verificación y smoke test de API local; artefacto x64 publicado (99.600.509 bytes).

No quedaron ejecuciones queued ni in_progress. La siguiente tanda extrae los acabados visuales en un sistema de estilos independiente, sustituye el fondo genérico del hero por arte original de marca y conserva la variante roja del reproductor privado.

---

## Tanda de TV en Vivo y catálogo — commit 0ca74e0 (17 de diciembre de 2026)

La tercera tanda llevó los carruseles horizontales a TV en Vivo, filtros, categorías, Modo Cine y Favoritos, y unificó el acabado visual de Configuración. Las tres ejecuciones terminaron correctamente:
- Web/PWA: [50076710674](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50076710674) — éxito en IPTV, TypeScript, ESLint, pruebas, compilación PWA, verificación de archivos, smoke test de API y publicación de artefactos.
- Android: [50076710680](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50076710680) — éxito en todas las validaciones, pruebas, compilación y publicación del APK Debug (9.315.352 bytes).
- Windows x64: [50076710561](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50076710561) — éxito en todas las validaciones, pruebas, compilación del instalador anterior y actual, verificación del paquete y smoke test de API; instalador x64 publicado (99.601.538 bytes).

Artefactos Web: `MILTVPLUS-web-preview` (5.172.693 bytes) y `MILTVPLUS-web-PWA` (5.131.762 bytes). No quedaron ejecuciones queued ni in_progress. La siguiente tanda simplifica visualmente el inicio con una pantalla cinematográfica que conserva los diagnósticos reales bajo demanda y armoniza los controles del reproductor con la identidad turquesa de MILTVPLUS.

---

## Tanda de navegación y pruebas — commit 9c7bd6f (17 de diciembre de 2026)

La segunda tanda actualizó la prueba de navegación móvil para reflejar las nueve secciones desplazables y corrigió la semántica de las regiones de carrusel. Resultado: los tres workflows terminaron correctamente.

- Web/PWA: [50074906270](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074906270) — éxito; validación IPTV, TypeScript, ESLint, 154 pruebas, compilación PWA, verificación de archivos, smoke test de API y dos artefactos publicados.
- Android: [50074905978](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074905978) — éxito; validaciones y 154 pruebas aprobadas, compilación y publicación de `MILTVPLUS-debug.apk` (9.314.712 bytes).
- Windows: [50074905989](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074905989) — éxito; validaciones y 154 pruebas aprobadas, compilación del runtime, instalador anterior 2.5.9, instalador actual 2.6.0, verificación de archivos y smoke test de API local empaquetada; artefacto x64 publicado (99.600.567 bytes).

Artefactos Web: `MILTVPLUS-web-preview` (5.172.199 bytes) y `MILTVPLUS-web-PWA` (5.131.268 bytes). No quedaron ejecuciones queued ni in_progress. La tanda siguiente extiende el patrón de carruseles a TV en Vivo, categorías, Modo Cine y Favoritos, y unifica el acabado visual de Configuración.

---

## Tanda de rediseño visual — commit 1fd7f19 (17 de diciembre de 2026)

La primera tanda reorganizó la portada en carruseles horizontales, actualizó las tarjetas panorámicas y amplió la navegación móvil para incluir Deportes, Infantil y Música. También ajustó el ancho de la navegación lateral, el ancho de lectura principal y la barra superior.

Las tres ejecuciones naturales del commit terminaron; ninguna generó artefactos porque la suite se detuvo en una expectativa obsoleta:
- Web/PWA: [50074412069](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074412069) — 153/154 pruebas; falló la expectativa de navegación móvil.
- Android: [50074411346](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074411346) — 153/154 pruebas; mismo fallo.
- Windows x64: [50074411967](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50074411967) — 153/154 pruebas; mismo fallo.

En las tres plataformas, IPTV, TypeScript y ESLint pasaron. El fallo estaba en `tests/sidebarRemoteNavigation.test.ts`, que exigía el antiguo filtro `MOBILE_MENU_ITEMS`. La navegación ampliada es intencional: ahora las nueve secciones son accesibles desde una barra móvil desplazable. La siguiente tanda actualiza la prueba para validar el comportamiento nuevo y ajusta la semántica de los carruseles de Inicio. No se reintentaron workflows ni se generaron artefactos.

---

## Reconciliación de las tandas de rediseño — 17 de diciembre de 2026

### Commit `8483742` — primera publicación visual

Las tres ejecuciones naturales terminaron con fallo en TypeScript antes de las pruebas y compilaciones de plataforma: Web/PWA [50063145662](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145662), Android [50063145631](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145631) y Windows [50063145617](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145617). No se generaron artefactos. La causa fue una serialización incorrecta de delimitadores de plantillas JSX en `HomeView.tsx`, `Sidebar.tsx` y `BrandLogo.tsx`.

### Commit `cd0d4c6` — corrección de sintaxis

La ejecución Web/PWA [50063753534](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063753534) superó TypeScript y ESLint, pero falló en pruebas de presentación: una expectativa seguía usando el foco champagne anterior, otra buscaba las clases/atributos de las tarjetas de Home y otra dependía del identificador textual `e` en el controlador de flechas. El log de Web confirmó esos fallos.

Los runs Android [50063754596](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063754596) y Windows [50063753466](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063753466) se habían observado en ejecución, pero sus registros dejaron de estar disponibles mediante la API de GitHub al reconciliar el lote. No fue posible confirmar su conclusión final, revisar todos sus pasos ni verificar artefactos. **No se consideran validados ni exitosos.** Tampoco se reintentaron.

### Recuperación visual y de empaquetado nativo

La siguiente tanda repara las expectativas realmente obsoletas sin debilitar la navegación accesible, restituye los hooks de las tarjetas de categorías, amplía la navegación de escritorio a Deportes/Infantil/Música y unifica los componentes de Home, TV en Vivo, Cine, Radio y Favoritos con la paleta original midnight/aqua/coral. También alinea el icono SVG/PWA, el lanzador y splash Android vectoriales y el splash de Windows. Se mantienen los flujos de reproducción, el PIN local y los datos existentes.

La recuperación solo se considera validada cuando se verifiquen los tres workflows naturales de Web/PWA, Android y Windows del nuevo commit, incluidos sus jobs, pasos, logs y artefactos. La ausencia de un run no se interpretará como éxito.

---

## Cierre de la tanda de diseño 8483742 — 17 de diciembre de 2026

El commit `848374245af81a36585b463263008d05d7f71bba` publicó la primera renovación de Inicio, navegación, cabecera, marca y sistema visual. Las tres ejecuciones naturales de plataforma terminaron; ninguna produjo artefactos porque falló la validación TypeScript:

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [50063145662](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145662) | Falló en TypeScript; ESLint, pruebas y build omitidos. |
| Android | [50063145631](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145631) | Falló en TypeScript; pruebas y compilación APK omitidas. |
| Windows x64 | [50063145617](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/50063145617) | Falló en TypeScript; pruebas, empaquetado y smoke test omitidos. |

El diagnóstico común fue la conservación de barras invertidas delante de delimitadores de plantillas JSX en `HomeView.tsx`, `Sidebar.tsx` y `BrandLogo.tsx`. El origen fue la serialización de las cadenas fuente al crear los archivos. No hubo reintentos, cancelaciones ni artefactos de plataforma. La corrección de esos delimitadores y su validación CI se incluyen en la tanda siguiente; hasta que las tres plataformas pasen, el rediseño no se considera validado.

---

## Rediseño de experiencia visual MILTVPLUS — tanda en validación

Se inicia una renovación de la portada, navegación y lenguaje visual para construir una experiencia de televisión más editorial y clara, inspirada en patrones generales de descubrimiento de servicios FAST/CTV, sin copiar marca, recursos ni pantallas de Pluto TV. La dirección visual propia de MILTVPLUS utiliza fondos tinta azul profunda, superficies en capas, acentos aqua y coral, iconografía coherente y tarjetas de contenido con jerarquía clara.

Alcance de esta tanda: portada de Inicio, navegación lateral y móvil, cabecera, marca SVG y base visual CSS; se conserva el comportamiento real de las secciones, el control remoto, los datos locales y los flujos existentes. Las comprobaciones de Web/PWA, Windows y Android quedan pendientes de las ejecuciones naturales del commit. No se fuerzan workflows adicionales.

**Criterio de aceptación:** revisar las tres compilaciones y pruebas, comprobar la portada responsive y la navegación por mando/teclado en un dispositivo real. La renovación visual es progresiva: las pantallas internas se unificarán en tandas posteriores sin introducir datos, proveedores ni funciones ficticias.

---

# Estado de MILTVPLUS

## Última validación de CI — commit documental 28651a0 (16 de diciembre de 2026)

El commit `28651a0af8415dd0f8e75378b85c3bfc47c7be0e` actualizó el registro de clasificación de streams firmados. Las tres ejecuciones naturales de plataforma terminaron con conclusión `success`; se revisaron sus jobs y pasos. En esta ejecución documental no se introdujeron cambios de código; el último commit de código sigue siendo `2c5e8e5`.

| Plataforma | Ejecución | Resultado y artefacto |
|---|---:|---|
| Windows x64 | [49932512184](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49932512184) | Éxito: catálogo IPTV, TypeScript, ESLint, pruebas automatizadas, build web, bundle Express local, sintaxis Electron, instaladores fixture/actual y smoke test de API empaquetada. Artefacto `MILTVPLUS-Windows-x64-Installer` (99.597.797 bytes); instalador de CI sin firma Authenticode comercial. |
| Android | [49932512182](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49932512182) | Éxito: catálogo IPTV, TypeScript, ESLint, pruebas automatizadas, build web, sincronización Capacitor y APK Debug. Artefacto `MILTVPLUS-debug.apk` (9.311.320 bytes); no es release firmada. |
| Web/PWA | [49932512118](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49932512118) | Éxito: catálogo IPTV, TypeScript, ESLint, pruebas automatizadas, build PWA/Vercel, verificación de salida y smoke test Express API 2.6.0. Artefactos `MILTVPLUS-web-PWA` (5.129.589 bytes) y `MILTVPLUS-web-preview` (5.170.520 bytes). |

No hubo reintentos ni cancelaciones. Las 100 ejecuciones más recientes consultadas estaban completadas; no se detectaron ejecuciones `queued` o `in_progress`. La compilación correcta no sustituye las pruebas físicas de Windows y Android TV/TV Box. La auditoría IPTV dedicada no se disparó en este commit documental.

## Cierre de la tanda efd0c19 — 16 de diciembre de 2026

- Commit: `efd0c19faa8d5138b823476e266e73259fccaa0b` — `fix(iptv): hide streams with repeated confirmed 404s`.
- Se añadieron siete fuentes con HTTP 404 confirmado en dos auditorías consecutivas al filtro de URLs exactas; Azahares ya estaba confirmada anteriormente.
- Web/PWA [49862576941](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49862576941), Android [49862576989](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49862576989) y Windows [49862576886](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49862576886) fallaron en su paso de pruebas automatizadas: 134/135. La nueva prueba M3U construyó el texto con el separador literal `\\n` en lugar de saltos de línea reales. TypeScript, ESLint y la validación del catálogo IPTV pasaron; los pasos de build y empaquetado posteriores quedaron omitidos.
- El job Windows también quedó marcado como fallido en `Run automated tests`; la descarga de sus logs devolvió HTTP 404 desde la API de GitHub, por lo que no se pudo recuperar el detalle textual de ese job. No se reintentó ningún workflow.
- El workflow IPTV [49862576892](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49862576892) terminó correctamente. La muestra programada comprobó 15 listas, 40.859 canales parseados y 120 streams únicos de directorio: 95 aprobados, 3 fallidos y 26 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos de vídeo (4/4).
- El informe IPTV quedó publicado como artefacto `MILTVPLUS-iptv-health-report` (4.687 bytes). Los artefactos Windows, Android y Web no se generaron porque sus pasos de build se omitieron tras el fallo de pruebas.
- Vercel desplegó el commit como `READY` en producción; `/` y `/api/app/version` respondieron HTTP 200. La versión anunciada sigue siendo 2.6.0; no hay APK firmado publicado y Cine Playback sigue sin proveedor configurado.
- Corrección incluida en el lote siguiente: el fixture M3U ahora usa saltos de línea reales. Se mantiene la exclusión exacta de las fuentes 404 y la prueba de que los fallos 403, TLS y timeout continúan visibles. La validación de este arreglo queda pendiente de la tanda actual.


**Última revisión del repositorio:** 17 de diciembre de 2026  
**Último lote de CI completamente validado:** commit `7d199ea99e73f2b9ccad51fa580ba129aa923647` (4/4 workflows correctos, incluidos Web/PWA, Android, Windows y auditoría IPTV exhaustiva). Los commits visuales posteriores `8483742` y `cd0d4c6` no se consideran validados.  
**Último commit de código validado:** `7d199ea99e73f2b9ccad51fa580ba129aa923647`  
**Inventario de Git:** 172 archivos versionados en el árbol recursivo de `main` (172 blobs; 221 entradas incluyendo directorios; revisión del 16/12/2026).

## Última tanda de código validada — commit 5ca11ac (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; no quedaron ejecuciones activas ni en cola. Web/PWA, Android y Windows ejecutaron **135/135 pruebas (0 fallos)**. Se revisaron los jobs, pasos, logs y artefactos.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49824819421](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49824819421) | Éxito: validación IPTV (273 listas y 4 señales destacadas), TypeScript, ESLint, 135/135 pruebas, build web, bundle Express local, instaladores fixture 2.5.9 y actual 2.6.0, smoke test de API empaquetada, actualización in-place 2.5.9 → 2.6.0 conservando datos/localStorage y origen local, segundo inicio y desinstalación NSIS. El instalador de CI quedó sin firma Authenticode comercial; publicación de release firmada omitida. |
| Android | [49824819285](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49824819285) | Éxito: validación IPTV, TypeScript, ESLint, 135/135 pruebas, build web, sincronización Capacitor y APK Debug. Los pasos de release firmada APK/AAB fueron omitidos al no ser una etiqueta de release. |
| Web/PWA | [49824819276](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49824819276) | Éxito: validación IPTV, TypeScript, ESLint, 135/135 pruebas, build PWA/Vercel, verificación de salida, smoke test Express y artefactos de preview. |

### Artefactos de la tanda 5ca11ac

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.032 bytes. El instalador de validación fue generado como `MILTVPLUS-Setup-2.6.0-x64.exe`; Authenticode: `NotSigned`.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.794 bytes. Es Debug, no release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.128.765 bytes.
- Vista previa `MILTVPLUS-web-preview`: ZIP de 5.169.696 bytes.

La prueba de actualización usó una fixture reproducible 2.5.9 construida en Windows Server 2025, no una release histórica distribuida. Instaló 2.5.9, sembró localStorage y preferencias de reproducción, actualizó in-place a 2.6.0, verificó el mismo origen local y la persistencia de los datos después de un segundo inicio, y desinstaló. El log confirmó el puerto local 54247. Esto no sustituye la prueba física en la PC Windows del titular.

El cambio de código evita ejecutar dos derivaciones PBKDF2 al cambiar el PIN parental: `SettingsView` delega la verificación del PIN anterior a `setLocalParentalPin`, que conserva el bloqueo por intentos y el rechazo seguro de registros dañados.

## Última tanda documental validada — commit d4adca5 (16 de diciembre de 2026)

Las tres ejecuciones del commit documental terminaron correctamente. Web/PWA, Android y Windows ejecutaron **135/135 pruebas, sin fallos**. Se revisaron los jobs, todos los pasos, logs y artefactos; no quedaron ejecuciones activas.

| Plataforma | Run | Resultado |
|---|---:|---|
| Web/PWA | [49822686794](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49822686794) | Éxito: validación IPTV (273 listas y 4 señales destacadas), TypeScript, ESLint, 135/135 pruebas, build PWA, comprobación de archivos y smoke test de API Express 2.6.0. |
| Android | [49822686599](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49822686599) | Éxito: 135/135 pruebas, build web, sincronización Capacitor y APK Debug. Los pasos de firma y publicación APK/AAB quedaron omitidos por no ser una ejecución de release. |
| Windows x64 | [49822686242](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49822686242) | Éxito: 135/135 pruebas, runtime Electron/API local, instaladores 2.5.9 y 2.6.0, actualización in-place, persistencia y segundo inicio, verificación de API empaquetada y desinstalación. La publicación firmada quedó omitida. |

### Artefactos descargados y verificados

Los tres ZIP se descargaron y pasaron `ZipFile.testzip()` sin errores. Sus SHA-256 coinciden con los digests publicados por GitHub Actions.

- Windows `MILTVPLUS-Windows-x64-Installer`: 99.597.460 bytes; contiene `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.598.934 bytes. Authenticode: `NotSigned`.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.873 bytes; contiene `MILTVPLUS-debug.apk` de 9.783.807 bytes. Es Debug, no release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: 5.128.829 bytes; preview web: 5.169.760 bytes.

La actualización Windows 2.5.9 → 2.6.0 conservó la marca real de localStorage, el perfil del usuario y el puerto/origen local estable **55872**, validó un segundo inicio y completó la desinstalación. Es una prueba automatizada con fixture en Windows Server, no sustituye la instalación/actualización en la PC física del titular. El instalador sigue sin firma comercial.

## Última tanda de código validada — commit 2e4993e (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron sus jobs, pasos, logs y artefactos. Web/PWA, Windows y Android ejecutaron **135/135 pruebas (0 fallos)**. No quedaron ejecuciones activas ni en cola al cerrar la tanda.

| Plataforma | Run | Resultado |
|---|---:|---|
| Web/PWA | [49816420905](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49816420905) | Éxito: validación IPTV (273 listas, 4 señales destacadas), TypeScript, ESLint, 135/135 pruebas, build PWA, verificación de salida y smoke test de Express API 2.6.0. |
| Windows x64 | [49816420904](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49816420904) | Éxito: TypeScript, ESLint, 135/135 pruebas, build Electron/API local, instaladores de fixture 2.5.9 y actual 2.6.0, verificación del paquete, actualización in-place 2.5.9 → 2.6.0 conservando localStorage/datos y puerto local 50638, segundo inicio y desinstalación NSIS. Authenticode sin certificado; publicación de release firmada omitida. |
| Android | [49816420846](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49816420846) | Éxito: TypeScript, ESLint, 135/135 pruebas, build web, sincronización Capacitor y APK Debug. Los pasos de release APK/AAB firmados quedaron omitidos por ser una ejecución de rama, no una etiqueta de release. |

### Artefactos de la tanda 2e4993e

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.448 bytes. Instalador de CI sin firma Authenticode comercial.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.875 bytes. Es Debug, no release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.128.829 bytes.
- Vista previa web `MILTVPLUS-web-preview`: ZIP de 5.169.760 bytes.

El cambio de código mejora la selección y persistencia del idioma de audio cuando los manifiestos HLS no informan un código de idioma utilizable, pero sí incluyen una etiqueta como “English”, “Español” o “Português”. Los códigos explícitos no compatibles no se sobrescriben por coincidencias engañosas en las etiquetas. Las pruebas cubren metadatos ausentes, códigos ISO, etiquetas, selección manual y fallback.

La validación de actualización Windows es automatizada en Windows Server 2025 y usa una fixture 2.5.9; no sustituye la prueba física en la PC del titular ni la actualización desde una release histórica realmente distribuida. El APK sigue siendo Debug y no se ha probado físicamente en Android TV/TV Box.

## Última tanda de código validada — commit 57e5665 (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron jobs, pasos, logs y artefactos. Las tres plataformas ejecutaron 131/131 pruebas (0 fallos). No quedaron ejecuciones activas ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49805005603](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49805005603) | Éxito: TypeScript, ESLint, 131/131 pruebas, build Electron/API local, instaladores 2.5.9/2.6.0, verificación de API/HTML/JavaScript, actualización in-place 2.5.9 → 2.6.0 conservando localStorage/datos y puerto local 57876, segundo inicio y desinstalación NSIS. Authenticode: **NotSigned**; publicación firmada omitida. |
| Web/PWA | [49805005687](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49805005687) | Éxito: TypeScript, ESLint, 131/131 pruebas, build PWA, salida verificada y smoke test de API Express 2.6.0. |
| Android | [49805005716](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49805005716) | Éxito: TypeScript, ESLint, 131/131 pruebas, sincronización Capacitor y APK Debug generado. Release firmado omitido. |

### Artefactos de la tanda 57e5665

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.598.321 bytes; ejecutable NSIS `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.599.820 bytes. Sin firma Authenticode.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.507 bytes; APK extraído de 9.783.335 bytes. Es Debug, no release firmada.
- Web/PWA: ZIP `MILTVPLUS-web-PWA` de 5.128.405 bytes y vista previa `MILTVPLUS-web-preview` de 5.169.336 bytes.

El cambio corrige un salto de línea escapado literalmente en el JSX de Zona Privada y añade una aserción de regresión para impedir que reaparezca. La prueba Windows se ejecutó en Windows Server 2025 y no sustituye la instalación física en el equipo del titular ni en Android TV/TV Box. Se registraron avisos no bloqueantes de sdkmanager/Gradle y tamaño de chunk de Vite; no hubo fallos.

## Última tanda de código validada — commit 2858e7c (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron jobs, pasos, logs y artefactos. Las tres plataformas ejecutaron 131/131 pruebas (0 fallos). No quedaron ejecuciones activas ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49803374107](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49803374107) | Éxito: TypeScript, ESLint, 131/131 pruebas, runtime Electron, API local empaquetada, instaladores 2.5.9/2.6.0, verificación de HTML/JavaScript, actualización in-place 2.5.9 → 2.6.0 conservando localStorage/datos y puerto local 52202, segundo inicio y desinstalación NSIS. Instalador Authenticode: **NotSigned**; publicación firmada omitida. |
| Web/PWA | [49803374459](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49803374459) | Éxito: TypeScript, ESLint, 131/131 pruebas, build PWA, salida verificada y smoke test de API Express 2.6.0. |
| Android | [49803374066](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49803374066) | Éxito: TypeScript, ESLint, 131/131 pruebas, sincronización Capacitor y APK Debug generado. Release firmado omitido. |

### Artefactos de la tanda 2858e7c

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.049 bytes; ejecutable `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.598.508 bytes. Sin firma Authenticode.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.528 bytes; APK extraído de 9.783.355 bytes. Es Debug, no release firmada.
- Web/PWA: ZIP `MILTVPLUS-web-PWA` de 5.128.410 bytes y vista previa `MILTVPLUS-web-preview` de 5.169.341 bytes.

El cambio de código integra el rediseño visual de las tarjetas de Inicio y Zona Privada, añade estados accesibles para el canal seleccionado y los modos de importación, etiquetas accesibles en los campos privados y respeta movimiento reducido. La nueva prueba visual/regresión forma parte de las 131 pruebas. El APK y los instaladores son artefactos de CI; no sustituyen la prueba física en el equipo Windows del titular ni en un Android TV/TV Box real.

## Última tanda de código validada — commit 8e5e9c8 (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron los jobs, pasos, logs y artefactos. Las tres plataformas ejecutaron 128/128 pruebas (0 fallos). No quedaron ejecuciones activas ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49794479953](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49794479953) | Éxito: TypeScript, ESLint, 128/128 pruebas, build Electron, smoke test del runtime/API local, instalación y desinstalación NSIS. Instaló una fixture 2.5.9 y actualizó in-place a 2.6.0; conservó una marca de datos de usuario/localStorage y el origen local en el puerto 62115 durante el segundo inicio. Instalador Authenticode: **NotSigned**; job separado de publicación omitido. |
| Web/PWA | [49794479836](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49794479836) | Éxito: TypeScript, ESLint, 128/128 pruebas, build PWA, validación de salida y smoke test de Express API 2.6.0. |
| Android | [49794479821](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49794479821) | Éxito: TypeScript, ESLint, 128/128 pruebas, sincronización Capacitor y APK Debug generado. |

### Artefactos de la tanda 8e5e9c8

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.596.737 bytes; ejecutable NSIS `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.598.463 bytes. Sin firma Authenticode.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.308.060 bytes. Es Debug, no release firmada.
- Web/PWA: ZIP `MILTVPLUS-web-PWA` de 5.126.306 bytes y vista previa `MILTVPLUS-web-preview` de 5.167.237 bytes.

El cambio de código agrega y aplica la selección de subtítulos guardada a las pistas nativas de `HTMLMediaElement`, reacciona a altas/bajas/cambios de pistas y prueba selección por idioma, fallback y desactivación. La prueba Windows fue automatizada en Windows Server 2025 y no sustituye la instalación y actualización en el equipo físico del titular ni en una TV Box real.

## Última tanda de código validada — commit 428d2c4 (16 de diciembre de 2026)

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron los jobs, pasos, logs y artefactos. No quedaron ejecuciones activas ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49792231953](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49792231953) | Éxito: instalador 2.6.0 generado (99.595.537 bytes), smoke test del runtime/API local y actualización automatizada 2.5.9 → 2.6.0 con persistencia de localStorage y segundo inicio. Authenticode: **NotSigned**. El job de publicación quedó omitido. |
| Web/PWA | [49792231696](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49792231696) | Éxito: TypeScript, ESLint, 125/125 pruebas, validación de 273 listas IPTV, build PWA y smoke test de Express API 2.6.0. |
| Android | [49792231650](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49792231650) | Éxito: TypeScript, ESLint, 125/125 pruebas, sincronización Capacitor y APK Debug generado. |

### Artefactos de la tanda 428d2c4

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.593.785 bytes; ejecutable NSIS de 99.595.537 bytes. Sin firma Authenticode.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.308.044 bytes. Es Debug, no release firmada.
- Web/PWA: ZIP `MILTVPLUS-web-PWA` de 5.126.271 bytes y vista previa de 5.167.202 bytes.

La prueba Windows fue automatizada en Windows Server 2025 y no sustituye la instalación y actualización en el equipo físico del titular. El cambio del commit sincroniza las pistas nativas de subtítulos cuando el navegador agrega, elimina o modifica pistas.

## Última tanda de código validada — commit cb850eb (16 de diciembre de 2026)

Las tres ejecuciones automáticas de este commit terminaron con conclusión `success`; se revisaron los jobs, pasos, logs y artefactos. No quedó ninguna ejecución activa ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49696326339](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49696326339) | Éxito: TypeScript, ESLint, 125 pruebas, runtime web, API local empaquetada, instaladores 2.5.9/2.6.0 y actualización automatizada 2.5.9 → 2.6.0 conservando localStorage y puerto local entre dos inicios. |
| Android | [49696326473](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49696326473) | Éxito: 125 pruebas, sincronización Capacitor y APK Debug generado. |
| Web/PWA | [49696326467](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49696326467) | Éxito: 125 pruebas, build PWA y smoke test de Express API 2.6.0. |

### Artefactos de la tanda cb850eb

- Windows x64 Installer ZIP: 99.594.374 bytes; ejecutable `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.596.102 bytes. Authenticode: **NotSigned**.
- Android `MILTVPLUS-debug.apk` ZIP: 9.307.992 bytes. Es Debug, no release firmada.
- Web/PWA ZIP: 5.126.286 bytes; vista previa: 5.167.217 bytes.

La prueba Windows fue automatizada en Windows Server 2025. Actualizó una fixture 2.5.9 a 2.6.0, comprobó que se conservara una marca real de localStorage y el mismo puerto del servidor local en dos inicios, y ejecutó la desinstalación. No sustituye la prueba física en el equipo del titular ni una actualización desde una release histórica distribuida. La firma comercial Authenticode y la publicación de release quedaron omitidas.

El cambio de código de este commit ejecuta la migración local inmediatamente y deja la limpieza best-effort del Service Worker heredado en segundo plano, para que la consulta del navegador no bloquee el inicio de la aplicación.

## Última tanda de documentación validada — commit fa6420b (16 de diciembre de 2026)

Las tres ejecuciones disparadas por el commit terminaron con conclusión `success`; no quedó ninguna activa ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49694774630](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49694774630) | Éxito: runtime, API local empaquetada y prueba de actualización automatizada 2.5.9 → 2.6.0. Datos de usuario/localStorage y puerto local conservados en dos inicios. |
| Android | [49694774519](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49694774519) | Éxito: suite automatizada, sincronización Capacitor y APK Debug generado. |
| Web/PWA | [49694774517](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49694774517) | Éxito: suite automatizada, build PWA, salida verificada y smoke test de Express API 2.6.0. |

### Artefactos de la tanda

- Windows: `MILTVPLUS-Windows-x64-Installer`, ZIP de 99.594.229 bytes; ejecutable `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.596.054 bytes. Authenticode: **NotSigned**.
- Android: `MILTVPLUS-debug.apk`, ZIP de 9.308.022 bytes. Es Debug, no release firmada.
- Web/PWA: `MILTVPLUS-web-PWA` de 5.126.287 bytes y `MILTVPLUS-web-preview` de 5.167.218 bytes.

La prueba Windows instaló una fixture 2.5.9 y la actualizó in-place a 2.6.0, verificando la marca real de localStorage creada por la versión anterior, el puerto del servidor local y la persistencia después de un segundo inicio. Es una prueba automatizada en Windows Server 2025; no sustituye la instalación/actualización en la PC física del titular ni una actualización desde una release histórica realmente distribuida. La firma de distribución fue omitida y el instalador está sin firmar. El job separado de publicación Windows fue omitido.

## Última tanda validada — commit 83d9336 (16 de diciembre de 2026)

Las cuatro ejecuciones del lote terminaron con conclusión `success`; no quedaron ejecuciones activas ni en cola al cerrar la tanda.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49693379515](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49693379515) | Éxito: 125 pruebas, validación IPTV, TypeScript/ESLint, runtime web y API local empaquetada. Generó instaladores NSIS 2.5.9 y 2.6.0; instaló la versión anterior y actualizó in-place a 2.6.0, verificando versión, persistencia de localStorage entre inicios y desinstalación. |
| Android | [49693379528](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49693379528) | Éxito: 125 pruebas, TypeScript/ESLint, sincronización Capacitor y APK Debug generado. |
| Web/PWA | [49693379553](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49693379553) | Éxito: 125 pruebas, TypeScript/ESLint, build PWA y smoke test de API Express local. |
| IPTV programado | [49693379540](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49693379540) | Éxito del workflow: 15 listas, 40.891 canales parseados, 120 URLs únicas de directorio más 4 señales destacadas; 92 pasaron, 6 fallaron y 26 quedaron inconclusas. FFmpeg decodificó 5 segundos de las 4 señales destacadas. Es una muestra programada, no una auditoría exhaustiva. |

### Artefactos de esta tanda

- Windows x64 Installer ZIP: 99.594.251 bytes. Ejecutable NSIS `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.596.053 bytes. Authenticode: **NotSigned**.
- Android Debug APK ZIP: 9.308.027 bytes. Es **Debug**, no release firmada.
- Web/PWA ZIP: 5.126.287 bytes; vista previa: 5.167.218 bytes.
- Informe IPTV: 4.706 bytes.

La prueba Windows generó una fixture instalable 2.5.9, sembró datos locales, instaló 2.6.0 sobre el mismo directorio y verificó que la marca creada por la versión anterior siguiera disponible después de la actualización y de un segundo inicio. También comprobó el desinstalador. Es una validación automatizada en Windows Server 2025, no una prueba física en la PC del titular ni una actualización desde una release histórica distribuida. El instalador no tiene firma Authenticode comercial.

### Cambios de código en 83d9336

- La limpieza de migración de Service Workers ahora se limita al worker heredado `/push-sw.js`; no consulta ni cancela suscripciones de workers ajenos a MILTVPLUS.
- Se agregó una prueba de regresión que verifica que un Service Worker no relacionado conserve su suscripción y registro.
- El contador del auditor IPTV exhaustivo avanza por cada stream comprobado, en lugar de actualizarse solo al terminar una lista grande.

## Última tanda validada — commit 4f7afd2 (16 de diciembre de 2026)

Las cuatro ejecuciones terminaron con conclusión `success`; no quedaron ejecuciones activas ni en cola.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49683776210](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49683776210) | Éxito: 120 pruebas, runtime y API local, instaladores NSIS 2.5.9 y 2.6.0, actualización 2.5.9 → 2.6.0 y persistencia de datos/puerto entre dos inicios. |
| Android | [49683776265](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49683776265) | Éxito: 120 pruebas, sincronización Capacitor y APK Debug compilado. |
| Web/PWA | [49683776360](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49683776360) | Éxito: 120 pruebas, build PWA, validación de salida y smoke test de API Express 2.6.0. |
| IPTV exhaustivo | [49683776377](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49683776377) | Éxito: 273 listas, 50.159 entradas, 9.823 URLs únicas de directorios; 7.107 pasaron, 746 fallaron, 1.974 inconclusas; FFmpeg 4/4. |

### Artefactos de esta tanda

- Windows x64 Installer ZIP: 99.593.354 bytes. Ejecutable NSIS 2.6.0: 99.595.166 bytes. Authenticode: **NotSigned**.
- Android Debug APK ZIP: 9.307.210 bytes. Es **Debug**, no release firmada.
- Web/PWA ZIP: 5.125.688 bytes; vista previa: 5.166.619 bytes.
- Informe IPTV: 229.726 bytes; contiene informes de salud y decodificación con URLs redactadas.

La actualización Windows automatizada usó una fixture 2.5.9 generada durante CI, conservó una marca de localStorage y el puerto del servidor local, y verificó un segundo inicio en 2.6.0. Esto no sustituye una actualización desde una antigua release pública ni la prueba en la PC física del titular.

### Resultado IPTV exhaustivo — 16/12/2026

- 273 listas únicas; 50.159 entradas parseadas; 9.823 URLs únicas de directorios comprobadas y 4 señales destacadas.
- 7.107 pasaron, 746 fallaron y 1.974 quedaron inconclusas; 66 listas vacías y 205 deduplicadas.
- Fallos: manifiesto 539, variante 84, segmento 123. Inconclusos: manifiesto 996, petición 613, timeout 274, segmento 60, variante 31.
- DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros pasaron HLS y decodificaron cinco segundos con FFmpeg, sin reintentos.
- No retirar fuentes de directorios por una única falla. Revisar 404/410 persistentes en ejecuciones separadas y conservar los resultados inconclusos como tales.

## Última tanda de CI — commit fcdbc3c (15 de diciembre de 2026)

Las cuatro ejecuciones asociadas al head actual de `main` terminaron con conclusión `success`. Se revisaron sus jobs y pasos; no quedaron ejecuciones activas ni en cola al registrar esta actualización.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49676799549](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49676799549) | Éxito: validación IPTV, TypeScript, ESLint, tests, runtime web, API local empaquetada, instalador NSIS y smoke test del paquete. |
| Android | [49676799611](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49676799611) | Éxito: validación IPTV, TypeScript, ESLint, tests, sincronización Capacitor y APK Debug. Los pasos de release firmada quedaron omitidos. |
| Web/PWA | [49676799645](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49676799645) | Éxito: TypeScript, ESLint, tests, build PWA, verificación de salida y smoke test de API Express. |
| IPTV | [49676799782](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49676799782) | Éxito del workflow de comprobación de streams y decodificación FFmpeg; revisar el informe del artefacto para el resultado individual de cada señal. |

Los tamaños que informa Actions corresponden a los ZIP de artefactos, no al ejecutable o APK extraído. El instalador Windows de CI no está firmado comercialmente y el APK es Debug; ninguno debe presentarse como release final.

### Cambios del commit fcdbc3c

- La navegación espacial del control remoto se centralizó en `tvSpatialNavigation.ts`, filtrando controles deshabilitados, ocultos, inertes o sin área visible antes de mover el foco.
- El foco inicial de Android TV/TV Box usa la misma selección de controles visibles.
- La prueba de decodificación IPTV repite una sola vez un fallo temporal y registra el número de intentos; no convierte un fallo persistente en éxito.
- Las pruebas automatizadas cubren la navegación espacial y la política de reintento.

## Tanda de documentación — commit c7bdfbe (15 de diciembre de 2026)

El commit actualizó únicamente el registro del proyecto. Sus tres workflows terminaron correctamente; no hubo ejecuciones pendientes al cerrar la tanda.

| Plataforma | Run | Resultado |
|---|---:|---|
| Windows x64 | [49678350194](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49678350194) | Éxito: instalador anterior de prueba, instalador actual, verificación de archivos, API local empaquetada, HTML/JavaScript y arranque de Electron. |
| Android | [49678350260](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49678350260) | Éxito: TypeScript, ESLint, tests, Capacitor y APK Debug. La release firmada quedó omitida por falta de secretos de firma. |
| Web/PWA | [49678350385](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49678350385) | Éxito: TypeScript, ESLint, tests, build PWA, verificación de salida y smoke test de Express. |

Artefactos ZIP publicados por esta tanda: Windows x64 99.593.764 bytes; Android Debug APK 9.306.600 bytes; Web/PWA 5.125.279 bytes y vista previa 5.166.187 bytes. Estos valores son tamaños de los ZIP descargables, no de los binarios extraídos. El instalador Windows sigue sin firma comercial y el APK es Debug.

La prueba de Windows instaló la fixture 2.5.9 y luego validó la actualización a 2.6.0 conservando el perfil local de prueba. Esto no sustituye una actualización desde un instalador histórico realmente distribuido ni la prueba en la PC física del titular.

### Resultado IPTV de la ejecución programada — 15/12/2026

- Modo: scheduled-sample, no full_audit.
- 15 listas consultadas; 40.883 entradas de directorio parseadas; 120 URLs únicas de directorio comprobadas.
- Total: 124 comprobaciones: 91 pasaron, 7 fallaron y 26 quedaron inconclusas.
- Las 4 señales destacadas pasaron la comprobación HLS; FFmpeg decodificó 5 segundos de cada una. No hubo reintentos.
- Los fallos/inconclusos de la muestra pertenecen a entradas de directorios públicos y reflejan respuestas 404, 403/5xx, DNS/TLS o timeout. No retirar una fuente dinámica por un único resultado; la auditoría exhaustiva sigue pendiente.
## Última tanda validada — commit 55f5004

Las cuatro ejecuciones que se dispararon por este commit finalizaron con conclusión `success`. No quedaron ejecuciones activas, en cola ni canceladas.

| Plataforma | Run | Resultado |
|---|---:|---|
| Web/PWA | [49674509313](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49674509313) | Éxito: TypeScript, ESLint, 111 tests, build PWA, verificación de salida y smoke test de API Express v2.6.0. |
| Android | [49674509320](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49674509320) | Éxito: TypeScript, ESLint, 111 tests, sincronización Capacitor y APK Debug compilado. Release APK/AAB omitidos por falta de disparador de etiqueta y credenciales de firma. |
| IPTV | [49674509359](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49674509359) | Éxito del workflow; el análisis de fuentes conserva fallos e inconclusos individuales descritos abajo. |
| Windows x64 | [49674509385](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49674509385) | Éxito: 111 tests, instalador NSIS, smoke test del API local y actualización automatizada 2.5.9 → 2.6.0 conservando datos locales. |

### Artefactos generados

- `MILTVPLUS-web-PWA`: 5.125.125 bytes.
- `MILTVPLUS-web-preview`: 5.166.033 bytes.
- `MILTVPLUS-debug.apk`: 9.306.386 bytes. Es **Debug**, no release firmada.
- `MILTVPLUS-Windows-x64-Installer`: 99.596.014 bytes. El ejecutable generado midió 99.597.755 bytes. Firma Authenticode: **NotSigned**.
- `MILTVPLUS-iptv-health-report`: 4.840 bytes.

Los artefactos de CI están publicados en sus respectivas páginas de Actions y tienen retención limitada. El instalador Windows sin firma es solo para validación y no debe distribuirse.

### Detalle IPTV de esta tanda

La comprobación programada examinó 15 listas, parseó 40.883 canales, probó 120 streams únicos de directorios y 4 señales destacadas (124 comprobaciones de streams en total):

- 92 pasaron, 7 fallaron y 25 quedaron inconclusos.
- Los fallos se repartieron entre manifiesto (4), variante (2) y segmento (1).
- Los inconclusos fueron manifiesto (11), petición (8) y timeout (6).
- Las 4 señales destacadas superaron el chequeo de manifiesto/segmento.
- La decodificación FFmpeg de 5 segundos pasó en 3/4 señales: DW Español, CNA Noticias y Canal 50 Morteros.
- Canal 26 no pudo decodificar el video en esa ejecución por datos H.264 corruptos. No se elimina por un fallo aislado: requiere repetir la prueba y contrastar el origen.

Los informes redactan las URLs: no exponen rutas, parámetros, fragmentos ni credenciales. Una petición HTTP o un manifiesto accesible no equivalen a reproducción decodificada.

## Cambios confirmados en 55f5004

- Los favoritos del catálogo Cine se reconocen como fichas informativas y vuelven a abrir su detalle; no se envían URLs vacías al reproductor.
- Se conserva el metadato CineItem al guardar el favorito, incluyendo el camino de recuperación para favoritos antiguos.
- Se amplió la cobertura de persistencia local y limpieza de artefactos antiguos; el restablecimiento general conserva el PIN parental +18.
- El comprobador de medios progresivos limita la respuesta a 2 KiB cuando los servidores ignoran `Range`; solo prueba acceso a los primeros bytes y no afirma decodificación completa.

## Alcance funcional actual

- **Web/PWA:** tipos, lint, tests, empaquetado y API local verificados en CI. Falta validar dominio/HTTPS, variables y actualización PWA en navegadores reales.
- **Windows x64:** Electron, servidor local y NSIS empaquetados. CI probó una actualización de una fixture 2.5.9 a 2.6.0 y persistencia de localStorage entre dos inicios. Falta instalar y actualizar físicamente en la PC del titular. El artefacto actual no está firmado.
- **Android/Android TV/TV Box:** proyecto Capacitor con launcher Leanback; el workflow ordinario genera APK Debug. La navegación por control remoto dispone de pruebas de código, pero falta validación física con D-pad, Back, reproducción, suspensión/reanudación y redes inestables.
- **Samsung Tizen y LG webOS:** pausados y fuera del alcance activo.
- **Modo Cine:** catálogo de metadatos informativo. No simular reproducción sin proveedor independiente y autorizado; se mantiene como última etapa.
- **IPTV:** existen listas globales, por país y categoría, más 4 señales destacadas. La auditoría exhaustiva del 16/12/2026 revisó 273 listas, procesó 50.159 entradas y comprobó 9.823 URLs únicas de directorios (7.107 pasaron, 746 fallaron y 1.974 quedaron inconclusas). Las cuatro señales destacadas pasaron HLS y decodificaron cinco segundos con FFmpeg. Los fallos e inconclusos de directorios requieren contraste antes de retirar fuentes.
- **Cuentas, perfiles, inicio de sesión, recuperación, MFA, notificaciones y sincronización:** retirados de la aplicación por decisión del titular; no reintroducirlos. La limpieza de migración conserva la eliminación de datos heredados en instalaciones anteriores. Favoritos, historial, preferencias, canales personalizados y PIN se guardan localmente.

La interfaz sigue siendo principalmente en español; la configuración de idioma no constituye todavía una traducción integral. Audio, subtítulos y calidad dependen de las pistas y variantes que ofrezca cada stream y del soporte del dispositivo.

## Pendientes reales — orden de trabajo

### 1. Android TV / control remoto
- El filtrado de foco para controles ocultos/deshabilitados ya está implementado y probado en CI; falta validar el D-pad en un Android TV/TV Box físico.
- Comprobar navegación entre sidebar, contenido, fichas, diálogos, reproductor y controles del sistema.
- Verificar Back, suspensión/reanudación y Wi-Fi inestable.

### 2. Windows y distribución
- En la PC física del titular: instalación limpia, actualización desde un instalador histórico real, persistencia de datos/preferencias y desinstalación.
- Para distribución: certificado Authenticode válido, secretos persistentes y release firmada. No distribuir el instalador de CI sin firma.

### 3. Android de distribución
- Configurar un keystore persistente propiedad del titular y los secretos de firma.
- Construir y validar APK/AAB de release con etiqueta versionada; instalar y actualizar en un Android físico. No entregar un APK Debug como versión final.

### 4. Reproductor
- Probar velocidad, calidad, audio, subtítulos y persistencia en streams que realmente publiquen esas pistas.
- Probar errores, reconexión, cambio de canal, salida/entrada de pantalla completa y suspensión/reanudación.

### 5. IPTV
- Revisar los 746 fallos y 1.974 inconclusos del informe exhaustivo; contrastar 404/410 repetidos en ejecuciones separadas.
- Mantener las cuatro señales destacadas aprobadas en la última decodificación; repetir pruebas periódicas para detectar regresiones.
- Incorporar únicamente fuentes con procedencia y autorización verificadas; que una lista sea pública no demuestra derechos de retransmisión.

### 6. Web y producción
- Verificar dominio HTTPS estable, API sin autenticación SSO de Preview, variables y actualización PWA en navegadores reales.

### 7. Modo Cine — última etapa
- Mantenerlo informativo hasta disponer de proveedor y fuentes audiovisuales autorizadas.
- No crear botones falsos ni presentar metadatos, pósters o tráilers como contenido reproducible.

## Dependencias externas

- Android release: keystore persistente y credenciales del titular.
- Windows release: certificado Authenticode PFX válido y contraseña.
- Pruebas físicas: PC Windows y dispositivo Android TV/TV Box.
- IPTV: fuentes de procedencia, derechos y disponibilidad regional verificadas.
- Modo Cine reproducible: proveedor autorizado de películas/episodios y credenciales propias.

## Cierre de lote — 16/12/2026
- Head validado: `0616bf23393060f7ac4da18c6a8277d7e1d20de7`.
- Se reforzó la protección del PIN local: registro ausente/válido/dañado, validación de metadatos, límite de iteraciones PBKDF2, bloqueo temporal con vencimiento acotado y rechazo de JSON corrupto.
- Los tres workflows del lote terminaron correctamente:
  - Web/PWA: [49811286813](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49811286813) — 133/133 pruebas.
  - Android: [49811286622](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49811286622) — 133/133 pruebas y APK Debug generado.
  - Windows: [49811286559](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49811286559) — 133/133 pruebas e instalador 2.6.0 generado.
- Windows verificó la API/HTML/JavaScript empaquetados, arranque Electron, actualización automatizada 2.5.9 → 2.6.0, conservación de datos y puerto `55655`, segundo inicio, instalación y desinstalación silenciosas. Instalador: 99.599.532 bytes; Authenticode: `NotSigned`.
- Artefactos descargados y verificados: Web PWA (5.128.565 bytes), preview web (5.169.496 bytes), APK Debug (9.783.519 bytes; ZIP 9.310.654 bytes) e instalador Windows (99.599.532 bytes; ZIP 99.598.020 bytes). Los cuatro ZIP superaron `unzip -t`; APK y EXE se reconocieron con sus formatos esperados.
- No quedaron ejecuciones activas o en cola al cerrar el lote.
- El PIN continúa siendo local por dispositivo y no es resistente a un usuario con acceso al perfil del dispositivo. No se reintrodujeron cuentas, perfiles, MFA, notificaciones ni sincronización remota.
- Pendientes: instalación y actualización física en la PC Windows del titular; pruebas reales de Android/Android TV/TV Box (D-pad, Back, foco, reproducción, audio, subtítulos, velocidad, suspensión/reanudación y redes inestables); repetir los ocho 404 de IPTV y verificar procedencia/derechos de cada fuente; firma comercial Windows y firma Android de distribución cuando existan credenciales. Samsung Tizen y LG webOS siguen pausados. Modo Cine queda para el final.


## Cierre de validación — commit 629159bd (16 de diciembre de 2026)

El commit `629159bd8585de14c74941da199d3451c0c594fe` corrigió el fixture M3U de la prueba de regresión: ahora construye la lista con saltos de línea reales. La corrección se publicó en un único commit y las cuatro ejecuciones disparadas por ese cambio terminaron con conclusión `success`; no quedaron ejecuciones activas o en cola.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| IPTV live source health | [49863479878](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49863479878) | Éxito: 15 listas, 40.859 canales de directorio parseados, 120 URLs únicas comprobadas; 97 pasaron, 2 fallaron y 25 quedaron inconclusas. Las cuatro señales destacadas tuvieron manifiesto/segmento accesibles. |
| Windows x64 | [49863479853](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49863479853) | Éxito: TypeScript, ESLint, 135/135 pruebas, runtime Electron/API, instaladores fixture 2.5.9 y 2.6.0, actualización in-place, conservación de datos y origen local, segundo inicio y desinstalación NSIS. |
| Android | [49863479835](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49863479835) | Éxito: TypeScript, ESLint, 135/135 pruebas, build web, sincronización Capacitor y APK Debug. Release APK/AAB firmada omitida porque no fue un disparo por etiqueta. |
| Web/PWA | [49863479722](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49863479722) | Éxito: TypeScript, ESLint, 135/135 pruebas, build PWA/Vercel, verificación de salida, smoke test Express y artefactos de preview. |

### Artefactos y límites de la tanda 629159bd

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.596.837 bytes; el instalador se generó correctamente, pero Authenticode informó `NotSigned`.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.310.937 bytes. Es APK Debug, no una release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.128.943 bytes; vista previa `MILTVPLUS-web-preview`: ZIP de 5.169.874 bytes.
- IPTV `MILTVPLUS-iptv-health-report`: ZIP de 4.673 bytes. FFmpeg decodificó cinco segundos de video en las cuatro señales destacadas: DW Español, CNA Noticias, Canal 26 y Canal 50 Morteros (4/4). La muestra de directorios es parcial; no equivale a una auditoría exhaustiva ni prueba disponibilidad en todas las regiones/dispositivos.
- La prueba de actualización Windows fue automatizada en Windows Server 2025 con una fixture 2.5.9, no con un instalador histórico distribuido ni en la PC física del titular. El log confirmó conservación de datos y origen local estable en el puerto 64887.
- La compilación web aún informa un chunk `vendor-hls` de 598,94 kB (187,01 kB gzip); se carga de forma separada del bundle principal. Es una advertencia de tamaño, no un fallo de compilación.

### Pendientes que bloquean una distribución final

- Instalar y probar Windows físicamente en la PC del titular; para distribución pública falta certificado Authenticode válido y su secreto protegido.
- Para Android/Android TV falta keystore persistente del titular y credenciales de firma; el APK Debug de CI sirve para pruebas, no para distribución/actualizaciones de producción.
- En Android TV/TV Box falta prueba física de D-pad, Back, reproducción, audio/subtítulos, suspensión/reanudación y Wi-Fi inestable.
- En IPTV, 2 resultados fallidos y 25 inconclusos requieren comprobación posterior; no retirar fuentes por respuestas regionales/temporales ni afirmar derechos de retransmisión por estar en listas públicas.
- Web/PWA requiere confirmar dominio HTTPS estable y API pública en un navegador/dispositivo real.
- Cuentas, perfiles, login, recuperación, MFA, push y sincronización siguen retirados según la instrucción del titular. Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y queda para el final.


## Cierre de validación — commit fe7cbc67 (16 de diciembre de 2026)

El commit `fe7cbc6756f1e17bfafe88a4f8d3d36af558a780` corrigió la navegación espacial del mando: las flechas ahora quedan limitadas al diálogo visible superior y no pueden mover el foco a la pantalla de fondo. Se añadieron pruebas unitarias y de integración para diálogos visibles, ocultos y superpuestos.

Las tres ejecuciones disparadas por el commit terminaron con conclusión `success`; se revisaron todos los jobs y pasos. No hubo pasos fallidos ni ejecuciones activas o en cola al cerrar la tanda.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Android | [49876323615](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49876323615) | Éxito: catálogo IPTV y parser, TypeScript, ESLint, 138/138 pruebas, build web, sincronización Capacitor y APK Debug. La release firmada APK/AAB quedó omitida (no fue una etiqueta de release ni se configuró keystore). |
| Web/PWA | [49876323584](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49876323584) | Éxito: catálogo IPTV y parser, TypeScript, ESLint, 138/138 pruebas, build PWA/Vercel, verificación de salida, smoke test de API Express y dos artefactos web. |
| Windows x64 | [49876323530](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49876323530) | Éxito: catálogo IPTV y parser, TypeScript, ESLint, 138/138 pruebas, runtime Electron/API, fixture 2.5.9, instalador 2.6.0, actualización entre versiones, conservación de datos/origen, segundo inicio y desinstalación NSIS. El job de publicación de release quedó omitido porque no fue una etiqueta. |

### Artefactos de la tanda fe7cbc67

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.599.035 bytes; instalador `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.600.520 bytes. Authenticode: `NotSigned`; no es un instalador firmado comercialmente.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.022 bytes; APK Debug extraída de 9.784.079 bytes. No es una release firmada para distribución.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.066 bytes; preview web: ZIP de 5.169.997 bytes.
- La actualización Windows automatizada 2.5.9 → 2.6.0 conservó los datos de usuario y el almacenamiento Chromium, mantuvo estable el origen local en el puerto 54943, sobrevivió a un segundo inicio y superó la desinstalación silenciosa.
- La auditoría IPTV no se disparó en esta tanda porque los cambios fueron de navegación y pruebas; las rutas modificadas no forman parte del filtro de ese workflow. No se cuenta como una ejecución IPTV ni como una nueva auditoría de señales.
- Los 138 tests pasaron en Android, Web y Windows. El test de empaquetado Smart TV sigue pausado conforme al alcance (Samsung Tizen y LG webOS).

### Pendientes después de fe7cbc67

- Prueba física en la PC Windows del titular (instalación limpia y actualización sobre una instalación real).
- Pruebas físicas Android/Android TV/TV Box con mando: foco en diálogos, D-pad, Back, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Firma Authenticode comercial y keystore Android persistente para releases de distribución.
- Repetir los ocho 404 IPTV y verificar procedencia/derechos de cada fuente; no afirmar disponibilidad universal.
- Confirmar dominio HTTPS estable y API pública para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y queda para el final. No se reintroducen cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.


## Cierre de validación — commit 37908c67 (16 de diciembre de 2026)

El commit `37908c673e3b96b6d24f862d5e96978756bb1458` corrigió la selección de subtítulos: ahora prioriza códigos ISO/BCP-47 explícitos y, cuando faltan, compara etiquetas por palabras normalizadas completas. Evita la colisión por subcadena que podía confundir `en` dentro de `French`; mantiene soporte para francés, portugués, japonés y etiquetas sin código.

Las tres ejecuciones terminaron con conclusión `success`; se revisaron todos los jobs y pasos, sin fallos. Cada plataforma ejecutó 27 archivos de prueba y obtuvo 141/141 aprobadas.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Android | [49880170374](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49880170374) | Éxito: catálogo IPTV/M3U, TypeScript, ESLint, 141/141 pruebas, build web, sync Capacitor y APK Debug. Release APK/AAB firmado omitido (sin etiqueta de release ni keystore configurado). |
| Web/PWA | [49880169885](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49880169885) | Éxito: catálogo IPTV/M3U, TypeScript, ESLint, 141/141 pruebas, build PWA/Vercel, verificación de salida, smoke test Express y artefactos web. |
| Windows x64 | [49880169732](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49880169732) | Éxito: catálogo IPTV/M3U, TypeScript, ESLint, 141/141 pruebas, Electron/API local, fixture de actualización, instalador 2.6.0 y smoke test del instalador. Release firmada omitida (no fue una etiqueta de release). |

### Artefactos de la tanda 37908c67

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.926 bytes; ejecutable `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.599.446 bytes. Authenticode: `NotSigned`; solo validación técnica.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.068 bytes; APK Debug extraída de 9.784.167 bytes. No es release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.148 bytes; preview web: ZIP de 5.170.079 bytes.
- El smoke test Windows comprobó la integridad del instalador y el arranque de la API local. La validación completa de actualización entre versiones se mantiene documentada en el cierre de `fe7cbc67`; este cambio de subtítulos no alteró el runtime de actualización.
- La auditoría IPTV no se disparó: el cambio afecta preferencias del reproductor y sus pruebas, fuera de las rutas del filtro IPTV. No se cuenta como auditoría nueva.
- Al cierre: 0 ejecuciones queued y 0 in_progress. Samsung Tizen/LG webOS continúan pausados; Modo Cine sigue reservado para el final; la prueba física en Windows y Android TV/TV Box continúa pendiente.


## Cierre de validación — commit f794040 (16 de diciembre de 2026)

El commit `f7940405a6b650960c385f5ad180b7e70a1582f0` corrige la recepción de teclas multimedia del reproductor cuando se abre dentro del diálogo superior de Modo Cine. El reproductor ahora recibe el foco al montarse dentro de un diálogo visible; la comprobación de ámbito permite las teclas multimedia solo si el reproductor enfocado pertenece al diálogo superior y mantiene bloqueados los reproductores que quedan detrás. Se agregaron pruebas unitarias y de integración Android TV.

Las tres ejecuciones de plataforma finalizaron con conclusión `success`. Se revisaron todos los jobs, pasos, logs y artefactos; no hubo pasos fallidos. Cada plataforma ejecutó 27 archivos de prueba y obtuvo 143/143 aprobadas.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [49901780770](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49901780770) | Éxito: catálogo IPTV (273 fuentes, 4 destacadas), TypeScript, ESLint, 143/143 pruebas, build PWA/Vercel, verificación de salida y smoke test Express. |
| Android | [49901780762](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49901780762) | Éxito: catálogo IPTV, TypeScript, ESLint, 143/143 pruebas, build web, sync Capacitor, APK Debug y artefacto. Los pasos de release APK/AAB firmado quedaron omitidos porque no fue una etiqueta de release y no se instaló un keystore de distribución. |
| Windows x64 | [49901780626](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49901780626) | Éxito: catálogo IPTV, TypeScript, ESLint, 143/143 pruebas, runtime Electron/API, fixture 2.5.9, instalador 2.6.0, verificación del instalador, smoke test API/HTML/JS y prueba NSIS de actualización/desinstalación. |

### Artefactos de la tanda f794040

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.596.575 bytes; ejecutable `MILTVPLUS-Setup-2.6.0-x64.exe` de 99.598.079 bytes. SHA-256 del ZIP: `2ad69e9b3bdd86f07f4f6687164185afc865c7071e2ab787e02dcf2bbabf82ae`. Authenticode: `NotSigned`; no es un instalador firmado comercialmente.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.127 bytes; APK Debug extraída de 9.784.299 bytes. SHA-256 del ZIP: `3b0fd29fe5d36fa8c4e6f5c35feec49b673a9dcfb89a30624332166d901af5d3`. No es una release firmada para distribución.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.257 bytes; preview web ZIP de 5.170.188 bytes. SHA-256 del paquete PWA: `6a9467a6962672302d4b8546efd73f83df712cd593f6b2c4afcc9c266e361aa1`.
- Los tres ZIP descargados se verificaron con `unzip -t`; el ejecutable Windows se identificó como instalador NSIS PE32 y el APK como paquete Android válido.
- Windows generó el instalador `NotSigned` (sin certificado comercial). La prueba automatizada instaló 2.5.9 y luego actualizó en el mismo directorio a 2.6.0 sin desinstalar; comprobó conservación de localStorage y preferencias, igualdad del puerto/origen local tras el upgrade y el segundo inicio, y desinstalación NSIS correcta. El smoke test del paquete comprobó API `/api/app/version`, HTML y JavaScript principal. Esto sigue siendo una prueba automatizada en runner, no una instalación física en la PC del titular.
- Vercel creó para el mismo SHA `f794040` un deployment `READY`, target `production`, con alias `https://miltvplus-preview.vercel.app`. No se verificó manualmente el funcionamiento interactivo en un navegador físico.
- La auditoría IPTV dedicada no se disparó porque los archivos modificados fueron reproductor, navegación y pruebas, fuera de los filtros de ese workflow. La validación del catálogo IPTV/M3U sí se ejecutó en las tres plataformas; no equivale a comprobar reproducción de cada fuente.
- Al cierre: 0 ejecuciones queued y 0 in_progress.

### Pendientes después de f794040

- Instalar y probar físicamente el instalador en la PC Windows del titular.
- Probar físicamente Android TV/TV Box con mando: foco en diálogo de Modo Cine, D-pad, Back, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Firma Authenticode comercial y keystore Android persistente para releases de distribución.
- Verificar disponibilidad real y derechos de las fuentes IPTV; no afirmar cobertura universal.
- Confirmar dominio HTTPS propio y API pública estable para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine permanece informativo y reservado para el final. No se reintroducen cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.

## Cierre de validación — commit b6134e3 (16 de diciembre de 2026)

El commit `b6134e3ad270b7d30166178c7e6117d8c48a03ff` corrigió una condición de carrera en la protección del PIN parental local. Después de cada derivación PBKDF2, la verificación vuelve a leer el registro y combina el intento con el contador más reciente; un intento paralelo ya no puede sobrescribir el contador de otro. Los cambios de PIN también verifican que el registro no haya sido reemplazado mientras se calculaba el nuevo hash. Se añadió una prueba con ocho verificaciones incorrectas simultáneas que exige activar el bloqueo temporal.

Las tres ejecuciones automáticas terminaron con conclusión `success`; se revisaron jobs, pasos, logs y artefactos. Cada plataforma ejecutó **144/144 pruebas (0 fallos)**. No quedaron ejecuciones activas ni en cola.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [49919769289](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49919769289) | Éxito: catálogo IPTV (273 listas y 4 destacadas), TypeScript, ESLint, 144/144 pruebas, build PWA/Vercel, verificación de salida y smoke test Express API 2.6.0. |
| Android | [49919769415](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49919769415) | Éxito: catálogo IPTV, TypeScript, ESLint, 144/144 pruebas, build web, sincronización Capacitor y APK Debug. Release APK/AAB firmado omitida porque no fue una etiqueta de release ni se configuró keystore de distribución. |
| Windows x64 | [49919769554](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49919769554) | Éxito: catálogo IPTV, TypeScript, ESLint, 144/144 pruebas, Electron/API local, fixture 2.5.9, instalador 2.6.0, verificación API/HTML/JS y prueba NSIS de actualización/desinstalación. |

### Artefactos de la tanda b6134e3

- Windows `MILTVPLUS-Windows-x64-Installer`: artefacto ZIP de 99.598.820 bytes, SHA-256 `f9d9428260aa99f71de3e546b00b8ea83f1c65aa8b41ec60b060c5c5abc6b7eb`. El instalador generado `MILTVPLUS-Setup-2.6.0-x64.exe` mide 99.600.353 bytes. Authenticode: `NotSigned`; no es un instalador firmado comercialmente.
- Android `MILTVPLUS-debug.apk`: artefacto ZIP de 9.311.226 bytes, SHA-256 `ff7bf95a5ca1ed1f7dc050d3e000fb52afc680616c88753aed7ea9ac7de573e7`. Es APK Debug, no release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.446 bytes, SHA-256 `6e35bc5b53a5196a4cb733901704e699762d0b7a57dbc54b9d10291ebc53ceca`.
- Preview web `MILTVPLUS-web-preview`: ZIP de 5.170.377 bytes, SHA-256 `e2def22f50cb9c8ca56d574d009fcf0dd8cdb5d6e2c821876c596451a7c04b1b`.
- La actualización Windows automatizada 2.5.9 → 2.6.0 conservó los datos de usuario y localStorage, mantuvo estable el origen local en el puerto `57881`, pasó un segundo inicio y la desinstalación NSIS. El smoke test comprobó la API local, HTML y JavaScript principal. Es una prueba automatizada en runner, no una instalación física en la PC del titular.
- La auditoría IPTV dedicada no se disparó porque el cambio afectó la protección del PIN y sus pruebas, fuera de los filtros de ese workflow. La validación estructural de catálogo/parser sí se ejecutó en las tres plataformas; no equivale a comprobar la reproducción de cada fuente.
- El PIN sigue siendo local por dispositivo y no protege frente a una persona con acceso al perfil del dispositivo. No se reintrodujeron cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.

### Pendientes después de b6134e3

- Instalar y probar físicamente Windows en la PC del titular.
- Probar físicamente Android TV/TV Box con mando: foco en diálogos, D-pad, Back, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Firma Authenticode comercial y keystore Android persistente para releases de distribución.
- Verificar disponibilidad real y derechos de las fuentes IPTV; no afirmar cobertura universal.
- Confirmar dominio HTTPS estable y API pública para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y reservado para el final.

## Cierre de validación — commit 63d4ce2 (16 de diciembre de 2026)

El commit `63d4ce26bea43a92b802d0b69f99ac30ef1ccbfa` corrigió la importación de señales directas con segmentos de URL mal codificados: el nombre ahora se decodifica de forma segura y un escape porcentual inválido ya no aborta la importación. También se aclaró el texto de la interfaz: la importación valida estructura M3U, HTTPS, duplicados y metadatos, pero no afirma que cada canal esté emitiendo ni que sea reproducible en todos los dispositivos.

Las tres ejecuciones de plataforma finalizaron con conclusión `success`; se revisaron jobs, pasos, logs y artefactos. Cada plataforma ejecutó **145/145 pruebas (0 fallos)**. No quedaron ejecuciones activas ni en cola.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [49921232169](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49921232169) | Éxito: catálogo IPTV (273 listas y 4 destacadas), TypeScript, ESLint, 145/145 pruebas, build PWA/Vercel, verificación de salida y smoke test Express API 2.6.0. |
| Android | [49921232267](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49921232267) | Éxito: catálogo IPTV, TypeScript, ESLint, 145/145 pruebas, build web, sincronización Capacitor y APK Debug. Release APK/AAB firmado omitida porque no fue una etiqueta de release ni se configuró keystore de distribución. |
| Windows x64 | [49921232212](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49921232212) | Éxito: catálogo IPTV, TypeScript, ESLint, 145/145 pruebas, Electron/API local, fixture 2.5.9, instalador 2.6.0, verificación API/HTML/JS y prueba NSIS de actualización/desinstalación. |

### Artefactos de la tanda 63d4ce2

- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.516 bytes, SHA-256 `c6682148c33ac4f183a0947d6fd117c3a16df2ae954fffea9658de58dfaa676e`. Instalador `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.599.027 bytes. Authenticode: `NotSigned`; no es un instalador firmado comercialmente.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.288 bytes, SHA-256 `993684f7fe32bae1ee9d30cc1c71b853361c5d74e9ba1f9227de71763f09d775`. Es APK Debug, no release firmada.
- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.510 bytes, SHA-256 `782f3f48e9f94385ae706146b816d7a15281bdf4a2a55cc3814b78e242c1313c`.
- Preview web `MILTVPLUS-web-preview`: ZIP de 5.170.441 bytes, SHA-256 `122864afbdc004730110c2dacbe26e6a60cacbbaa6d4fa7ff27c5c9c3ab4eda0`.
- Windows generó el instalador sin firma comercial. La prueba automatizada actualizó 2.5.9 → 2.6.0 in-place, conservó los datos de usuario y localStorage, mantuvo estable el origen local en el puerto `65470`, comprobó un segundo inicio y la desinstalación NSIS. El smoke test verificó API local, HTML y JavaScript principal. Es una prueba automatizada en runner, no una instalación física en la PC del titular.
- La auditoría IPTV dedicada no se disparó porque los cambios fueron del importador y sus pruebas, fuera de los filtros del workflow IPTV. La validación estructural de catálogo/parser sí se ejecutó en las tres plataformas; no equivale a comprobar reproducción de cada fuente.
- El PIN sigue siendo local por dispositivo. No se reintrodujeron cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.

### Pendientes después de 63d4ce2

- Instalar y probar físicamente Windows en la PC del titular.
- Probar físicamente Android TV/TV Box con mando: foco en diálogos, D-pad, Back, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable.
- Firma Authenticode comercial y keystore Android persistente para releases de distribución.
- Verificar disponibilidad real y derechos de las fuentes IPTV; no afirmar cobertura universal.
- Confirmar dominio HTTPS estable y API pública para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y reservado para el final.

## Cierre de validación — commit ea422a3 (16 de diciembre de 2026)

El commit `ea422a3d52c3502d944a75bf60ec6b6d2c97dec5` corrigió el filtro **Mundo / Free-TV** de TV en Vivo. Antes, el filtro de esa categoría caía en el valor predeterminado que incluía todos los canales locales; ahora clasifica el acceso con `getChannelAccessTier` y excluye señales marcadas como premium por su nivel o por grupos como VIP, PPV y Pay-TV. Se aplica la misma regla a las señales locales y a las cargadas desde la lista Free-TV. Las categorías desconocidas ya no se convierten en un filtro que coincide con todo. Se añadió una prueba de regresión para canales públicos, nivel premium, grupos VIP/PPV y la acción de importar listas.

Las tres ejecuciones naturales de plataforma terminaron con conclusión `success`; se revisaron todos los jobs, pasos, logs y artefactos. Cada plataforma ejecutó **146/146 pruebas (0 fallos)**. No hubo reintentos ni cancelaciones y al cerrar no quedaron ejecuciones activas o en cola.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [49927719577](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49927719577) | Éxito: catálogo IPTV (273 listas y 4 destacadas), TypeScript, ESLint, 146/146 pruebas, build PWA/Vercel, verificación de salida y smoke test Express API 2.6.0. |
| Android | [49927719710](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49927719710) | Éxito: catálogo IPTV, TypeScript, ESLint, 146/146 pruebas, build web, sincronización Capacitor y APK Debug. La release APK/AAB firmada quedó omitida porque no fue una etiqueta de release y no se configuró keystore de distribución. |
| Windows x64 | [49927719610](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49927719610) | Éxito: catálogo IPTV, TypeScript, ESLint, 146/146 pruebas, Electron/API local, fixture 2.5.9, instalador 2.6.0, smoke test del paquete, actualización entre versiones y desinstalación NSIS. La publicación de release firmada quedó omitida al no ser una etiqueta. |

### Artefactos de la tanda ea422a3

- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.576 bytes; SHA-256 `216b7e11ada198aa8c7e0360920cfbc3d411c44e7895b3e13f92fa0da1d136de`.
- Vista previa web `MILTVPLUS-web-preview`: ZIP de 5.170.507 bytes; SHA-256 `c60059f0c7f4ba85346ec84d1c0e2d53580a8c85b276d23b046c884e8e3f1be2`.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.319 bytes; SHA-256 `54ac3b43c27932cdb30233a2f305f66d8e62ab98f7a5a636d54abfadce523259`. Es APK Debug, no release firmada.
- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.599.756 bytes; SHA-256 `d98eebfa1f8a94fe7d1b677c26900ed25fbf890dfdba5c06a3fa043ee169eca2`. Instalador `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.600.795 bytes. Authenticode: `NotSigned`; no es una versión firmada comercialmente.
- La prueba automatizada Windows actualizó 2.5.9 → 2.6.0 en el mismo directorio, conservó los datos de usuario/localStorage, mantuvo el origen local en el puerto `61215`, comprobó un segundo inicio y completó la desinstalación NSIS. Es validación en el runner, no una instalación física en la PC del titular.
- La auditoría IPTV dedicada no se disparó: el cambio afectó los filtros y la interfaz de TV en Vivo, fuera de las rutas de su workflow. El chequeo de estructura del catálogo M3U sí corrió en las tres plataformas; no equivale a una auditoría de disponibilidad de señales ni a una prueba de reproducción de las 273 listas.
- Al cierre de esta tanda: 0 ejecuciones `queued` y 0 `in_progress`.

### Pendientes después de ea422a3

- Instalar y probar físicamente Windows en la PC del titular; el instalador CI sigue sin firma Authenticode comercial.
- Probar físicamente Android TV/TV Box con mando: D-pad, Back, foco de diálogos, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable. El artefacto actual es APK Debug.
- Para distribución Android falta el keystore persistente y los secretos de firma del titular.
- Verificar disponibilidad real y procedencia/derechos de las fuentes IPTV; el filtro Free-TV clasifica los metadatos de acceso de la lista, no concede autorización ni garantiza reproducción.
- Confirmar dominio HTTPS estable y API pública para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y reservado para el final. No se reintroducen cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.

## Cierre de validación — commit 2c5e8e5 (16 de diciembre de 2026)

El commit `2c5e8e5776f2e27888b83bd5b2536729794484e4` corrigió la clasificación de formato de streams firmados. El clasificador ahora decide HLS, video progresivo, MPEG-DASH y TS directo utilizando solamente la ruta del recurso; los parámetros de consulta siguen intactos para la solicitud, pero sus tokens ya no pueden cambiar accidentalmente el tipo de medio. Se añadieron regresiones para HLS con un token que contiene `.mp4`, MP4 con token `.mpd`, DASH con token `.mp4` y TS con token `.m3u8`.

Las tres ejecuciones naturales de plataforma finalizaron con conclusión `success`; se revisaron todos los jobs, pasos, logs y artefactos. Cada plataforma ejecutó **147/147 pruebas (0 fallos)**. No hubo reintentos ni cancelaciones y al cerrar no quedaron ejecuciones activas o en cola.

| Workflow | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [49930995698](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49930995698) | Éxito: catálogo IPTV (273 listas y 4 destacadas), TypeScript, ESLint, 147/147 pruebas, build PWA/Vercel, verificación de salida y smoke test Express API 2.6.0. |
| Android | [49930995625](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49930995625) | Éxito: catálogo IPTV, TypeScript, ESLint, 147/147 pruebas, build web, sincronización Capacitor y APK Debug. La release APK/AAB firmada quedó omitida porque no fue una etiqueta de release y no se configuró keystore de distribución. |
| Windows x64 | [49930995718](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/49930995718) | Éxito: catálogo IPTV, TypeScript, ESLint, 147/147 pruebas, Electron/API local, fixture 2.5.9, instalador 2.6.0, verificación de paquete y prueba NSIS de actualización/desinstalación. La publicación de release firmada quedó omitida al no ser una etiqueta. |

### Artefactos de la tanda 2c5e8e5

- Web/PWA `MILTVPLUS-web-PWA`: ZIP de 5.129.589 bytes; SHA-256 `6760c443afe0f70ec7a59ebfd592fe2f0216901679a3fdcf334919fcf5b52efb`.
- Vista previa web `MILTVPLUS-web-preview`: ZIP de 5.170.520 bytes; SHA-256 `b7fb2fded97e02d3fec106704eb2f9eeaf2820aa157df4eda24b2dc272d61677`.
- Android `MILTVPLUS-debug.apk`: ZIP de 9.311.321 bytes; SHA-256 `d88b418d14529d56e956faf004d706b740ada51059ce999a8b996ecfc94c0c1b`. Es APK Debug, no release firmada.
- Windows `MILTVPLUS-Windows-x64-Installer`: ZIP de 99.597.772 bytes; SHA-256 `6e1267b1d317d881f95e8962aed7aeecf42bb1a2efe201f91474f536701e6ac1`. Instalador `MILTVPLUS-Setup-2.6.0-x64.exe`: 99.599.280 bytes. Authenticode: `NotSigned`; no es una versión firmada comercialmente.
- Windows completó la actualización automatizada 2.5.9 → 2.6.0 en el mismo directorio, conservó los datos de usuario/localStorage, mantuvo el origen local en el puerto `57584`, comprobó un segundo inicio y completó la desinstalación NSIS. Esta es una prueba automatizada en runner con una fixture 2.5.9, no una actualización física de una release histórica en la PC del titular.
- La auditoría IPTV dedicada no se disparó: el cambio fue del clasificador de streams y sus pruebas, fuera de las rutas de ese workflow. El chequeo estructural del catálogo/parser sí se ejecutó en las tres plataformas; no equivale a una auditoría de disponibilidad IPTV ni a reproducción de todas las fuentes.
- Al cierre de esta tanda: 0 ejecuciones `queued` y 0 `in_progress`.

### Pendientes después de 2c5e8e5

- Instalar y probar físicamente Windows en la PC del titular; el instalador CI sigue sin firma Authenticode comercial.
- Probar físicamente Android TV/TV Box con mando: D-pad, Back, foco de diálogos, reproducción, audio/subtítulos, velocidad, suspensión/reanudación y Wi-Fi inestable. El artefacto actual es APK Debug.
- Para distribución Android falta el keystore persistente y los secretos de firma del titular.
- Verificar disponibilidad real y procedencia/derechos de las fuentes IPTV; clasificación del formato no garantiza que una señal esté emitiendo ni que pueda reproducirse en todos los dispositivos.
- Confirmar dominio HTTPS estable y API pública para Web/PWA.
- Samsung Tizen y LG webOS siguen pausados. Modo Cine sigue informativo y reservado para el final. No se reintroducen cuentas, perfiles, login, recuperación, MFA, push ni sincronización remota.


---

## Lote validado — Web/PWA, Android Debug, Windows x64 e IPTV — commit `d4fb34d773f67346775d6a7eade625ae98242b33` — 23 de diciembre de 2026

Las cuatro ejecuciones finalizaron con `success`; se inspeccionaron jobs, pasos, logs y artefactos.

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [51329953433](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51329953433) | Build PWA/Vercel, pruebas, verificación de salida y smoke API correctos; artefactos PWA 5.180.993 bytes y preview 5.222.542 bytes. |
| Android | [51329952855](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51329952855) | APK Debug correcto, 9.851.020 bytes; SHA-256 `7d38a0392323e648c305c4f8743e234493bdc2eaecf07046843bf12fc5cbd8d8`. No es release firmada. |
| Windows | [51329952790](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51329952790) | Instalador NSIS x64 2.6.3 correcto, 99.637.179 bytes; SHA-256 `d80b5f60ee0b13daa2d69b809a16c13c6b9eab8af6294e275589434e759c20ac`. Sin firma Authenticode comercial. |
| IPTV | [51329952807](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51329952807) | 190 sondeos: 121 correctos, 14 fallidos, 55 inconclusos; 4/4 señales destacadas decodificaron cinco segundos. |

La inspección del EXE encontró que Electron Builder usó el icono predeterminado. El feed de GitHub Releases respondió `No published versions on GitHub` porque aún no existe una release pública. Esta condición esperable se presentará como actualización no disponible, no como fallo del producto. Supabase está activo, Postgres 17.12, cero tablas públicas, 17 migraciones y sin lints de seguridad/rendimiento; no se promete sincronización de perfiles. Favoritos, historial y preferencias siguen locales.

Pendientes: Authenticode comercial, keystore Android persistente, pruebas físicas Windows y Android TV/TV Box, modelo/RLS Supabase antes de crear tablas y verificación de derechos/disponibilidad IPTV. Modo Cine sigue informativo; Tizen y webOS siguen pausados.


---

## Validación del lote `d8fb204` — 23 de diciembre de 2026

Las cuatro ejecuciones finalizaron; no quedaron jobs activos.

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [51334923615](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51334923615) | Éxito: pruebas, PWA/Vercel, verificación y smoke API. Artefactos PWA 5.181.035 bytes y preview 5.222.584 bytes. |
| Android | [51334923619](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51334923619) | Éxito: APK Debug generado. Artefacto `MILTVPLUS-debug.apk`, 9.376.456 bytes (ZIP; APK interno 9.851.068 bytes). No es release firmada. |
| Windows x64 | [51334923763](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51334923763) | Fallo en `Build previous-version installer for upgrade validation`: Electron Builder rechazó el ICO porque solo medía 32×32 y exige al menos 256×256. TypeScript, ESLint, pruebas, runtime web, bundle Express, dependencias y sintaxis Electron pasaron. No se generó ni validó un instalador nuevo. Diagnóstico: artefacto 17661474841. |
| IPTV | [51334923705](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51334923705) | Éxito: 16 listas, 40.447 canales parseados, 186 streams únicos, 190 sondeos: 120 correctos, 15 fallidos, 55 inconclusos. Las 4 señales destacadas decodificaron cinco segundos cada una; sin reintentos. |

La corrección sustituye el ICO de 32×32 por un recurso real de 256×256 y añade una prueba que comprueba la resolución en la cabecera ICO. Se mantiene la validación de actualización in-place; no se elimina ni se omite el paso que falló.


---

## Auditoría del estado de main antes del lote de acabado premium — commit `9fbee218` — 23 de diciembre de 2026

Se verificó la rama `main` directamente en GitHub: HEAD `9fbee2183f1bdf1c1ad289016a4071ab098f7ece`. No había ejecuciones `queued` ni `in_progress` al iniciar esta tanda.

| Verificación | Estado comprobado |
|---|---|
| Commit anterior `d4fb34d` | Cuatro workflows completados con `success`: Web/PWA, Android Debug, Windows x64 e IPTV. El APK Debug y el instalador Windows 2.6.3 se descargaron e inspeccionaron. |
| Commit `d8fb204` | Web/PWA, Android e IPTV aparecen como `success` en la consulta de ejecuciones. El registro anterior cita un run Windows `51334923763` como fallido por el ICO de 32×32; la API no devolvió ese run al consultarlo (404), por lo que su log/artefacto no se pudo revalidar de forma independiente. |
| Commit actual `9fbee218` | Se encontró únicamente el workflow de salud IPTV `51336815654`, con `success`. No se encontraron ejecuciones Web, Android ni Windows asociadas a este SHA; este commit no constituye una validación 4/4. |
| Supabase | Proyecto `MILTVPLUS` activo, PostgreSQL 17.12, cero tablas expuestas en `public`, 17 migraciones registradas y los tres grupos de chequeos (seguridad, rendimiento y salud) completos sin incidencias. |
| Edge Function `send-push` | La función desplegada está activa (v7), pero el código recuperado devuelve HTTP 410 con `Cache-Control: no-store`; es un endpoint retirado/inactivo, no una función de notificaciones operativa. No hay tablas públicas de dispositivos o suscripciones. No se declara push ni sincronización de perfiles como función disponible. |

No se alteró el esquema Supabase: el modelo vigente mantiene favoritos, historial y preferencias en cada dispositivo, y la migración más reciente eliminó las tablas/hook de perfiles y notificaciones. Crear tablas nuevas sin un modelo de producto y políticas RLS definidas reintroduciría funciones que el contrato actual del proyecto no promete.

### Pendientes reales
- Ejecutar y validar las cuatro plataformas después de este commit: Web/PWA, Android, Windows x64 e IPTV.
- Confirmar el icono Windows de 256×256 en una compilación Windows real y validar el instalador actualizado.
- Probar físicamente la instalación/actualización Windows y Android TV/TV Box; CI no sustituye esas pruebas.
- Authenticode comercial y keystore Android de distribución siguen pendientes.
- La Edge Function `send-push` es un stub HTTP 410 y no se presenta como feature funcional.


---

## Cierre del lote `6f2378a` — 23 de diciembre de 2026

Las cuatro ejecuciones finalizaron; no quedaron jobs `queued` ni `in_progress`.

| Plataforma | Ejecución | Resultado |
|---|---:|---|
| Web/PWA | [51343018492](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51343018492) | Falló únicamente la prueba `Windows update settings show a clear non-error state...`. TypeScript, ESLint y las pruebas nuevas de identidad dorada e IPTV 206 pasaron. Build PWA omitido por el fallo de pruebas. |
| Android | [51343018487](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51343018487) | Mismo fallo de la prueba del actualizador Windows. TypeScript, ESLint, tests de identidad dorada y HTTP 206 pasaron. APK no generado en esta ejecución. |
| Windows x64 | [51343018475](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51343018475) | Mismo fallo de la prueba del actualizador Windows. TypeScript y ESLint pasaron; runtime/instalador omitidos. Artefacto de diagnóstico 17666428001, sin instalador. |
| IPTV | [51343018589](https://github.com/PLAYFORJA/MILTVPLUS/actions/runs/51343018589) | Éxito. 16 listas, 40.447 canales parseados, 186 streams únicos y 190 sondeos: 121 correctos, 15 fallidos, 54 inconclusos. Las cuatro señales destacadas decodificaron cinco segundos cada una, sin reintentos. Artefacto de informe 17667097896. |

La causa del fallo de pruebas fue localizada: la frase completa de versión no publicada pertenece a `desktop/updatePolicy.cjs`; `SettingsUpdatesView.tsx` muestra el estado `unavailable`, el rótulo no-error y renderiza `desktopUpdate.message`. El test buscaba erróneamente la frase completa dentro del archivo de interfaz. La corrección de esta tanda comprueba cada responsabilidad en su archivo correcto.

El skin Premium Gold y la regresión HTTP 206 pasaron en las tres plataformas que ejecutaron la suite. La siguiente validación debe volver a generar Web/PWA, APK Debug, instalador Windows e informe IPTV antes de continuar con otra tanda.
