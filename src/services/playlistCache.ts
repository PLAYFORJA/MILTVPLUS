import { Channel, PlaylistSource } from '../types/tv';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { parseM3uPlaylist } from '../utils/m3uParser';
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
  if (!reader) {
    return (await response.arrayBuffer()).byteLength > 0;
  }

  try {
    const { done, value } = await reader.read();
    return !done && Boolean(value?.byteLength);
  } finally {
    // Availability checks must not download an entire movie or long HLS segment
    // when an origin ignores the Range header.
    void reader.cancel().catch(() => {});
  }
}

export async function checkStreamInBrowser(rawUrl: string): Promise<boolean> {
  const classification = classifyStreamUrl(rawUrl, { requireHttps: true });
  if (!classification.playable) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    if (classification.kind === 'progressive') {
      const response = await fetch(rawUrl, {
        cache: 'no-store',
        signal: controller.signal,
        headers: { Range: 'bytes=0-1023' },
      });
      if (!response.ok) return false;
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      return await hasReadableMediaBytes(response);
    }

    const fetchPlaylist = async (url: string) => {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: controller.signal,
        headers: { Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, */*' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const content = await response.text();
      if (!content.trimStart().startsWith('#EXTM3U')) throw new Error('Manifiesto HLS inválido');
      return { response, content, url };
    };

    let playlist = await fetchPlaylist(rawUrl);
    const lines = playlist.content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.some((line) => line.startsWith('#EXT-X-STREAM-INF'))) {
      const variantUrl = lines.find((line) => !line.startsWith('#'));
      if (!variantUrl) return false;
      playlist = await fetchPlaylist(new URL(variantUrl, playlist.url).toString());
    }

    const mediaLines = playlist.content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const mapLine = mediaLines.find((line) => line.startsWith('#EXT-X-MAP:'));
    const mapUri = mapLine?.match(/URI="([^"]+)"/)?.[1];
    const segmentUrl = mapUri || mediaLines.find((line) => line && !line.startsWith('#'));
    if (!segmentUrl) return false;

    const segmentResponse = await fetch(new URL(segmentUrl, playlist.url).toString(), {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Range: 'bytes=0-1023' },
    });
    if (!segmentResponse.ok) return false;
    return await hasReadableMediaBytes(segmentResponse);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
