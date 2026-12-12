/** Resolve a safe absolute redirect target for Supabase email flows. */
export function resolveAuthRedirectUrl(
  configuredUrl: string | undefined,
  currentOrigin: string,
): string {
  const candidate = configuredUrl?.trim();
  if (!candidate) {
    const fallback = new URL(currentOrigin);
    const hostname = fallback.hostname.toLowerCase();
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
    const isVercelPreview = hostname.endsWith('.vercel.app');
    if (isLoopback || isVercelPreview) {
      throw new Error('AUTH_REDIRECT_DOMAIN_REQUIRED: conectá un dominio público propio y configurá VITE_AUTH_REDIRECT_URL antes de enviar enlaces de confirmación o recuperación.');
    }
    return currentOrigin;
  }

  try {
    const parsed = new URL(candidate);
    const isHttps = parsed.protocol === 'https:';
    const isLoopbackHttp = parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if ((!isHttps && !isLoopbackHttp) || parsed.username || parsed.password) {
      return currentOrigin;
    }
    return parsed.origin;
  } catch {
    return currentOrigin;
  }
}
