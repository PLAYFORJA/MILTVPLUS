import express from 'express';
import { BUILD_DATE } from './src/generated/buildInfo.js';
import { createClient } from '@supabase/supabase-js';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertSafePublicHttpUrl,
  createRateLimiter,
  MAX_PLAYLIST_BYTES,
  PayloadTooLargeError,
  RequestTimeoutError,
  resolveRequestOrigin,
  safePublicHttpRequest,
} from './src/server/security.ts';
import { classifyStreamUrl } from './src/utils/streamClassification.ts';
import { getPushDeliveryFailure } from './src/utils/pushDeliveryResult.ts';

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
const GENERATED_BUILD_DATE: string = String(BUILD_DATE);
const MILTVPLUS_BUILD_DATE = process.env.MILTVPLUS_BUILD_DATE?.trim()
  || (GENERATED_BUILD_DATE !== 'development'
    ? GENERATED_BUILD_DATE
    : new Date().toISOString().slice(0, 10));

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';
const TMDB_STILL_BASE = 'https://image.tmdb.org/t/p/w780';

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
  origin_country?: string[];
}

function getTmdbAuth(): { token?: string; apiKey?: string } {
  const token = process.env.TMDB_API_READ_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();
  return { token, apiKey };
}

export function isSecureSupabaseEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || (
      parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function getCinePlaybackProviderConfig(): { baseUrl?: string; token?: string } {
  const baseUrl = process.env.CINE_PLAYBACK_PROVIDER_URL?.trim().replace(/\/+$/, '');
  const token = process.env.CINE_PLAYBACK_PROVIDER_TOKEN?.trim();
  return { baseUrl: baseUrl || undefined, token: token || undefined };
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

  const response = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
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
    originCountryCode: row.origin_country?.[0],
    originCountry: row.origin_country?.[0]
      ? new Intl.DisplayNames(['es'], { type: 'region' }).of(row.origin_country[0]) || row.origin_country[0]
      : undefined,
    isFeatured: index < 5,
    isAdult: Boolean(row.adult),
  };
}

function isSecurityPolicyError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return [
    'PROTOCOL_NOT_ALLOWED',
    'CREDENTIALS_NOT_ALLOWED',
    'HOST_NOT_ALLOWED',
    'PRIVATE_IP_NOT_ALLOWED',
    'RESOLVED_PRIVATE_IP_NOT_ALLOWED',
    'REDIRECT_HOST_NOT_ALLOWED',
  ].includes(error.message);
}

const ALLOWED_FEATURED_HOSTS = [
  'dwamdstream104.akamaized.net',
  'd2e1asnsl7br7b.cloudfront.net',
  'prepublish.f.qaotic.net',
  'stream-gtlc.telecentro.net.ar',
  'online.coopmorteros.coop',
];

export function isAllowedHealthHost(host: string): boolean {
  const rawValue = host.trim().toLowerCase();
  const value = rawValue.endsWith('.') ? rawValue.slice(0, -1) : rawValue;
  return ALLOWED_FEATURED_HOSTS.includes(value) || [
    '.akamaized.net',
    '.cloudfront.net',
    '.qaotic.net',
    '.telecentro.net.ar',
    '.coopmorteros.coop',
  ].some((suffix) => value.endsWith(suffix));
}

export interface CreateAppOptions {
  enableVite?: boolean;
  disableRateLimit?: boolean;
}

export async function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const configuredCorsOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  app.use('/api', (req: Request, res: Response, next: express.NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const isTrustedLocalOrigin =
        origin === 'capacitor://localhost' ||
        origin === 'ionic://localhost' ||
        origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:');
      const isAllowedConfigured =
        configuredCorsOrigins.includes('*') || configuredCorsOrigins.includes(origin);

      if (isTrustedLocalOrigin || isAllowedConfigured) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Vary', 'Origin');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const iptvLimiter = options.disableRateLimit
    ? (_req: Request, _res: Response, next: express.NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 60, keyPrefix: 'iptv' });

  const tmdbLimiter = options.disableRateLimit
    ? (_req: Request, _res: Response, next: express.NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 90, keyPrefix: 'tmdb' });

  const pushTestLimiter = options.disableRateLimit
    ? (_req: Request, _res: Response, next: express.NextFunction) => next()
    : createRateLimiter({ windowMs: 60_000, maxRequests: 3, keyPrefix: 'push-test' });

  // This endpoint can only send a fixed test message to the authenticated caller.
  // The service-role key remains server-side and is never exposed to the browser.
  app.post('/api/notifications/push-test', pushTestLimiter, async (req: Request, res: Response) => {
    const authorization = req.headers.authorization || '';
    const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
    if (!bearer) {
      res.status(401).json({ error: 'Iniciá sesión para enviar una notificación de prueba.' });
      return;
    }

    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (!supabaseUrl || !anonKey) {
      res.status(503).json({ error: 'El backend no tiene configurada la conexión de autenticación de Supabase.' });
      return;
    }

    let authClient: ReturnType<typeof createClient>;
    try {
      authClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    } catch {
      res.status(503).json({ error: 'La configuración de Supabase del backend no es válida.' });
      return;
    }

    try {
      const { data: userData, error: userError } = await authClient.auth.getUser(bearer);
      if (userError || !userData.user) {
        res.status(401).json({ error: 'La sesión no es válida o venció. Volvé a iniciar sesión.' });
        return;
      }

      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
      if (!serviceRoleKey) {
        res.status(503).json({ error: 'El backend todavía no tiene configurada la credencial privada para enviar notificaciones.' });
        return;
      }

      if (!isSecureSupabaseEndpoint(supabaseUrl)) {
        res.status(503).json({ error: 'La URL del proyecto Supabase debe usar HTTPS.' });
        return;
      }

      const pushResponse = await fetch(`${supabaseUrl}/functions/v1/send-push`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: userData.user.id,
          category: 'accountActivity',
          title: 'MILTVPLUS · Notificación de prueba',
          body: 'La recepción de notificaciones push está funcionando en este dispositivo.',
          url: '/',
          tag: 'miltvplus-push-test',
          test: true,
        }),
        signal: AbortSignal.timeout(12_000),
      });

      const pushResult = await pushResponse.json().catch(() => ({})) as {
        sent?: number;
        expired?: number;
        failed?: number;
        error?: string;
      };
      if (!pushResponse.ok) {
        res.status(pushResponse.status === 503 ? 503 : 502).json({
          error: pushResult.error || 'El servicio de notificaciones no pudo procesar el envío.',
        });
        return;
      }
      const deliveryFailure = getPushDeliveryFailure(pushResult);
      if (deliveryFailure) {
        res.status(deliveryFailure.status).json({
          error: deliveryFailure.message,
          sent: pushResult.sent || 0,
          expired: pushResult.expired || 0,
          failed: pushResult.failed || 0,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(200).json({
        sent: pushResult.sent,
        expired: pushResult.expired || 0,
        failed: pushResult.failed || 0,
      });
    } catch {
      res.status(502).json({ error: 'No se pudo contactar al servicio de notificaciones. Intentá nuevamente.' });
    }
  });

  app.get('/api/app/version', (_req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    const { baseUrl: playbackProviderUrl } = getCinePlaybackProviderConfig();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      version: MILTVPLUS_VERSION,
      buildDate: MILTVPLUS_BUILD_DATE,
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
      cinePlaybackConfigured: Boolean(playbackProviderUrl),
      releaseNotes: [
        'Actualizaciones web/PWA ahora esperan la aceptación expresa antes de activar una nueva versión.',
        'Ajustes muestra versión, fecha, tipo de actualización, resumen y lista de cambios publicados.',
        'La comprobación distingue entre versión anunciada y archivos web realmente descargados por el navegador.',
        'Se separa el canal Android: no se ofrece un APK de depuración como instalador de producción.',
        'Se conserva el contenido y la identidad visual de MILTVPLUS mientras se reorganiza el proceso de actualización.',
      ],
    });
  });

  app.get('/api/iptv/playlist', iptvLimiter, async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: 'URL de lista M3U inválida.' });
      return;
    }

    try {
      const response = await safePublicHttpRequest(rawUrl, {
        requireHttps: true,
        maxBytes: MAX_PLAYLIST_BYTES,
        maxRedirects: 4,
        timeoutMs: 10_000,
        headers: {
          'User-Agent': 'MILTVPLUS-IPTV/2.6',
          Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, text/plain, */*',
        },
      });

      if (response.status === 404) {
        res.status(404).json({
          error: 'La lista solicitada no está disponible o no contiene canales.',
        });
        return;
      }

      if (response.status < 200 || response.status >= 300) {
        res.status(502).json({
          error: `El servidor remoto devolvió HTTP ${response.status}.`,
        });
        return;
      }

      const text = response.body.toString('utf8');
      res.status(200).type('text/plain; charset=utf-8').send(text);
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        res.status(413).json({ error: 'La lista M3U supera el límite permitido (5 MB).' });
        return;
      }
      if (error instanceof RequestTimeoutError) {
        res.status(504).json({ error: 'La fuente remota tardó demasiado en responder.' });
        return;
      }
      if (isSecurityPolicyError(error)) {
        res.status(403).json({ error: 'La URL solicitada no está permitida por la política de seguridad.' });
        return;
      }
      if (error instanceof TypeError) {
        res.status(400).json({ error: 'URL de lista M3U inválida.' });
        return;
      }
      res.status(502).json({ error: 'No se pudo descargar la lista M3U desde esa URL.' });
    }
  });

  app.get('/api/iptv/health', iptvLimiter, async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: 'URL de señal inválida.' });
      return;
    }

    const origin = resolveRequestOrigin(req);

    try {
      const target = await assertSafePublicHttpUrl(rawUrl, { requireHttps: true });
      if (!isAllowedHealthHost(target.url.hostname)) {
        res.status(403).json({ error: 'La comprobación solo admite las señales públicas destacadas configuradas.' });
        return;
      }

      const validateAllowedHttpsRedirect = (candidate: URL) => {
        if (candidate.protocol !== 'https:' || !isAllowedHealthHost(candidate.hostname)) {
          throw new Error('REDIRECT_HOST_NOT_ALLOWED');
        }
      };

      const manifestResult = await safePublicHttpRequest(target.url.toString(), {
        requireHttps: true,
        timeoutMs: 9000,
        maxBytes: MAX_PLAYLIST_BYTES,
        validateTargetUrl: validateAllowedHttpsRedirect,
        headers: {
          Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, video/mp2t, */*',
        },
      });

      if (manifestResult.status < 200 || manifestResult.status >= 300) {
        res.status(200).json({
          playable: false,
          stage: 'manifest',
          httpStatus: manifestResult.status,
          error: 'El emisor no entregó el manifiesto HLS.',
        });
        return;
      }

      const manifestText = manifestResult.body.toString('utf8');
      const manifestCors = manifestResult.headers['access-control-allow-origin'] || '';
      const corsAllowed = manifestCors === '*' || (Boolean(origin) && manifestCors === origin);
      if (!manifestText.trimStart().startsWith('#EXTM3U')) {
        res.status(200).json({
          playable: false,
          stage: 'manifest',
          httpStatus: manifestResult.status,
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
        const childResult = await safePublicHttpRequest(new URL(firstUri, manifestResult.finalUrl).toString(), {
          requireHttps: true,
          timeoutMs: 9000,
          maxBytes: MAX_PLAYLIST_BYTES,
          validateTargetUrl: validateAllowedHttpsRedirect,
          headers: {
            Accept: 'application/vnd.apple.mpegurl, audio/mpegurl, */*',
          },
        });
        const childCors = childResult.headers['access-control-allow-origin'] || '';
        childCorsAllowed = childCors === '*' || (Boolean(origin) && childCors === origin);
        if (childResult.status >= 200 && childResult.status < 300) {
          const childText = childResult.body.toString('utf8');
          if (childText.trimStart().startsWith('#EXTM3U')) {
            const childLines = childText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
            const segmentUri = childLines.find((line) => !line.startsWith('#'));
            if (segmentUri) {
              const segmentResult = await safePublicHttpRequest(new URL(segmentUri, childResult.finalUrl).toString(), {
                requireHttps: true,
                timeoutMs: 9000,
                maxBytes: 256 * 1024,
                validateTargetUrl: validateAllowedHttpsRedirect,
                headers: {
                  Range: 'bytes=0-1023',
                },
              });
              const segmentCors = segmentResult.headers['access-control-allow-origin'] || '';
              segmentCorsAllowed = segmentResult.status >= 200 && segmentResult.status < 300
                && (segmentCors === '*' || (Boolean(origin) && segmentCors === origin));
            }
          }
        }
      } else if (firstUri) {
        const segmentResult = await safePublicHttpRequest(new URL(firstUri, manifestResult.finalUrl).toString(), {
          requireHttps: true,
          timeoutMs: 9000,
          maxBytes: 256 * 1024,
          validateTargetUrl: validateAllowedHttpsRedirect,
          headers: {
            Range: 'bytes=0-1023',
          },
        });
        const segmentCors = segmentResult.headers['access-control-allow-origin'] || '';
        segmentCorsAllowed = segmentResult.status >= 200 && segmentResult.status < 300
          && (segmentCors === '*' || (Boolean(origin) && segmentCors === origin));
      }

      const playable = manifestResult.status >= 200 && manifestResult.status < 300
        && corsAllowed
        && childCorsAllowed !== false
        && segmentCorsAllowed === true;
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(200).json({
        playable,
        stage: 'complete',
        manifestHttpStatus: manifestResult.status,
        cors: {
          manifest: corsAllowed,
          childPlaylist: childCorsAllowed,
          firstSegment: segmentCorsAllowed,
        },
        error: playable ? null : 'La fuente responde, pero no todas las respuestas permiten acceso CORS desde MILTVPLUS.',
      });
    } catch (error) {
      if (isSecurityPolicyError(error)) {
        res.status(403).json({
          playable: false,
          stage: 'policy',
          error: 'La URL solicitada no cumple la política de seguridad o dominio permitido.',
        });
        return;
      }
      if (error instanceof TypeError) {
        res.status(400).json({ error: 'URL de señal inválida.' });
        return;
      }
      res.status(200).json({
        playable: false,
        stage: error instanceof RequestTimeoutError ? 'timeout' : 'request',
        error: error instanceof RequestTimeoutError
          ? 'La fuente tardó demasiado en responder.'
          : 'No se pudo comprobar el manifiesto y sus recursos HLS.',
      });
    }
  });

  app.get('/api/tmdb/status', (_req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    res.json({ configured: Boolean(token || apiKey) });
  });

  app.get('/api/tmdb/catalog', tmdbLimiter, async (req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    if (!token && !apiKey) {
      res.json({ configured: false, items: [] });
      return;
    }

    const rawCategory = typeof req.query.category === 'string' ? req.query.category : 'Todo';
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';
    const requestedCountry = typeof req.query.country === 'string' ? req.query.country.toUpperCase() : '';
    const countryCode = /^[A-Z]{2}$/.test(requestedCountry) ? requestedCountry : undefined;

    try {
      const requestedPage = typeof req.query.page === 'string' ? Number.parseInt(req.query.page, 10) : 1;
      const page = Number.isFinite(requestedPage) ? Math.min(500, Math.max(1, requestedPage)) : 1;
      const isSeries = rawCategory.startsWith('Series');
      const language = countryCode === 'AR' ? 'es-AR' : countryCode === 'ES' ? 'es-ES' : 'es-MX';
      let endpoint = CATEGORY_TO_TMDB_PATH[rawCategory] || CATEGORY_TO_TMDB_PATH.Todo;
      if (countryCode && !rawSearch) {
        const genreMatch = endpoint.match(/[?&]with_genres=(\d+)/);
        const sortBy = rawCategory.includes('valoradas') ? 'vote_average.desc' : 'popularity.desc';
        const params = new URLSearchParams({
          language,
          sort_by: sortBy,
          with_origin_country: countryCode,
          include_adult: 'false',
          page: String(page),
        });
        if (genreMatch) params.set('with_genres', genreMatch[1]);
        if (rawCategory === 'Próximamente') params.set('primary_release_date.gte', new Date().toISOString().slice(0, 10));
        endpoint = `/discover/${isSeries ? 'tv' : 'movie'}?${params.toString()}`;
      } else if (rawSearch.length > 0) {
        endpoint = `/search/multi?language=${language}&include_adult=false&query=${encodeURIComponent(rawSearch)}`;
        endpoint += endpoint.includes('?') ? `&page=${page}` : `?page=${page}`;
      } else {
        endpoint += endpoint.includes('?') ? `&page=${page}` : `?page=${page}`;
      }

      let data: { results?: TmdbRawResult[]; total_pages?: number };
      if (countryCode && !rawSearch && rawCategory === 'Todo') {
        const discoverParams = new URLSearchParams({
          language,
          sort_by: 'popularity.desc',
          with_origin_country: countryCode,
          include_adult: 'false',
          page: String(page),
        });
        const [movies, series] = await Promise.all([
          fetchTmdbJson<{ results?: TmdbRawResult[]; total_pages?: number }>(`/discover/movie?${discoverParams.toString()}`),
          fetchTmdbJson<{ results?: TmdbRawResult[]; total_pages?: number }>(`/discover/tv?${discoverParams.toString()}`),
        ]);
        data = {
          results: [
            ...(movies.results || []),
            ...(series.results || []).map((row) => ({ ...row, media_type: 'tv' })),
          ],
          total_pages: Math.max(movies.total_pages || 1, series.total_pages || 1),
        };
      } else {
        data = await fetchTmdbJson<{ results?: TmdbRawResult[]; total_pages?: number }>(endpoint);
      }
      const forcedKind = isSeries ? 'Serie' : undefined;
      const items = (data.results || [])
        .filter((row) => row.media_type !== 'person' && !row.adult && (row.poster_path || row.backdrop_path))
        .map((row, idx) => mapTmdbItem(row, idx, forcedKind))
        .filter((item) => !countryCode || item.originCountryCode === countryCode)
        .slice(0, 20);

      res.json({ configured: true, items, hasMore: page < (data.total_pages || 1), page });
    } catch {
      res.status(502).json({
        configured: true,
        items: [],
        error: 'No se pudo consultar el catálogo de TMDB en este momento.',
      });
    }
  });

  app.get('/api/tmdb/details/:mediaType/:id', tmdbLimiter, async (req: Request, res: Response) => {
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
        seasons?: {
          id?: number;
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

      const seasons = mediaType === 'tv' && Array.isArray(detail.seasons)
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
        numberOfSeasons: detail.number_of_seasons,
        seasons,
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'No se pudo obtener el detalle de TMDB.',
      });
    }
  });

  app.get('/api/tmdb/tv/:id/season/:seasonNumber', tmdbLimiter, async (req: Request, res: Response) => {
    const { token, apiKey } = getTmdbAuth();
    if (!token && !apiKey) {
      res.json({ configured: false, episodes: [] });
      return;
    }

    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const seasonNumber = typeof req.params.seasonNumber === 'string' ? req.params.seasonNumber : '';
    if (!/^\d{1,12}$/.test(id) || !/^\d{1,4}$/.test(seasonNumber)) {
      res.status(400).json({ error: 'Parámetros de temporada inválidos.' });
      return;
    }

    try {
      interface TmdbSeasonPayload {
        season_number?: number;
        name?: string;
        overview?: string;
        episodes?: {
          id: number;
          episode_number: number;
          name?: string;
          overview?: string;
          runtime?: number | null;
          air_date?: string | null;
          still_path?: string | null;
        }[];
      }

      const season = await fetchTmdbJson<TmdbSeasonPayload>(
        `/tv/${id}/season/${seasonNumber}?language=es-MX`
      );
      const episodes = (season.episodes || []).map((ep) => ({
        id: ep.id,
        episodeNumber: ep.episode_number,
        name: ep.name?.trim() || `Episodio ${ep.episode_number}`,
        overview: ep.overview?.trim() || 'Sin sinopsis disponible para este episodio.',
        runtime: typeof ep.runtime === 'number' && ep.runtime > 0 ? ep.runtime : undefined,
        airDate: ep.air_date || undefined,
        stillUrl: ep.still_path ? `${TMDB_STILL_BASE}${ep.still_path}` : undefined,
      }));

      res.json({
        configured: true,
        seasonNumber: season.season_number ?? Number(seasonNumber),
        name: season.name || `Temporada ${seasonNumber}`,
        overview: season.overview?.trim() || undefined,
        episodes,
      });
    } catch {
      res.status(502).json({
        configured: true,
        episodes: [],
        error: 'No se pudo consultar la lista de episodios en TMDB.',
      });
    }
  });

  app.get('/api/cine/playback/:mediaType/:id', tmdbLimiter, async (req: Request, res: Response) => {
    const mediaType = typeof req.params.mediaType === 'string' ? req.params.mediaType : '';
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if ((mediaType !== 'movie' && mediaType !== 'tv') || !/^\d{1,12}$/.test(id)) {
      res.status(400).json({ available: false, reason: 'Identificador de catálogo inválido.' });
      return;
    }

    const { baseUrl, token } = getCinePlaybackProviderConfig();
    if (!baseUrl) {
      res.status(200).json({
        available: false,
        configured: false,
        reason: 'Modo Cine funciona como catálogo informativo TMDB porque no hay un proveedor de reproducción autorizado configurado en el servidor.',
      });
      return;
    }

    const season = typeof req.query.season === 'string' && /^\d{1,4}$/.test(req.query.season)
      ? req.query.season
      : undefined;
    const episode = typeof req.query.episode === 'string' && /^\d{1,4}$/.test(req.query.episode)
      ? req.query.episode
      : undefined;

    try {
      const providerUrl = new URL(`${baseUrl}/${mediaType}/${id}`);
      if (season) providerUrl.searchParams.set('season', season);
      if (episode) providerUrl.searchParams.set('episode', episode);

      const response = await safePublicHttpRequest(providerUrl.toString(), {
        requireHttps: true,
        timeoutMs: 8000,
        maxBytes: 256 * 1024,
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (response.status < 200 || response.status >= 300) {
        res.status(200).json({
          available: false,
          configured: true,
          reason: `El proveedor autorizado respondió HTTP ${response.status}.`,
        });
        return;
      }

      const payload = JSON.parse(response.body.toString('utf8')) as {
        streamUrl?: string;
        licenseNote?: string;
        reason?: string;
      };
      const streamUrl = typeof payload.streamUrl === 'string' ? payload.streamUrl.trim() : '';
      const classification = classifyStreamUrl(streamUrl, { requireHttps: true });
      if (!streamUrl || !classification.playable) {
        res.status(200).json({
          available: false,
          configured: true,
          reason: payload.reason || 'El proveedor autorizado no devolvió un flujo HTTPS compatible para este título.',
        });
        return;
      }

      res.status(200).json({
        available: true,
        configured: true,
        streamUrl,
        format: classification.kind,
        licenseNote: payload.licenseNote || undefined,
      });
    } catch {
      res.status(200).json({
        available: false,
        configured: true,
        reason: 'No se pudo consultar el proveedor de reproducción autorizado.',
      });
    }
  });

  const shouldEnableVite = options.enableVite ?? (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1');
  if (shouldEnableVite) {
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

const app = process.env.MILTVPLUS_NO_AUTO_LISTEN === '1'
  ? undefined
  : await createApp();
export default app;

// Local development uses the same Express app. Vercel imports the default
// export and owns the serverless request lifecycle.
if (app && process.env.VERCEL !== '1' && process.env.MILTVPLUS_NO_AUTO_LISTEN !== '1') {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MILTVPLUS server listening on http://0.0.0.0:${port}`);
  });
}
