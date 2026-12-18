import { Channel } from '../types/tv';
import { getCountryName, resolveCountryCode } from '../data/countries';
import { classifyStreamUrl } from './streamClassification';

// URLs con 404 repetido o manifiesto inválido confirmado en dos auditorías programadas consecutivas.
// Confirmaciones del 16/12/2026 y 17/12/2026; Azahares ya estaba confirmada desde el 13/12/2026.
// Se excluyen solo direcciones exactas; 403, errores TLS, timeouts y fallos regionales siguen visibles.
const CONFIRMED_UNAVAILABLE_STREAM_URLS = new Set([
  'https://streamyes.alsolnet.com/azaharesfm/live/playlist.m3u8',
  'https://fe.tring.al/delta/105/out/u/1200_1.m3u8',
  'https://2gblive.akamaized.net/hls/live/2033805/2GB/index.m3u8',
  'https://3awlive.akamaized.net/hls/live/2032295/3AW/index.m3u8',
  'https://cdn4.mjunoon.tv:8087/streamtest/131M/chunks.m3u8',
  'https://video1.getstreamhosting.com:1936/8306/8306/playlist.m3u8',
  'https://streamtv.cmediahosthosting.net:3836/live/myafroculturelive.m3u8',
  'https://s5.mexside.net:1936/clientetv/clientetv/playlist.m3u8',
  'https://6prlive.akamaized.net/hls/live/2033806/6PR/index.m3u8',
  'https://streaming004.gestec-video.com/hls/7TVJEREZ.m3u8',
  'https://abaitv-stream.qazcdn.com/abaitv/abaitv/playlist.m3u8',
]);

function isConfirmedUnavailableStream(rawUrl: string): boolean {
  try {
    return CONFIRMED_UNAVAILABLE_STREAM_URLS.has(new URL(rawUrl.trim()).toString());
  } catch {
    return false;
  }
}

export function isValidStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Logos are loaded by the app UI, so require HTTPS to prevent mixed-content requests. */
export function isValidLogoUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeEpgUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  for (const candidate of rawUrl.split(/[;,]/).map((value) => value.trim()).filter(Boolean)) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' && parsed.hostname && !parsed.username && !parsed.password) return parsed.toString();
    } catch {
      // Ignore malformed EPG candidates and continue with the next URL.
    }
  }
  return undefined;
}

function extractEpgUrlFromM3uLine(line: string): string | undefined {
  const match = line.match(/(?:x-tvg-url|url-tvg|tvg-url)\s*=\s*["']([^"']+)["']/i);
  return normalizeEpgUrl(match?.[1]);
}

export function extractCountryCodeFromTvgId(tvgId?: string): string | undefined {
  if (!tvgId) return undefined;
  const match = tvgId.trim().match(/\.([a-z]{2})(?:@|$)/i);
  return match ? resolveCountryCode(match[1]) : undefined;
}

export interface M3uParseOptions {
  countryFromGroupTitle?: boolean;
  requireM3u8Extension?: boolean;
}

function normalizeGroupCountry(value: string): string {
  return value
    .trim()
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/\s+general$/i, '')
    .trim();
}

export function parseM3uPlaylist(
  content: string,
  fallbackGroup = 'En Vivo',
  fallbackCountry = 'Sin país',
  options: M3uParseOptions = {}
): Channel[] {
  const lines = content.split(/\r?\n/);
  const channels: Channel[] = [];
  const playlistHeader = lines.find((line) => line.trim().startsWith('#EXTM3U'))?.trim() || '';
  const playlistEpgUrl = extractEpgUrlFromM3uLine(playlistHeader);

  let pendingMeta: {
    name: string;
    group: string;
    country: string;
    countryCode?: string;
    tier: 'public' | 'premium';
    logoUrl?: string;
    isAdult: boolean;
    requiresExternalHeaders: boolean;
    tvgId?: string;
    tvgName?: string;
    epgUrl?: string;
  } | null = null;

  let index = 1;
  const seenStreamUrls = new Set<string>();
  const resolvedFallbackCode = resolveCountryCode(fallbackCountry);
  const normalizedFallbackCountry = getCountryName(fallbackCountry, fallbackCountry);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const commaIndex = line.lastIndexOf(',');
      const name = commaIndex !== -1 ? line.slice(commaIndex + 1).trim() : `Canal ${index}`;
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const countryMatch = line.match(/tvg-country="([^"]*)"/i);
      const idMatch = line.match(/tvg-id="([^"]*)"/i);
      const tvgNameMatch = line.match(/tvg-name="([^"]*)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);

      const rawGroup = groupMatch?.[1]?.trim();
      const groupCountry = options.countryFromGroupTitle && rawGroup
        ? normalizeGroupCountry(rawGroup)
        : undefined;
      const groupCountryCode = groupCountry ? resolveCountryCode(groupCountry) : undefined;
      const group = groupCountryCode
        ? fallbackGroup
        : !rawGroup || rawGroup.toLowerCase() === 'undefined'
          ? fallbackGroup
          : rawGroup;
      const lower = `${group} ${name}`.toLowerCase();
      const isAdult =
        lower.includes('xxx') ||
        lower.includes('adult') ||
        lower.includes('+18') ||
        lower.includes('18+') ||
        lower.includes('erotic');

      const rawLogo = logoMatch?.[1]?.trim();
      const safeLogo = rawLogo && isValidLogoUrl(rawLogo) ? rawLogo : undefined;
      const rawCountryAttr = countryMatch?.[1]?.trim();
      const countryAttributeCode = resolveCountryCode(rawCountryAttr);
      const tvgIdCountryCode = extractCountryCodeFromTvgId(idMatch?.[1]);
      // A flagged group is more reliable than a two-letter tvg-id suffix (for example, ETBD.TV belongs to España).
      const inferredCode = countryAttributeCode
        ?? (options.countryFromGroupTitle ? groupCountryCode : undefined)
        ?? tvgIdCountryCode;
      const countryCode = inferredCode ?? groupCountryCode ?? resolvedFallbackCode;
      const country = inferredCode
        ? getCountryName(inferredCode, normalizedFallbackCountry)
        : groupCountryCode
          ? getCountryName(groupCountryCode, normalizedFallbackCountry)
          : rawCountryAttr
            ? getCountryName(rawCountryAttr, normalizedFallbackCountry)
            : normalizedFallbackCountry;

      const tierMatch = line.match(/tvg-tier="([^"]*)"/i);
      const rawTier = tierMatch?.[1]?.trim().toLowerCase();
      const isExplicitPremium =
        rawTier === 'premium' ||
        /\b(premium|vip|ppv|pay-tv)\b/i.test(group);

      pendingMeta = {
        name: name || `Canal ${index}`,
        group,
        country,
        countryCode,
        tvgId: idMatch?.[1]?.trim() || undefined,
        tvgName: tvgNameMatch?.[1]?.trim() || undefined,
        epgUrl: extractEpgUrlFromM3uLine(line) ?? playlistEpgUrl,
        tier: isExplicitPremium ? 'premium' : 'public',
        logoUrl: safeLogo,
        isAdult,
        requiresExternalHeaders: /(?:http-user-agent|http-referrer)=/i.test(line),
      };
    } else if (line.startsWith('#EXTVLCOPT:')) {
      if (pendingMeta && /(?:http-user-agent|http-referrer)=/i.test(line)) {
        pendingMeta.requiresExternalHeaders = true;
      }
    } else if (!line.startsWith('#')) {
      const streamUrl = line;
      const classification = classifyStreamUrl(streamUrl, { requireHttps: true });
      const hasRequiredM3u8Extension = !options.requireM3u8Extension || /\.m3u8(?:[?#]|$)/i.test(streamUrl);
      if (!classification.playable || !hasRequiredM3u8Extension || pendingMeta?.requiresExternalHeaders || isConfirmedUnavailableStream(streamUrl)) {
        pendingMeta = null;
        continue;
      }

      const dedupeKey = streamUrl.split('#')[0];
      if (seenStreamUrls.has(dedupeKey)) {
        pendingMeta = null;
        continue;
      }
      seenStreamUrls.add(dedupeKey);

      const name = pendingMeta?.name || `Canal ${index}`;
      const availabilityNote = /\[Geo-blocked\]/i.test(name)
        ? 'La fuente informa una restricción geográfica.'
        : /\[Not 24\/7\]/i.test(name)
          ? 'La señal puede no emitir durante todo el día.'
          : undefined;

      channels.push({
        id: `m3u-${index}-${streamUrl.slice(-18).replace(/[^a-zA-Z0-9]/g, '')}`,
        name,
        streamUrl,
        group: pendingMeta?.group || fallbackGroup,
        country: pendingMeta?.country || normalizedFallbackCountry,
        countryCode: pendingMeta?.countryCode ?? resolvedFallbackCode,
        tvgId: pendingMeta?.tvgId,
        tvgName: pendingMeta?.tvgName,
        epgUrl: pendingMeta?.epgUrl,
        tier: pendingMeta?.tier ?? 'public',
        logoUrl: pendingMeta?.logoUrl,
        logoText: name.slice(0, 10),
        description: availabilityNote,
        isAdult: pendingMeta?.isAdult ?? false,
      });
      pendingMeta = null;
      index += 1;
    }
  }

  return channels;
}
