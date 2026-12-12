import { CineItem } from '../types/tv';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';

export interface TmdbCatalogResponse {
  configured: boolean;
  items: CineItem[];
  error?: string;
  hasMore?: boolean;
  page?: number;
}

export interface TmdbSeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate?: string;
  overview?: string;
  posterUrl?: string;
}

export interface TmdbEpisodeSummary {
  id: number;
  episodeNumber: number;
  name: string;
  overview: string;
  runtime?: number;
  airDate?: string;
  stillUrl?: string;
}

export interface TmdbDetailsResponse {
  configured: boolean;
  cast?: string[];
  duration?: string;
  synopsis?: string;
  genre?: string;
  rating?: number;
  youtubeKey?: string | null;
  numberOfSeasons?: number;
  seasons?: TmdbSeasonSummary[];
  error?: string;
}

export interface TmdbSeasonEpisodesResponse {
  configured: boolean;
  seasonNumber: number;
  name: string;
  overview?: string;
  episodes: TmdbEpisodeSummary[];
  error?: string;
}

export interface CinePlaybackResolution {
  available: boolean;
  configured?: boolean;
  streamUrl?: string;
  format?: 'hls' | 'progressive' | 'unsupported';
  licenseNote?: string;
  reason?: string;
}

const TMDB_CACHE_TTL_MS = 3 * 60 * 1000;
const catalogCache = new Map<string, { expiresAt: number; data: TmdbCatalogResponse }>();
const detailsCache = new Map<string, { expiresAt: number; data: TmdbDetailsResponse }>();
const seasonCache = new Map<string, { expiresAt: number; data: TmdbSeasonEpisodesResponse }>();

export async function fetchTmdbStatus(signal?: AbortSignal): Promise<boolean> {
  if (!hasApiBackend()) return false;
  try {
    const res = await fetch(resolveApiUrl('/api/tmdb/status'), { signal });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function fetchTmdbCatalog(
  category: string,
  search?: string,
  page = 1,
  signal?: AbortSignal,
  countryCode?: string
): Promise<TmdbCatalogResponse> {
  if (!hasApiBackend()) {
    return {
      configured: false,
      items: [],
      error: 'Esta instalación no tiene una URL HTTPS pública de servidor configurada. El catálogo TMDB necesita ese servicio.',
      hasMore: false,
      page,
    };
  }
  const params = new URLSearchParams({ category: category || 'Todo', page: String(page) });
  if (countryCode && /^[A-Z]{2}$/.test(countryCode)) params.set('country', countryCode);
  const trimmedSearch = search?.trim();
  if (trimmedSearch) {
    params.set('search', trimmedSearch);
  }

  const cacheKey = params.toString();
  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const res = await fetch(resolveApiUrl(`/api/tmdb/catalog?${cacheKey}`), {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    throw new Error(`TMDB catalog error (${res.status})`);
  }

  const data = (await res.json()) as Partial<TmdbCatalogResponse>;
  const normalized: TmdbCatalogResponse = {
    configured: Boolean(data.configured),
    items: Array.isArray(data.items) ? data.items : [],
    error: data.error,
    hasMore: Boolean(data.hasMore),
    page: typeof data.page === 'number' ? data.page : page,
  };
  if (normalized.configured && !normalized.error) {
    catalogCache.set(cacheKey, { expiresAt: Date.now() + TMDB_CACHE_TTL_MS, data: normalized });
  }
  return normalized;
}

export async function fetchTmdbDetails(
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  signal?: AbortSignal
): Promise<TmdbDetailsResponse | null> {
  if (!hasApiBackend()) return null;
  const cacheKey = `${mediaType}:${tmdbId}`;
  const cached = detailsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const res = await fetch(resolveApiUrl(`/api/tmdb/details/${mediaType}/${tmdbId}`), {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as TmdbDetailsResponse;
  if (data.configured && !data.error) {
    detailsCache.set(cacheKey, { expiresAt: Date.now() + TMDB_CACHE_TTL_MS, data });
  }
  return data;
}

export async function fetchTmdbSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number,
  signal?: AbortSignal
): Promise<TmdbSeasonEpisodesResponse | null> {
  if (!hasApiBackend()) return null;
  const cacheKey = `${tmdbId}:${seasonNumber}`;
  const cached = seasonCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const res = await fetch(resolveApiUrl(`/api/tmdb/tv/${tmdbId}/season/${seasonNumber}`), {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as TmdbSeasonEpisodesResponse;
  if (data.configured && !data.error) {
    seasonCache.set(cacheKey, { expiresAt: Date.now() + TMDB_CACHE_TTL_MS, data });
  }
  return data;
}

export async function fetchCinePlaybackSource(
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  options: { season?: number; episode?: number } = {},
  signal?: AbortSignal
): Promise<CinePlaybackResolution> {
  if (!hasApiBackend()) {
    return {
      available: false,
      configured: false,
      reason: 'Esta instalación no tiene un servidor HTTPS público configurado para consultar el proveedor de reproducción.',
    };
  }
  const params = new URLSearchParams();
  if (typeof options.season === 'number') params.set('season', String(options.season));
  if (typeof options.episode === 'number') params.set('episode', String(options.episode));
  const query = params.toString();
  const endpoint = resolveApiUrl(`/api/cine/playback/${mediaType}/${tmdbId}${query ? `?${query}` : ''}`);
  try {
    const res = await fetch(endpoint, { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) {
      return { available: false, reason: 'No se pudo consultar el proveedor de reproducción.' };
    }
    return (await res.json()) as CinePlaybackResolution;
  } catch {
    return { available: false, reason: 'El servidor de reproducción no respondió.' };
  }
}
