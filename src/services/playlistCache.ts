import { Channel, PlaylistSource } from '../types/tv';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { parseM3uPlaylist } from '../utils/m3uParser';
import { classifyBrowserHttpStatus, type BrowserStreamHealth } from '../utils/iptvHealthStatus';
import { classifyStreamUrl } from '../utils/streamClassification';

const PLAYLIST_CACHE_TTL_MS = 5 * 60 * 1000;

export interface CachedPlaylistResult {
  status: 'ok' | 'empty';
  channels: Channel[];
  fromCache: boolean;
}

interface CacheEntry {
  expiresAt: number;
  status: 'ok' | 'empty';
  channels: Channel[];
}

const playlistCache = new Map<string, CacheEntry>();
const inFlightPlaylists = new Map<string, Promise<{ status: 'ok' | 'empty'; channels: Channel[] }>>();

export function clearPlaylistCache(): void {
  playlistCache.clear();
  inFlightPlaylists.clear();
}

export function invalidatePlaylistCacheForCountrySwitch(nextCountryCode: string): void {
  const normalizedNext = nextCountryCode.trim().toLowerCase();
  for (const key of playlistCache.keys()) {
    if (key.includes('|country|') && !key.endsWith(`|${normalizedNext}`)) {
      playlistCache.delete(key);
    }
  }
}

async function fetchPlaylistText(url: string, signal?: AbortSignal): Promise<{ text: string; isEmptySource: boolean }> {
  if (hasApiBackend()) {
    let proxyRes: Response | null = null;
    try {
      proxyRes = await fetch(resolveApiUrl(`/api/iptv/playlist?url=${encodeURIComponent(url)}`), { signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
    }
    if (proxyRes) {
      if (proxyRes.ok) {
        return { text: await proxyRes.text(), isEmptySource: false };
      }
      if (proxyRes.status === 404) {
        return { text: '', isEmptySource: true };
      }
      if (proxyRes.status < 500) {
        throw new Error(`El proxy rechazó la lista (HTTP ${proxyRes.status}).`);
      }
    }
  }

  const directRes = await fetch(url, { signal });
  if (directRes.status === 404) {
    return { text: '', isEmptySource: true };
  }
  if (!directRes.ok) {
    throw new Error(`HTTP ${directRes.status}`);
  }
  return { text: await directRes.text(), isEmptySource: false };
}

export async function fetchPlaylistChannelsCached(
  source: PlaylistSource,
  signal?: AbortSignal
): Promise<CachedPlaylistResult> {
  const fallbackGroup = source.scope === 'category' ? source.label : 'General';
  // Never force a country fallback so channels without country metadata never leak into country filters.
  const fallbackCountry = 'Sin país';
  const cacheKey = `${source.url}|${source.scope}|${source.id}`;

  const cached = playlistCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { status: cached.status, channels: cached.channels, fromCache: true };
  }

  let sharedPromise = inFlightPlaylists.get(cacheKey);
  if (!sharedPromise) {
    sharedPromise = (async () => {
      const { text, isEmptySource } = await fetchPlaylistText(source.url);
      if (isEmptySource || !text.trim()) {
        const entry: CacheEntry = {
          expiresAt: Date.now() + PLAYLIST_CACHE_TTL_MS,
          status: 'empty',
          channels: [],
        };
        playlistCache.set(cacheKey, entry);
        return { status: 'empty' as const, channels: [] };
      }
      const parsed = parseM3uPlaylist(text, fallbackGroup, fallbackCountry);
      const status: 'ok' | 'empty' = parsed.length > 0 ? 'ok' : 'empty';
      playlistCache.set(cacheKey, {
        expiresAt: Date.now() + PLAYLIST_CACHE_TTL_MS,
        status,
        channels: parsed,
      });
      return { status, channels: parsed };
    })().finally(() => {
      inFlightPlaylists.delete(cacheKey);
    });
    inFlightPlaylists.set(cacheKey, sharedPromise);
  }

  if (!signal) {
    const result = await sharedPromise;
    return { ...result, fromCache: false };
  }

  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const result = await new Promise<{ status: 'ok' | 'empty'; channels: Channel[] }>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    sharedPromise!.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });

  return { ...result, fromCache: false };
}

async function hasReadableMediaBytes(response: Response): Promise<boolean> {
  const reader = response.body?.getReader();
  if (!reader) return false;

  try {
    const { done, value } = await reader.read();
    return !done && (value?.byteLength ?? 0) > 0;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

function getHlsMediaReference(playlistText: string): string | null {
  const lines = playlistText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const streamInfoIndex = lines.findIndex((line) => line.startsWith('#EXT-X-STREAM-INF'));
  if (streamInfoIndex >= 0) {
    return lines.slice(streamInfoIndex + 1).find((line) => !line.startsWith('#')) || null;
  }

  const mapLine = lines.find((line) => line.startsWith('#EXT-X-MAP:'));
  const mapUri = mapLine?.match(/URI="([^"]+)"/i)?.[1];
  if (mapUri) return mapUri;

  return lines.find((line) => !line.startsWith('#')) || null;
}

async function probeHlsPlaylist(
  playlistUrl: string,
  signal: AbortSignal,
  depth = 0,
): Promise<BrowserStreamHealth> {
  const response = await fetch(playlistUrl, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, */*;q=0.8' },
  });
  const playlistStatus = classifyBrowserHttpStatus(response.status);
  if (playlistStatus !== 'ready') {
    await response.body?.cancel().catch(() => undefined);
    return playlistStatus;
  }

  if ((response.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
    return 'unavailable';
  }

  const playlistText = await response.text();
  if (!playlistText.trimStart().startsWith('#EXTM3U')) return 'unavailable';

  const mediaReference = getHlsMediaReference(playlistText);
  if (!mediaReference) return 'unavailable';

  let mediaUrl: URL;
  try {
    mediaUrl = new URL(mediaReference, playlistUrl);
  } catch {
    return 'unavailable';
  }

  // Only probe same-origin HLS variants/segments. Cross-origin references may be
  // valid CDNs, but are left inconclusive rather than issuing a new cross-site request.
  if (mediaUrl.protocol !== 'https:' || mediaUrl.origin !== new URL(playlistUrl).origin) {
    return 'inconclusive';
  }

  if (/\.m3u8?(?:[?#]|$)/i.test(mediaUrl.href) && depth < 2) {
    return probeHlsPlaylist(mediaUrl.href, signal, depth + 1);
  }

  const segmentResponse = await fetch(mediaUrl.href, {
    signal,
    cache: 'no-store',
    headers: { Range: 'bytes=0-1023', Accept: 'video/*, application/octet-stream;q=0.9, */*;q=0.8' },
  });
  const segmentStatus = classifyBrowserHttpStatus(segmentResponse.status);
  if (segmentStatus !== 'ready') {
    await segmentResponse.body?.cancel().catch(() => undefined);
    return segmentStatus;
  }

  if ((segmentResponse.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
    return 'unavailable';
  }

  return (await hasReadableMediaBytes(segmentResponse)) ? 'ready' : 'unavailable';
}

export async function checkStreamInBrowser(
  rawUrl: string,
  timeoutMs = 9000,
): Promise<BrowserStreamHealth> {
  const classification = classifyStreamUrl(rawUrl, { requireHttps: true });
  if (!classification.playable) return 'unavailable';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (classification.kind === 'hls') {
      return await probeHlsPlaylist(rawUrl, controller.signal);
    }

    const response = await fetch(rawUrl, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Range: 'bytes=0-1023', Accept: 'video/*, audio/*, application/octet-stream;q=0.9, */*;q=0.8' },
    });
    const status = classifyBrowserHttpStatus(response.status);
    if (status !== 'ready') {
      await response.body?.cancel().catch(() => undefined);
      return status;
    }

    if ((response.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
      return 'unavailable';
    }

    return (await hasReadableMediaBytes(response)) ? 'ready' : 'unavailable';
  } catch {
    return 'inconclusive';
  } finally {
    clearTimeout(timeout);
  }
}
