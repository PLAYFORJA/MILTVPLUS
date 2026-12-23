export type IptvHealthStatus = 'passed' | 'failed' | 'inconclusive' | 'empty';

/** Only HTTP success responses that can carry a representation count as probe evidence. */
export function isIptvResponseWithContent(status: number): boolean {
  return status >= 200 && status < 300 && status !== 204 && status !== 205;
}

/** Detect common HTML/JSON error pages returned with a misleading HTTP 200 for HLS segments. */
export function isLikelyNonMediaSegmentResponse(contentType: string, bodyPrefix: string): boolean {
  const normalizedType = contentType.split(';', 1)[0].trim().toLowerCase();
  if (
    normalizedType === 'text/html' ||
    normalizedType === 'application/json' ||
    normalizedType.endsWith('+json') ||
    normalizedType === 'application/xml' ||
    normalizedType === 'text/xml' ||
    normalizedType.endsWith('+xml')
  ) return true;

  const prefix = bodyPrefix.replace(/^\uFEFF/, '').trimStart().slice(0, 1024).toLowerCase();
  if (
    prefix.startsWith('<!doctype html') ||
    prefix.startsWith('<html') ||
    prefix.startsWith('{') ||
    prefix.startsWith('[') ||
    prefix.startsWith('<?xml') ||
    prefix.startsWith('<error')
  ) return true;

  // Some CDNs and reverse proxies return a plain-text error with HTTP 200.
  // Only inspect text/plain or unlabelled/octet-stream prefixes, not arbitrary
  // binary media bytes, to avoid classifying a real stream from random payload data.
  if (
    normalizedType === 'text/plain' ||
    normalizedType === 'application/octet-stream' ||
    normalizedType === ''
  ) {
    return /^(?:access denied|access forbidden|forbidden|unauthorized|not found|page not found|service unavailable|temporarily unavailable|bad gateway|gateway timeout|upstream timed out|upstream (?:error|connect error)|origin (?:error|is unreachable)|cloudflare error|edge error|request blocked|request rejected|connection reset|unable to connect|too many requests|rate.?limit(?:ed)?|network error|bad request|(?:http\s+)?(?:403|404|429|500|502|503|504))(?:[\s.:!/-]|$)/i.test(prefix);
  }
  return false;
}
export type IptvAuditStatus = IptvHealthStatus | 'deduplicated';

// Partial Content confirms only a byte range, not a complete playable stream.
const INCONCLUSIVE_HTTP_CODES = new Set([
  206, 400, 401, 402, 403, 405, 406, 407, 408, 409, 411, 412, 413, 414, 415, 416,
  417, 418, 421, 422, 423, 424, 425, 426, 428, 429, 431, 441, 449, 451, 499,
]);

export function classifyIptvHealthStatus(result: {
  ok: boolean;
  stage: string;
  detail: string;
}): IptvHealthStatus {
  if (result.ok) return 'passed';
  if (result.stage === 'deduplicated') return 'inconclusive';

  if (result.stage === 'parse' && /no compatible channels/i.test(result.detail)) {
    return 'empty';
  }

  // A timeout, transport/TLS/DNS problem, or a response that ignored Range is
  // not proof that a broadcaster's stream is offline.
  if (
    result.stage === 'timeout' ||
    result.stage === 'request' ||
    /RESPONSE_EXCEEDS_\d+_BYTES|Empty segment response|Non-media (?:HTML|XML)\/JSON response|Non-media markup or text error response/i.test(result.detail)
  ) {
    return 'inconclusive';
  }

  const httpStatus = result.detail.match(/\bHTTP\s+(\d{3})\b/i);
  if (result.stage === 'playlist' && httpStatus && Number(httpStatus[1]) === 404) {
    // A country/category directory can legitimately have no published playlist; this is not a dead channel.
    return 'empty';
  }
  if (httpStatus) {
    const code = Number(httpStatus[1]);
    // No-content and not-modified responses do not contain evidence about stream availability.
    if (code === 204 || code === 205 || code === 304) return 'inconclusive';
    // Redirect responses are not proof that the configured stream is offline.
    if (code >= 300 && code < 400) return 'inconclusive';
    // Access controls, payment gates, request/precondition limits, proxy/range/header restrictions,
    // geo/legal restrictions, client aborts, throttling and server errors do not prove a stream is offline.
    if (INCONCLUSIVE_HTTP_CODES.has(code) || code >= 500) {
      return 'inconclusive';
    }
    // A not-found/gone response is a stronger signal that the configured URL
    // needs maintenance, while still allowing the next scheduled audit to recheck it.
    if (code === 404 || code === 410) return 'failed';
  }

  if (result.stage === 'playlist') {
    return /REQUEST_TIMED_OUT|ENOTFOUND|ECONN|EPROTO|certificate|TLS|socket|network|RESOLVED_PRIVATE|PROTOCOL_NOT_ALLOWED|HOST_NOT_ALLOWED/i.test(result.detail)
      ? 'inconclusive'
      : 'failed';
  }

  return 'failed';
}

/**
 * Directory audit outcomes keep skipped/empty sources separate from real probes.
 * Channels marked non-24/7 are inconclusive when checked outside their schedule.
 */
export function classifyIptvAuditStatus(
  result: { ok: boolean; stage: string; detail: string },
  channelName = '',
): IptvAuditStatus {
  if (result.stage === 'deduplicated') return 'deduplicated';
  if (result.stage === 'parse' && /no compatible channels/i.test(result.detail)) return 'empty';
  const status = classifyIptvHealthStatus(result);
  if (status === 'failed' && /not\s*24\/7/i.test(channelName)) return 'inconclusive';
  return status;
}

export interface IptvCountryAuditSummary {
  country: string;
  checked: number;
  passed: number;
  failed: number;
  inconclusive: number;
}

/** Summarize only channel-level probes; playlist and deduplication rows are not channels. */
export function summarizeIptvResultsByCountry(
  results: readonly { type?: unknown; country?: unknown; status?: unknown }[],
): IptvCountryAuditSummary[] {
  const summaries = new Map<string, IptvCountryAuditSummary>();
  for (const result of results) {
    if (result.type !== 'featured' && result.type !== 'directory-channel') continue;
    const country = typeof result.country === 'string' && result.country.trim()
      ? result.country.trim()
      : 'Sin país';
    if (result.status !== 'passed' && result.status !== 'failed' && result.status !== 'inconclusive') continue;
    const summary = summaries.get(country) || {
      country,
      checked: 0,
      passed: 0,
      failed: 0,
      inconclusive: 0,
    };
    summary.checked += 1;
    summary[result.status] += 1;
    summaries.set(country, summary);
  }
  return [...summaries.values()].sort((left, right) => left.country.localeCompare(right.country, 'es'));
}

export interface IptvSourceAuditSummary {
  source: string;
  checked: number;
  passed: number;
  failed: number;
  inconclusive: number;
}

/** Group channel probes by directory source; featured channels form one independent group. */
export function summarizeIptvResultsBySource(
  results: readonly { type?: unknown; source?: unknown; status?: unknown }[],
): IptvSourceAuditSummary[] {
  const summaries = new Map<string, IptvSourceAuditSummary>();
  for (const result of results) {
    if (result.type !== 'featured' && result.type !== 'directory-channel') continue;
    const source = result.type === 'featured'
      ? 'Señales destacadas'
      : typeof result.source === 'string' && result.source.trim()
        ? result.source.trim()
        : 'Sin fuente';
    if (result.status !== 'passed' && result.status !== 'failed' && result.status !== 'inconclusive') continue;
    const summary = summaries.get(source) || {
      source,
      checked: 0,
      passed: 0,
      failed: 0,
      inconclusive: 0,
    };
    summary.checked += 1;
    summary[result.status] += 1;
    summaries.set(source, summary);
  }
  return [...summaries.values()].sort((left, right) => left.source.localeCompare(right.source, 'es'));
}

/** Browser-side HTTP checks cannot distinguish CORS/network failures from an offline origin. */
export type BrowserStreamHealth = 'ready' | 'unavailable' | 'inconclusive';

export function classifyBrowserHttpStatus(status: number): BrowserStreamHealth {
  if (status === 204 || status === 205 || status === 304) return 'inconclusive';
  if (status >= 200 && status < 300) return 'ready';
  if (status === 404 || status === 410) return 'unavailable';
  // A redirect can be an intermediate playlist/CDN hop, not proof of an offline stream.
  if (status >= 300 && status < 400) return 'inconclusive';
  return 'inconclusive';
}
