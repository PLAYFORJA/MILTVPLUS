const VERIFIED_PUBLIC_VERCEL_HOST = 'miltvplus-preview.vercel.app';

const AUTH_REDIRECT_DOMAIN_REQUIRED =
  'AUTH_REDIRECT_DOMAIN_REQUIRED: configurá un origen público HTTPS permitido y VITE_AUTH_REDIRECT_URL antes de enviar enlaces de confirmación o recuperación.';

function isUnsafeAuthRedirectHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const isIpAddress = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(':');
  return (
    isIpAddress ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'vercel.app' ||
    (host.endsWith('.vercel.app') && host !== VERIFIED_PUBLIC_VERCEL_HOST)
  );
}

function resolveSafeCurrentOrigin(currentOrigin: string): string {
  const fallback = new URL(currentOrigin);
  if (fallback.protocol !== 'https:' || isUnsafeAuthRedirectHost(fallback.hostname)) {
    throw new Error(AUTH_REDIRECT_DOMAIN_REQUIRED);
  }
  return fallback.origin;
}

/** Resolve a public HTTPS redirect target. Only the exact Vercel production alias is trusted; branch previews remain blocked. */
export function resolveAuthRedirectUrl(
  configuredUrl: string | undefined,
  currentOrigin: string,
): string {
  const candidate = configuredUrl?.trim();
  if (!candidate) return resolveSafeCurrentOrigin(currentOrigin);

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return resolveSafeCurrentOrigin(currentOrigin);
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    isUnsafeAuthRedirectHost(parsed.hostname)
  ) {
    throw new Error(AUTH_REDIRECT_DOMAIN_REQUIRED);
  }
  return parsed.origin;
}
