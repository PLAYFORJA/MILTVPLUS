export interface PlaybackSessionIdentity {
  id: string;
  streamUrl: string;
}

/** Stable identity for one channel/stream pair; empty identities cannot start playback. */
export function getPlaybackSessionKey(channel: PlaybackSessionIdentity): string | null {
  const id = channel.id.trim();
  const streamUrl = channel.streamUrl.trim();
  if (!id || !streamUrl) return null;
  return `${encodeURIComponent(id)}|${encodeURIComponent(streamUrl)}`;
}

/** Prevent repeated native 'playing' events from duplicating a single playback session. */
export function shouldReportPlaybackStarted(
  channel: PlaybackSessionIdentity,
  lastStartedKey: string | null,
): boolean {
  const key = getPlaybackSessionKey(channel);
  return key !== null && key !== lastStartedKey;
}
