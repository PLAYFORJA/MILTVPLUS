import type { CineArtTheme, CineItem, CineWatchProvider } from '../types/tv.ts';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';
const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w92';
const TMDB_STILL_BASE = 'https://image.tmdb.org/t/p/w780';

const ITUNES_GENRE_IDS: Record<string, string> = {
  Acción: '4401',
  Comedia: '4404',
  Drama: '4405',
  Documentales: '4406',
  Terror: '4408',
  Familiar: '4410',
  'Ciencia Ficción': '4413',
};

const ITUNES_TV_SUPPORTED_COUNTRIES = new Set(['US', 'GB', 'DE', 'FR', 'CA', 'AU', 'JP']);

const TMDB_GENRE_ID_BY_CATEGORY: Record<string, string> = {
  Acción: '28',
  'Ciencia Ficción': '878',
  Comedia: '35',
  Terror: '27',
  Documentales: '99',
  Drama: '18',
  Familiar: '10751',
};

const GENRE_NAME_MAP: Record<number, string> = {
  28: 'Acción',
  12: 'Aventura',
  16: 'Animación',
  35: 'Comedia',
  80: 'Crimen',
  99: 'Documentales',
  18: 'Drama',
  10751: 'Familiar',
  14: 'Fantasía',
  36: 'Historia',
  27: 'Terror',
  10402: 'Música',
  9648: 'Misterio',
  10749: 'Romance',
  878: 'Ciencia Ficción',
  53: 'Suspenso',
  10752: 'Bélica',
  37: 'Western',
  10759: 'Acción y Aventura',
  10765: 'Ciencia Ficción y Fantasía',
};

const LANGUAGE_NAME_ES: Record<string, string> = {
  es: 'Español',
  en: 'Inglés',
  pt: 'Portugués',
  fr: 'Francés',
  de: 'Alemán',
  it: 'Italiano',
  ja: 'Japonés',
  ko: 'Coreano',
  zh: 'Chino',
  ru: 'Ruso',
  hi: 'Hindi',
  ar: 'Árabe',
};

const displayRegionsEs = (() => {
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' });
  } catch {
    return null;
  }
})();

export function normalizeCineCountryCode(rawCountry?: string): string {
  const cleaned = rawCountry?.trim().toUpperCase();
  if (cleaned === 'UK') return 'GB';
  if (cleaned && /^[A-Z]{2}$/.test(cleaned)) return cleaned;
  return 'AR';
}

export function getCineCountryDisplayName(countryCode: string): string {
  return displayRegionsEs?.of(countryCode) || countryCode;
}

function getTmdbLanguageForCountry(countryCode: string): string {
  if (countryCode === 'ES') return 'es-ES';
  if (countryCode === 'BR' || countryCode === 'PT') return 'pt-BR';
  return 'es-MX';
}

export function getTmdbAuth(): { token?: string; apiKey?: string } {
  const token = process.env.TMDB_API_READ_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();
  return { token, apiKey };
}

export async function fetchTmdbJson<T>(endpointPath: string): Promise<T> {
  const { token, apiKey } = getTmdbAuth();
  if (!token && !apiKey) {
    throw new Error('TMDB_NOT_CONFIGURED');
  }

  const url = new URL(`${TMDB_BASE_URL}${endpointPath}`);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (apiKey) {
    url.searchParams.set('api_key', apiKey);
  }

  const response = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`TMDB_HTTP_${response.status}`);
  }
  return (await response.json()) as T;
}

function pickArtTheme(genreText: string, isSeries: boolean, index: number): CineArtTheme {
  const lower = genreText.toLowerCase();
  if (lower.includes('document')) return 'doc';
  if (lower.includes('comedia') || lower.includes('comedy')) return 'comedy';
  if (lower.includes('ciencia') || lower.includes('sci-fi') || lower.includes('fantas')) return 'space';
  if (lower.includes('terror') || lower.includes('horror') || lower.includes('suspenso')) return 'eclipse';
  if (lower.includes('drama') || lower.includes('hist')) return 'kingdom';
  if (isSeries) return 'cyber';
  return index % 2 === 0 ? 'future' : 'action';
}

function formatLanguageLabel(codeOrName?: string | null): string {
  if (!codeOrName) return 'Idioma original no informado';
  const trimmed = codeOrName.trim();
  const lower = trimmed.toLowerCase();
  return LANGUAGE_NAME_ES[lower] || trimmed;
}

function stripHtml(raw?: string | null): string {
  if (!raw) return '';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface TmdbRawResult {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  origin_country?: string[];
  original_language?: string;
  vote_average?: number;
  adult?: boolean;
}

export function mapTmdbItem(
  row: TmdbRawResult,
  index: number,
  countryCode: string,
  forcedKind?: 'Película' | 'Serie'
): CineItem {
  const countryName = getCineCountryDisplayName(countryCode);
  const isSeries = forcedKind === 'Serie' || row.media_type === 'tv' || (!row.title && Boolean(row.name));
  const mediaType = isSeries ? 'tv' : 'movie';
  const rawDate = row.release_date || row.first_air_date || '';
  const year = rawDate ? rawDate.slice(0, 4) : 'Sin fecha';
  const genreNames = (row.genre_ids || [])
    .map((id) => GENRE_NAME_MAP[id])
    .filter(Boolean)
    .slice(0, 2);

  const vote = typeof row.vote_average === 'number' && Number.isFinite(row.vote_average) && row.vote_average > 0
    ? Number(row.vote_average.toFixed(1))
    : undefined;

  const categories = ['Todo', isSeries ? 'Series' : 'Películas', ...genreNames];
  if (rawDate) {
    const releaseDate = new Date(`${rawDate}T00:00:00Z`);
    if (!Number.isNaN(releaseDate.getTime())) {
      const daysFromRelease = (Date.now() - releaseDate.getTime()) / 86400000;
      if (daysFromRelease < 0) categories.push('Próximamente');
      else if (daysFromRelease <= 90) categories.push('Estrenos');
    }
  }

  const originCode = row.origin_country?.[0]?.toUpperCase();
  const originCountry = originCode ? getCineCountryDisplayName(originCode) : undefined;
  const genreText = genreNames.length > 0 ? genreNames.join(' / ') : isSeries ? 'Serie' : 'Cine';

  return {
    id: `tmdb-${mediaType}-${row.id}`,
    tmdbId: row.id,
    externalId: String(row.id),
    provider: 'tmdb',
    mediaType,
    title: (row.title || row.name || 'Sin título').trim(),
    kind: isSeries ? 'Serie' : 'Película',
    year,
    genre: genreText,
    categories: Array.from(new Set(categories)),
    duration: isSeries ? 'Serie' : 'Duración disponible en ficha',
    ageRating: row.adult ? '+18' : 'Consultar ficha regional',
    qualityBadge: 'TMDB',
    techTags: [],
    rating: vote,
    cast: [],
    synopsis: row.overview?.trim() || 'Sin sinopsis disponible en TMDB.',
    posterUrl: row.poster_path ? `${TMDB_POSTER_BASE}${row.poster_path}` : undefined,
    backdropUrl: row.backdrop_path ? `${TMDB_BACKDROP_BASE}${row.backdrop_path}` : undefined,
    streamUrl: '',
    trailerUrl: '',
    gradient: 'linear-gradient(155deg, #071a42 0%, #0b132b 60%, #040b1a 100%)',
    artTheme: pickArtTheme(genreText, isSeries, index),
    originCountryCode: originCode,
    originCountry,
    availableCountryCode: countryCode,
    availableCountryName: countryName,
    isAvailableInCountry: true,
    audioInfo: row.original_language ? `Idioma original: ${formatLanguageLabel(row.original_language)}` : undefined,
    subtitleInfo: `Subtítulos sujetos a plataformas en ${countryName}`,
    isFeatured: index < 5,
    isAdult: Boolean(row.adult),
  };
}

// --- Server-side caches for external public regional feeds (zero API key required) ---
const CACHE_TTL_MS = 15 * 60 * 1000;
const itunesCache = new Map<string, { expiresAt: number; items: CineItem[] }>();
let tvmazeCache: { expiresAt: number; shows: TvMazeShow[] } | null = null;
let tvmazeInFlight: Promise<TvMazeShow[]> | null = null;

interface ItunesRssEntry {
  'im:name'?: { label?: string };
  'im:image'?: { label?: string; attributes?: { height?: string } }[];
  summary?: { label?: string };
  'im:price'?: { label?: string; attributes?: { amount?: string; currency?: string } };
  'im:releaseDate'?: { label?: string; attributes?: { label?: string } };
  'im:artist'?: { label?: string };
  category?: { attributes?: { term?: string; label?: string } };
  id?: { label?: string; attributes?: { 'im:id'?: string } };
  link?: { attributes?: { href?: string } } | { attributes?: { href?: string; rel?: string; type?: string } }[];
}

function upgradeItunesArtwork(rawUrl: string | undefined, size: 'poster' | 'backdrop'): string | undefined {
  if (!rawUrl) return undefined;
  const target = size === 'poster' ? '600x900bb.jpg' : '1280x720bb.jpg';
  return rawUrl.replace(/\/\d+x\d+[^/]*\.(?:png|jpg)$/i, `/${target}`);
}

function normalizeItunesGenre(rawGenre?: string): string {
  const lower = (rawGenre || '').toLowerCase();
  if (lower.includes('action') || lower.includes('acción') || lower.includes('aventura')) return 'Acción';
  if (lower.includes('comedy') || lower.includes('comedia')) return 'Comedia';
  if (lower.includes('sci-fi') || lower.includes('ciencia') || lower.includes('fantas')) return 'Ciencia Ficción';
  if (lower.includes('horror') || lower.includes('terror') || lower.includes('thriller') || lower.includes('suspenso')) return 'Terror';
  if (lower.includes('document')) return 'Documentales';
  if (lower.includes('kids') || lower.includes('family') || lower.includes('familiar') || lower.includes('infantil') || lower.includes('anim')) return 'Familiar';
  if (lower.includes('drama')) return 'Drama';
  return rawGenre?.trim() || 'Cine';
}

function extractItunesLink(linkField: ItunesRssEntry['link']): { storefrontUrl?: string; previewUrl?: string } {
  const links = Array.isArray(linkField) ? linkField : linkField ? [linkField] : [];
  let storefrontUrl: string | undefined;
  let previewUrl: string | undefined;
  for (const item of links) {
    const attrs = item?.attributes;
    if (!attrs?.href) continue;
    if ('rel' in attrs && attrs.rel === 'enclosure') {
      previewUrl = attrs.href;
    } else if (!storefrontUrl) {
      storefrontUrl = attrs.href;
    }
  }
  return { storefrontUrl, previewUrl };
}

function mapItunesEntry(
  entry: ItunesRssEntry,
  index: number,
  countryCode: string,
  forcedKind: 'Película' | 'Serie',
  extraCategory?: string
): CineItem | null {
  const itunesId = entry.id?.attributes?.['im:id']?.trim();
  const title = entry['im:name']?.label?.trim();
  if (!itunesId || !title) return null;

  const images = entry['im:image'] || [];
  const largestImage = images[images.length - 1]?.label;
  const posterUrl = upgradeItunesArtwork(largestImage, 'poster') || largestImage;
  const backdropUrl = upgradeItunesArtwork(largestImage, 'backdrop') || posterUrl;
  const rawDate = entry['im:releaseDate']?.label || '';
  const year = /^\d{4}/.test(rawDate) ? rawDate.slice(0, 4) : 'Sin fecha';
  const rawGenre = entry.category?.attributes?.label || entry.category?.attributes?.term || '';
  const normalizedGenre = normalizeItunesGenre(rawGenre);
  const genreLabel = rawGenre ? rawGenre : normalizedGenre;
  const priceLabel = entry['im:price']?.label?.trim();
  const { storefrontUrl, previewUrl } = extractItunesLink(entry.link);
  const countryName = getCineCountryDisplayName(countryCode);
  const director = entry['im:artist']?.label?.trim();

  const categories = ['Todo', forcedKind === 'Serie' ? 'Series' : 'Películas', normalizedGenre];
  if (extraCategory) categories.push(extraCategory);
  if (rawDate) {
    const dt = new Date(rawDate);
    if (!Number.isNaN(dt.getTime())) {
      const days = (Date.now() - dt.getTime()) / 86400000;
      if (days <= 120) categories.push('Estrenos');
    }
  }

  return {
    id: `itunes-${forcedKind === 'Serie' ? 'tv' : 'movie'}-${countryCode.toLowerCase()}-${itunesId}`,
    externalId: itunesId,
    provider: 'itunes',
    mediaType: forcedKind === 'Serie' ? 'tv' : 'movie',
    title,
    kind: forcedKind,
    year,
    genre: genreLabel,
    categories: Array.from(new Set(categories)),
    duration: forcedKind === 'Serie' ? 'Temporada completa' : 'Ver duración en ficha',
    ageRating: 'Ver clasificación regional',
    qualityBadge: 'APPLE TV',
    techTags: priceLabel ? [priceLabel] : [],
    cast: director ? [`Dir. / Estudio: ${director}`] : [],
    synopsis: entry.summary?.label?.trim() || `Título disponible en el catálogo de ${countryName}.`,
    posterUrl,
    backdropUrl,
    previewStreamUrl: previewUrl,
    storefrontUrl,
    streamUrl: '',
    trailerUrl: previewUrl || storefrontUrl || '',
    gradient: 'linear-gradient(155deg, #071a42 0%, #0b132b 60%, #040b1a 100%)',
    artTheme: pickArtTheme(genreLabel, forcedKind === 'Serie', index),
    availableCountryCode: countryCode,
    availableCountryName: countryName,
    isAvailableInCountry: true,
    watchProviders: [
      {
        name: 'Apple TV / iTunes',
        type: priceLabel ? `Store (${priceLabel})` : 'Alquiler / Compra',
        url: storefrontUrl,
      },
    ],
    audioInfo: `Disponible en tienda Apple TV de ${countryName}`,
    subtitleInfo: 'Subtítulos y pistas disponibles según ficha regional',
    isFeatured: index < 5,
    isAdult: false,
  };
}

async function fetchItunesRssItems(
  countryCode: string,
  feedType: 'topmovies' | 'toptvseasons',
  limit: number,
  genreId?: string,
  extraCategory?: string
): Promise<CineItem[]> {
  const lower = countryCode.toLowerCase();
  if (feedType === 'toptvseasons' && !ITUNES_TV_SUPPORTED_COUNTRIES.has(countryCode)) {
    return [];
  }

  const genreSegment = genreId ? `/genre=${genreId}` : '';
  const url = `https://itunes.apple.com/${lower}/rss/${feedType}${genreSegment}/limit=${limit}/json`;
  const cached = itunesCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return [];
    const json = (await response.json()) as { feed?: { entry?: ItunesRssEntry | ItunesRssEntry[] } };
    const rawEntries = json.feed?.entry;
    const list = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
    const kind = feedType === 'toptvseasons' ? 'Serie' : 'Película';
    const items = list
      .map((entry, idx) => mapItunesEntry(entry, idx, countryCode, kind, extraCategory))
      .filter((item): item is CineItem => Boolean(item));
    itunesCache.set(url, { expiresAt: Date.now() + CACHE_TTL_MS, items });
    return items;
  } catch {
    return [];
  }
}

interface TvMazeShow {
  id: number;
  url?: string;
  name: string;
  language?: string | null;
  genres?: string[];
  runtime?: number | null;
  averageRuntime?: number | null;
  premiered?: string | null;
  officialSite?: string | null;
  rating?: { average?: number | null };
  network?: { name?: string; country?: { name?: string; code?: string } | null } | null;
  webChannel?: { name?: string; country?: { name?: string; code?: string } | null } | null;
  image?: { medium?: string; original?: string } | null;
  summary?: string | null;
}

const TVMAZE_GENRE_TO_ES: Record<string, string> = {
  Action: 'Acción',
  Adventure: 'Acción',
  Comedy: 'Comedia',
  Crime: 'Drama',
  Drama: 'Drama',
  Family: 'Familiar',
  Fantasy: 'Ciencia Ficción',
  Horror: 'Terror',
  Mystery: 'Terror',
  'Science-Fiction': 'Ciencia Ficción',
  Thriller: 'Terror',
  Documentary: 'Documentales',
  Children: 'Familiar',
  Anime: 'Familiar',
};

async function loadTvMazeRegionalPool(): Promise<TvMazeShow[]> {
  if (tvmazeCache && tvmazeCache.expiresAt > Date.now()) {
    return tvmazeCache.shows;
  }
  if (tvmazeInFlight) return tvmazeInFlight;

  tvmazeInFlight = (async () => {
    const byId = new Map<number, TvMazeShow>();
    try {
      const [scheduleRes, page0Res, page1Res] = await Promise.allSettled([
        fetch('https://api.tvmaze.com/schedule/full', { signal: AbortSignal.timeout(9000) }),
        fetch('https://api.tvmaze.com/shows?page=0', { signal: AbortSignal.timeout(8000) }),
        fetch('https://api.tvmaze.com/shows?page=1', { signal: AbortSignal.timeout(8000) }),
      ]);

      if (scheduleRes.status === 'fulfilled' && scheduleRes.value.ok) {
        const eps = (await scheduleRes.value.json()) as { _embedded?: { show?: TvMazeShow } }[];
        for (const ep of eps) {
          const show = ep._embedded?.show;
          if (show?.id && (show.network?.country?.code || show.webChannel?.country?.code)) {
            byId.set(show.id, show);
          }
        }
      }

      for (const pageRes of [page0Res, page1Res]) {
        if (pageRes.status === 'fulfilled' && pageRes.value.ok) {
          const shows = (await pageRes.value.json()) as TvMazeShow[];
          for (const show of shows) {
            if (show?.id && (show.network?.country?.code || show.webChannel?.country?.code)) {
              byId.set(show.id, show);
            }
          }
        }
      }
    } catch {
      // Keep any parsed items
    }

    const deduped = Array.from(byId.values());
    if (deduped.length > 0) {
      tvmazeCache = { expiresAt: Date.now() + 25 * 60 * 1000, shows: deduped };
    }
    tvmazeInFlight = null;
    return deduped;
  })();

  return tvmazeInFlight;
}

function mapTvMazeShow(show: TvMazeShow, index: number, countryCode: string): CineItem {
  const countryName = getCineCountryDisplayName(countryCode);
  const netCode = show.network?.country?.code?.toUpperCase() || show.webChannel?.country?.code?.toUpperCase();
  const channelName = show.network?.name || show.webChannel?.name || 'TV / Streaming regional';
  const mappedGenres = Array.from(
    new Set((show.genres || []).map((g) => TVMAZE_GENRE_TO_ES[g] || g))
  ).slice(0, 2);
  const genreText = mappedGenres.length > 0 ? mappedGenres.join(' / ') : 'Serie';
  const runtime = show.averageRuntime || show.runtime;
  const year = show.premiered ? show.premiered.slice(0, 4) : 'Sin fecha';
  const languageLabel = show.language ? formatLanguageLabel(show.language) : 'No informado';

  return {
    id: `tvmaze-tv-${show.id}`,
    externalId: String(show.id),
    provider: 'tvmaze',
    mediaType: 'tv',
    title: show.name,
    kind: 'Serie',
    year,
    genre: genreText,
    categories: ['Todo', 'Series', ...mappedGenres],
    duration: runtime ? `${runtime} min / episodio` : 'Serie',
    ageRating: 'Según emisora nacional',
    qualityBadge: 'TVMAZE',
    techTags: [channelName],
    rating: typeof show.rating?.average === 'number' ? Number(show.rating.average.toFixed(1)) : undefined,
    cast: [],
    synopsis: stripHtml(show.summary) || `Serie registrada en ${channelName} (${countryName}).`,
    posterUrl: show.image?.medium || show.image?.original,
    backdropUrl: show.image?.original || show.image?.medium,
    storefrontUrl: show.officialSite || show.url,
    streamUrl: '',
    trailerUrl: show.officialSite || show.url || '',
    gradient: 'linear-gradient(155deg, #071a42 0%, #0b132b 60%, #040b1a 100%)',
    artTheme: pickArtTheme(genreText, true, index),
    originCountryCode: netCode,
    originCountry: netCode ? getCineCountryDisplayName(netCode) : countryName,
    availableCountryCode: countryCode,
    availableCountryName: countryName,
    isAvailableInCountry: true,
    watchProviders: [
      {
        name: channelName,
        type: 'Emisora / Catálogo del país',
        url: show.officialSite || show.url,
      },
    ],
    audioInfo: `Idioma original: ${languageLabel}`,
    subtitleInfo: 'Subtítulos según plataforma o emisora',
    isFeatured: index < 3,
    isAdult: false,
  };
}

async function getTvMazeSeriesForCountry(countryCode: string): Promise<CineItem[]> {
  const pool = await loadTvMazeRegionalPool();
  const matched = pool.filter((show) => {
    const netCode = show.network?.country?.code?.toUpperCase();
    const webCode = show.webChannel?.country?.code?.toUpperCase();
    return netCode === countryCode || webCode === countryCode;
  });

  return matched
    .sort((a, b) => (b.rating?.average || 0) - (a.rating?.average || 0))
    .slice(0, 40)
    .map((show, idx) => mapTvMazeShow(show, idx, countryCode));
}

export interface CineShelf {
  id: string;
  title: string;
  items: CineItem[];
}

export interface CineHomeResponse {
  configured: boolean;
  provider: 'tmdb' | 'regional-storefront';
  countryCode: string;
  countryName: string;
  featured: CineItem[];
  shelves: CineShelf[];
  allItems: CineItem[];
}

function dedupeCineItems(items: CineItem[]): CineItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function getCineHomePayload(rawCountry?: string): Promise<CineHomeResponse> {
  const countryCode = normalizeCineCountryCode(rawCountry);
  const countryName = getCineCountryDisplayName(countryCode);
  const { token, apiKey } = getTmdbAuth();

  if (token || apiKey) {
    const lang = getTmdbLanguageForCountry(countryCode);
    const [
      popularMoviesRes,
      nowPlayingRes,
      topRatedMoviesRes,
      popularTvRes,
      actionRes,
      comedyRes,
      scifiRes,
      docRes,
    ] = await Promise.all([
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&region=${countryCode}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=popularity.desc&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/movie/now_playing?language=${lang}&region=${countryCode}&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&region=${countryCode}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=vote_average.desc&vote_count.gte=150&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/tv?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=popularity.desc&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&with_genres=28&sort_by=popularity.desc&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&with_genres=35&sort_by=popularity.desc&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&with_genres=878&sort_by=popularity.desc&page=1`
      ),
      fetchTmdbJson<{ results?: TmdbRawResult[] }>(
        `/discover/movie?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&with_genres=99&sort_by=popularity.desc&page=1`
      ),
    ]);

    const mapList = (rows: TmdbRawResult[] | undefined, forcedKind?: 'Película' | 'Serie') =>
      (rows || [])
        .filter((r) => !r.adult && (r.poster_path || r.backdrop_path))
        .slice(0, 18)
        .map((r, idx) => mapTmdbItem(r, idx, countryCode, forcedKind));

    const popularMovies = mapList(popularMoviesRes.results, 'Película');
    const newReleases = mapList(nowPlayingRes.results, 'Película');
    const recommended = mapList(topRatedMoviesRes.results, 'Película');
    const popularSeries = mapList(popularTvRes.results, 'Serie');
    const action = mapList(actionRes.results, 'Película');
    const comedy = mapList(comedyRes.results, 'Película');
    const scifi = mapList(scifiRes.results, 'Película');
    const doc = mapList(docRes.results, 'Película');

    const featured = dedupeCineItems([...popularMovies.slice(0, 3), ...popularSeries.slice(0, 2)]).slice(0, 5);
    const shelves: CineShelf[] = [
      { id: 'popular-movies', title: `Películas populares en ${countryName}`, items: popularMovies },
      { id: 'popular-series', title: `Series populares en ${countryName}`, items: popularSeries },
      { id: 'new-releases', title: `Novedades en ${countryName}`, items: newReleases },
      { id: 'recommended', title: `Recomendaciones para ${countryName}`, items: recommended },
      { id: 'genre-action', title: 'Acción y Aventura', items: action },
      { id: 'genre-comedy', title: 'Comedia', items: comedy },
      { id: 'genre-scifi', title: 'Ciencia Ficción', items: scifi },
      { id: 'genre-doc', title: 'Documentales', items: doc },
    ];

    return {
      configured: true,
      provider: 'tmdb',
      countryCode,
      countryName,
      featured,
      shelves,
      allItems: dedupeCineItems(shelves.flatMap((s) => s.items)),
    };
  }

  // Secondary official regional storefront (Apple iTunes Country RSS + TVMaze regional country broadcasts)
  const [
    topMovies,
    actionMovies,
    comedyMovies,
    scifiMovies,
    docMovies,
    familyMovies,
    horrorMovies,
    itunesSeries,
    tvmazeSeries,
  ] = await Promise.all([
    fetchItunesRssItems(countryCode, 'topmovies', 100),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS.Acción, 'Acción'),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS.Comedia, 'Comedia'),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS['Ciencia Ficción'], 'Ciencia Ficción'),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS.Documentales, 'Documentales'),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS.Familiar, 'Familiar'),
    fetchItunesRssItems(countryCode, 'topmovies', 25, ITUNES_GENRE_IDS.Terror, 'Terror'),
    fetchItunesRssItems(countryCode, 'toptvseasons', 25),
    getTvMazeSeriesForCountry(countryCode),
  ]);

  const popularMovies = topMovies.slice(0, 20);
  const newReleases = [...topMovies]
    .sort((a, b) => b.year.localeCompare(a.year))
    .slice(0, 20);
  const recommended = topMovies.slice(12, 32).length > 0 ? topMovies.slice(12, 32) : topMovies.slice(0, 15);
  const popularSeries = dedupeCineItems([...itunesSeries, ...tvmazeSeries]).slice(0, 20);

  const featured = dedupeCineItems([...popularMovies.slice(0, 4), ...popularSeries.slice(0, 1)]).slice(0, 5);
  const shelves: CineShelf[] = [
    { id: 'popular-movies', title: `Películas populares en ${countryName}`, items: popularMovies },
    { id: 'popular-series', title: `Series populares en ${countryName}`, items: popularSeries },
    { id: 'new-releases', title: `Novedades en ${countryName}`, items: newReleases },
    { id: 'recommended', title: `Recomendaciones para ${countryName}`, items: recommended },
    { id: 'genre-action', title: 'Acción', items: actionMovies },
    { id: 'genre-comedy', title: 'Comedia', items: comedyMovies },
    { id: 'genre-scifi', title: 'Ciencia Ficción', items: scifiMovies },
    { id: 'genre-doc', title: 'Documentales', items: docMovies },
    { id: 'genre-family', title: 'Familiar', items: familyMovies },
    { id: 'genre-horror', title: 'Terror', items: horrorMovies },
  ];

  return {
    configured: true,
    provider: 'regional-storefront',
    countryCode,
    countryName,
    featured,
    shelves,
    allItems: dedupeCineItems([
      ...topMovies,
      ...popularSeries,
      ...actionMovies,
      ...comedyMovies,
      ...scifiMovies,
      ...docMovies,
      ...familyMovies,
      ...horrorMovies,
    ]),
  };
}

export async function getCineCatalogPayload(options: {
  country?: string;
  category?: string;
  search?: string;
  page?: number;
}): Promise<{
  configured: boolean;
  provider: 'tmdb' | 'regional-storefront';
  countryCode: string;
  countryName: string;
  items: CineItem[];
  hasMore: boolean;
  page: number;
}> {
  const countryCode = normalizeCineCountryCode(options.country);
  const countryName = getCineCountryDisplayName(countryCode);
  const category = options.category?.trim() || 'Todo';
  const search = options.search?.trim() || '';
  const page = Math.max(1, Math.min(500, options.page || 1));
  const { token, apiKey } = getTmdbAuth();

  if (token || apiKey) {
    const lang = getTmdbLanguageForCountry(countryCode);
    let endpoint = `/discover/movie?language=${lang}&region=${countryCode}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=popularity.desc&page=${page}`;
    let forcedKind: 'Película' | 'Serie' | undefined = 'Película';

    if (search) {
      endpoint = `/search/multi?language=${lang}&region=${countryCode}&include_adult=false&query=${encodeURIComponent(search)}&page=${page}`;
      forcedKind = undefined;
    } else if (category === 'Series' || category === 'Series mejor valoradas' || category === 'Series en emisión') {
      const sortBy = category === 'Series mejor valoradas' ? 'vote_average.desc&vote_count.gte=100' : 'popularity.desc';
      endpoint = `/discover/tv?language=${lang}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=${sortBy}&page=${page}`;
      forcedKind = 'Serie';
    } else if (category === 'Mejor valoradas') {
      endpoint = `/discover/movie?language=${lang}&region=${countryCode}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&sort_by=vote_average.desc&vote_count.gte=150&page=${page}`;
    } else if (category === 'En cartelera' || category === 'Estrenos' || category === 'Novedades') {
      endpoint = `/movie/now_playing?language=${lang}&region=${countryCode}&page=${page}`;
    } else if (category === 'Próximamente') {
      endpoint = `/movie/upcoming?language=${lang}&region=${countryCode}&page=${page}`;
    } else if (TMDB_GENRE_ID_BY_CATEGORY[category]) {
      endpoint = `/discover/movie?language=${lang}&region=${countryCode}&watch_region=${countryCode}&with_watch_monetization_types=flatrate|free|ads|rent|buy&with_genres=${TMDB_GENRE_ID_BY_CATEGORY[category]}&sort_by=popularity.desc&page=${page}`;
    }

    const data = await fetchTmdbJson<{ results?: TmdbRawResult[]; total_pages?: number }>(endpoint);
    const items = (data.results || [])
      .filter((row) => row.media_type !== 'person' && !row.adult && (row.poster_path || row.backdrop_path))
      .slice(0, 20)
      .map((row, idx) => mapTmdbItem(row, idx, countryCode, forcedKind));

    return {
      configured: true,
      provider: 'tmdb',
      countryCode,
      countryName,
      items,
      hasMore: page < (data.total_pages || 1),
      page,
    };
  }

  // Official regional storefront + TVMaze country index
  let pool: CineItem[] = [];
  if (category === 'Series' || category === 'Series mejor valoradas' || category === 'Series en emisión') {
    const [itunesSeries, tvmazeSeries] = await Promise.all([
      fetchItunesRssItems(countryCode, 'toptvseasons', 40),
      getTvMazeSeriesForCountry(countryCode),
    ]);
    pool = dedupeCineItems([...itunesSeries, ...tvmazeSeries]);
  } else if (ITUNES_GENRE_IDS[category]) {
    pool = await fetchItunesRssItems(countryCode, 'topmovies', 40, ITUNES_GENRE_IDS[category], category);
  } else {
    const [movies, itunesSeries, tvmazeSeries] = await Promise.all([
      fetchItunesRssItems(countryCode, 'topmovies', 100),
      category === 'Todo' || search ? fetchItunesRssItems(countryCode, 'toptvseasons', 25) : Promise.resolve([]),
      category === 'Todo' || search ? getTvMazeSeriesForCountry(countryCode) : Promise.resolve([]),
    ]);
    pool = dedupeCineItems([...movies, ...itunesSeries, ...tvmazeSeries]);
  }

  if (category === 'Estrenos' || category === 'En cartelera' || category === 'Novedades') {
    pool = [...pool].sort((a, b) => b.year.localeCompare(a.year));
  } else if (category === 'Películas' || category === 'Más populares') {
    pool = pool.filter((item) => item.kind === 'Película');
  }

  if (search) {
    const q = search.toLocaleLowerCase('es');
    pool = pool.filter((item) =>
      `${item.title} ${item.genre} ${item.synopsis} ${item.cast.join(' ')}`.toLocaleLowerCase('es').includes(q)
    );
  }

  const pageSize = 20;
  const start = (page - 1) * pageSize;
  const paged = pool.slice(start, start + pageSize);

  return {
    configured: true,
    provider: 'regional-storefront',
    countryCode,
    countryName,
    items: paged,
    hasMore: start + pageSize < pool.length,
    page,
  };
}

export interface CineDetailPayload {
  configured: boolean;
  cast?: string[];
  duration?: string;
  synopsis?: string;
  genre?: string;
  rating?: number;
  ageRating?: string;
  youtubeKey?: string | null;
  previewStreamUrl?: string;
  storefrontUrl?: string;
  numberOfSeasons?: number;
  seasons?: {
    seasonNumber: number;
    name: string;
    episodeCount: number;
    airDate?: string;
    overview?: string;
    posterUrl?: string;
  }[];
  originCountry?: string;
  originCountryCode?: string;
  availableCountryCode?: string;
  availableCountryName?: string;
  isAvailableInCountry?: boolean;
  watchProviders?: CineWatchProvider[];
  audioInfo?: string;
  subtitleInfo?: string;
}

export async function getCineDetailsPayload(options: {
  provider: 'tmdb' | 'itunes' | 'tvmaze';
  mediaType: 'movie' | 'tv';
  externalId: string;
  country?: string;
}): Promise<CineDetailPayload> {
  const countryCode = normalizeCineCountryCode(options.country);
  const countryName = getCineCountryDisplayName(countryCode);

  if (options.provider === 'tmdb') {
    const lang = getTmdbLanguageForCountry(countryCode);
    interface TmdbProviderRow {
      provider_name?: string;
      logo_path?: string;
    }
    interface TmdbDetailPayload {
      runtime?: number;
      number_of_seasons?: number;
      origin_country?: string[];
      production_countries?: { iso_3166_1?: string; name?: string }[];
      original_language?: string;
      spoken_languages?: { iso_639_1?: string; english_name?: string; name?: string }[];
      seasons?: {
        season_number: number;
        name: string;
        episode_count: number;
        air_date?: string | null;
        overview?: string;
        poster_path?: string | null;
      }[];
      overview?: string;
      vote_average?: number;
      genres?: { id: number; name: string }[];
      credits?: {
        cast?: { name: string }[];
        crew?: { name: string; job: string }[];
      };
      videos?: {
        results?: { key: string; site: string; type: string }[];
      };
      'watch/providers'?: {
        results?: Record<
          string,
          {
            link?: string;
            flatrate?: TmdbProviderRow[];
            free?: TmdbProviderRow[];
            ads?: TmdbProviderRow[];
            rent?: TmdbProviderRow[];
            buy?: TmdbProviderRow[];
          }
        >;
      };
      release_dates?: {
        results?: {
          iso_3166_1?: string;
          release_dates?: { certification?: string }[];
        }[];
      };
      content_ratings?: {
        results?: {
          iso_3166_1?: string;
          rating?: string;
        }[];
      };
    }

    const detail = await fetchTmdbJson<TmdbDetailPayload>(
      `/${options.mediaType}/${options.externalId}?language=${lang}&append_to_response=credits,videos,watch/providers,release_dates,content_ratings`
    );

    let youtubeKey: string | null = null;
    const vids = detail.videos?.results || [];
    const esTrailer = vids.find((v) => v.site === 'YouTube' && v.type === 'Trailer');
    const fallbackYt = vids.find((v) => v.site === 'YouTube');
    if (esTrailer) {
      youtubeKey = esTrailer.key;
    } else if (fallbackYt) {
      youtubeKey = fallbackYt.key;
    } else {
      const enVids = await fetchTmdbJson<{ results?: { key: string; site: string; type: string }[] }>(
        `/${options.mediaType}/${options.externalId}/videos`
      );
      const enTrailer = (enVids.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer');
      const enAny = (enVids.results || []).find((v) => v.site === 'YouTube');
      youtubeKey = (enTrailer || enAny)?.key || null;
    }

    const castNames = (detail.credits?.cast || []).slice(0, 6).map((c) => c.name);
    const director = (detail.credits?.crew || []).find((c) => c.job === 'Director')?.name;
    const cast = director ? [...castNames, `Dir. ${director}`] : castNames;

    let duration: string | undefined;
    if (options.mediaType === 'movie' && typeof detail.runtime === 'number' && detail.runtime > 0) {
      const hrs = Math.floor(detail.runtime / 60);
      const mins = detail.runtime % 60;
      duration = hrs > 0 ? `${hrs}h ${mins} min` : `${mins} min`;
    } else if (options.mediaType === 'tv' && detail.number_of_seasons) {
      duration = `${detail.number_of_seasons} ${detail.number_of_seasons === 1 ? 'Temporada' : 'Temporadas'}`;
    }

    const regionProviders = detail['watch/providers']?.results?.[countryCode];
    const watchProviders: CineWatchProvider[] = [];
    const addProviders = (list: TmdbProviderRow[] | undefined, typeLabel: string) => {
      for (const p of list || []) {
        if (!p.provider_name || watchProviders.some((x) => x.name === p.provider_name)) continue;
        watchProviders.push({
          name: p.provider_name,
          type: typeLabel,
          logoUrl: p.logo_path ? `${TMDB_LOGO_BASE}${p.logo_path}` : undefined,
          url: regionProviders?.link,
        });
      }
    };
    addProviders(regionProviders?.flatrate, 'Suscripción');
    addProviders(regionProviders?.free, 'Gratis');
    addProviders(regionProviders?.ads, 'Con anuncios');
    addProviders(regionProviders?.rent, 'Alquiler');
    addProviders(regionProviders?.buy, 'Compra');

    const originCode = detail.origin_country?.[0]?.toUpperCase() || detail.production_countries?.[0]?.iso_3166_1?.toUpperCase();
    const originCountry = originCode
      ? getCineCountryDisplayName(originCode)
      : detail.production_countries?.[0]?.name;

    let ageRating: string | undefined;
    if (options.mediaType === 'movie') {
      const regionalRelease = detail.release_dates?.results?.find((r) => r.iso_3166_1 === countryCode)
        || detail.release_dates?.results?.find((r) => r.iso_3166_1 === 'US');
      ageRating = regionalRelease?.release_dates?.find((d) => d.certification?.trim())?.certification?.trim();
    } else {
      const regionalRating = detail.content_ratings?.results?.find((r) => r.iso_3166_1 === countryCode)
        || detail.content_ratings?.results?.find((r) => r.iso_3166_1 === 'US');
      ageRating = regionalRating?.rating?.trim();
    }

    const spokenNames = (detail.spoken_languages || [])
      .map((l) => formatLanguageLabel(l.iso_639_1 || l.name || l.english_name))
      .filter(Boolean);
    const audioInfo = spokenNames.length > 0
      ? `Audio original / idiomas: ${Array.from(new Set(spokenNames)).join(', ')}`
      : detail.original_language
        ? `Idioma original: ${formatLanguageLabel(detail.original_language)}`
        : undefined;

    const seasons = options.mediaType === 'tv' && Array.isArray(detail.seasons)
      ? detail.seasons
          .filter((season) => season.season_number >= 0 && season.episode_count > 0)
          .map((season) => ({
            seasonNumber: season.season_number,
            name: season.name || (season.season_number === 0 ? 'Especiales' : `Temporada ${season.season_number}`),
            episodeCount: season.episode_count,
            airDate: season.air_date || undefined,
            overview: season.overview?.trim() || undefined,
            posterUrl: season.poster_path ? `${TMDB_POSTER_BASE}${season.poster_path}` : undefined,
          }))
      : undefined;

    return {
      configured: true,
      cast: cast.length > 0 ? cast : undefined,
      duration,
      synopsis: detail.overview?.trim() || undefined,
      genre: detail.genres?.length ? detail.genres.slice(0, 2).map((g) => g.name).join(' / ') : undefined,
      rating: typeof detail.vote_average === 'number' ? Number(detail.vote_average.toFixed(1)) : undefined,
      ageRating: ageRating || undefined,
      youtubeKey,
      storefrontUrl: regionProviders?.link,
      numberOfSeasons: detail.number_of_seasons,
      seasons,
      originCountryCode: originCode,
      originCountry,
      availableCountryCode: countryCode,
      availableCountryName: countryName,
      isAvailableInCountry: watchProviders.length > 0 || originCode === countryCode,
      watchProviders,
      audioInfo,
      subtitleInfo: watchProviders.length > 0
        ? `Subtítulos según catálogo disponible en ${countryName}`
        : 'Sin pistas informadas por plataforma',
    };
  }

  if (options.provider === 'itunes') {
    const res = await fetch(
      `https://itunes.apple.com/lookup?id=${encodeURIComponent(options.externalId)}&country=${countryCode.toLowerCase()}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return { configured: true };
    const json = (await res.json()) as {
      results?: {
        artistName?: string;
        trackTimeMillis?: number;
        longDescription?: string;
        primaryGenreName?: string;
        contentAdvisoryRating?: string;
        previewUrl?: string;
        trackViewUrl?: string;
        collectionViewUrl?: string;
        trackPrice?: number;
        currency?: string;
        country?: string;
      }[];
    };
    const row = json.results?.[0];
    if (!row) {
      return {
        configured: true,
        availableCountryCode: countryCode,
        availableCountryName: countryName,
        isAvailableInCountry: false,
      };
    }

    let duration: string | undefined;
    if (typeof row.trackTimeMillis === 'number' && row.trackTimeMillis > 0) {
      const totalMins = Math.round(row.trackTimeMillis / 60000);
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      duration = hrs > 0 ? `${hrs}h ${mins} min` : `${mins} min`;
    }

    const storefrontUrl = row.trackViewUrl || row.collectionViewUrl;
    return {
      configured: true,
      cast: row.artistName ? [`Dir. / Estudio: ${row.artistName}`] : undefined,
      duration,
      synopsis: row.longDescription?.trim() || undefined,
      genre: row.primaryGenreName || undefined,
      ageRating: row.contentAdvisoryRating || undefined,
      previewStreamUrl: row.previewUrl,
      storefrontUrl,
      availableCountryCode: countryCode,
      availableCountryName: countryName,
      isAvailableInCountry: true,
      watchProviders: [
        {
          name: 'Apple TV / iTunes',
          type: row.trackPrice && row.currency ? `${row.trackPrice} ${row.currency}` : `Tienda ${countryName}`,
          url: storefrontUrl,
        },
      ],
      audioInfo: `Pistas de audio según ficha de Apple TV (${countryName})`,
      subtitleInfo: 'Subtítulos y audio descriptivo sujetos a la edición regional',
    };
  }

  // TVMaze show details + seasons/episodes
  const [showRes, episodesRes, castRes] = await Promise.allSettled([
    fetch(`https://api.tvmaze.com/shows/${encodeURIComponent(options.externalId)}`, { signal: AbortSignal.timeout(7000) }),
    fetch(`https://api.tvmaze.com/shows/${encodeURIComponent(options.externalId)}/episodes`, { signal: AbortSignal.timeout(7000) }),
    fetch(`https://api.tvmaze.com/shows/${encodeURIComponent(options.externalId)}/cast`, { signal: AbortSignal.timeout(7000) }),
  ]);

  const show = showRes.status === 'fulfilled' && showRes.value.ok
    ? ((await showRes.value.json()) as TvMazeShow)
    : null;
  const rawEpisodes = episodesRes.status === 'fulfilled' && episodesRes.value.ok
    ? ((await episodesRes.value.json()) as {
        id: number;
        season: number;
        number: number;
        name: string;
        airdate?: string;
        runtime?: number;
        image?: { medium?: string; original?: string } | null;
        summary?: string | null;
      }[])
    : [];
  const rawCast = castRes.status === 'fulfilled' && castRes.value.ok
    ? ((await castRes.value.json()) as { person?: { name?: string } }[])
    : [];

  const seasonCountMap = new Map<number, number>();
  for (const ep of rawEpisodes) {
    seasonCountMap.set(ep.season, (seasonCountMap.get(ep.season) || 0) + 1);
  }
  const seasons = Array.from(seasonCountMap.entries()).map(([seasonNumber, episodeCount]) => ({
    seasonNumber,
    name: `Temporada ${seasonNumber}`,
    episodeCount,
  }));

  const netCode = show?.network?.country?.code?.toUpperCase() || show?.webChannel?.country?.code?.toUpperCase();
  const cast = rawCast.map((c) => c.person?.name).filter((n): n is string => Boolean(n)).slice(0, 6);

  return {
    configured: true,
    cast: cast.length > 0 ? cast : undefined,
    duration: seasons.length > 0 ? `${seasons.length} ${seasons.length === 1 ? 'Temporada' : 'Temporadas'}` : undefined,
    synopsis: stripHtml(show?.summary) || undefined,
    rating: typeof show?.rating?.average === 'number' ? Number(show.rating.average.toFixed(1)) : undefined,
    numberOfSeasons: seasons.length || undefined,
    seasons: seasons.length > 0 ? seasons : undefined,
    originCountryCode: netCode,
    originCountry: netCode ? getCineCountryDisplayName(netCode) : undefined,
    availableCountryCode: countryCode,
    availableCountryName: countryName,
    isAvailableInCountry: netCode === countryCode,
    audioInfo: show?.language ? `Idioma original: ${formatLanguageLabel(show.language)}` : undefined,
    subtitleInfo: 'Subtítulos según emisión original o plataforma',
  };
}

export async function getTvMazeEpisodesPayload(showId: string, seasonNumber: number) {
  const res = await fetch(`https://api.tvmaze.com/shows/${encodeURIComponent(showId)}/episodes`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const raw = (await res.json()) as {
    id: number;
    season: number;
    number: number;
    name: string;
    airdate?: string;
    runtime?: number;
    image?: { medium?: string; original?: string } | null;
    summary?: string | null;
  }[];
  return raw
    .filter((ep) => ep.season === seasonNumber)
    .map((ep) => ({
      id: ep.id,
      episodeNumber: ep.number,
      name: ep.name || `Episodio ${ep.number}`,
      overview: stripHtml(ep.summary) || 'Sin sinopsis disponible para este episodio.',
      runtime: ep.runtime || undefined,
      airDate: ep.airdate || undefined,
      stillUrl: ep.image?.medium || ep.image?.original || undefined,
    }));
}

export function getTmdbStillUrl(stillPath: string): string {
  return `${TMDB_STILL_BASE}${stillPath}`;
}
