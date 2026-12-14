import { writeFile } from 'node:fs/promises';
import { redactAuditUrl, redactUrlsInText, sanitizeAuditLabel } from './iptv-audit-redaction.ts';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  FEATURED_PUBLIC_CHANNELS,
  FREE_TV_EMPTY_OR_ALIAS_PLAYLISTS,
  FREE_TV_VOD_PLAYLISTS,
  GLOBAL_PLAYLISTS,
} from '../src/data/playlists.ts';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import { classifyIptvAuditStatus, type IptvAuditStatus } from '../src/utils/iptvHealthStatus.ts';
import {
  MAX_PLAYLIST_BYTES,
  PayloadTooLargeError,
  RequestTimeoutError,
  safePublicHttpRequest,
} from '../src/server/security.ts';

const FULL_AUDIT = process.env.IPTV_AUDIT_ALL === '1';
const TIMEOUT_MS = FULL_AUDIT ? 10_000 : 15_000;
const USER_AGENT = 'MILTVPLUS-IPTV-Health/2.0';
const SAMPLE_PER_SOURCE = 8;
const CONCURRENCY = FULL_AUDIT ? 8 : 4;

type ProbeResult = {
  ok: boolean;
  stage: 'complete' | 'manifest' | 'variant' | 'segment' | 'media' | 'unsupported' | 'timeout' | 'request' | 'playlist' | 'parse' | 'deduplicated';
  detail: string;
};
type AuditedProbeResult = ProbeResult & { status: IptvAuditStatus };

function withHealthStatus(result: ProbeResult): AuditedProbeResult {
  return { ...result, status: classifyIptvAuditStatus(result) };
}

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
    // Probe an actual media segment, not only #EXT-X-MAP (the initialization
    // file used by fragmented MP4 streams). A reachable init file alone does
    // not prove that the live stream is delivering media.
    const segment = mediaLines.find((line) => line && !line.startsWith('#'));
    if (!segment) {
      return { ok: false, stage: 'segment', detail: 'No media segment found' };
    }

    failureStage = 'segment';
    const segmentUrl = new URL(segment, response.finalUrl).toString();
    const segmentResult = await safePublicHttpRequest(segmentUrl, {
      requireHttps: true,
      timeoutMs: TIMEOUT_MS,
      maxBytes: 2 * 1024,
      truncateResponse: true,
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

async function probeStream(rawUrl: string): Promise<AuditedProbeResult> {
  const classification = classifyStreamUrl(rawUrl, { requireHttps: true });
  if (classification.kind === 'unsupported') {
    return withHealthStatus({
      ok: false,
      stage: 'unsupported',
      detail: classification.reason || 'Unsupported media format for web playback.',
    });
  }
  const result = classification.kind === 'progressive'
    ? await probeDirectMedia(rawUrl)
    : await probeHls(rawUrl);
  return withHealthStatus(result);
}

// Normal scheduled checks stay bounded. A manually requested full audit traverses
// every configured global, country and category directory.
type AuditSource = {
  id: string;
  label: string;
  url: string;
  scope: 'global' | 'country' | 'category';
  catalogType: 'live' | 'vod' | 'alias';
};

const selectedDirectorySources = FULL_AUDIT
  ? [...GLOBAL_PLAYLISTS, ...COUNTRY_PLAYLISTS, ...CATEGORY_PLAYLISTS]
  : [
      ...GLOBAL_PLAYLISTS,
      ...CATEGORY_PLAYLISTS.filter((source) => ['news', 'culture', 'sports', 'kids', 'music'].includes(source.id)),
      ...COUNTRY_PLAYLISTS.filter((source) => ['ar', 'es', 'mx', 'us', 'co'].includes(source.id.toLowerCase())),
    ];

// Expand every configured supplementary feed into its own auditable list. Do not collapse
// distinct country/category catalogs merely because two lists happen to reuse one URL.
const liveSources: AuditSource[] = selectedDirectorySources.flatMap((source) => [
  { id: source.id, label: source.label, url: source.url, scope: source.scope, catalogType: 'live' as const },
  ...(FULL_AUDIT ? (source.additionalUrls || []) : (source.additionalUrls || []).slice(0, 1)).map((url, index) => ({
    id: `${source.id}-supplemental-${index + 1}`,
    label: `${source.label} · lista complementaria ${index + 1}`,
    url,
    scope: source.scope,
    catalogType: 'live' as const,
  })),
]);

const separateCatalogSources: AuditSource[] = FULL_AUDIT
  ? [
      ...FREE_TV_VOD_PLAYLISTS.map((source) => ({
        ...source,
        scope: 'global' as const,
        catalogType: 'vod' as const,
      })),
      ...FREE_TV_EMPTY_OR_ALIAS_PLAYLISTS.map((source) => ({
        ...source,
        scope: 'global' as const,
        catalogType: 'alias' as const,
      })),
    ]
  : [];

const selectedSources: AuditSource[] = [...liveSources, ...separateCatalogSources];
const uniqueSources = Array.from(
  new Map(selectedSources.map((source) => [`${source.catalogType}|${source.id}|${source.url}`, source])).values()
);
console.log(`[MILTVPLUS IPTV] ${FULL_AUDIT ? 'EXHAUSTIVE' : 'SCHEDULED SAMPLE'} audit: ${uniqueSources.length} unique playlists; ${CONCURRENCY} stream probes in parallel; ${TIMEOUT_MS} ms timeout.`);
const results: Array<Record<string, unknown>> = [];
const checkedStreamUrls = new Set(FEATURED_PUBLIC_CHANNELS.map((channel) => `live|${channel.streamUrl}`));
let directoryChannelsParsed = 0;
let liveChannelsParsed = 0;
let vodChannelsParsed = 0;
let countryAssignmentMismatches = 0;
const countryAssignmentMismatchSamples: Array<Record<string, string>> = [];
let uniqueDirectoryStreamsProbed = 0;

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
    const fallbackGroup = source.scope === 'category' ? source.label : 'General';
    // Country directory identity is valid fallback provenance. Global/category/VOD feeds
    // remain unassigned unless their own metadata identifies a country.
    const fallbackCountry = source.scope === 'country' ? source.label : 'Sin país';
    const channels = parseM3uPlaylist(text, fallbackGroup, fallbackCountry).filter((channel) => channel.streamUrl);
    directoryChannelsParsed += channels.length;
    if (source.catalogType === 'live') liveChannelsParsed += channels.length;
    if (source.catalogType === 'vod') vodChannelsParsed += channels.length;
    const mismatches = source.scope === 'country'
      ? channels.filter((channel) => channel.countryCode && channel.countryCode.toUpperCase() !== source.id.slice(0, 2).toUpperCase())
      : [];
    countryAssignmentMismatches += mismatches.length;
    const remainingMismatchSamples = Math.max(0, 100 - countryAssignmentMismatchSamples.length);
    if (remainingMismatchSamples > 0) {
      const expectedCountry = source.id.slice(0, 2).toUpperCase();
      countryAssignmentMismatchSamples.push(...mismatches.slice(0, remainingMismatchSamples).map((channel) => ({
        channelName: sanitizeAuditLabel(channel.name),
        playlistId: source.id,
        source: source.label,
        expectedCountry,
        actualCountry: (channel.countryCode || '').toUpperCase(),
      })));
    }
    // Deduplicate stream probes within each catalog type, but preserve each list's
    // independent result and its country/category provenance in the report.
    const unseenChannels = channels.filter((channel) => !checkedStreamUrls.has(`${source.catalogType}|${channel.streamUrl}`));
    const sample = FULL_AUDIT ? unseenChannels : unseenChannels.slice(0, SAMPLE_PER_SOURCE);
    for (const channel of sample) checkedStreamUrls.add(`${source.catalogType}|${channel.streamUrl}`);
    uniqueDirectoryStreamsProbed += sample.length;
    if (sample.length === 0) {
      const containsPreviouslyCheckedChannels = channels.length > 0;
      const directoryResult = withHealthStatus({
        ok: false,
        stage: containsPreviouslyCheckedChannels ? 'deduplicated' : 'parse',
        detail: containsPreviouslyCheckedChannels
          ? `All ${channels.length} compatible stream URLs were already checked through another directory.`
          : FULL_AUDIT ? 'No compatible channels in directory' : 'No compatible channels in sample',
      });
      results.push({
        type: 'directory',
        catalogType: source.catalogType,
        playlistId: source.id,
        source: source.label,
        countryScope: source.scope === 'country' ? source.id.slice(0, 2).toUpperCase() : null,
        playlistUrl: source.url,
        ...directoryResult,
      });
      return;
    }
    const channelResults = await mapWithConcurrency(sample, CONCURRENCY, async (channel) => {
      const health = await probeStream(channel.streamUrl);
      return {
        type: 'directory-channel',
        catalogType: source.catalogType,
        playlistId: source.id,
        source: source.label,
        channelName: sanitizeAuditLabel(channel.name),
        expectedCountry: source.scope === 'country' ? source.id.slice(0, 2).toUpperCase() : null,
        country: channel.country || null,
        countryCode: channel.countryCode || null,
        countryAssignment: source.scope === 'country' && channel.countryCode && channel.countryCode.toUpperCase() !== source.id.slice(0, 2).toUpperCase() ? 'mismatch' : channel.countryCode ? 'verified-or-explicit' : 'unassigned',
        streamUrl: channel.streamUrl,
        ...health,
        status: classifyIptvAuditStatus(health, channel.name),
      };
    });
    results.push(...channelResults);
  } catch (error) {
    const failure = withHealthStatus({
      ok: false,
      stage: 'playlist',
      detail: error instanceof Error ? error.message : 'Unknown playlist error',
    });
    results.push({
      type: 'directory',
      catalogType: source.catalogType,
      playlistId: source.id,
      source: source.label,
      countryScope: source.scope === 'country' ? source.id.slice(0, 2).toUpperCase() : null,
      playlistUrl: source.url,
      ...failure,
    });
  }
});

const failureBreakdown: Record<string, number> = {};
const inconclusiveBreakdown: Record<string, number> = {};
for (const entry of results) {
  if (entry.status === 'failed' && typeof entry.stage === 'string') {
    failureBreakdown[entry.stage] = (failureBreakdown[entry.stage] || 0) + 1;
  }
  if (entry.status === 'inconclusive' && typeof entry.stage === 'string') {
    inconclusiveBreakdown[entry.stage] = (inconclusiveBreakdown[entry.stage] || 0) + 1;
  }
}

const safeResults = results.map((entry) => {
  const safeEntry = { ...entry };
  for (const field of ['streamUrl', 'playlistUrl']) {
    const value = safeEntry[field];
    if (typeof value === 'string') safeEntry[field] = redactAuditUrl(value);
  }
  if (typeof safeEntry.detail === 'string') safeEntry.detail = redactUrlsInText(safeEntry.detail);
  return safeEntry;
});

const featuredPassed = results.filter((item) => item.type === 'featured' && item.status === 'passed').length;
const report = {
  checkedAt: new Date().toISOString(),
  auditMode: FULL_AUDIT ? 'exhaustive-all-directories' : 'scheduled-sample',
  playlistSourcesChecked: uniqueSources.length,
  livePlaylistSourcesChecked: uniqueSources.filter((source) => source.catalogType === 'live').length,
  vodPlaylistSourcesChecked: uniqueSources.filter((source) => source.catalogType === 'vod').length,
  aliasPlaylistSourcesChecked: uniqueSources.filter((source) => source.catalogType === 'alias').length,
  directoryChannelsParsed,
  liveChannelsParsed,
  vodChannelsParsed,
  countryAssignmentMismatches,
  countryAssignmentMismatchSamples,
  uniqueDirectoryStreamsProbed,
  totalStreamsChecked: results.filter((item) => item.type !== 'directory').length,
  featuredChecked: FEATURED_PUBLIC_CHANNELS.length,
  featuredPassed,
  passed: results.filter((item) => item.status === 'passed').length,
  failed: results.filter((item) => item.status === 'failed').length,
  inconclusive: results.filter((item) => item.status === 'inconclusive').length,
  emptyDirectories: results.filter((item) => item.status === 'empty').length,
  deduplicatedDirectories: results.filter((item) => item.status === 'deduplicated').length,
  failureBreakdown,
  inconclusiveBreakdown,
  urlRedaction: 'origin-only; path, query, credentials and fragment removed',
  results: safeResults,
};

await writeFile('iptv-health-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (report.passed === 0 || (FEATURED_PUBLIC_CHANNELS.length > 0 && featuredPassed === 0)) {
  process.exitCode = 1;
}
