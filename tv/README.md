> **ESTADO: PAUSADO.** Samsung Tizen y LG webOS están fuera del alcance activo. No ejecutar el empaquetado, firmar ni distribuir estos paquetes hasta que el proyecto reactive expresamente estas plataformas. El contenido siguiente se conserva como referencia histórica.

# MILTVPLUS para Samsung Tizen y LG webOS

Este directorio contiene los manifiestos nativos y el proceso de empaquetado de las versiones Smart TV. El código de interfaz se genera desde el mismo build web de MILTVPLUS y se prepara en dos raíces de aplicación independientes.

## Generar los paquetes web

Desde la raíz del repositorio:

```bash
npm ci
npm run build
npm run package:smart-tv
```

Los ZIP de preparación quedan en `tv/build/`. Son paquetes de aplicación sin firmar; no deben distribuirse como instaladores finales.

## Samsung Tizen TV

- Abrir `tv/build/tizen/` en Tizen Studio como Web Application.
- Verificar el ID de aplicación `pfjtvplus2.MILTVPLUS` y el paquete `pfjtvplus2` antes de publicar; el ID no debe cambiar después de publicar.
- Crear/seleccionar un perfil de certificado Samsung válido para el modelo y la región de destino.
- Empaquetar como WGT firmado desde Tizen Studio o Tizen CLI.
- Instalar en un televisor físico y probar navegación con control remoto, HLS, audio, suspensión/reanudación y memoria.

## LG webOS TV

- Abrir `tv/build/webos/` con webOS TV CLI.
- Verificar el ID `com.playforja.app.miltvplus`; el ID no debe cambiar después de publicar.
- Empaquetar con `ares-package` y firmar/publicar mediante el flujo oficial de LG Seller Lounge.
- Instalar en un televisor físico y probar Magic Remote, HLS, audio, suspensión/reanudación y memoria.

## Límites de esta preparación

Los ZIP son artefactos de staging para que los toolchains oficiales generen WGT/IPK. No incluyen firma Samsung/LG, no están publicados en tiendas y no sustituyen pruebas en modelos físicos. La compatibilidad HLS, codecs, DRM, límites de memoria y disponibilidad regional dependen del modelo y versión del sistema operativo.
