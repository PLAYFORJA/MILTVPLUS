import { CineItem } from '../types/tv';

export interface TmdbCatalogResponse {
  configured: boolean;
  items: CineItem[];
  error?: string;
  hasMore?: boolean;
  page?: number;
}

export interface TmdbDetailsResponse {
  configured: boolean;
  cast?: string[];
  duration?: string;
  synopsis?: string;
  genre?: string;
  rating?: number;
  youtubeKey?: string | null;
  error?: string;
}

export async function fetchTmdbStatus(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch('/api/tmdb/status', { signal });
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
  signal?: AbortSignal
): Promise<TmdbCatalogResponse> {
  const params = new URLSearchParams({ category: category || 'Todo', page: String(page) });
  const trimmedSearch = search?.trim();
  if (trimmedSearch) {
    params.set('search', trimmedSearch);
  }

  const res = await fetch(`/api/tmdb/catalog?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    throw new Error(`TMDB catalog error (${res.status})`);
  }

  const data = (await res.json()) as Partial<TmdbCatalogResponse>;
  return {
    configured: Boolean(data.configured),
    items: Array.isArray(data.items) ? data.items : [],
    error: data.error,
    hasMore: Boolean(data.hasMore),
    page: typeof data.page === 'number' ? data.page : page,
  };
}

export async function fetchTmdbDetails(
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  signal?: AbortSignal
): Promise<TmdbDetailsResponse | null> {
  const res = await fetch(`/api/tmdb/details/${mediaType}/${tmdbId}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    return null;
  }

  return (await res.json()) as TmdbDetailsResponse;
}
