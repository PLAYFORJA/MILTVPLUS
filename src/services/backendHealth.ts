import { resolveApiUrl } from '../utils/apiConfig';

export interface BackendHealthSnapshot {
  available: boolean;
  version?: string;
  tmdbConfigured?: boolean;
  cinePlaybackConfigured?: boolean;
  detail: string;
}

interface BackendVersionPayload {
  version?: unknown;
  tmdbConfigured?: unknown;
  cinePlaybackConfigured?: unknown;
}

const DEFAULT_TIMEOUT_MS = 5_000;
const MAX_TIMEOUT_MS = 30_000;

/**
 * Checks the actual MILTVPLUS API instead of trusting navigator.onLine.
 * A failed probe never blocks startup: callers can continue in local mode.
 */
export async function checkBackendHealth(options: {
  fetcher?: typeof fetch;
  timeoutMs?: number;
} = {}): Promise<BackendHealthSnapshot> {
  const fetcher = options.fetcher ?? globalThis.fetch;
  if (typeof fetcher !== 'function') {
    return {
      available: false,
      detail: 'Este entorno no ofrece solicitudes HTTP; MILTVPLUS continuará en modo local.',
    };
  }

  const requestedTimeout = options.timeoutMs;
  const timeoutMs = typeof requestedTimeout === 'number' && Number.isFinite(requestedTimeout)
    ? Math.min(Math.max(Math.floor(requestedTimeout), 1), MAX_TIMEOUT_MS)
    : DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(resolveApiUrl('/api/app/version'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        available: false,
        detail: `La API de MILTVPLUS respondió HTTP ${response.status}; se continuará en modo local.`,
      };
    }

    const payload = await response.json() as BackendVersionPayload;
    const version = typeof payload?.version === 'string' ? payload.version.trim() : '';
    if (!version) {
      return {
        available: false,
        detail: 'La API respondió, pero no devolvió una versión válida; se continuará en modo local.',
      };
    }

    const tmdbConfigured = typeof payload.tmdbConfigured === 'boolean'
      ? payload.tmdbConfigured
      : undefined;
    const cinePlaybackConfigured = typeof payload.cinePlaybackConfigured === 'boolean'
      ? payload.cinePlaybackConfigured
      : undefined;
    const details = [`API disponible · versión ${version}`];
    if (tmdbConfigured !== undefined) {
      details.push(tmdbConfigured ? 'TMDB configurado' : 'TMDB sin configurar');
    }
    if (cinePlaybackConfigured !== undefined) {
      details.push(cinePlaybackConfigured ? 'Proveedor Cine configurado' : 'Proveedor Cine no configurado');
    }

    return {
      available: true,
      version,
      tmdbConfigured,
      cinePlaybackConfigured,
      detail: `${details.join(' · ')}.`,
    };
  } catch {
    return {
      available: false,
      detail: controller.signal.aborted
        ? `La API no respondió dentro de ${timeoutMs} ms; se continuará en modo local.`
        : 'No se pudo conectar con la API de MILTVPLUS; se continuará en modo local.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
