export interface WatchHistoryPrivacyInput {
  isAdult?: boolean;
}

export function shouldRecordSharedWatchHistory(channel: WatchHistoryPrivacyInput): boolean {
  return channel.isAdult !== true;
}
