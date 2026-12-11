import { writeFile } from 'node:fs/promises';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  FEATURED_PUBLIC_CHANNELS,
  GLOBAL_PLAYLISTS,
} from '../src/data/playlists.ts';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import {
  MAX_PLAYLIST_BYTES,
  PayloadTooLargeError,
  RequestTimeoutError,
  safePublicHttpRequest,
} from '../src/server/security.ts';

const TIMEOUT_MS = 15000;
const USER_AGENT = 'MILTVPLUS-IPTV-Health/2.0';
const SAMPLE_PER_SOURCE = 8;
const CONCURRENCY = 4;

type ProbeResult = {
  ok: boolean;
  stage: 'complete' | 'manifest' | 'variant' | 'segment' | 'media' | 'unsupported' | 'timeout' | 'request';
  detail: string;
};

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length || 1) }, runWorker));
  return results;
}

async function fetchPlaylist(url: string): Promise<string> {
  const response = await safePublicHttpRequest(url, {
    requireHttps: true,
    timeoutMs: TIMEOUT_MS,
    maxBytes: MAX_PLAYLIST_BYTES,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, text/plain, */*',
    },
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Playlist HTTP ${response.status}`);
  }
  const text = response.body.toString('utf8');
  if (!text.trimStart().startsWith('#EXTM3U')) {
    throw new Error('Invalid M3U header');
  }
  return text;
}

async function probeHls(rawUrl: string): Promise<ProbeResult> {
  let failureStage: 'manifest' | 'variant' | 'segment' = 'manifest';
  try {
    let response = await safePublicHttpRequest(rawUrl, {
      requireHttps: true,
      timeoutMs: TIMEOUT_MS,
      maxBytes: MAX_PLAYLIST_BYTES,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, */*',
      },
    });
    if (response.status < 200 || response.status >= 300) {
      return { ok: false, stage: 'manifest', detail: `HTTP ${response.status}` };
    }
    let manifest = response.body.toString('utf8');
    if (!manifest.trimStart().startsWith('#EXTM3U')) {
      return { ok: false, stage: 'manifest', detail: 'Invalid HLS manifest' };
    }

    const lines = manifest.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const streamInfoIndex = lines.findIndex((line) => line.startsWith('#EXT-X-STREAM-INF'));
    if (streamInfoIndex >= 0) {
      failureStage = 'variant';
      const variant = lines.slice(streamInfoIndex + 1).find((line) => !line.startsWith('#'));
      if (!variant) {
        return { ok: false, stage: 'variant', detail: 'Master playlist has no variant URI' };
      }
      response = await safePublicHttpRequest(new URL(variant, response.finalUrl).toString(), {
        requireHttps: true,
        timeoutMs: TIMEOUT_MS,
        maxBytes: MAX_PLAYLIST_BYTES,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, */*',
        },
      });
      if (response.status < 200 || response.status >= 300) {
        return { ok: false, stage: 'variant', detail: `HTTP ${response.status}` };
      }
      manifest = response.body.toString('utf8');
      if (!manifest.trimStart().startsWith('#EXTM3U')) {
        return { ok: false, stage: 'variant', detail: 'Invalid child HLS manifest' };
      }
    }

    const mediaLines = manifest.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const mapLine = mediaLines.find((line) => line.startsWith('#EXT-X-MAP:'));
    const mapUri = mapLine?.match(/URI="([^"]+)"/)?.[1];
    const segment = mapUri || mediaLines.find((line) => line && !line.startsWith('#'));
    if (!segment) {
      return { ok: false, stage: 'segment', detail: 'No media segment found' };
    }

    failureStage = 'segment';
    const segmentUrl = new URL(segment, response.finalUrl).toString();
    const segmentResult = await safePublicHttpRequest(segmentUrl, {
      requireHttps: true,
      timeoutMs: TIMEOUT_MS,
      maxBytes: 256 * 1024,
      headers: {
        'User-Agent': USER_AGENT,
        Range: 'bytes=0-2047',
      },
    });
    if (segmentResult.status < 200 || segmentResult.status >= 300) {
      return { ok: false, stage: 'segment', detail: `HTTP ${segmentResult.status}` };
    }
    if (segmentResult.body.byteLength === 0) {
      return { ok: false, stage: 'segment', detail: 'Empty segment response' };
    }
    return { ok: true, stage: 'complete', detail: 'Manifest and first media segment accessible' };
  } catch (error) {
    if (error instanceof RequestTimeoutError) {
      return { ok: false, stage: 'timeout', detail: error.message };
    }
    if (error instanceof PayloadTooLargeError) {
      return { ok: false, stage: failureStage, detail: error.message };
    }
    return {
      ok: false,
      stage: 'request',
      detail: error instanceof Error ? error.message : 'Unknown network error',
    };
  }
}

async function probeDirectMedia(rawUrl: string): Promise<ProbeResult> {
  try {
    const result = await safePublicHttpRequest(rawUrl, {
      requireHttps: true,
      timeoutMs: TIMEOUT_MS,
      maxBytes: 256 * 1024,
      headers: {
        'User-Agent': USER_AGENT,
        Range: 'bytes=0-2047',
      },
    });
    if (result.status < 200 || result.status >= 300) {
      return { ok: false, stage: 'media', detail: `HTTP ${result.status}` };
    }
    const contentType = (result.headers['content-type'] || '').toLowerCase();
    if (contentType.includes('text/html')) {
      return { ok: false, stage: 'media', detail: 'The URL returned an HTML page, not media.' };
    }
    if (result.body.byteLength === 0) {
      return { ok: false, stage: 'media', detail: 'Empty media response' };
    }
    return { ok: true, stage: 'complete', detail: 'Progressive media response accessible' };
  } catch (error) {
    if (error instanceof RequestTimeoutError) {
      return { ok: false, stage: 'timeout', detail: error.message };
    }
    if (error instanceof PayloadTooLargeError) {
      return { ok: false, stage: 'media', detail: error.message };
    }
    return {
      ok: false,
      stage: 'request',
      detail: error instanceof Error ? error.message : 'Unknown network error',
    };
  }
}

async function probeStream(rawUrl: string): Promise<ProbeResult> {
  const classification = classifyStreamUrl(rawUrl, { requireHttps: true });
  if (classification.kind === 'unsupported') {
    return {
      ok: false,
      stage: 'unsupported',
      detail: classification.reason || 'Unsupported media format for web playback.',
    };
  }
  if (classification.kind === 'progressive') {
    return probeDirectMedia(rawUrl);
  }
  return probeHls(rawUrl);
}

const selectedSources = [
  ...GLOBAL_PLAYLISTS,
  ...CATEGORY_PLAYLISTS.filter((source) => ['news', 'culture', 'sports', 'kids', 'music'].includes(source.id)),
  ...COUNTRY_PLAYLISTS.filter((source) => ['ar', 'es', 'mx', 'us', 'co'].includes(source.id.toLowerCase())),
];
const uniqueSources = Array.from(new Map(selectedSources.map((source) => [source.url, source])).values());
const results: Array<Record<string, unknown>> = [];

const featuredChecks = await mapWithConcurrency(FEATURED_PUBLIC_CHANNELS, CONCURRENCY, async (channel) => {
  const health = await probeStream(channel.streamUrl);
  return {
    type: 'featured',
    source: channel.name,
    country: channel.country,
    streamUrl: channel.streamUrl,
    ...health,
  };
});
results.push(...featuredChecks);

await mapWithConcurrency(uniqueSources, 2, async (source) => {
  try {
    const text = await fetchPlaylist(source.url);
    const fallbackGroup = source.scope === 'category' ? source.label : 'Otros';
    const fallbackCountry = source.scope === 'country' ? source.label : 'Global';
    const channels = parseM3uPlaylist(text, fallbackGroup, fallbackCountry).filter((channel) => channel.streamUrl);
    const sample = channels.slice(0, SAMPLE_PER_SOURCE);
    if (sample.length === 0) {
      results.push({
        type: 'directory',
        source: source.label,
        playlistUrl: source.url,
        ok: false,
        stage: 'parse',
        detail: 'No compatible channels in sample',
      });
      return;
    }
    const channelResults = await mapWithConcurrency(sample, CONCURRENCY, async (channel) => {
      const health = await probeStream(channel.streamUrl);
      return {
        type: 'directory-channel',
        source: source.label,
        channel: channel.name,
        country: channel.country || null,
        streamUrl: channel.streamUrl,
        ...health,
      };
    });
    results.push(...channelResults);
  } catch (error) {
    results.push({
      type: 'directory',
      source: source.label,
      playlistUrl: source.url,
      ok: false,
      stage: 'playlist',
      detail: error instanceof Error ? error.message : 'Unknown playlist error',
    });
  }
});

const failureBreakdown: Record<string, number> = {};
for (const entry of results) {
  if (entry.ok === false && typeof entry.stage === 'string') {
    failureBreakdown[entry.stage] = (failureBreakdown[entry.stage] || 0) + 1;
  }
}

const featuredPassed = results.filter((item) => item.type === 'featured' && item.ok === true).length;
const report = {
  checkedAt: new Date().toISOString(),
  playlistSourcesChecked: uniqueSources.length,
  totalStreamsChecked: results.filter((item) => item.type !== 'directory').length,
  featuredChecked: FEATURED_PUBLIC_CHANNELS.length,
  featuredPassed,
  passed: results.filter((item) => item.ok === true).length,
  failed: results.filter((item) => item.ok === false).length,
  failureBreakdown,
  results,
};

await writeFile('iptv-health-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (report.passed === 0 || (FEATURED_PUBLIC_CHANNELS.length > 0 && featuredPassed === 0)) {
  process.exitCode = 1;
}
