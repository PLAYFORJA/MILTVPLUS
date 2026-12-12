const AUTH_REDIRECT_DOMAIN_REQUIRED =
  'AUTH_REDIRECT_DOMAIN_REQUIRED: conectá un dominio público HTTPS propio y configurá VITE_AUTH_REDIRECT_URL antes de enviar enlaces de confirmación o recuperación.';

function isUnsafeAuthRedirectHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.localhost') ||
    host === 'vercel.app' ||
    host.endsWith('.vercel.app')
  );
}

function resolveSafeCurrentOrigin(currentOrigin: string): string {
  const fallback = new URL(currentOrigin);
  if (fallback.protocol !== 'https:' || isUnsafeAuthRedirectHost(fallback.hostname)) {
    throw new Error(AUTH_REDIRECT_DOMAIN_REQUIRED);
  }
  return fallback.origin;
}

/** Resolve a public HTTPS redirect target for Supabase email flows. */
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
