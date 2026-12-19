import { createHash } from 'node:crypto';

/** Stable opaque identity for repeat audits; excludes credentials, query tokens and fragments. */
export function fingerprintAuditUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:') return null;
    return createHash('sha256').update(url.origin + url.pathname).digest('hex');
  } catch {
    return null;
  }
}

export function redactAuditUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    // Keep only the origin. Paths, query strings, fragments and user-info can
    // contain provider credentials or short-lived playback tokens.
    return url.origin + '/[redacted]';
  } catch {
    return '[invalid URL]';
  }
}

export function redactUrlsInText(value: string): string {
  return value.replace(/https?:\/\/[^\s"'<>]+/gi, (rawUrl) => {
    const trailing = rawUrl.match(/[),.;:]+$/)?.[0] || '';
    const candidate = trailing ? rawUrl.slice(0, -trailing.length) : rawUrl;
    return redactAuditUrl(candidate) + trailing;
  });
}

/** Sanitize untrusted playlist metadata before writing it to a CI artifact or log. */
export function sanitizeAuditLabel(value: unknown, fallback: string | null = null): string | null {
  if (typeof value !== 'string') return fallback;
  const normalized = Array.from(value, (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f)
      ? ' '
      : character;
  }).join('').replace(/\s+/g, ' ').trim();
  const safe = redactUrlsInText(normalized).slice(0, 120).trim();
  return safe || fallback;
}
