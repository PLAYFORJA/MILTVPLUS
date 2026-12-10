import { Channel } from '../types/tv';
import { getCountryName } from '../data/countries';

export function isValidStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isBrowserPlayableStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    // A secure MILTVPLUS page cannot load HTTP media because browsers block mixed content.
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const unsupportedPageHosts = [
      'twitch.tv',
      'www.twitch.tv',
      'youtube.com',
      'www.youtube.com',
      'youtu.be',
      'facebook.com',
      'www.facebook.com',
      'tiktok.com',
      'www.tiktok.com',
    ];
    if (unsupportedPageHosts.some((domain) => host === domain || host.endsWith(`.${domain}`))) return false;
    // The current player is HLS + native progressive video, not MPEG-DASH or legacy Flash containers.
    if (/\\.(?:mpd|flv|mkv)(?:$|\\?)/i.test(parsed.pathname + parsed.search)) return false;
    return true;
  } catch {
    return false;
  }
}

export function parseM3uPlaylist(
  content: string,
  fallbackGroup = 'En Vivo',
  fallbackCountry = 'Global'
): Channel[] {
  const lines = content.split(/\r?\n/);
  const channels: Channel[] = [];

  let pendingMeta: {
    name: string;
    group: string;
    country: string;
    logoUrl?: string;
    isAdult: boolean;
    requiresExternalHeaders: boolean;
  } | null = null;

  let index = 1;
  const seenStreamUrls = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const commaIndex = line.lastIndexOf(',');
      const name = commaIndex !== -1 ? line.slice(commaIndex + 1).trim() : `Canal ${index}`;
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const countryMatch = line.match(/tvg-country="([^"]*)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);

      const group = groupMatch?.[1]?.trim() || fallbackGroup;
      const lower = `${group} ${name}`.toLowerCase();
      const isAdult =
        lower.includes('xxx') ||
        lower.includes('adult') ||
        lower.includes('+18') ||
        lower.includes('18+') ||
        lower.includes('erotic');

      const rawLogo = logoMatch?.[1]?.trim();
      const safeLogo = rawLogo && isValidStreamUrl(rawLogo) ? rawLogo : undefined;

      pendingMeta = {
        name: name || `Canal ${index}`,
        group,
        country: getCountryName(countryMatch?.[1]?.trim(), fallbackCountry),
        logoUrl: safeLogo,
        isAdult,
        requiresExternalHeaders: /(?:http-user-agent|http-referrer)=/i.test(line),
      };
    } else if (line.startsWith('#EXTVLCOPT:')) {
      if (pendingMeta && /(?:http-user-agent|http-referrer)=/i.test(line)) {
        pendingMeta.requiresExternalHeaders = true;
      }
    } else if (!line.startsWith('#') && isBrowserPlayableStreamUrl(line)) {
      const streamUrl = line.trim();
      if (pendingMeta?.requiresExternalHeaders) {
        // Browsers cannot set VLC-specific User-Agent or Referer headers on HLS requests.
        pendingMeta = null;
        continue;
      }
      const parsedUrl = new URL(streamUrl);
      parsedUrl.hash = '';
      const dedupeKey = parsedUrl.toString();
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
        country: pendingMeta?.country || fallbackCountry,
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
