import type { Channel } from '../types/tv';

export interface GlobalSearchChannelIndexEntry {
  channel: Channel;
  normalizedText: string;
}

export function normalizeGlobalSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function createChannelSearchIndex(channels: readonly Channel[]): GlobalSearchChannelIndexEntry[] {
  return channels
    .filter((channel) => !channel.isAdult)
    .map((channel) => ({
      channel,
      normalizedText: normalizeGlobalSearchText([
        channel.name,
        channel.group,
        channel.country,
        channel.tvgName,
        channel.tvgId,
        channel.description,
        channel.cineItem?.title,
      ].filter(Boolean).join(' ')),
    }));
}

export function searchChannelIndex(
  index: readonly GlobalSearchChannelIndexEntry[],
  query: string,
  limit = 6,
): Channel[] {
  const normalizedQuery = normalizeGlobalSearchText(query);
  if (normalizedQuery.length < 2) return [];

  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  return index
    .filter((entry) => entry.normalizedText.includes(normalizedQuery))
    .slice(0, safeLimit)
    .map((entry) => entry.channel);
}

export function searchChannels(channels: readonly Channel[], query: string, limit = 6): Channel[] {
  return searchChannelIndex(createChannelSearchIndex(channels), query, limit);
}
