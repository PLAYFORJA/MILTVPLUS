export type PlaylistDirectoryStatus = 'loading' | 'ready' | 'partial' | 'empty' | 'error';

export interface PlaylistDirectoryStatusInput {
  loading: boolean;
  countryChannelsCount: number;
  curatedChannelsCount: number;
  countrySourceFailed: boolean;
}

export function resolvePlaylistDirectoryStatus(input: PlaylistDirectoryStatusInput): PlaylistDirectoryStatus {
  if (input.loading) return 'loading';
  if (input.countryChannelsCount > 0) return 'ready';
  if (input.countrySourceFailed) return input.curatedChannelsCount > 0 ? 'partial' : 'error';
  if (input.curatedChannelsCount > 0) return 'partial';
  return 'empty';
}
