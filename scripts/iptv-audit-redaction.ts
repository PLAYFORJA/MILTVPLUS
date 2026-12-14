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


export function sanitizeAuditLabel(value: string): string {
  const normalized = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return redactUrlsInText(normalized).slice(0, 120) || 'Canal sin nombre';
}
