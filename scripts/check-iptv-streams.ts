import { writeFile } from 'node:fs/promises';
import dns from 'node:dns/promises';
import net from 'node:net';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  FEATURED_PUBLIC_CHANNELS,
  GLOBAL_PLAYLISTS,
} from '../src/data/playlists.ts';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';

const TIMEOUT_MS = 15000;
const MAX_PLAYLIST_BYTES = 5 * 1024 * 1024;
const USER_AGENT = 'MILTVPLUS-IPTV-Health/1.0';

function isPrivateIp(address: string): boolean {
  const ip = address.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127);
  }
  return ip === '::' || ip === '::1' || ip.startsWith('fc') ||
    ip.startsWith('fd') || ip.startsWith('fe80') || ip.startsWith('ff');
}

async function assertPublicHttps(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Only public HTTPS URLs are allowed');
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private host is not allowed');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private IP is not allowed');
  } else {
    const addresses = await dns.lookup(host, { all: true });
    if (addresses.length === 0 || addresses.some((record) => isPrivateIp(record.address))) {
      throw new Error('Host resolves to a private or unavailable address');
    }
  }
  return url;
}

async function safeFetch(rawUrl: string, headers: Record<string, string> = {}): Promise<{ response: Response; url: URL }> {
  let current = await assertPublicHttps(rawUrl);
  for (let hop = 0; hop <= 3; hop += 1) {
    const response = await fetch(current, {
      headers: { 'User-Agent': USER_AGENT, ...headers },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === 3) throw new Error('Too many or invalid redirects');
      current = await assertPublicHttps(new URL(location, current).toString());
      continue;
    }
    return { response, url: current };
  }
  throw new Error('Redirect limit exceeded');
}

async function fetchPlaylist(url: string): Promise<string> {
  const { response } = await safeFetch(url, {
    Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, text/plain, */*',
  });
  if (!response.ok) throw new Error(`Playlist HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > MAX_PLAYLIST_BYTES) throw new Error('Playlist exceeds 5 MB');
  if (!text.trimStart().startsWith('#EXTM3U')) throw new Error('Invalid M3U header');
  return text;
}

async function probeHls(rawUrl: string): Promise<{ ok: boolean; stage: string; detail: string }> {
  try {
    let { response, url } = await safeFetch(rawUrl, {
      Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, */*',
    });
    if (!response.ok) return { ok: false, stage: 'manifest', detail: `HTTP ${response.status}` };
    let manifest = await response.text();
    if (manifest.length > MAX_PLAYLIST_BYTES || !manifest.trimStart().startsWith('#EXTM3U')) {
      return { ok: false, stage: 'manifest', detail: 'Invalid or oversized HLS manifest' };
    }

    const lines = manifest.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const streamInfoIndex = lines.findIndex((line) => line.startsWith('#EXT-X-STREAM-INF'));
    if (streamInfoIndex >= 0) {
      const variant = lines.slice(streamInfoIndex + 1).find((line) => !line.startsWith('#'));
      if (!variant) return { ok: false, stage: 'variant', detail: 'Master playlist has no variant URI' };
      const child = await safeFetch(new URL(variant, url).toString(), {
        Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, */*',
      });
      response = child.response;
      url = child.url;
      if (!response.ok) return { ok: false, stage: 'variant', detail: `HTTP ${response.status}` };
      manifest = await response.text();
      if (manifest.length > MAX_PLAYLIST_BYTES || !manifest.trimStart().startsWith('#EXTM3U')) {
        return { ok: false, stage: 'variant', detail: 'Invalid child HLS manifest' };
      }
    }

    const mediaLines = manifest.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const mapLine = mediaLines.find((line) => line.startsWith('#EXT-X-MAP:'));
    const mapUri = mapLine?.match(/URI="([^"]+)"/)?.[1];
    const segment = mapUri || mediaLines.find((line) => line && !line.startsWith('#'));
    if (!segment) return { ok: false, stage: 'segment', detail: 'No media segment found' };

    const segmentUrl = new URL(segment, url).toString();
    const segmentResult = await safeFetch(segmentUrl, { Range: 'bytes=0-2047' });
    if (!segmentResult.response.ok) {
      return { ok: false, stage: 'segment', detail: `HTTP ${segmentResult.response.status}` };
    }
    const reader = segmentResult.response.body?.getReader();
    if (!reader) return { ok: false, stage: 'segment', detail: 'Empty segment response' };
    const chunk = await reader.read();
    await reader.cancel().catch(() => undefined);
    if (!chunk.value || chunk.value.byteLength === 0) {
      return { ok: false, stage: 'segment', detail: 'Empty segment response' };
    }
    return { ok: true, stage: 'complete', detail: 'Manifest and first media segment accessible' };
  } catch (error) {
    return {
      ok: false,
      stage: 'request',
      detail: error instanceof Error ? error.message : 'Unknown network error',
    };
  }
}

async function probeDirectMedia(rawUrl: string): Promise<{ ok: boolean; stage: string; detail: string }> {
  try {
    const result = await safeFetch(rawUrl, { Range: 'bytes=0-2047' });
    if (!result.response.ok) return { ok: false, stage: 'media', detail: `HTTP ${result.response.status}` };
    const contentType = (result.response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) return { ok: false, stage: 'media', detail: 'The URL returned an HTML page, not media.' };
    const reader = result.response.body?.getReader();
    if (!reader) return { ok: false, stage: 'media', detail: 'Empty media response' };
    const chunk = await reader.read();
    await reader.cancel().catch(() => undefined);
    if (!chunk.value || chunk.value.byteLength === 0) return { ok: false, stage: 'media', detail: 'Empty media response' };
    return { ok: true, stage: 'complete', detail: 'Progressive media response accessible' };
  } catch (error) {
    return { ok: false, stage: 'request', detail: error instanceof Error ? error.message : 'Unknown network error' };
  }
}

async function probeStream(rawUrl: string): Promise<{ ok: boolean; stage: string; detail: string }> {
  const url = new URL(rawUrl);
  if (/\\.mpd$/i.test(url.pathname)) {
    return { ok: false, stage: 'unsupported', detail: 'MPEG-DASH is not supported by the current player.' };
  }
  if (/\\.(?:mp4|webm|ogg|m4v|ts)$/i.test(url.pathname)) {
    return probeDirectMedia(rawUrl);
  }
  return probeHls(rawUrl);
}

const selectedSources = [
  ...GLOBAL_PLAYLISTS,
  ...CATEGORY_PLAYLISTS.filter((source) => ['news', 'sports', 'movies', 'kids', 'music'].includes(source.id)),
  ...COUNTRY_PLAYLISTS.filter((source) => source.id.toLowerCase() === 'ar'),
];
const uniqueSources = Array.from(new Map(selectedSources.map((source) => [source.url, source])).values());
const results: Array<Record<string, unknown>> = [];

for (const channel of FEATURED_PUBLIC_CHANNELS) {
  const health = await probeStream(channel.streamUrl);
  results.push({ type: 'featured', source: channel.name, country: channel.country, streamUrl: channel.streamUrl, ...health });
}

for (const source of uniqueSources) {
  try {
    const text = await fetchPlaylist(source.url);
    const fallbackGroup = source.scope === 'category' ? source.label : 'Otros';
    const fallbackCountry = source.scope === 'country' ? source.label : 'Global';
    const channels = parseM3uPlaylist(text, fallbackGroup, fallbackCountry).filter((channel) => channel.streamUrl);
    const sample = channels.slice(0, 3);
    if (sample.length === 0) {
      results.push({ type: 'directory', source: source.label, playlistUrl: source.url, ok: false, stage: 'parse', detail: 'No compatible channels in sample' });
      continue;
    }
    for (const channel of sample) {
      const health = await probeHls(channel.streamUrl);
      results.push({ type: 'directory-channel', source: source.label, channel: channel.name, country: channel.country || null, streamUrl: channel.streamUrl, ...health });
    }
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
}

const report = {
  checkedAt: new Date().toISOString(),
  playlistSourcesChecked: uniqueSources.length,
  totalStreamsChecked: results.filter((item) => item.type !== 'directory').length,
  passed: results.filter((item) => item.ok === true).length,
  failed: results.filter((item) => item.ok === false).length,
  results,
};
await writeFile('iptv-health-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  checkedAt: report.checkedAt,
  playlistSourcesChecked: report.playlistSourcesChecked,
  totalStreamsChecked: report.totalStreamsChecked,
  passed: report.passed,
  failed: report.failed,
  results,
}, null, 2));

if (report.passed === 0) process.exitCode = 1;
