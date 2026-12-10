import express from 'express';
import type { Request, Response } from 'express';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
} catch {
  // Ignore if .env does not exist or cannot be loaded
}

const MILTVPLUS_VERSION = process.env.MILTVPLUS_RELEASE_VERSION?.trim()
  || process.env.npm_package_version
  || '2.6.0';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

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

const CATEGORY_TO_TMDB_PATH: Record<string, string> = {
  Todo: '/trending/all/week?language=es-MX',
  'Más populares': '/movie/popular?language=es-MX',
  'Mejor valoradas': '/movie/top_rated?language=es-MX',
  'En cartelera': '/movie/now_playing?language=es-MX',
  Estrenos: '/movie/now_playing?language=es-MX',
  'Próximamente': '/movie/upcoming?language=es-MX',
  Acción: '/discover/movie?language=es-MX&sort_by=popularity.desc&with_genres=28',
  'Ciencia Ficción': '/discover/movie?language=es-MX&sort_by=popularity.desc&with_genres=878',
  Comedia: '/discover/movie?language=es-MX&sort_by=popularity.desc&with_genres=35',
  Terror: '/discover/movie?language=es-MX&sort_by=popularity.desc&with_genres=27',
  Documentales: '/discover/movie?language=es-MX&sort_by=popularity.desc&with_genres=99',
  Series: '/tv/popular?language=es-MX',
  'Series mejor valoradas': '/tv/top_rated?language=es-MX',
  'Series en emisión': '/tv/on_the_air?language=es-MX',
  'Series estrenadas hoy': '/tv/airing_today?language=es-MX',
};

interface TmdbRawResult {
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
  vote_average?: number;
  adult?: boolean;
}

function getTmdbAuth(): { token?: string; apiKey?: string } {
  const token = process.env.TMDB_API_READ_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();
  return { token, apiKey };
}

async function fetchTmdbJson<T>(endpointPath: string): Promise<T> {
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

  const response = await fetch(url.toString(), { headers });
  if (!response.ok) {
    throw new Error(`TMDB_HTTP_${response.status}`);
  }
  return (await response.json()) as T;
}

function mapTmdbItem(row: TmdbRawResult, index: number, forcedKind?: 'Película' | 'Serie') {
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

  const categories = ['Todo', ...genreNames];
  if (isSeries) categories.push('Series');
  if (rawDate) {
    const releaseDate = new Date(`${rawDate}T00:00:00Z`);
    if (!Number.isNaN(releaseDate.getTime())) {
      const daysFromRelease = (Date.now() - releaseDate.getTime()) / 86400000;
      if (daysFromRelease < 0) categories.push('Próximamente');
      else if (daysFromRelease <= 60) categories.push('Estrenos');
    }
  }

  return {
    id: `tmdb-${mediaType}-${row.id}`,
    tmdbId: row.id,
    mediaType,
    title: (row.title || row.name || 'Sin título').toUpperCase(),
    kind: isSeries ? 'Serie' : 'Película',
    year,
    genre: genreNames.length > 0 ? genreNames.join(' / ') : isSeries ? 'Serie' : 'Cine',
    categories: Array.from(new Set(categories)),
    duration: isSeries ? 'Serie' : 'Duración no disponible',
    ageRating: row.adult ? '+18' : 'Sin clasificación',
    qualityBadge: 'TMDB',
    techTags: [],
    rating: vote,
    cast: [],
    synopsis:
      row.overview?.trim() ||
      'Sin sinopsis disponible en TMDB.',
    posterUrl: row.poster_path ? `${TMDB_POSTER_BASE}${row.poster_path}` : undefined,
    backdropUrl: row.backdrop_path ? `${TMDB_BACKDROP_BASE}${row.backdrop_path}` : undefined,
    streamUrl: '',
    trailerUrl: '',
    gradient: 'linear-gradient(155deg, #071a42 0%, #0b132b 60%, #040b1a 100%)',
    artTheme: isSeries ? 'cyber' : index % 2 === 0 ? 'future' : 'action',
    isFeatured: index < 5,
    isAdult: Boolean(row.adult),
  };
}

function isPrivateIpAddress(ip: string): boolean {
  const cleanIp = ip.replace(/^::ffff:/, '');
  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  const lower = cleanIp.toLowerCase();
  return (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80')
  );
}

async function assertSafePublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('PROTOCOL_NOT_ALLOWED');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '[::1]'
  ) {
    throw new Error('HOST_NOT_ALLOWED');
  }
  if (net.isIP(host) && isPrivateIpAddress(host)) {
    throw new Error('PRIVATE_IP_NOT_ALLOWED');
  }
  const records = await dns.lookup(host, { all: true });
  if (records.some((r) => isPrivateIpAddress(r.address))) {
    throw new Error('RESOLVED_PRIVATE_IP_NOT_ALLOWED');
  }
  return parsed;
}

async function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/app/version', (_req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      version: MILTVPLUS_VERSION,
      buildDate: '2026-12-10',
      releaseType: 'Mejoras y nuevas funciones',
      summary: 'Actualización del centro de versiones: comprobación real de archivos web, instalación PWA con consentimiento explícito y separación clara del canal Android.',
      termsVersion: `MILTVPLUS-UPDATE-${MILTVPLUS_VERSION}`,
      platforms: {
        web: {
          supported: true,
          method: 'Service Worker PWA con descarga en segundo plano y activación confirmada por el usuario.',
        },
        android: {
          apkAvailable: false,
          message: 'Todavía no hay un APK de versión firmado publicado para instalación directa. El APK de depuración de CI no se distribuye como actualización.',
        },
      },
      tmdbConfigured: Boolean(token || apiKey),
      releaseNotes: [
        'Actualizaciones web/PWA ahora esperan la aceptación expresa antes de activar una nueva versión.',
        'Ajustes muestra versión, fecha, tipo de actualización, resumen y lista de cambios publicados.',
        'La comprobación distingue entre versión anunciada y archivos web realmente descargados por el navegador.',
        'Se separa el canal Android: no se ofrece un APK de depuración como instalador de producción.',
        'Se conserva el contenido y la identidad visual de MILTVPLUS mientras se reorganiza el proceso de actualización.',
      ],
    });
  });

  app.get('/api/iptv/playlist', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: 'URL de lista M3U inválida.' });
      return;
    }

    try {
      let currentUrl = await assertSafePublicHttpUrl(rawUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);

      let response: globalThis.Response | null = null;
      for (let hop = 0; hop < 4; hop += 1) {
        response = await fetch(currentUrl.toString(), {
          headers: {
            'User-Agent': 'MILTVPLUS-IPTV/2.4',
            Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, text/plain, */*',
          },
          redirect: 'manual',
          signal: controller.signal,
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) break;
          const nextUrl = new URL(location, currentUrl).toString();
          currentUrl = await assertSafePublicHttpUrl(nextUrl);
          continue;
        }
        break;
      }
      clearTimeout(timer);

      if (!response || !response.ok) {
        res.status(502).json({
          error: `El servidor remoto devolvió HTTP ${response?.status ?? 502}.`,
        });
        return;
      }

      const text = await response.text();
      if (text.length > 5 * 1024 * 1024) {
        res.status(413).json({ error: 'La lista M3U supera el límite permitido (5 MB).' });
        return;
      }

      res.status(200).type('text/plain; charset=utf-8').send(text);
    } catch {
      res.status(400).json({ error: 'No se pudo descargar la lista M3U desde esa URL.' });
    }
  });

  app.get('/api/iptv/health', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: 'URL de señal inválida.' });
      return;
    }

    const allowedHost = (host: string) => {
      const value = host.toLowerCase();
      return value === 'dwamdstream104.akamaized.net' ||
        value === 'd2e1asnsl7br7b.cloudfront.net' ||
        value === 'prepublish.f.qaotic.net' ||
        value === 'stream-gtlc.telecentro.net.ar' ||
        value === 'online.coopmorteros.coop' ||
        value.endsWith('.akamaized.net') ||
        value.endsWith('.cloudfront.net') ||
        value.endsWith('.qaotic.net') ||
        value.endsWith('.telecentro.net.ar') ||
        value.endsWith('.coopmorteros.coop');
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const currentUrl = await assertSafePublicHttpUrl(rawUrl);
      if (currentUrl.protocol !== 'https:' || !allowedHost(currentUrl.hostname)) {
        res.status(403).json({ error: 'La comprobación solo admite las señales públicas destacadas configuradas.' });
        return;
      }

      const origin = `${req.get('x-forwarded-proto') || 'https'}://${req.get('host')}`;
      const fetchResource = async (initialUrl: URL, range = false) => {
        let target = initialUrl;
        for (let hop = 0; hop < 4; hop += 1) {
          target = await assertSafePublicHttpUrl(target.toString());
          if (target.protocol !== 'https:' || !allowedHost(target.hostname)) {
            throw new Error('REDIRECT_HOST_NOT_ALLOWED');
          }
          const response = await fetch(target.toString(), {
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, video/mp2t, */*',
              ...(range ? { Range: 'bytes=0-1023' } : {}),
            },
          });
          if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get('location');
            if (!location) throw new Error('REDIRECT_WITHOUT_LOCATION');
            target = new URL(location, target);
            continue;
          }
          return { response, finalUrl: target };
        }
        throw new Error('TOO_MANY_REDIRECTS');
      };

      const manifestResult = await fetchResource(currentUrl);
      const manifestResponse = manifestResult.response;
      if (!manifestResponse.ok) {
        res.status(200).json({
          playable: false,
          stage: 'manifest',
          httpStatus: manifestResponse.status,
          error: 'El emisor no entregó el manifiesto HLS.',
        });
        return;
      }

      const manifestText = await manifestResponse.text();
      const manifestCors = manifestResponse.headers.get('access-control-allow-origin') || '';
      const corsAllowed = manifestCors === '*' || manifestCors === origin;
      if (!manifestText.trimStart().startsWith('#EXTM3U')) {
        res.status(200).json({
          playable: false,
          stage: 'manifest',
          httpStatus: manifestResponse.status,
          corsAllowed,
          error: 'La dirección respondió, pero no contiene un manifiesto HLS válido.',
        });
        return;
      }

      const manifestLines = manifestText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const firstUri = manifestLines.find((line) => !line.startsWith('#'));
      const isMasterPlaylist = manifestLines.some((line) => line.startsWith('#EXT-X-STREAM-INF'));
      let childCorsAllowed: boolean | null = null;
      let segmentCorsAllowed: boolean | null = null;

      if (firstUri && isMasterPlaylist) {
        const childResult = await fetchResource(new URL(firstUri, manifestResult.finalUrl));
        const childResponse = childResult.response;
        const childCors = childResponse.headers.get('access-control-allow-origin') || '';
        childCorsAllowed = childCors === '*' || childCors === origin;
        if (childResponse.ok) {
          const childText = await childResponse.text();
          if (childText.trimStart().startsWith('#EXTM3U')) {
            const childLines = childText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
            const segmentUri = childLines.find((line) => !line.startsWith('#'));
            if (segmentUri) {
              const segmentResult = await fetchResource(new URL(segmentUri, childResult.finalUrl), true);
              const segmentCors = segmentResult.response.headers.get('access-control-allow-origin') || '';
              segmentCorsAllowed = segmentResult.response.ok && (segmentCors === '*' || segmentCors === origin);
              await segmentResult.response.body?.cancel();
            }
          }
        }
      } else if (firstUri) {
        const segmentResult = await fetchResource(new URL(firstUri, manifestResult.finalUrl), true);
        const segmentCors = segmentResult.response.headers.get('access-control-allow-origin') || '';
        segmentCorsAllowed = segmentResult.response.ok && (segmentCors === '*' || segmentCors === origin);
        await segmentResult.response.body?.cancel();
      }

      const playable = manifestResponse.ok && corsAllowed && childCorsAllowed !== false && segmentCorsAllowed === true;
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(200).json({
        playable,
        stage: 'complete',
        manifestHttpStatus: manifestResponse.status,
        cors: {
          manifest: corsAllowed,
          childPlaylist: childCorsAllowed,
          firstSegment: segmentCorsAllowed,
        },
        error: playable ? null : 'La fuente responde, pero no todas las respuestas permiten acceso CORS desde MILTVPLUS.',
      });
    } catch (error) {
      res.status(200).json({
        playable: false,
        stage: 'request',
        error: error instanceof Error && error.name === 'AbortError'
          ? 'La fuente tardó demasiado en responder.'
          : 'No se pudo comprobar el manifiesto y sus recursos HLS.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  app.get('/api/tmdb/status', (_req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    res.json({ configured: Boolean(token || apiKey) });
  });

  app.get('/api/tmdb/catalog', async (req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    if (!token && !apiKey) {
      res.json({ configured: false, items: [] });
      return;
    }

    const rawCategory = typeof req.query.category === 'string' ? req.query.category : 'Todo';
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';

    try {
      const requestedPage = typeof req.query.page === 'string' ? Number.parseInt(req.query.page, 10) : 1;
      const page = Number.isFinite(requestedPage) ? Math.min(500, Math.max(1, requestedPage)) : 1;
      let endpoint = CATEGORY_TO_TMDB_PATH[rawCategory] || CATEGORY_TO_TMDB_PATH.Todo;
      if (rawSearch.length > 0) {
        endpoint = `/search/multi?language=es-MX&include_adult=false&query=${encodeURIComponent(rawSearch)}`;
      }
      endpoint += endpoint.includes('?') ? `&page=${page}` : `?page=${page}`;

      const data = await fetchTmdbJson<{ results?: TmdbRawResult[]; total_pages?: number }>(endpoint);
      const forcedKind = rawCategory === 'Series' ? 'Serie' : undefined;
      const items = (data.results || [])
        .filter((row) => row.media_type !== 'person' && !row.adult && (row.poster_path || row.backdrop_path))
        .slice(0, 20)
        .map((row, idx) => mapTmdbItem(row, idx, forcedKind));

      res.json({ configured: true, items, hasMore: page < (data.total_pages || 1), page });
    } catch {
      res.status(502).json({
        configured: true,
        items: [],
        error: 'No se pudo consultar el catálogo de TMDB en este momento.',
      });
    }
  });

  app.get('/api/tmdb/details/:mediaType/:id', async (req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    if (!token && !apiKey) {
      res.json({ configured: false });
      return;
    }

    const mediaType = typeof req.params.mediaType === 'string' ? req.params.mediaType : '';
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if ((mediaType !== 'movie' && mediaType !== 'tv') || !/^\d{1,12}$/.test(id)) {
      res.status(400).json({ error: 'Parámetros de TMDB inválidos.' });
      return;
    }

    try {
      interface TmdbDetailPayload {
        runtime?: number;
        episode_run_time?: number[];
        number_of_seasons?: number;
        overview?: string;
        vote_average?: number;
        genres?: { id: number; name: string }[];
        credits?: {
          cast?: { name: string }[];
          crew?: { name: string; job: string }[];
        };
        videos?: {
          results?: { key: string; site: string; type: string; official?: boolean }[];
        };
      }

      const detail = await fetchTmdbJson<TmdbDetailPayload>(
        `/${mediaType}/${id}?language=es-MX&append_to_response=credits,videos`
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
        // Fallback to English videos if Spanish has none
        const enVids = await fetchTmdbJson<{
          results?: { key: string; site: string; type: string }[];
        }>(`/${mediaType}/${id}/videos`);
        const enTrailer = (enVids.results || []).find(
          (v) => v.site === 'YouTube' && v.type === 'Trailer'
        );
        const enAny = (enVids.results || []).find((v) => v.site === 'YouTube');
        youtubeKey = (enTrailer || enAny)?.key || null;
      }

      const castNames = (detail.credits?.cast || []).slice(0, 6).map((c) => c.name);
      const director = (detail.credits?.crew || []).find((c) => c.job === 'Director')?.name;
      const cast = director ? [...castNames, `Dir. ${director}`] : castNames;

      let duration: string | undefined;
      if (mediaType === 'movie' && typeof detail.runtime === 'number' && detail.runtime > 0) {
        const hrs = Math.floor(detail.runtime / 60);
        const mins = detail.runtime % 60;
        duration = hrs > 0 ? `${hrs}h ${mins} min` : `${mins} min`;
      } else if (mediaType === 'tv' && detail.number_of_seasons) {
        duration = `${detail.number_of_seasons} ${
          detail.number_of_seasons === 1 ? 'Temporada' : 'Temporadas'
        }`;
      }

      res.json({
        configured: true,
        cast: cast.length > 0 ? cast : undefined,
        duration,
        synopsis: detail.overview?.trim() || undefined,
        genre:
          detail.genres && detail.genres.length > 0
            ? detail.genres
                .slice(0, 2)
                .map((g) => g.name)
                .join(' / ')
            : undefined,
        rating: typeof detail.vote_average === 'number' ? Number(detail.vote_average.toFixed(1)) : undefined,
        youtubeKey,
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'No se pudo obtener el detalle de TMDB.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Vite 6 still injects /@vite/client with a WebSocket transport even when hmr/ws are false.
    // Replace it with a connected no-op transport so preview iframes never throw WebSocket or "send before connect" errors.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeClientCode = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\([\s\S]*?\n\);\nlet willUnload = false;/,
          `const transport = normalizeModuleRunnerTransport({
  async connect() {},
  async disconnect() {},
  send() {}
});
let willUnload = false;`
        );
        res.status(200).type('application/javascript').send(safeClientCode);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const app = await createApp();
export default app;

// Local development uses the same Express app. Vercel imports the default
// export and owns the serverless request lifecycle.
if (process.env.VERCEL !== '1') {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MILTVPLUS server listening on http://0.0.0.0:${port}`);
  });
}
