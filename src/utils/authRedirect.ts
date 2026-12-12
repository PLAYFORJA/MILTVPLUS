/** Resolve a safe absolute redirect target for Supabase email flows. */
export function resolveAuthRedirectUrl(
  configuredUrl: string | undefined,
  currentOrigin: string,
): string {
  const candidate = configuredUrl?.trim();
  if (!candidate) return currentOrigin;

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
