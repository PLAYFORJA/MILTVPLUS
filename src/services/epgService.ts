import { Channel } from '../types/tv';
import { resolveApiUrl } from '../utils/apiConfig';
import { readResponseTextBounded, ResponseTextTooLargeError } from '../utils/boundedResponseText';

export interface EpgProgramme {
  channelId: string;
  start: number;
  stop: number;
  title: string;
  description?: string;
}

export interface EpgNowNext {
  current: EpgProgramme | null;
  next: EpgProgramme | null;
}

/** Returns the current programme's elapsed percentage, clamped to 0–100. */
export function getEpgProgrammeProgress(programme: Pick<EpgProgramme, 'start' | 'stop'>, now = Date.now()): number | null {
  if (
    !Number.isFinite(programme.start) ||
    !Number.isFinite(programme.stop) ||
    !Number.isFinite(now) ||
    programme.stop <= programme.start
  ) return null;

  return Math.round(Math.min(100, Math.max(0, ((now - programme.start) / (programme.stop - programme.start)) * 100)));
}

/** Formats guide times in the viewer's local time zone unless one is explicitly supplied. */
export function formatEpgTime(timestamp: number, locale = 'es-AR', timeZone?: string): string {
  if (!Number.isFinite(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(timestamp));
}

const EPG_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHED_FEEDS = 24;
const MAX_XMLTV_BYTES = 3_500_000;
const EPG_REQUEST_TIMEOUT_MS = 12_000;
const feedCache = new Map<string, { expiresAt: number; promise: Promise<string> }>();

function readAttribute(attributes: string, name: string): string | undefined {
  const match = attributes.match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i"));
  return match?.[2];
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, token: string) => {
    const normalized = token.toLowerCase();
    if (normalized.startsWith('#x')) {
      const codePoint = Number.parseInt(normalized.slice(2), 16);
      return Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity;
    }
    if (normalized.startsWith('#')) {
      const codePoint = Number.parseInt(normalized.slice(1), 10);
      return Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : entity;
    }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[normalized] ?? entity;
  });
}

function readTagText(xml: string, tagName: string): string | undefined {
  const match = xml.match(new RegExp("<" + tagName + "\\b[^>]*>([\\s\\S]*?)<\\/" + tagName + ">", "i"));
  if (!match?.[1]) return undefined;
  const text = match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? decodeXmlEntities(text) : undefined;
}

/** Parses XMLTV timestamps and applies their explicit UTC offset. Missing offsets are treated as UTC. */
export function parseXmltvTimestamp(rawValue: string): number | null {
  const match = rawValue.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\s*([+-])(\d{2})(\d{2}))?$/);
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, sign, offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText || '0');
  const offsetHour = Number(offsetHourText || '0');
  const offsetMinute = Number(offsetMinuteText || '0');

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59) {
    return null;
  }

  const utcBase = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset = (offsetHour * 60 + offsetMinute) * (sign === '+' ? 1 : sign === '-' ? -1 : 0);
  const timestamp = utcBase - offset * 60_000;
  const check = new Date(timestamp + offset * 60_000);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute ||
    check.getUTCSeconds() !== second
  ) return null;
  return timestamp;
}

export function parseXmltvNowNext(xml: string, channelId: string, now = Date.now()): EpgNowNext | null {
  const targetChannel = channelId.trim().toLocaleLowerCase();
  if (!targetChannel || !xml.trim()) return null;

  let current: EpgProgramme | null = null;
  let next: EpgProgramme | null = null;
  const programmePattern = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi;
  let match: RegExpExecArray | null;

  while ((match = programmePattern.exec(xml)) !== null) {
    const [, attributes, body] = match;
    const candidateChannel = decodeXmlEntities(readAttribute(attributes, 'channel') || '').trim().toLocaleLowerCase();
    if (candidateChannel !== targetChannel) continue;

    const start = parseXmltvTimestamp(readAttribute(attributes, 'start') || '');
    const stop = parseXmltvTimestamp(readAttribute(attributes, 'stop') || '');
    const title = readTagText(body, 'title');
    if (start === null || stop === null || stop <= start || !title) continue;

    const programme: EpgProgramme = {
      channelId: candidateChannel,
      start,
      stop,
      title,
      description: readTagText(body, 'desc'),
    };

    if (start <= now && now < stop) {
      if (!current || programme.start > current.start) current = programme;
    } else if (start > now && (!next || programme.start < next.start)) {
      next = programme;
    }
  }

  return current || next ? { current, next } : null;
}

async function loadXmltvFeed(epgUrl: string): Promise<string> {
  const cached = feedCache.get(epgUrl);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;

  if (feedCache.size >= MAX_CACHED_FEEDS) {
    const oldestKey = feedCache.keys().next().value;
    if (oldestKey) feedCache.delete(oldestKey);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), EPG_REQUEST_TIMEOUT_MS);
  const promise = Promise.resolve()
    .then(() => fetch(resolveApiUrl('/api/epg?url=' + encodeURIComponent(epgUrl)), {
      headers: { Accept: 'application/xml' },
      cache: 'no-store',
      signal: controller.signal,
    }))
    .then(async (response) => {
      if (!response.ok) throw new Error('La guía XMLTV no está disponible.');
      try {
        return await readResponseTextBounded(response, MAX_XMLTV_BYTES);
      } catch (error) {
        if (error instanceof ResponseTextTooLargeError) {
          throw new Error('La guía XMLTV supera el límite permitido.');
        }
        throw error;
      }
    })
    .finally(() => clearTimeout(timeout));

  feedCache.set(epgUrl, { expiresAt: Date.now() + EPG_CACHE_TTL_MS, promise });
  try {
    return await promise;
  } catch (error) {
    if (feedCache.get(epgUrl)?.promise === promise) feedCache.delete(epgUrl);
    throw error;
  }
}

export async function getChannelEpgNowNext(channel: Pick<Channel, 'epgUrl' | 'tvgId'>): Promise<EpgNowNext | null> {
  if (!channel.epgUrl || !channel.tvgId) return null;
  const xml = await loadXmltvFeed(channel.epgUrl);
  return parseXmltvNowNext(xml, channel.tvgId);
}
