import assert from 'node:assert/strict';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  FEATURED_PUBLIC_CHANNELS,
  GLOBAL_PLAYLISTS,
} from '../src/data/playlists.ts';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';

const sources = [...GLOBAL_PLAYLISTS, ...COUNTRY_PLAYLISTS, ...CATEGORY_PLAYLISTS];
assert.ok(GLOBAL_PLAYLISTS.length >= 3, 'Deben existir varias listas globales.');
assert.ok(COUNTRY_PLAYLISTS.length >= 150, 'El directorio debe cubrir una base amplia de países.');
assert.ok(CATEGORY_PLAYLISTS.length >= 10, 'El directorio debe cubrir varias categorías.');

const teleonlineSource = GLOBAL_PLAYLISTS.find((source) => source.id === 'teleonline-open-tv');
assert.ok(teleonlineSource, 'Debe existir la fuente curada Teleonline.');
assert.equal(teleonlineSource.countryFromGroupTitle, true, 'Teleonline debe resolver países desde group-title.');
assert.equal(teleonlineSource.requireM3u8Extension, true, 'Teleonline debe aceptar solo URLs .m3u8 directas.');
assert.equal(new URL(teleonlineSource.url).hostname, 'teleonline.github.io');

const ids = new Set<string>();
const urls = new Set<string>();
for (const source of sources) {
  assert.ok(source.id.trim(), 'Cada lista necesita un ID.');
  assert.ok(source.label.trim(), `La lista ${source.id} necesita nombre.`);
  assert.ok(!ids.has(source.id), `ID de lista duplicado: ${source.id}`);
  ids.add(source.id);

  const parsed = new URL(source.url);
  assert.equal(parsed.protocol, 'https:', `La lista ${source.id} debe usar HTTPS.`);
  assert.ok(parsed.hostname.includes('.'), `Host inválido para ${source.id}.`);
  assert.ok(!urls.has(source.url), `URL de lista duplicada: ${source.url}`);
  urls.add(source.url);
}

const featuredIds = new Set<string>();
const featuredUrls = new Set<string>();
for (const channel of FEATURED_PUBLIC_CHANNELS) {
  assert.ok(channel.id.startsWith('featured-'), `ID destacado inválido: ${channel.id}`);
  assert.ok(channel.name.trim(), `Canal sin nombre: ${channel.id}`);
  assert.ok(channel.group.trim(), `Canal sin categoría: ${channel.id}`);
  assert.ok(typeof channel.country === 'string' && channel.country.trim(), `Canal sin país: ${channel.id}`);
  assert.equal(new URL(channel.streamUrl).protocol, 'https:', `Canal inseguro: ${channel.name}`);
  assert.ok(!featuredIds.has(channel.id), `ID destacado duplicado: ${channel.id}`);
  assert.ok(!featuredUrls.has(channel.streamUrl), `URL destacada duplicada: ${channel.name}`);
  featuredIds.add(channel.id);
  featuredUrls.add(channel.streamUrl);
}

const fixture = [
  '#EXTM3U',
  '#EXTINF:-1 tvg-country="AR" group-title="Noticias",Canal de prueba',
  'https://example.com/live/index.m3u8',
  '#EXTINF:-1 group-title="Noticias",Duplicado',
  'https://example.com/live/index.m3u8',
  '#EXTINF:-1 group-title="Noticias",HTTP no seguro',
  'http://example.com/insecure.m3u8',
  '#EXTINF:-1 group-title="Adult",Canal adulto',
  'https://example.com/adult/index.m3u8',
  '#EXTINF:-1 group-title="Noticias",Requiere cabeceras',
  '#EXTVLCOPT:http-user-agent=ExternalPlayer',
  'https://example.com/headers/index.m3u8',
  '#EXTINF:-1 group-title="Noticias",Página Twitch no reproducible',
  'https://www.twitch.tv/abcnewsal',
  '#EXTINF:-1 group-title="Noticias",MPEG DASH no soportado',
  'https://example.com/live/manifest.mpd',
].join('\n');

const parsed = parseM3uPlaylist(fixture);
assert.equal(parsed.length, 2, 'El parser debe descartar duplicados, HTTP y streams con cabeceras externas.');
assert.equal(parsed[0].name, 'Canal de prueba');
assert.equal(parsed[0].country, 'Argentina');
assert.equal(parsed[1].isAdult, true, 'El parser debe marcar contenido adulto para filtrarlo en la interfaz.');

console.log(`IPTV catalog validation passed: ${sources.length} playlist sources, ${FEATURED_PUBLIC_CHANNELS.length} featured channels, parser security fixtures.`);
