import type { NextFunction, Request, Response } from 'express';
import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export const MAX_PLAYLIST_BYTES = 5 * 1024 * 1024;
export const DEFAULT_FETCH_TIMEOUT_MS = 10_000;

export interface SafeLookupTarget {
  url: URL;
  resolvedAddress: string | null;
  family: 4 | 6 | null;
}

export function isPrivateIpAddress(ip: string): boolean {
  const cleanIp = ip.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/^::ffff:/, '');
  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // RFC 6598 CGNAT
    if (a === 169 && b === 254) return true; // Link-local
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC 1918
    if (a === 192 && b === 168) return true; // RFC 1918
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    const firstHextet = Number.parseInt(cleanIp.split(':')[0] || '0', 16);
    const isLinkLocal = (firstHextet & 0xffc0) === 0xfe80; // fe80::/10
    const isDeprecatedSiteLocal = (firstHextet & 0xffc0) === 0xfec0; // fec0::/10

    return (
      cleanIp === '::' ||
      cleanIp === '::1' ||
      cleanIp.startsWith('fc') ||
      cleanIp.startsWith('fd') ||
      isLinkLocal ||
      isDeprecatedSiteLocal ||
      cleanIp.startsWith('ff')
    );
  }

  return true;
}

export interface LookupResult {
  address: string;
  family: number;
}

export type DnsLookupFn = (hostname: string) => Promise<LookupResult[]>;

const defaultDnsLookup: DnsLookupFn = (hostname: string) =>
  dns.lookup(hostname, { all: true });

export async function assertSafePublicHttpUrl(
  rawUrl: string,
  options: { requireHttps?: boolean; lookupFn?: DnsLookupFn } = {}
): Promise<SafeLookupTarget> {
  const parsed = new URL(rawUrl);
  if (options.requireHttps) {
    if (parsed.protocol !== 'https:') {
      throw new Error('PROTOCOL_NOT_ALLOWED');
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('PROTOCOL_NOT_ALLOWED');
  }

  if (parsed.username || parsed.password) {
    throw new Error('CREDENTIALS_NOT_ALLOWED');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('HOST_NOT_ALLOWED');
  }

  const ipVersion = net.isIP(host);
  if (ipVersion) {
    if (isPrivateIpAddress(host)) {
      throw new Error('PRIVATE_IP_NOT_ALLOWED');
    }
    return {
      url: parsed,
      resolvedAddress: host,
      family: ipVersion === 6 ? 6 : 4,
    };
  }

  const lookup = options.lookupFn || defaultDnsLookup;
  const records = await lookup(host);
  if (!records || records.length === 0) {
    throw new Error('DNS_RESOLUTION_EMPTY');
  }
  if (records.some((record) => isPrivateIpAddress(record.address))) {
    throw new Error('RESOLVED_PRIVATE_IP_NOT_ALLOWED');
  }

  const preferred = records[0];
  return {
    url: parsed,
    resolvedAddress: preferred.address,
    family: preferred.family === 6 ? 6 : 4,
  };
}

export class PayloadTooLargeError extends Error {
  constructor(limitBytes: number) {
    super(`RESPONSE_EXCEEDS_${limitBytes}_BYTES`);
    this.name = 'PayloadTooLargeError';
  }
}

export class RequestTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`REQUEST_TIMED_OUT_${timeoutMs}_MS`);
    this.name = 'RequestTimeoutError';
  }
}

export interface SafeHttpResponse {
  status: number;
  headers: Record<string, string>;
  finalUrl: URL;
  body: Buffer;
}

function normalizeHeaders(raw: http.IncomingHttpHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') out[key.toLowerCase()] = value;
    else if (Array.isArray(value)) out[key.toLowerCase()] = value.join(', ');
  }
  return out;
}

function executePinnedRequest(
  target: SafeLookupTarget,
  requestHeaders: Record<string, string>,
  timeoutMs: number,
  maxBytes: number,
  deadlineAt: number
): Promise<{ status: number; headers: Record<string, string>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const remainingMs = Math.max(100, deadlineAt - Date.now());
    const effectiveTimeout = Math.min(timeoutMs, remainingMs);
    const transport = target.url.protocol === 'https:' ? https : http;
    let settled = false;
    let req: http.ClientRequest | null = null;
    let resRef: http.IncomingMessage | null = null;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resRef?.destroy();
      req?.destroy();
      reject(err);
    };

    const timer = setTimeout(() => {
      fail(new RequestTimeoutError(timeoutMs));
    }, effectiveTimeout);

    const requestOptions: https.RequestOptions = {
      protocol: target.url.protocol,
      hostname: target.url.hostname.replace(/^\[|\]$/g, ''),
      port: target.url.port ? Number(target.url.port) : undefined,
      path: `${target.url.pathname}${target.url.search}`,
      method: 'GET',
      headers: {
        Host: target.url.host,
        ...requestHeaders,
      },
      // Pin the already-validated DNS result directly on socket connection so DNS rebinding is impossible.
      lookup: target.resolvedAddress
        ? ((_hostname, optsOrCb, maybeCb) => {
            const cb = typeof optsOrCb === 'function' ? optsOrCb : maybeCb;
            const opts = typeof optsOrCb === 'function' ? {} : (optsOrCb || {});
            if (typeof cb !== 'function') return;
            if ((opts as { all?: boolean }).all) {
              (cb as (err: null, addresses: Array<{ address: string; family: number }>) => void)(
                null,
                [{ address: target.resolvedAddress!, family: target.family || 4 }]
              );
            } else {
              (cb as (err: null, address: string, family: number) => void)(
                null,
                target.resolvedAddress!,
                target.family || 4
              );
            }
          })
        : undefined,
    };

    req = transport.request(requestOptions, (res) => {
      resRef = res;
      const status = res.statusCode || 502;
      const headers = normalizeHeaders(res.headers);

      const contentLength = Number.parseInt(headers['content-length'] || '', 10);
      if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        fail(new PayloadTooLargeError(maxBytes));
        return;
      }

      if (status >= 300 && status < 400) {
        res.resume();
        settled = true;
        clearTimeout(timer);
        resolve({ status, headers, body: Buffer.alloc(0) });
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      res.on('data', (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
          fail(new PayloadTooLargeError(maxBytes));
          return;
        }
        chunks.push(chunk);
      });

      res.on('end', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ status, headers, body: Buffer.concat(chunks) });
      });

      res.on('error', (err) => fail(err));
    });

    req.on('error', (err) => fail(err));
    req.end();
  });
}

export function getRedirectRequestHeaders(
  headers: Record<string, string>,
  sourceUrl: URL,
  destinationUrl: URL
): Record<string, string> {
  if (sourceUrl.origin === destinationUrl.origin) return { ...headers };
  const safeCrossOriginHeaders = new Set(['accept', 'accept-language', 'user-agent', 'range', 'if-range']);
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) => safeCrossOriginHeaders.has(name.toLowerCase()))
  );
}

export async function safePublicHttpRequest(
  rawUrl: string,
  options: {
    headers?: Record<string, string>;
    maxBytes?: number;
    maxRedirects?: number;
    timeoutMs?: number;
    requireHttps?: boolean;
    lookupFn?: DnsLookupFn;
    validateTargetUrl?: (url: URL) => void;
  } = {}
): Promise<SafeHttpResponse> {
  const maxBytes = options.maxBytes ?? MAX_PLAYLIST_BYTES;
  const maxRedirects = options.maxRedirects ?? 4;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const deadlineAt = Date.now() + timeoutMs;

  let currentRaw = rawUrl;
  let currentHeaders = { ...(options.headers || {}) };
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const target = await assertSafePublicHttpUrl(currentRaw, {
      requireHttps: options.requireHttps,
      lookupFn: options.lookupFn,
    });
    if (options.validateTargetUrl) {
      options.validateTargetUrl(target.url);
    }

    const result = await executePinnedRequest(
      target,
      currentHeaders,
      timeoutMs,
      maxBytes,
      deadlineAt
    );

    if (result.status >= 300 && result.status < 400) {
      const location = result.headers.location;
      if (!location) {
        throw new Error('REDIRECT_WITHOUT_LOCATION');
      }
      if (hop === maxRedirects) {
        throw new Error('TOO_MANY_REDIRECTS');
      }
      const redirectUrl = new URL(location, target.url);
      currentHeaders = getRedirectRequestHeaders(currentHeaders, target.url, redirectUrl);
      currentRaw = redirectUrl.toString();
      continue;
    }

    return {
      status: result.status,
      headers: result.headers,
      finalUrl: target.url,
      body: result.body,
    };
  }

  throw new Error('TOO_MANY_REDIRECTS');
}

export function resolveRequestOrigin(req: Request): string {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
  const proto = forwardedProto || req.protocol || 'http';
  if (!host) return '';
  return `${proto}://${host}`;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
    const key = `${options.keyPrefix || 'api'}:${clientIp}`;

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      if (buckets.size > 2000) {
        for (const [entryKey, entry] of buckets.entries()) {
          if (entry.resetAt <= now) buckets.delete(entryKey);
        }
      }
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'Demasiadas solicitudes. Esperá unos segundos antes de volver a intentar.',
        retryAfterSeconds,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
