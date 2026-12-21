import { writeFile } from 'node:fs/promises';
import { fingerprintAuditUrl, redactAuditUrl, redactUrlsInText, sanitizeAuditLabel } from './iptv-audit-redaction.ts';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  FEATURED_PUBLIC_CHANNELS,
  GLOBAL_PLAYLISTS,
} from '../src/data/playlists.ts';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { isTargetedIptvRecheckChannel } from '../src/utils/iptvChannelMatchers.ts';
import { classifyStreamUrl } from '../src/utils/streamClassification.ts';
import { classifyIptvAuditStatus, isIptvResponseWithContent, isLikelyNonMediaSegmentResponse, summarizeIptvResultsByCountry, summarizeIptvResultsBySource, type IptvAuditStatus } from '../src/utils/iptvHealthStatus.ts';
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
  if (!isIptvResponseWithContent(response.status)) {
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
    if (!isIptvResponseWithContent(response.status)) {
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
      if (!isIptvResponseWithContent(response.status)) {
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
    if (!isIptvResponseWithContent(segmentResult.status)) {
      return { ok: false, stage: 'segment', detail: `HTTP ${segmentResult.status}` };
    }
    if (segmentResult.body.byteLength === 0) {
      return { ok: false, stage: 'segment', detail: 'Empty segment response' };
    }
    if (isLikelyNonMediaSegmentResponse(
      segmentResult.headers['content-type'] || '',
      segmentResult.body.subarray(0, 256).toString('utf8'),
    )) {
      return { ok: false, stage: 'segment', detail: 'Non-media HTML/JSON response' };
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
      // Some progressive-media servers ignore Range and stream the entire file.
      // Read only a bounded prefix; this is an accessibility probe, not a decode test.
      maxBytes: 2 * 1024,
      truncateResponse: true,
      headers: {
        'User-Agent': USER_AGENT,
        Range: 'bytes=0-2047',
      },
    });
    if (!isIptvResponseWithContent(result.status)) {
      return { ok: false, stage: 'media', detail: `HTTP ${result.status}` };
    }
    if (result.body.byteLength === 0) {
      return { ok: false, stage: 'media', detail: 'Empty media response' };
    }
    if (isLikelyNonMediaSegmentResponse(
      result.headers['content-type'] || '',
      result.body.subarray(0, 256).toString('utf8'),
    )) {
      return { ok: false, stage: 'media', detail: 'Non-media HTML/JSON response' };
    }
    return { ok: true, stage: 'complete', detail: 'First progressive media bytes accessible; full playback is not decoded' };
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
function pickTeleonlineSample<
  T extends { countryCode?: string; tvgId?: string; name: string; streamUrl: string }
>(channels: T[]): T[] {
  const targetedRechecks = channels.filter((channel) =>
    isTargetedIptvRecheckChannel(channel.name),
  );
  const sampleLimit = SAMPLE_PER_SOURCE + targetedRechecks.length;
  const selected: T[] = [...targetedRechecks];
  const seenCountryCodes = new Set<string>(
    targetedRechecks
      .map((channel) => channel.countryCode?.toUpperCase())
      .filter((countryCode): countryCode is string => Boolean(countryCode)),
  );
  const mismatchedTvgIds = channels.filter((channel) => {
    const suffix = channel.tvgId?.match(/\.([a-z]{2})$/i)?.[1]?.toUpperCase();
    return Boolean(suffix && channel.countryCode && suffix !== channel.countryCode.toUpperCase());
  });

  // Exercise ambiguous EPG suffixes on every scheduled sample, not only the first Spanish channels.
  for (const channel of mismatchedTvgIds.slice(0, 2)) {
    if (!selected.includes(channel)) {
      selected.push(channel);
      if (channel.countryCode) seenCountryCodes.add(channel.countryCode.toUpperCase());
    }
  }

  const preferredCountryCodes = ['AR', 'MX', 'CO', 'CL', 'BR', 'PE', 'US', 'FR'];
  for (const countryCode of preferredCountryCodes) {
    if (selected.length >= sampleLimit) break;
    if (seenCountryCodes.has(countryCode)) continue;
    const channel = channels.find((item) =>
      item.countryCode?.toUpperCase() === countryCode && !selected.includes(item)
    );
    if (channel) {
      selected.push(channel);
      seenCountryCodes.add(countryCode);
    }
  }

  for (const channel of channels) {
    if (selected.length >= sampleLimit) break;
    if (selected.includes(channel)) continue;
    const countryCode = channel.countryCode?.toUpperCase();
    if (countryCode && seenCountryCodes.has(countryCode)) continue;
    if (countryCode) seenCountryCodes.add(countryCode);
    selected.push(channel);
  }

  const unique = new Map<string, T>();
  for (const channel of selected) unique.set(channel.streamUrl.split('#')[0].trim(), channel);
  return [...unique.values()].filter((channel) => channel.streamUrl.trim());
}

function pickDirectorySample<T extends { name: string; streamUrl: string }>(channels: T[]): T[] {
  const targetedRechecks = channels.filter((channel) => isTargetedIptvRecheckChannel(channel.name));
  const candidates = [...targetedRechecks, ...channels.slice(0, SAMPLE_PER_SOURCE)];
  const unique = new Map<string, T>();
  for (const channel of candidates) {
    const key = channel.streamUrl.split('#')[0].trim();
    if (key && !unique.has(key)) unique.set(key, channel);
  }
  return [...unique.values()];
}

const selectedSources = FULL_AUDIT
  ? [...GLOBAL_PLAYLISTS, ...COUNTRY_PLAYLISTS, ...CATEGORY_PLAYLISTS]
  : [
      ...GLOBAL_PLAYLISTS,
      ...CATEGORY_PLAYLISTS.filter((source) => ['news', 'culture', 'sports', 'kids', 'music'].includes(source.id)),
      ...COUNTRY_PLAYLISTS.filter((source) => ['ar', 'es', 'mx', 'us', 'co'].includes(source.id.toLowerCase())),
    ];
const uniqueSources = Array.from(new Map(selectedSources.map((source) => [source.url, source])).values());
console.log(`[MILTVPLUS IPTV] ${FULL_AUDIT ? 'EXHAUSTIVE' : 'SCHEDULED SAMPLE'} audit: ${uniqueSources.length} unique playlists; ${CONCURRENCY} stream probes in parallel; ${TIMEOUT_MS} ms timeout.`);
const results: Array<Record<string, unknown>> = [];
const checkedStreamUrls = new Set(FEATURED_PUBLIC_CHANNELS.map((channel) => channel.streamUrl));
let directoryChannelsParsed = 0;
let uniqueDirectoryStreamsProbed = 0;
let completedDirectoryStreamProbes = 0;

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

let completedSources = 0;
await mapWithConcurrency(uniqueSources, 2, async (source) => {
  try {
    const text = await fetchPlaylist(source.url);
    const fallbackGroup = source.scope === 'category' ? source.label : 'Otros';
    const fallbackCountry = source.scope === 'country' ? source.label : 'Global';
    const channels = parseM3uPlaylist(text, fallbackGroup, fallbackCountry, {
      countryFromGroupTitle: source.countryFromGroupTitle,
      requireM3u8Extension: source.requireM3u8Extension,
    }).filter((channel) => channel.streamUrl);
    directoryChannelsParsed += channels.length;
    // The full audit checks every unique URL across all directories; the normal
    // scheduled run retains its small sample to avoid excessive external traffic.
    const unseenChannels = channels.filter((channel) => !checkedStreamUrls.has(channel.streamUrl));
    const sample = FULL_AUDIT
      ? unseenChannels
      : source.id === 'teleonline-open-tv'
        ? pickTeleonlineSample(unseenChannels)
        : pickDirectorySample(unseenChannels);
    const targetedRechecks = sample.filter((channel) => isTargetedIptvRecheckChannel(channel.name)).map((channel) => channel.name);
    if (targetedRechecks.length > 0) {
      console.log(`[MILTVPLUS IPTV] Rechecking previously failed streams: ${targetedRechecks.join(', ')}`);
    }
    for (const channel of sample) checkedStreamUrls.add(channel.streamUrl);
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
        source: source.label,
        playlistUrl: source.url,
        ...directoryResult,
      });
      return;
    }
    const channelResults = await mapWithConcurrency(sample, CONCURRENCY, async (channel) => {
      const health = await probeStream(channel.streamUrl);
      completedDirectoryStreamProbes += 1;
      if (completedDirectoryStreamProbes % 250 === 0) {
        console.log(
          `[MILTVPLUS IPTV] Directory stream probes completed: ${completedDirectoryStreamProbes}`,
        );
      }
      const safeChannelName = sanitizeAuditLabel(channel.name, 'Canal sin nombre') || 'Canal sin nombre';
      return {
        type: 'directory-channel',
        source: sanitizeAuditLabel(source.label, 'Fuente sin nombre') || 'Fuente sin nombre',
        channel: safeChannelName,
        tvgId: sanitizeAuditLabel(channel.tvgId),
        tvgName: sanitizeAuditLabel(channel.tvgName),
        group: sanitizeAuditLabel(channel.group),
        country: sanitizeAuditLabel(channel.country),
        streamUrl: channel.streamUrl,
        ...health,
        status: classifyIptvAuditStatus(health, safeChannelName),
      };
    });
    results.push(...channelResults);
  } catch (error) {
    if (error instanceof ReferenceError) throw error;
    const failure = withHealthStatus({
      ok: false,
      stage: 'playlist',
      detail: error instanceof Error ? error.message : 'Unknown playlist error',
    });
    results.push({
      type: 'directory',
      source: source.label,
      playlistUrl: source.url,
      ...failure,
    });
  } finally {
    completedSources += 1;
    if (FULL_AUDIT && (completedSources % 10 === 0 || completedSources === uniqueSources.length)) {
      const completedStreamProbes = completedDirectoryStreamProbes;
      console.log(
        `[MILTVPLUS IPTV] Progress: ${completedSources}/${uniqueSources.length} playlists; ${directoryChannelsParsed} channels parsed; ${completedStreamProbes}/${uniqueDirectoryStreamsProbed} unique stream probes completed.`,
      );
    }
  }
});

if (FULL_AUDIT && directoryChannelsParsed > 0 && uniqueDirectoryStreamsProbed === 0) {
  throw new Error(
    `[MILTVPLUS IPTV] Refusing to report a successful exhaustive audit: parsed ${directoryChannelsParsed} channel entries but selected zero directory stream URLs for probing.`,
  );
}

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
  if (typeof safeEntry.streamUrl === 'string') {
    safeEntry.streamFingerprint = fingerprintAuditUrl(safeEntry.streamUrl);
  }
  for (const field of ['streamUrl', 'playlistUrl']) {
    const value = safeEntry[field];
    if (typeof value === 'string') safeEntry[field] = redactAuditUrl(value);
  }
  if (typeof safeEntry.detail === 'string') safeEntry.detail = redactUrlsInText(safeEntry.detail);
  return safeEntry;
});

const countryBreakdown = summarizeIptvResultsByCountry(
  results.map((entry) => ({ type: entry.type, country: entry.country, status: entry.status })),
);
const sourceBreakdown = summarizeIptvResultsBySource(
  results.map((entry) => ({ type: entry.type, source: entry.source, status: entry.status })),
);
const featuredPassed = results.filter((item) => item.type === 'featured' && item.status === 'passed').length;
const report = {
  checkedAt: new Date().toISOString(),
  auditMode: FULL_AUDIT ? 'exhaustive-all-directories' : 'scheduled-sample',
  playlistSourcesChecked: uniqueSources.length,
  directoryChannelsParsed,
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
  countryBreakdown,
  sourceBreakdown,
  urlRedaction: 'origin-only; path, query, credentials and fragment removed; streamFingerprint is SHA-256 of origin+path',
  results: safeResults,
};

await writeFile('iptv-health-report.json', JSON.stringify(report, null, 2));
console.log(
  `[MILTVPLUS IPTV] ${report.auditMode} completed: ${report.playlistSourcesChecked} playlists; ${report.directoryChannelsParsed} channels parsed; ${report.uniqueDirectoryStreamsProbed} unique directory streams and ${report.featuredChecked} featured streams checked; ${report.passed} passed, ${report.failed} failed, ${report.inconclusive} inconclusive. Full redacted report saved to iptv-health-report.json.`,
);
console.log(
  `[MILTVPLUS IPTV] Failure stages: ${JSON.stringify(report.failureBreakdown)}; inconclusive stages: ${JSON.stringify(report.inconclusiveBreakdown)}.`,
);

if (report.passed === 0 || (FEATURED_PUBLIC_CHANNELS.length > 0 && featuredPassed === 0)) {
  process.exitCode = 1;
}
