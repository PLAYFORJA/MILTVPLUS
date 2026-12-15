import type { Channel } from '../types/tv';

/** Identifies saved catalog items so they reopen their detail sheet instead of the live player. */
export function isCineFavoriteChannel(
  channel: Pick<Channel, 'id' | 'group' | 'cineItem'>,
): boolean {
  const id = channel.id.toLowerCase();
  const group = channel.group.trim().toLowerCase();
  return Boolean(channel.cineItem)
    || /^(tmdb|itunes|tvmaze)-/.test(id)
    || group.startsWith('modo cine');
}
