export type IptvHealthStatus = 'passed' | 'failed' | 'inconclusive' | 'empty';
export type IptvAuditStatus = IptvHealthStatus | 'deduplicated';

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
    /RESPONSE_EXCEEDS_\d+_BYTES|Invalid (?:child )?HLS manifest|No media segment found|Empty segment response/i.test(result.detail)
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
    // Authentication, geo/legal restrictions, throttling and server errors
    // can vary by region, client, or time; do not mark them permanently dead.
    if ([400, 401, 403, 406, 408, 416, 425, 429, 441, 451].includes(code) || code >= 500) {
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

/** Browser-side HTTP checks cannot distinguish CORS/network failures from an offline origin. */
export type BrowserStreamHealth = 'ready' | 'unavailable' | 'inconclusive';

export function classifyBrowserHttpStatus(status: number): BrowserStreamHealth {
  if (status >= 200 && status < 300) return 'ready';
  if (status === 404 || status === 410) return 'unavailable';
  return 'inconclusive';
}
