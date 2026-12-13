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
} from '../src/utils/channelFilters.ts';
import { extractCountryCodeFromTvgId, parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { getPlaybackEngineProfile, type DeviceProfile } from '../src/utils/deviceProfile.ts';
import { Channel } from '../src/types/tv.ts';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import { checkStreamInBrowser } from '../src/services/playlistCache.ts';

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

  assert.equal(liveTv.includes('Canales públicos destacados'), false);
  assert.equal(homeView.includes('Volvé a tus canales'), false);
  assert.equal(homeView.includes('Más señales disponibles'), false);
  assert.equal(player.includes('Velocidad de reproducción'), false);
  assert.equal(settingsExt.includes('Velocidad de reproducción'), true);
  assert.equal(player.includes('videoEl.playbackRate = playbackPreferences.playbackSpeed;'), true);
  assert.equal(player.includes('resolvePreferredAudioTrackIndex('), true);
});



test('playback stream classification rejects cleartext HTTP consistently with Android network policy', () => {
  assert.equal(classifyStreamUrl('http://example.com/live/index.m3u8').playable, false);
  assert.equal(classifyStreamUrl('https://example.com/live/index.m3u8').playable, true);
});

test('Live TV pills expose the configured category playlists', () => {
  const expected = [
    ['Comedia', 'comedy'],
    ['Cocina', 'cooking'],
    ['Viajes', 'travel'],
    ['Ciencia', 'science'],
    ['Educación', 'education'],
    ['Negocios', 'business'],
    ['Clima', 'weather'],
    ['TV clásica', 'classic'],
    ['Autos', 'auto'],
  ] as const;

  for (const [pillId, playlistId] of expected) {
    const pill = LIVE_TV_PILL_FILTERS.find((item) => item.id === pillId);
    assert.equal(pill?.playlistId, playlistId);
    assert.ok(CATEGORY_PLAYLISTS.some((source) => source.id === playlistId));
  }
});

test('stream availability probe reads bytes from progressive media', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(new Uint8Array([0, 0, 0, 1]), {
    status: 206,
    headers: { 'content-type': 'video/mp4' },
  })) as typeof fetch;

  try {
    assert.equal(await checkStreamInBrowser('https://media.example.com/movie.mp4'), 'ready');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('stream availability probe checks the HLS initialization map before declaring a stream ready', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input) => {
    const url = String(input);
    if (url.endsWith('/index.m3u8')) {
      return new Response('#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:5,\nsegment.m4s\n#EXT-X-ENDLIST', {
        status: 200,
        headers: { 'content-type': 'application/vnd.apple.mpegurl' },
      });
    }
    if (url.endsWith('/init.mp4') || url.endsWith('/segment.m4s')) {
      return new Response(new Uint8Array([0, 0, 0, 1]), {
        status: 206,
        headers: { 'content-type': 'video/mp4' },
      });
    }
    throw new Error('Unexpected media probe URL');
  }) as typeof fetch;

  try {
    assert.equal(await checkStreamInBrowser('https://media.example.com/live/index.m3u8'), 'ready');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('stream availability probe leaves cross-origin HLS segments inconclusive', async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async () => {
    requestCount += 1;
    return new Response('#EXTM3U\n#EXTINF:5,\nhttps://cdn.other.example/segment.ts', {
      status: 200,
      headers: { 'content-type': 'application/vnd.apple.mpegurl' },
    });
  }) as typeof fetch;

  try {
    assert.equal(await checkStreamInBrowser('https://media.example.com/live/index.m3u8'), 'inconclusive');
    assert.equal(requestCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('playlist cache merges supplemental Free-TV feeds, deduplicates streams, and keeps stable country metadata', async () => {
  const { fetchPlaylistChannelsCached, clearPlaylistCache } = await import('../src/services/playlistCache.ts');
  clearPlaylistCache();
  const originalFetch = globalThis.fetch;
  let requests = 0;
  const firstList = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Noticias",Canal A',
    'https://cdn.example.com/shared/live.m3u8',
  ].join('\n');
  const secondList = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Noticias",Canal A duplicado',
    'https://cdn.example.com/shared/live.m3u8#alternate',
    '#EXTINF:-1 group-title="Noticias",Canal B',
    'https://cdn.example.com/ar/second/live.m3u8',
  ].join('\n');
  globalThis.fetch = (async (input) => {
    requests += 1;
    const requestUrl = new URL(String(input), 'https://miltvplus.test');
    const upstreamUrl = requestUrl.searchParams.get('url') || requestUrl.href;
    return new Response(upstreamUrl.includes('first.m3u')
      ? firstList
      : secondList, { status: 200 });
  }) as typeof fetch;

  try {
    const source = {
      id: 'ar-test',
      label: 'Argentina',
      url: 'https://feeds.example.com/first.m3u',
      additionalUrls: ['https://feeds.example.com/second.m3u'],
      scope: 'country' as const,
    };
    const result = await fetchPlaylistChannelsCached(source);
    assert.equal(result.status, 'ok');
    assert.equal(result.channels.length, 2);
    assert.ok(result.channels.every((channel) => channel.countryCode === 'AR'));
    assert.notEqual(result.channels[0]?.id, result.channels[1]?.id);
    const cached = await fetchPlaylistChannelsCached(source);
    assert.equal(cached.fromCache, true);
    assert.equal(requests, 2);
  } finally {
    globalThis.fetch = originalFetch;
    clearPlaylistCache();
  }
});


test('aborting one playlist subscriber does not cancel the shared request for another subscriber', async () => {
  const { fetchPlaylistChannelsCached, clearPlaylistCache } = await import('../src/services/playlistCache.ts');
  clearPlaylistCache();
  const originalFetch = globalThis.fetch;
  let releaseResponse: ((response: Response) => void) | undefined;
  const responseGate = new Promise<Response>((resolve) => { releaseResponse = resolve; });
  globalThis.fetch = (async () => responseGate) as typeof fetch;

  const source = {
    id: 'ar-cancel-test',
    label: 'Argentina',
    url: 'https://feeds.example.com/ar/cancel-test.m3u',
    scope: 'country' as const,
  };
  const controller = new AbortController();

  try {
    const cancelledSubscriber = fetchPlaylistChannelsCached(source, controller.signal);
    const activeSubscriber = fetchPlaylistChannelsCached(source);
    controller.abort();
    await assert.rejects(
      cancelledSubscriber,
      (error: unknown) => error instanceof DOMException && error.name === 'AbortError'
    );

    releaseResponse?.(new Response([
      '#EXTM3U',
      '#EXTINF:-1 group-title="Noticias",Canal Argentina',
      'https://cdn.example.com/ar/news.m3u8',
    ].join('\n'), { status: 200 }));

    const result = await activeSubscriber;
    assert.equal(result.status, 'ok');
    assert.equal(result.channels.length, 1);
    assert.equal(result.channels[0]?.countryCode, 'AR');
    assert.equal(result.channels[0]?.country, 'Argentina');
  } finally {
    globalThis.fetch = originalFetch;
    clearPlaylistCache();
  }
});


test('all-country catalog keeps shared stream URLs in their own country instead of mixing territories', () => {
  const sharedUrl = 'https://cdn.example.com/shared/live.m3u8';
  const channels = [
    { id: 'ar-1', name: 'Canal compartido', streamUrl: sharedUrl, country: 'Argentina', countryCode: 'AR', group: 'Noticias', isAdult: false },
    { id: 'br-1', name: 'Canal compartido', streamUrl: sharedUrl, country: 'Brasil', countryCode: 'BR', group: 'Noticias', isAdult: false },
    { id: 'ar-duplicate', name: 'Canal compartido duplicado', streamUrl: sharedUrl, country: 'Argentina', countryCode: 'AR', group: 'Noticias', isAdult: false },
  ] as Channel[];

  const allCountries = filterChannelsForCountryScope(channels, 'ALL');
  assert.deepEqual(allCountries.map((channel) => channel.countryCode).sort(), ['AR', 'BR']);
  assert.equal(filterChannelsStrictlyByCountry(channels, 'AR').length, 1);
  assert.equal(filterChannelsStrictlyByCountry(channels, 'BR').length, 1);
});


test('fetchPlaylistChannelsForSources loads country feeds with bounded concurrency and country provenance', async () => {
  const { fetchPlaylistChannelsForSources, clearPlaylistCache } = await import('../src/services/playlistCache.ts');
  clearPlaylistCache();
  const originalFetch = globalThis.fetch;
  let activeRequests = 0;
  let maximumConcurrentRequests = 0;

  globalThis.fetch = (async (input) => {
    activeRequests += 1;
    maximumConcurrentRequests = Math.max(maximumConcurrentRequests, activeRequests);
    const requestUrl = new URL(String(input), 'https://miltvplus.test');
    const upstreamUrl = requestUrl.searchParams.get('url') || requestUrl.href;
    await Promise.resolve();
    activeRequests -= 1;
    const isArgentina = upstreamUrl.includes('/ar/');
    const name = isArgentina ? 'Canal Argentina' : 'Canal Brasil';
    return new Response([
      '#EXTM3U',
      `#EXTINF:-1 group-title="Noticias",${name}`,
      `https://cdn.example.com/${isArgentina ? 'ar' : 'br'}/live.m3u8`,
    ].join('\n'), { status: 200 });
  }) as typeof fetch;

  try {
    const channels = await fetchPlaylistChannelsForSources([
      { id: 'ar', label: 'Argentina', url: 'https://feeds.example.com/ar/list.m3u', scope: 'country' },
      { id: 'br', label: 'Brasil', url: 'https://feeds.example.com/br/list.m3u', scope: 'country' },
    ], undefined, 1);

    assert.equal(maximumConcurrentRequests, 1);
    assert.deepEqual(channels.map((channel) => channel.countryCode).sort(), ['AR', 'BR']);
  } finally {
    globalThis.fetch = originalFetch;
    clearPlaylistCache();
  }
});
