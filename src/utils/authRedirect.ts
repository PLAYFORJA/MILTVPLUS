/** Resolve a safe absolute redirect target for Supabase email flows. */
export function resolveAuthRedirectUrl(
  configuredUrl: string | undefined,
  currentOrigin: string,
): string {
  const candidate = configuredUrl?.trim();
  if (!candidate) return currentOrigin;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return currentOrigin;
    }
    if (parsed.username || parsed.password) return currentOrigin;
    return parsed.origin;
  } catch {
    return currentOrigin;
  }
}
