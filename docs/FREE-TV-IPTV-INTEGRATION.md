# Integración de listas Free-TV/IPTV

MILTVPLUS consume las listas publicadas en [Free-TV/IPTV](https://github.com/Free-TV/IPTV), sin copiar ni congelar los enlaces de emisión. La aplicación conserva las fuentes IPTV-org existentes y agrega los feeds territoriales Free-TV como fuentes complementarias.

## Alcance integrado

- 87 listas territoriales individuales se asocian al filtro del país correspondiente. La lista territorial de Hong Kong se usa una sola vez; el archivo alternativo `playlist_hongkong.m3u8` se conserva identificado como alias vacío.
- Noticias en árabe, inglés y español se agregan a Noticias; documentales en árabe e inglés a Documentales; música en inglés a Música.
- Las cuatro fuentes VOD (películas, Italia, España y Estados Unidos) se registran separadas del catálogo de TV en vivo. Las listas de España y Estados Unidos estaban vacías al auditar el directorio. No se muestran como canales en vivo ni se conectan al Modo Cine.
- La caché descarga en paralelo los feeds asociados, tolera la caída temporal de una fuente si otra responde, y elimina URLs repetidas al combinar los resultados.
- El parser reconoce el país de los archivos territoriales a partir de `group-title` cuando no hay `tvg-country` ni un país en `tvg-id`.

## Compatibilidad y límites

El reproductor actual de MILTVPLUS admite HLS y vídeo progresivo HTTPS. Las entradas de YouTube, Twitch, MPEG-DASH, enlaces HTTP inseguros o señales que requieren cabeceras personalizadas no se convierten automáticamente en emisiones reproducibles: se filtran hasta que exista un adaptador compatible y seguro. Las fuentes VOD permanecen separadas del directo.

Las listas se consultan en el momento de uso; sus contenidos, disponibilidad, CORS, geobloqueos y enlaces pueden cambiar en el repositorio de origen. Un canal presente en M3U no equivale a una reproducción verificada en todas las regiones o dispositivos.

## Atribución y autorización

Fuente: [Free-TV/IPTV](https://github.com/Free-TV/IPTV), rama `master`, directorio `playlists/`. El README del proyecto describe su catálogo como canales gratuitos ofrecidos oficialmente. MILTVPLUS conserva enlaces remotos y atribución; cada titular mantiene los derechos y condiciones aplicables a su señal. La autorización comunicada por el propietario de MILTVPLUS no sustituye las condiciones de los titulares individuales de cada emisión.
