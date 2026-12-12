export interface RadioStation {
  stationuuid: string;
  name: string;
  url: string;
  favicon?: string;
  country?: string;
  countrycode?: string;
  language?: string;
  tags: string[];
  codec?: string;
  bitrate?: number;
  homepage?: string;
}

interface RadioBrowserStationPayload {
  stationuuid?: unknown;
  name?: unknown;
  url_resolved?: unknown;
  favicon?: unknown;
  country?: unknown;
  countrycode?: unknown;
  language?: unknown;
  tags?: unknown;
  codec?: unknown;
  bitrate?: unknown;
  homepage?: unknown;
}

const RADIO_BROWSER_SERVERS = [
  'https://de1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
];

const AUDIO_CODECS = new Set(['MP3', 'AAC', 'AAC+', 'OGG', 'OPUS', 'FLAC', 'WMA']);
const DEFAULT_RADIO_REQUEST_TIMEOUT_MS = 8_000;

function createRequestSignal(parentSignal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(parentSignal?.reason);

  if (parentSignal?.aborted) {
    controller.abort(parentSignal.reason);
  } else {
    parentSignal?.addEventListener('abort', abortFromParent, { once: true });
  }

  const timeout = setTimeout(() => {
    controller.abort(new Error(`Radio Browser request timed out after ${timeoutMs}ms.`));
  }, timeoutMs);

  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timeout);
      parentSignal?.removeEventListener('abort', abortFromParent);
    },
  };
}

export function normalizeRadioStation(payload: RadioBrowserStationPayload): RadioStation | null {
  const stationuuid = typeof payload.stationuuid === 'string' ? payload.stationuuid.trim() : '';
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const rawUrl = typeof payload.url_resolved === 'string' ? payload.url_resolved.trim() : '';
  if (!stationuuid || !name || !rawUrl) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'https:') return null;

  const codec = typeof payload.codec === 'string' ? payload.codec.trim().toUpperCase() : '';
  if (codec && !AUDIO_CODECS.has(codec)) return null;

  const tags = typeof payload.tags === 'string'
    ? payload.tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8)
    : [];
  const bitrate = typeof payload.bitrate === 'number' && Number.isFinite(payload.bitrate) && payload.bitrate > 0
    ? payload.bitrate
    : undefined;

  return {
    stationuuid,
    name,
    url: parsedUrl.toString(),
    favicon: typeof payload.favicon === 'string' && payload.favicon.startsWith('https://') ? payload.favicon : undefined,
    country: typeof payload.country === 'string' ? payload.country.trim() : undefined,
    countrycode: typeof payload.countrycode === 'string' ? payload.countrycode.trim().toUpperCase() : undefined,
    language: typeof payload.language === 'string' ? payload.language.trim() : undefined,
    tags,
    codec: codec || undefined,
    bitrate,
    homepage: typeof payload.homepage === 'string' && payload.homepage.startsWith('https://') ? payload.homepage : undefined,
  };
}

export async function fetchRadioStations(options: {
  search?: string;
  tag?: string;
  signal?: AbortSignal;
  limit?: number;
  timeoutMs?: number;
} = {}): Promise<RadioStation[]> {
  const params = new URLSearchParams({
    limit: String(Math.min(Math.max(options.limit ?? 48, 1), 100)),
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    is_https: 'true',
  });
  const search = options.search?.trim();
  if (search) params.set('name', search.slice(0, 80));
  const tag = options.tag?.trim();
  if (tag && tag !== 'Todas') params.set('tag', tag.toLowerCase());

  const requestedTimeout = options.timeoutMs;
  const timeoutMs = typeof requestedTimeout === 'number' && Number.isFinite(requestedTimeout)
    ? Math.min(Math.max(Math.floor(requestedTimeout), 1), 30_000)
    : DEFAULT_RADIO_REQUEST_TIMEOUT_MS;

  let lastError: unknown;
  for (const server of RADIO_BROWSER_SERVERS) {
    if (options.signal?.aborted) {
      throw options.signal.reason instanceof Error
        ? options.signal.reason
        : new DOMException('La búsqueda de radios fue cancelada.', 'AbortError');
    }

    const request = createRequestSignal(options.signal, timeoutMs);
    try {
      const response = await fetch(`${server}/json/stations/search?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: request.signal,
      });
      if (!response.ok) throw new Error(`Radio Browser respondió ${response.status}.`);
      const payload = (await response.json()) as RadioBrowserStationPayload[];
      if (!Array.isArray(payload)) throw new Error('La respuesta de Radio Browser no tiene un formato válido.');
      const unique = new Map<string, RadioStation>();
      for (const item of payload) {
        const station = normalizeRadioStation(item);
        if (station && !unique.has(station.stationuuid)) unique.set(station.stationuuid, station);
      }
      return [...unique.values()];
    } catch (error) {
      if (options.signal?.aborted) throw error;
      lastError = error;
    } finally {
      request.dispose();
    }
  }
  throw lastError instanceof Error ? lastError : new Error('No se pudo conectar con el directorio de radios.');
}
