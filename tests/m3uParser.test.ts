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

test('parseM3uPlaylist suppresses only repeatedly confirmed unavailable URLs and preserves unconfirmed sources', () => {
  const confirmedUnavailableUrls = [
    'https://streamyes.alsolnet.com/azaharesfm/live/playlist.m3u8',
    'https://fe.tring.al/delta/105/out/u/1200_1.m3u8',
    'https://2gblive.akamaized.net/hls/live/2033805/2GB/index.m3u8',
    'https://3awlive.akamaized.net/hls/live/2032295/3AW/index.m3u8',
    'https://cdn4.mjunoon.tv:8087/streamtest/131M/chunks.m3u8',
    'https://video1.getstreamhosting.com:1936/8306/8306/playlist.m3u8',
    'https://streamtv.cmediahosthosting.net:3836/live/myafroculturelive.m3u8',
    'https://s5.mexside.net:1936/clientetv/clientetv/playlist.m3u8',
    'https://6prlive.akamaized.net/hls/live/2033806/6PR/index.m3u8',
    'https://streaming004.gestec-video.com/hls/7TVJEREZ.m3u8',
    'https://abaitv-stream.qazcdn.com/abaitv/abaitv/playlist.m3u8',
  ];
  const regionallyInconclusiveUrls = [
    'https://live1.mediadesk.al/cnatvlive.m3u8',
    'https://directes-tv-cat.3catdirectes.cat/live-content/oca1-hls/master.m3u8',
    'https://deb10stream.duckdns.org/hls/stream.m3u8',
  ];
  // Single-sample failures stay visible until two consecutive scheduled audits confirm them.
  const notYetConfirmedUrls = [
    'https://mumbai-edge.smartplaytv.in/6TVTelugu/index.m3u8',
    'https://sscsott.com/7news/live/index.m3u8',
    'https://cdn.pishow.tv/ott/live/1257/master.m3u8',
    'https://7xshreeshyam.akamaized.net/7XPunjabi/index.m3u8',
    'https://fs.uplink.kz/abai_tv/mono.m3u8?token=onlinetv',
  ];
  const sampleM3u = [
    '#EXTM3U',
    ...confirmedUnavailableUrls.flatMap((url, index) => [
      `#EXTINF:-1 group-title="Fuentes confirmadas",Fuente no disponible ${index + 1}`,
      url,
    ]),
    ...regionallyInconclusiveUrls.flatMap((url, index) => [
      `#EXTINF:-1 group-title="Fuentes regionales",Fuente no concluyente ${index + 1}`,
      url,
    ]),
    ...notYetConfirmedUrls.flatMap((url, index) => [
      `#EXTINF:-1 group-title="Fuentes con fallo aislado",Fuente pendiente de revalidación ${index + 1}`,
      url,
    ]),
    '#EXTINF:-1 group-title="Noticias",Fuente nueva',
    'https://cdn.example.com/live/available.m3u8',
  ].join('\n');

  const parsed = parseM3uPlaylist(sampleM3u);
  assert.deepEqual(
    parsed.map((channel) => channel.streamUrl),
    [...regionallyInconclusiveUrls, ...notYetConfirmedUrls, 'https://cdn.example.com/live/available.m3u8'],
  );
});


test('curated M3U sources preserve EPG identifiers and infer countries from flag-prefixed groups', () => {
  const parsed = parseM3uPlaylist([
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="Canal.26.ar" tvg-name="Canal 26" group-title="🇦🇷 Argentina General",Canal 26',
    'https://cdn.example.com/ar/canal26/index.m3u8',
    '#EXTINF:-1 tvg-id="La.1.es" tvg-name="La 1" group-title="🇪🇸 España",La 1',
    'https://cdn.example.com/es/la1/index.m3u8',
    '#EXTINF:-1 group-title="🌐 Temáticos Musicales",Música Global',
    'https://cdn.example.com/music/live.m3u8',
    '#EXTINF:-1 group-title="🇦🇷 Argentina",Página HTML',
    'https://cdn.example.com/ar/player/index.html',
    '#EXTINF:-1 group-title="🇦🇷 Argentina",MPEG DASH',
    'https://cdn.example.com/ar/manifest.mpd',
    '#EXTINF:-1 group-title="🇦🇷 Argentina",Sin extensión',
    'https://cdn.example.com/ar/live',
    '#EXTINF:-1 group-title="🇦🇷 Argentina",HTTP no seguro',
    'http://cdn.example.com/ar/live/index.m3u8',
  ].join('\n'), 'General', 'Sin país', {
    countryFromGroupTitle: true,
    requireM3u8Extension: true,
  });

  assert.equal(parsed.length, 3, 'Solo deben quedar streams HTTPS con extensión .m3u8.');
  assert.equal(parsed[0]?.countryCode, 'AR');
  assert.equal(parsed[0]?.country, 'Argentina');
  assert.equal(parsed[0]?.group, 'General');
  assert.equal(parsed[0]?.tvgId, 'Canal.26.ar');
  assert.equal(parsed[0]?.tvgName, 'Canal 26');
  assert.equal(parsed[1]?.countryCode, 'ES');
  assert.equal(parsed[1]?.country, 'España');
  assert.equal(parsed[1]?.tvgId, 'La.1.es');
  assert.equal(parsed[2]?.countryCode, undefined);
  assert.equal(parsed[2]?.group, '🌐 Temáticos Musicales');
  assert.equal(parsed[2]?.country, 'Sin país');
});


test('flagged group country overrides ambiguous two-letter tvg-id suffixes', () => {
  const parsed = parseM3uPlaylist([
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="ETBD.TV" tvg-name="ETB Deportes" group-title="🇪🇸 España",ETB Deportes',
    'https://cdn.example.com/es/etb/index.m3u8',
    '#EXTINF:-1 tvg-id="TVE.Internacional.fr" tvg-name="TVE Europa" group-title="🇪🇸 España",TVE Europa',
    'https://cdn.example.com/es/tve-europa/index.m3u8',
  ].join('\n'), 'General', 'Sin país', {
    countryFromGroupTitle: true,
    requireM3u8Extension: true,
  });

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.tvgId, 'ETBD.TV');
  assert.equal(parsed[0]?.countryCode, 'ES');
  assert.equal(parsed[0]?.country, 'España');
  assert.equal(parsed[1]?.tvgId, 'TVE.Internacional.fr');
  assert.equal(parsed[1]?.countryCode, 'ES');
  assert.equal(parsed[1]?.country, 'España');
});


test('parseM3uPlaylist preserves secure XMLTV URLs from playlist headers and per-channel overrides', () => {
  const parsed = parseM3uPlaylist([
    '#EXTM3U x-tvg-url="https://guide.example.com/ar.xml,https://guide.example.com/backup.xml"',
    '#EXTINF:-1 tvg-id="news.ar" tvg-name="Noticias",Noticias',
    'https://cdn.example.com/news/index.m3u8',
    '#EXTINF:-1 tvg-id="sports.ar" tvg-url="https://guide.example.com/sports.xml",Deportes',
    'https://cdn.example.com/sports/index.m3u8',
  ].join('\n'));

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.tvgId, 'news.ar');
  assert.equal(parsed[0]?.epgUrl, 'https://guide.example.com/ar.xml');
  assert.equal(parsed[1]?.epgUrl, 'https://guide.example.com/sports.xml');
});

test('parseM3uPlaylist ignores insecure and malformed EPG URLs', () => {
  const parsed = parseM3uPlaylist([
    '#EXTM3U url-tvg="http://guide.example.com/ar.xml"',
    '#EXTINF:-1 tvg-id="news.ar" tvg-url="javascript:alert(1)",Noticias',
    'https://cdn.example.com/news/index.m3u8',
    '#EXTINF:-1 tvg-id="sports.ar",Deportes',
    'https://cdn.example.com/sports/index.m3u8',
  ].join('\n'));

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.epgUrl, undefined);
  assert.equal(parsed[1]?.epgUrl, undefined);
});


test('parseM3uPlaylist rejects XMLTV URLs containing embedded credentials', () => {
  const parsed = parseM3uPlaylist([
    '#EXTM3U x-tvg-url="https://user:secret@guide.example.com/private.xml"',
    '#EXTINF:-1 tvg-id="news.ar",Noticias',
    'https://cdn.example.com/news/index.m3u8',
  ].join('\n'));

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]?.epgUrl, undefined);
});
