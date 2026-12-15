# AGENTS.md — Reglas permanentes para MILTVPLUS

Estas reglas se aplican a toda modificación, compilación y validación de este repositorio.

## Ritmo obligatorio de trabajo por lotes

1. Antes de tocar archivos, consultar en GitHub el estado de todas las ejecuciones de Actions relevantes. No iniciar cambios si existe alguna ejecución queued, in_progress o pendiente de cierre.
2. Preparar y revisar todas las correcciones de una tanda antes de publicarlas.
3. Publicar la tanda como un único commit en main. No crear un commit por archivo ni hacer pushes sucesivos para corregir detalles del mismo lote.
4. La tanda puede generar como máximo cinco ejecuciones de workflow. No añadir disparadores artificiales ni repetir compilaciones para llenar el cupo.
5. Después del commit, no editar archivos, mover ramas, crear commits, reintentar ni cancelar ejecuciones mientras quede una ejecución activa o en cola.
6. Esperar a que todas las ejecuciones del lote terminen. Entonces revisar el resultado de cada workflow, todos sus jobs y pasos, los logs de los pasos fallidos y los artefactos generados.
7. Si un workflow esperado no se dispara, el lote no se considera validado. Investigar y documentar la ausencia; nunca inventar un resultado exitoso ni iniciar otro lote como si estuviera completo.
8. Agrupar los arreglos detectados en un nuevo commit único. Repetir el mismo ciclo hasta completar el proyecto.

## Protección de las ejecuciones

- Los workflows principales deben conservar cancel-in-progress: false.
- No cancelar una compilación para acelerar otra.
- No lanzar nuevos pushes mientras haya ejecuciones de la tanda actual.
- No reintentar un workflow completo por comodidad: primero leer el job fallido y sus logs, identificar la causa y corregirla en el lote siguiente.
- No usar commits vacíos ni cambios cosméticos para forzar compilaciones.

## Criterios de aceptación del producto

- Una compilación correcta no equivale a una función verificada en un dispositivo real.
- Distinguir artefactos Debug de APK/AAB firmados para distribución y distinguir instaladores Windows de CI sin firma de releases con Authenticode válido.
- No afirmar que una fuente IPTV funciona solo porque aparece en una lista o responde a una petición HTTP. Diferenciar resultado HTTP, manifest/segmento accesible y decodificación real.
- No inventar proveedores, streams, acuerdos de distribución, cuentas, notificaciones ni capacidades que no existan.
- El Modo Cine es informativo mientras no se configure un proveedor de reproducción independiente y autorizado.
- Mantener Samsung Tizen y LG webOS pausados. El alcance activo es Web/PWA, Windows y Android/Android TV/TV Box.
- No eliminar ni debilitar el PIN parental para resolver restablecimientos locales; el restablecimiento general debe conservar el PIN y las acciones de cambio deben verificarlo.
- Los datos de favoritos, historial y preferencias son locales a cada dispositivo; no prometer cuentas, perfiles, MFA, push ni sincronización.

## Registro de validación

Actualizar docs/PROJECT-STATUS.md al cerrar cada lote con el commit, las ejecuciones reales, sus conclusiones, los artefactos y los pendientes físicos o de configuración que no puedan probarse en CI.
