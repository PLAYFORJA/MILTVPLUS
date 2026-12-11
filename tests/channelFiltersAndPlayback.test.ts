import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_PLAYLISTS } from '../src/data/playlists.ts';
import {
  CATEGORY_SECTION_CONFIGS,
  filterChannelsForCountryScope,
  filterChannelsStrictlyByCountry,
  getCanonicalChannelCountryName,
  matchesCountryScope,
  LIVE_TV_PILL_FILTERS,
  matchesLiveTvCategory,
  matchesSelectedCountry,
  shouldRecordSharedWatchHistory,
} from '../src/utils/channelFilters.ts';
import { extractCountryCodeFromTvgId, parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { checkStreamInBrowser } from '../src/services/playlistCache.ts';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import { getPlaybackEngineProfile, type DeviceProfile } from '../src/utils/deviceProfile.ts';
import { Channel } from '../src/types/tv.ts';

test('LIVE_TV_PILL_FILTERS excludes Deportes, Cine, Infantil, and Música and includes verified Cultura', () => {
  const pillIds = LIVE_TV_PILL_FILTERS.map((p) => p.id.toLowerCase());
  const pillLabels = LIVE_TV_PILL_FILTERS.map((p) => p.label.toLowerCase());
  const allNames = [...pillIds, ...pillLabels];

  for (const forbidden of ['deportes', 'cine', 'modo cine', 'infantil', 'niños', 'música', 'musica', 'películas', 'series']) {
    assert.ok(
      !allNames.some((label) => label.includes(forbidden)),
      `TV en Vivo no debe contener la categoría "${forbidden}"`
    );
  }

  const culturePill = LIVE_TV_PILL_FILTERS.find((p) => p.id === 'Cultura');
  assert.ok(culturePill, 'TV en Vivo debe incluir la categoría Cultura');
  const culturePlaylist = CATEGORY_PLAYLISTS.find((p) => p.id === culturePill.playlistId);
  assert.ok(culturePlaylist?.url.startsWith('https://'), 'Cultura debe apuntar a una lista HTTPS verificada');
});

test('CATEGORY_SECTION_CONFIGS provides independent Deportes, Infantil, and Música sections', () => {
  assert.equal(CATEGORY_SECTION_CONFIGS.deportes.title, 'Deportes');
  assert.equal(CATEGORY_SECTION_CONFIGS.infantil.title, 'Infantil');
  assert.equal(CATEGORY_SECTION_CONFIGS.musica.title, 'Música');

  for (const key of ['deportes', 'infantil', 'musica'] as const) {
    for (const sub of CATEGORY_SECTION_CONFIGS[key].subcategories) {
      const exists = CATEGORY_PLAYLISTS.some((p) => p.id === sub.playlistId);
      assert.ok(exists, `La subcategoría ${sub.playlistId} de ${key} debe existir en CATEGORY_PLAYLISTS`);
    }
  }
});

test('extractCountryCodeFromTvgId and parseM3uPlaylist infer country metadata from tvg-id', () => {
  assert.equal(extractCountryCodeFromTvgId('5tv.ar@SD'), 'AR');
  assert.equal(extractCountryCodeFromTvgId('3CatInfo.es@HD'), 'ES');
  assert.equal(extractCountryCodeFromTvgId('ADN40.mx@SD'), 'MX');
  assert.equal(extractCountryCodeFromTvgId('ChannelWithoutCode'), undefined);

  const sample = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="Canal26.ar@SD" group-title="News",Canal 26',
    'https://cdn.example.com/ar/canal26.m3u8',
    '#EXTINF:-1 tvg-id="3CatInfo.es@SD" group-title="News",3CatInfo',
    'https://cdn.example.com/es/3cat.m3u8',
    '#EXTINF:-1 tvg-id="ADN40.mx@SD" group-title="News",ADN 40',
    'https://cdn.example.com/mx/adn40.m3u8',
  ].join('\n');

  const parsed = parseM3uPlaylist(sample, 'Noticias', 'Sin país');
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0]?.country, 'Argentina');
  assert.equal(parsed[1]?.country, 'España');
  assert.equal(parsed[2]?.country, 'México');
});

test('filterChannelsStrictlyByCountry never mixes countries and returns empty for countries without channels', () => {
  const pool: Channel[] = [
    { id: '1', name: 'Canal AR', group: 'Noticias', country: 'Argentina', streamUrl: 'https://a.test/1.m3u8' },
    { id: '2', name: 'Canal ES', group: 'Noticias', country: 'España', streamUrl: 'https://a.test/2.m3u8' },
    { id: '3', name: 'Canal MX', group: 'Noticias', country: 'México', streamUrl: 'https://a.test/3.m3u8' },
    { id: '4', name: 'Canal Sin País', group: 'General', country: 'Sin país', streamUrl: 'https://a.test/4.m3u8' },
    { id: '5', name: 'Canal Adulto AR', group: '+18', country: 'Argentina', streamUrl: 'https://a.test/5.m3u8', isAdult: true },
  ];

  const ar = filterChannelsStrictlyByCountry(pool, 'ar', 'Argentina');
  assert.deepEqual(ar.map((c) => c.id), ['1']);

  const es = filterChannelsStrictlyByCountry(pool, 'es', 'España');
  assert.deepEqual(es.map((c) => c.id), ['2']);

  const mx = filterChannelsStrictlyByCountry(pool, 'mx', 'México');
  assert.deepEqual(mx.map((c) => c.id), ['3']);

  const cl = filterChannelsStrictlyByCountry(pool, 'cl', 'Chile');
  assert.equal(cl.length, 0);
  assert.equal(matchesSelectedCountry(pool[0], 'es', 'España'), false);
});

test('filterChannelsForCountryScope keeps only verified countries in Todos los países', () => {
  const pool: Channel[] = [
    { id: 'ar-1', name: 'Canal AR', group: 'Noticias', countryCode: 'AR', country: 'Argentina', streamUrl: 'https://a.test/ar.m3u8' },
    { id: 'es-1', name: 'Canal ES', group: 'Noticias', countryCode: 'ES', country: 'España', streamUrl: 'https://a.test/es.m3u8' },
    { id: 'unknown', name: 'Canal sin país', group: 'General', country: 'Sin país', streamUrl: 'https://a.test/unknown.m3u8' },
    { id: 'adult', name: 'Canal adulto', group: '+18', countryCode: 'AR', country: 'Argentina', streamUrl: 'https://a.test/adult.m3u8', isAdult: true },
    { id: 'duplicate', name: 'Duplicado AR', group: 'Noticias', countryCode: 'AR', country: 'Argentina', streamUrl: 'https://a.test/ar.m3u8' },
  ];

  const allCountries = filterChannelsForCountryScope(pool, 'ALL', 'Todos los países');
  assert.deepEqual(allCountries.map((channel) => channel.id), ['ar-1', 'es-1']);
  assert.ok(allCountries.every((channel) => Boolean(channel.countryCode || channel.country)));
  assert.ok(allCountries.every((channel) => !channel.isAdult));
  assert.equal(matchesCountryScope(pool[0], 'ALL'), true);
  assert.equal(getCanonicalChannelCountryName({ id: 'code-only', name: 'Canal', group: 'General', countryCode: 'AR', streamUrl: 'https://a.test/code-only.m3u8' }), 'Argentina');
  assert.equal(matchesCountryScope(pool[2], 'ALL'), false);
  assert.equal(matchesCountryScope(pool[3], 'ALL'), false);
  assert.equal(matchesCountryScope(pool[0], 'ES', 'España'), false);
  assert.deepEqual(
    filterChannelsForCountryScope(pool, 'AR', 'Argentina').map((channel) => channel.id),
    ['ar-1']
  );
});

test('Live TV subcategories point to existing playlists and classify their channel groups', () => {
  const expected = [
    ['Comedia', 'comedy', 'Comedy'], ['Cocina', 'cooking', 'Cooking'],
    ['Viajes', 'travel', 'Travel'], ['Ciencia', 'science', 'Science'],
    ['Educación', 'education', 'Education'], ['Negocios', 'business', 'Business'],
    ['Clima', 'weather', 'Weather'], ['TV clásica', 'classic', 'Classic'],
    ['Autos', 'auto', 'Auto'],
  ] as const;
  for (const [pillId, playlistId, group] of expected) {
    const pill = LIVE_TV_PILL_FILTERS.find((option) => option.id === pillId);
    assert.equal(pill?.playlistId, playlistId, `${pillId} debe usar su lista correspondiente`);
    assert.ok(CATEGORY_PLAYLISTS.some((source) => source.id === playlistId), `${playlistId} debe existir`);
    const channel: Channel = { id: playlistId, name: pillId, group, streamUrl: `https://a.test/${playlistId}.m3u8` };
    assert.equal(matchesLiveTvCategory(channel, pillId), true, `${group} debe coincidir con ${pillId}`);
  }
});

test('matchesLiveTvCategory matches Cultura and Noticias cleanly', () => {
  const cultureCh: Channel = { id: 'c1', name: 'Canal Cultura', group: 'Culture', streamUrl: 'https://a.test/c.m3u8' };
  const newsCh: Channel = { id: 'n1', name: 'Noticias 24', group: 'News', streamUrl: 'https://a.test/n.m3u8' };

  assert.equal(matchesLiveTvCategory(cultureCh, 'Cultura'), true);
  assert.equal(matchesLiveTvCategory(cultureCh, 'Noticias'), false);
  assert.equal(matchesLiveTvCategory(newsCh, 'Noticias'), true);
});

test('getPlaybackEngineProfile tailors buffer and resolution limits per platform', () => {
  const smartTv: DeviceProfile = {
    kind: 'smart-tv',
    label: 'Smart TV',
    platform: 'Tizen',
    isTv: true,
    supportsRemote: true,
    performanceMode: 'lite',
    cores: 2,
    memoryGb: null,
    touch: false,
    connection: '4G',
    storageAvailable: true,
  };
  const desktop: DeviceProfile = {
    kind: 'desktop',
    label: 'PC / Notebook',
    platform: 'Win32',
    isTv: false,
    supportsRemote: true,
    performanceMode: 'balanced',
    cores: 8,
    memoryGb: 16,
    touch: false,
    connection: '4G',
    storageAvailable: true,
  };

  const tvEngine = getPlaybackEngineProfile(smartTv);
  const desktopEngine = getPlaybackEngineProfile(desktop);

  assert.equal(tvEngine.isLowPower, true);
  assert.equal(tvEngine.enableWorker, false);
  assert.equal(tvEngine.maxHeight, 720);
  assert.ok(tvEngine.maxBufferSize < desktopEngine.maxBufferSize);

  assert.equal(desktopEngine.isLowPower, false);
  assert.equal(desktopEngine.enableWorker, true);
  assert.equal(desktopEngine.maxHeight, 1080);
});

test('FEATURED_PUBLIC_CHANNELS keep official logos and normalized countryCodes', async () => {
  const { FEATURED_PUBLIC_CHANNELS } = await import('../src/data/playlists.ts');
  assert.equal(FEATURED_PUBLIC_CHANNELS.length, 4);

  const byId = new Map(FEATURED_PUBLIC_CHANNELS.map((ch) => [ch.id, ch]));
  assert.equal(byId.get('featured-dw-es')?.countryCode, 'DE');
  assert.equal(byId.get('featured-cna')?.countryCode, 'SG');
  assert.equal(byId.get('featured-canal-26')?.countryCode, 'AR');
  assert.equal(byId.get('featured-canal-50-morteros')?.countryCode, 'AR');

  for (const channel of FEATURED_PUBLIC_CHANNELS) {
    assert.ok(channel.logoUrl?.startsWith('https://'), `${channel.name} debe tener logotipo HTTPS oficial`);
    assert.ok(channel.countryCode && channel.countryCode.length === 2, `${channel.name} debe tener countryCode ISO`);
  }

  const arChannels = filterChannelsStrictlyByCountry(FEATURED_PUBLIC_CHANNELS, 'ar', 'Argentina');
  assert.deepEqual(
    arChannels.map((c) => c.id),
    ['featured-canal-26', 'featured-canal-50-morteros']
  );

  const deChannels = filterChannelsStrictlyByCountry(FEATURED_PUBLIC_CHANNELS, 'de', 'Alemania');
  assert.deepEqual(deChannels.map((c) => c.id), ['featured-dw-es']);
});

test('resolveCountryCode and parseM3uPlaylist isolate untagged and foreign channels strictly', async () => {
  const { resolveCountryCode } = await import('../src/data/countries.ts');
  assert.equal(resolveCountryCode('UK'), 'GB');
  assert.equal(resolveCountryCode('Germany'), 'DE');
  assert.equal(resolveCountryCode('Alemania'), 'DE');
  assert.equal(resolveCountryCode('Spain'), 'ES');
  assert.equal(resolveCountryCode('México'), 'MX');
  assert.equal(resolveCountryCode('Sin país'), undefined);
  assert.equal(resolveCountryCode('Global'), undefined);
  assert.equal(resolveCountryCode('Undefined'), undefined);

  const mixedM3u = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="TN.ar@SD" group-title="Undefined",TN',
    'https://cdn.example.com/ar/tn.m3u8',
    '#EXTINF:-1 tvg-id="FIFAPlus.uk@SD" group-title="Sports",FIFA+',
    'https://cdn.example.com/uk/fifa.m3u8',
    '#EXTINF:-1 tvg-id="" group-title="General",Señal sin país',
    'https://cdn.example.com/unknown/stream.m3u8',
  ].join('\n');

  const parsed = parseM3uPlaylist(mixedM3u, 'Argentina', 'Sin país');
  assert.equal(parsed[0]?.countryCode, 'AR');
  assert.equal(parsed[0]?.group, 'Argentina');
  assert.equal(parsed[1]?.countryCode, 'GB');
  assert.equal(parsed[2]?.country, 'Sin país');
  assert.equal(parsed[2]?.countryCode, undefined);

  const onlyAr = filterChannelsStrictlyByCountry(parsed, 'ar', 'Argentina');
  assert.deepEqual(onlyAr.map((c) => c.name), ['TN']);
});

test('removed UI blocks stay absent and playback speed is available in settings', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');

  const liveTv = readFileSync(resolve('src/components/LiveTvView.tsx'), 'utf8');
  const homeView = readFileSync(resolve('src/components/HomeView.tsx'), 'utf8');
  const player = readFileSync(resolve('src/components/HlsPlayer.tsx'), 'utf8');
  const settingsExt = readFileSync(resolve('src/components/SettingsExtendedViews.tsx'), 'utf8');
  const cineView = readFileSync(resolve('src/components/CineView.tsx'), 'utf8');
  const app = readFileSync(resolve('src/App.tsx'), 'utf8');

  assert.equal(liveTv.includes('Canales públicos destacados'), false);
  assert.equal(homeView.includes('Volvé a tus canales'), false);
  assert.equal(homeView.includes('Más señales disponibles'), false);
  assert.equal(player.includes('Velocidad de reproducción'), false);
  assert.equal(settingsExt.includes('Velocidad de reproducción'), true);
  assert.ok(cineView.includes('isLockedAdult={Boolean(detailItem.isAdult && !isAdultUnlocked)}'), 'Modo Cine debe aplicar el bloqueo +18 a las fichas adultas.');
  assert.ok(cineView.includes('if (item.isAdult && !isAdultUnlocked)'), 'La reproducción directa de títulos +18 debe solicitar el desbloqueo.');
  assert.ok(app.includes("previousTab === 'cine' || previousTab === 'zona-privada'"), 'Salir de Modo Cine o Zona Privada debe volver a bloquear el acceso +18.');
  assert.ok(app.includes("activeTab !== previousTab"), 'El PIN debe volver a exigirse al abandonar una sección protegida.');
  assert.equal(player.includes('videoRef.current.playbackRate = playbackPreferences.playbackSpeed;'), true);
  assert.equal(player.includes('resolvePreferredAudioTrackIndex('), true);
});

test('stream availability probe supports progressive media and HLS, and rejects unsupported formats', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('.mp4')) {
        return new Response(new Uint8Array([0, 0, 0, 1]), {
          status: 206,
          headers: { 'content-type': 'video/mp4' },
        });
      }
      if (url.endsWith('.m3u8')) {
        return new Response('#EXTM3U\\n#EXTINF:5,\\nsegment.ts', {
          status: 200,
          headers: { 'content-type': 'application/vnd.apple.mpegurl' },
        });
      }
      if (url.endsWith('segment.ts')) {
        return new Response(new Uint8Array([1, 2, 3]), {
          status: 206,
          headers: { 'content-type': 'video/mp2t' },
        });
      }
      return new Response('<html>not media</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    };

    assert.equal(classifyStreamUrl('https://cdn.example.com/movie.mp4').kind, 'progressive');
    assert.equal(await checkStreamInBrowser('https://cdn.example.com/movie.mp4'), true);
    assert.equal(await checkStreamInBrowser('https://cdn.example.com/live.m3u8'), true);
    assert.equal(await checkStreamInBrowser('https://cdn.example.com/unsupported.mpd'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('shared watch history excludes all adult/private channel activity', () => {
  assert.equal(shouldRecordSharedWatchHistory({ isAdult: false }), true);
  assert.equal(shouldRecordSharedWatchHistory({ isAdult: undefined }), true);
  assert.equal(shouldRecordSharedWatchHistory({ isAdult: true }), false);
});

test('M3U parser marks common adult labels as private before they reach public channel lists', () => {
  const labels = ['Porn', 'NSFW', 'XXX', 'Adult', 'Hentai', '18+', '+18'];
  const sample = [
    '#EXTM3U',
    ...labels.flatMap((label, index) => [
      `#EXTINF:-1 group-title="${label}",Canal ${index + 1}`,
      `https://cdn.example.com/private/${index + 1}.m3u8`,
    ]),
    '#EXTINF:-1 group-title="Noticias",Canal público',
    'https://cdn.example.com/public/news.m3u8',
  ].join('\n');

  const parsed = parseM3uPlaylist(sample);
  assert.equal(parsed.length, labels.length + 1);
  for (const channel of parsed.slice(0, labels.length)) {
    assert.equal(channel.isAdult, true, `${channel.group} debe marcarse como privado`);
    assert.equal(matchesCountryScope(channel, 'ALL'), false);
  }
  assert.equal(parsed.at(-1)?.isAdult, false);
});


test('radio station normalization accepts secure audio streams and rejects unsafe or malformed sources', async () => {
  const { normalizeRadioStation } = await import('../src/services/radioService.ts');
  const valid = normalizeRadioStation({
    stationuuid: 'radio-1',
    name: 'Radio Argentina',
    url_resolved: 'https://stream.example.org/live.mp3',
    favicon: 'https://stream.example.org/logo.png',
    country: 'Argentina',
    countrycode: 'ar',
    language: 'spanish',
    tags: 'news,pop,local',
    codec: 'MP3',
    bitrate: 128,
  });
  assert.equal(valid?.url, 'https://stream.example.org/live.mp3');
  assert.equal(valid?.countrycode, 'AR');
  assert.deepEqual(valid?.tags, ['news', 'pop', 'local']);
  assert.equal(normalizeRadioStation({ stationuuid: 'x', name: 'HTTP only', url_resolved: 'http://example.org/live.mp3' }), null);
  assert.equal(normalizeRadioStation({ stationuuid: 'x', name: 'Video stream', url_resolved: 'https://example.org/live.m3u8', codec: 'HLS' }), null);
  assert.equal(normalizeRadioStation({ stationuuid: 'x', name: 'No URL' }), null);
});
