import type { PlaybackAudioLanguage } from './playbackPreferences';

export interface AudioTrackPreferenceCandidate {
  language?: string | null;
  isDefault?: boolean;
}

/** Resolve a preferred audio track without assuming that every stream has every language. */
export function resolvePreferredAudioTrackIndex(
  tracks: AudioTrackPreferenceCandidate[],
  preference: PlaybackAudioLanguage,
): number {
  if (tracks.length === 0) return -1;
  const languagePrefix = preference === 'Español'
    ? 'es'
    : preference === 'English'
      ? 'en'
      : preference === 'Português'
        ? 'pt'
        : '';
  if (languagePrefix) {
    const preferredIndex = tracks.findIndex((track) =>
      (track.language || '').trim().toLowerCase().startsWith(languagePrefix)
    );
    if (preferredIndex >= 0) return preferredIndex;
  }
  const defaultIndex = tracks.findIndex((track) => track.isDefault === true);
  return defaultIndex >= 0 ? defaultIndex : 0;
}

/** Convert the selected stream track back into the closest persisted language preference. */
export function audioLanguagePreferenceFromTrack(language: string | null | undefined): PlaybackAudioLanguage {
  const normalized = (language || '').trim().toLowerCase();
  if (normalized.startsWith('es')) return 'Español';
  if (normalized.startsWith('en')) return 'English';
  if (normalized.startsWith('pt')) return 'Português';
  return 'Original';
}
