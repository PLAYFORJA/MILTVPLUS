import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import { isValidLogoUrl, isValidStreamUrl, parseM3uPlaylist } from '../src/utils/m3uParser.ts';

test('classifyStreamUrl distinguishes HLS, progressive, and unsupported stream formats', () => {
  assert.deepEqual(classifyStreamUrl('https://cdn.example.com/live/master.m3u8'), {
    kind: 'hls',
    playable: true,
  });
  assert.deepEqual(classifyStreamUrl('https://cdn.example.com/vod/movie.mp4?token=abc'), {
    kind: 'progressive',
    playable: true,
  });
  assert.equal(classifyStreamUrl('https://cdn.example.com/live/channel.ts').playable, false);
  assert.equal(classifyStreamUrl('https://cdn.example.com/dash/manifest.mpd').playable, false);
  assert.equal(classifyStreamUrl('https://www.youtube.com/watch?v=12345').playable, false);
  assert.equal(classifyStreamUrl('http://insecure.example.com/stream.m3u8', { requireHttps: true }).playable, false);
  assert.equal(classifyStreamUrl('http://insecure.example.com/stream.m3u8', { requireHttps: false }).playable, true);
});

test('parseM3uPlaylist filters unsupported streams without bleeding metadata onto subsequent channels', () => {
  const sampleM3u = `
#EXTM3U
#EXTINF:-1 tvg-country="AR" group-title="Noticias" tvg-logo="https://cdn.example.com/news.png",Canal Noticias AR
https://cdn.example.com/live/news.m3u8
#EXTINF:-1 group-title="Deportes",Canal TS Invalido
https://cdn.example.com/live/raw-stream.ts
#EXTINF:-1 http-user-agent=VLC,Canal VLC
https://cdn.example.com/live/vlc-only.m3u8
https://cdn.example.com/live/untagged-fallback.m3u8
#EXTINF:-1 group-title="Cine",Duplicado Noticias
https://cdn.example.com/live/news.m3u8#hd
#EXTINF:-1 group-title="+18",Canal Adulto
https://cdn.example.com/live/adult.m3u8
`;

  const parsed = parseM3uPlaylist(sampleM3u, 'General', 'Global');
  assert.equal(parsed.length, 3);

  assert.equal(parsed[0]?.name, 'Canal Noticias AR');
  assert.equal(parsed[0]?.country, 'Argentina');
  assert.equal(parsed[0]?.group, 'Noticias');
  assert.equal(parsed[0]?.isAdult, false);

  // Untagged stream after skipped VLC entry must NOT inherit "Canal VLC" metadata
  assert.equal(parsed[1]?.name, 'Canal 2');
  assert.equal(parsed[1]?.group, 'General');
  assert.equal(parsed[1]?.streamUrl, 'https://cdn.example.com/live/untagged-fallback.m3u8');

  // Adult channel stays explicitly marked as isAdult so public catalogs filter it out
  assert.equal(parsed[2]?.name, 'Canal Adulto');
  assert.equal(parsed[2]?.isAdult, true);
});

test('isValidStreamUrl accepts http/https URLs and rejects other schemes', () => {
  assert.equal(isValidStreamUrl('https://example.com/live.m3u8'), true);
  assert.equal(isValidStreamUrl('http://example.com/live.m3u8'), true);
  assert.equal(isValidStreamUrl('javascript:alert(1)'), false);
  assert.equal(isValidStreamUrl('file:///etc/passwd'), false);
});

test('isValidLogoUrl only accepts HTTPS image URLs', () => {
  assert.equal(isValidLogoUrl('https://cdn.example.com/logo.png'), true);
  assert.equal(isValidLogoUrl(' https://cdn.example.com/logo.png '), true);
  assert.equal(isValidLogoUrl('http://cdn.example.com/logo.png'), false);
  assert.equal(isValidLogoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLogoUrl('file:///etc/passwd'), false);
});

test('parseM3uPlaylist omits HTTP and invalid logos while preserving HTTPS logos', () => {
  const parsed = parseM3uPlaylist(`
#EXTM3U
#EXTINF:-1 tvg-logo="http://cdn.example.com/insecure.png",HTTP logo
https://cdn.example.com/live/http-logo.m3u8
#EXTINF:-1 tvg-logo="javascript:alert(1)",Invalid logo
https://cdn.example.com/live/invalid-logo.m3u8
#EXTINF:-1 tvg-logo="https://cdn.example.com/secure.png",HTTPS logo
https://cdn.example.com/live/https-logo.m3u8
`);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0]?.logoUrl, undefined);
  assert.equal(parsed[1]?.logoUrl, undefined);
  assert.equal(parsed[2]?.logoUrl, 'https://cdn.example.com/secure.png');
});

test('parseM3uPlaylist suppresses only the local stream with repeated 404 and preserves other countries for regional checks', () => {
  const localUnavailableUrl = 'https://streamyes.alsolnet.com/azaharesfm/live/playlist.m3u8';
  const regionallyUnverifiedUrls = [
    'https://fe.tring.al/delta/105/out/u/1200_1.m3u8',
    'https://2gblive.akamaized.net/hls/live/2033805/2GB/index.m3u8',
    'https://3awlive.akamaized.net/hls/live/2032295/3AW/index.m3u8',
    'https://video1.getstreamhosting.com:1936/8306/8306/playlist.m3u8',
    'https://cdn4.mjunoon.tv:8087/streamtest/131M/chunks.m3u8',
    'https://s5.mexside.net:1936/clientetv/clientetv/playlist.m3u8',
  ];
  const sampleM3u = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Argentina",Fuente local caída',
    localUnavailableUrl,
    ...regionallyUnverifiedUrls.flatMap((url, index) => [
      `#EXTINF:-1 group-title="Otros países",Fuente regional ${index + 1}`,
      url,
    ]),
    '#EXTINF:-1 group-title="Noticias",Fuente nueva',
    'https://cdn.example.com/live/available.m3u8',
  ].join('\n');

  const parsed = parseM3uPlaylist(sampleM3u);
  assert.deepEqual(
    parsed.map((channel) => channel.streamUrl),
    [...regionallyUnverifiedUrls, 'https://cdn.example.com/live/available.m3u8'],
  );
});


test('parseM3uPlaylist infers country from Free-TV country group-title values', () => {
  const sample = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Argentina",Canal argentino',
    'https://cdn.example.com/ar/live.m3u8',
    '#EXTINF:-1 group-title="UK",Canal británico',
    'https://cdn.example.com/gb/live.m3u8',
    '#EXTINF:-1 group-title="日本 / Japan",Canal japonés',
    'https://cdn.example.com/jp/live.m3u8',
    '#EXTINF:-1 group-title="Japan / 日本",Canal japonés alternativo',
    'https://cdn.example.com/jp/alternate.m3u8',
    '#EXTINF:-1 group-title="News (ES)",Noticias internacionales',
    'https://cdn.example.com/news/live.m3u8',
  ].join('\n');
  const parsed = parseM3uPlaylist(sample);
  assert.equal(parsed[0]?.countryCode, 'AR');
  assert.equal(parsed[1]?.countryCode, 'GB');
  assert.equal(parsed[2]?.countryCode, 'JP');
  assert.equal(parsed[3]?.countryCode, 'JP');
  assert.equal(parsed[4]?.countryCode, undefined);
});


test('country-scoped playlist provenance fills missing or unknown country metadata without overriding explicit country codes', () => {
  const sample = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Noticias",Canal sin país',
    'https://cdn.example.com/ar/news.m3u8',
    '#EXTINF:-1 tvg-country="Unknown" group-title="General",Canal con país desconocido',
    'https://cdn.example.com/ar/general.m3u8',
    '#EXTINF:-1 tvg-country="BR" group-title="Noticias",Canal brasileño en lista argentina',
    'https://cdn.example.com/br/news.m3u8',
  ].join('\\n');
  const parsed = parseM3uPlaylist(sample, 'General', 'Argentina');
  assert.equal(parsed[0]?.countryCode, 'AR');
  assert.equal(parsed[0]?.country, 'Argentina');
  assert.equal(parsed[1]?.countryCode, 'AR');
  assert.equal(parsed[1]?.country, 'Argentina');
  assert.equal(parsed[2]?.countryCode, 'BR');
  assert.equal(parsed[2]?.country, 'Brasil');
});

test('global and category playlists do not inherit a country from a fallback label', () => {
  const sample = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Noticias",Canal global',
    'https://cdn.example.com/global/news.m3u8',
  ].join('\\n');
  const parsed = parseM3uPlaylist(sample, 'Noticias', 'Sin país');
  assert.equal(parsed[0]?.countryCode, undefined);
  assert.equal(parsed[0]?.country, 'Sin país');
});
