export const DEFAULT_NATIVE_API_BASE_URL = 'https://miltvplus-preview.vercel.app';

export interface ApiConfigEnvironment {
  configuredBaseUrl?: string;
  protocol?: string;
  hostname?: string;
  isCapacitorNative?: boolean;
}

function readBrowserEnvironment(): ApiConfigEnvironment {
  if (typeof window === 'undefined') {
    return { configuredBaseUrl: '' };
  }
  const win = window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  return {
    configuredBaseUrl: (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL,
    protocol: window.location?.protocol,
    hostname: window.location?.hostname,
    isCapacitorNative: Boolean(win.Capacitor?.isNativePlatform?.()),
  };
}

export function normalizeApiBaseUrl(rawBaseUrl?: string): string {
  const trimmed = (rawBaseUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLoopbackHttp = parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if ((!isHttps && !isLoopbackHttp) || parsed.username || parsed.password) {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isIsolatedClientRuntime(env: ApiConfigEnvironment = readBrowserEnvironment()): boolean {
  if (env.isCapacitorNative) return true;
  if (env.protocol === 'file:' || env.protocol === 'capacitor:' || env.protocol === 'app:') return true;
  return false;
}

export function getApiBaseUrl(env: ApiConfigEnvironment = readBrowserEnvironment()): string {
  const configured = normalizeApiBaseUrl(env.configuredBaseUrl);
  if (configured) return configured;
  if (env.isCapacitorNative) return DEFAULT_NATIVE_API_BASE_URL;
  return '';
}

export function hasApiBackend(env: ApiConfigEnvironment = readBrowserEnvironment()): boolean {
  if (getApiBaseUrl(env)) return true;
  return !isIsolatedClientRuntime(env);
}

/**
 * Native clients default to the verified public production alias. Push
 * registration still requires an origin reachable without Vercel preview SSO.
 */
const VERIFIED_PUBLIC_VERCEL_API_HOSTS = new Set(['miltvplus-preview.vercel.app']);

export function hasPublicApiBackend(env: ApiConfigEnvironment = readBrowserEnvironment()): boolean {
  const configuredBaseUrl = getApiBaseUrl(env);
  const configuredHost = configuredBaseUrl ? new URL(configuredBaseUrl).hostname.toLowerCase() : '';
  const hostname = (configuredHost || env.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) return false;
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.localhost')
  ) {
    return false;
  }
  // Only the stable production alias is allowed. Branch previews remain blocked
  // because they may require Vercel SSO and cannot reliably receive push events.
  if (
    (hostname === 'vercel.app' || hostname.endsWith('.vercel.app')) &&
    !VERIFIED_PUBLIC_VERCEL_API_HOSTS.has(hostname)
  ) {
    return false;
  }
  // An explicitly configured public HTTPS API is usable from isolated/native
  // runtimes too; only same-origin fallback requires a browser-hosted app.
  return Boolean(configuredBaseUrl) || !isIsolatedClientRuntime(env);
}

export function resolveApiUrl(
  apiPath: string,
  env: ApiConfigEnvironment = readBrowserEnvironment()
): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const baseUrl = getApiBaseUrl(env);
  if (baseUrl) {
    return `${baseUrl}${normalizedPath}`;
  }
  return normalizedPath;
}
