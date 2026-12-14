import type { PlaybackAudioLanguage, PlaybackSubtitleLanguage } from './playbackPreferences';

export interface AudioTrackPreferenceCandidate {
  language?: string | null;
  label?: string | null;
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
  const labelAliases: Record<Exclude<PlaybackAudioLanguage, 'Original'>, string[]> = {
    Español: ['español', 'spanish'],
    English: ['english'],
    Português: ['português', 'portugues', 'portuguese'],
  };
  if (languagePrefix) {
    const preferredIndex = tracks.findIndex((track) => {
      const language = (track.language || '').trim().toLowerCase().replace(/_/g, '-');
      const label = (track.label || '').trim().toLowerCase();
      return language.startsWith(languagePrefix)
        || labelAliases[preference as Exclude<PlaybackAudioLanguage, 'Original'>].some((alias) => label.includes(alias));
    });
    if (preferredIndex >= 0) return preferredIndex;
  }
  const defaultIndex = tracks.findIndex((track) => track.isDefault === true);
  return defaultIndex >= 0 ? defaultIndex : 0;
}

/** Convert the selected stream track back into the closest persisted language preference. */
export function audioLanguagePreferenceFromTrack(
  language: string | null | undefined,
  label?: string | null,
): PlaybackAudioLanguage {
  const normalized = (language || '').trim().toLowerCase();
  if (normalized.startsWith('es')) return 'Español';
  if (normalized.startsWith('en')) return 'English';
  if (normalized.startsWith('pt')) return 'Português';

  const normalizedLabel = (label || '').trim().toLowerCase();
  if (normalizedLabel.includes('español') || normalizedLabel.includes('spanish')) return 'Español';
  if (normalizedLabel.includes('english')) return 'English';
  if (normalizedLabel.includes('português') || normalizedLabel.includes('portugues') || normalizedLabel.includes('portuguese')) return 'Português';
  return 'Original';
}

/** Resolve the preferred subtitle language, falling back to the stream default and then its first track. */
export function resolvePreferredSubtitleTrackIndex(tracks: AudioTrackPreferenceCandidate[], preference: PlaybackSubtitleLanguage): number {
  if (tracks.length === 0) return -1;
  const aliases: Record<Exclude<PlaybackSubtitleLanguage, 'original'>, string[]> = {
    es: ['es', 'spa', 'spanish', 'español'], en: ['en', 'eng', 'english'], pt: ['pt', 'por', 'portuguese', 'português'],
    fr: ['fr', 'fra', 'fre', 'french', 'français'], de: ['de', 'deu', 'ger', 'german', 'deutsch'],
    it: ['it', 'ita', 'italian', 'italiano'], ja: ['ja', 'jpn', 'japanese', '日本語'],
  };
  if (preference !== 'original') {
    const preferredAliases = aliases[preference];
    const preferredIndex = tracks.findIndex((track) => {
      const language = (track.language || '').trim().toLowerCase().replace(/_/g, '-');
      const label = (track.label || '').trim().toLowerCase();
      return preferredAliases.some((alias) => language === alias || language.startsWith(`${alias}-`) || label.includes(alias));
    });
    if (preferredIndex >= 0) return preferredIndex;
  }
  const defaultIndex = tracks.findIndex((track) => track.isDefault === true);
  return defaultIndex >= 0 ? defaultIndex : 0;
}


export interface NativeAudioTrackLike {
  enabled: boolean;
  language?: string | null;
  label?: string | null;
  kind?: string | null;
}

export function setNativeAudioTrackIndex(tracks: NativeAudioTrackLike[], selectedIndex: number): number {
  if (selectedIndex < 0 || selectedIndex >= tracks.length) return -1;
  tracks.forEach((track, index) => {
    track.enabled = index === selectedIndex;
  });
  return selectedIndex;
}

export function applyNativeAudioTrackPreference(
  tracks: NativeAudioTrackLike[],
  preference: PlaybackAudioLanguage,
): number {
  const selectedIndex = resolvePreferredAudioTrackIndex(
    tracks.map((track) => ({
      language: track.language,
      label: track.label,
      isDefault: track.enabled || track.kind === 'main',
    })),
    preference,
  );
  return setNativeAudioTrackIndex(tracks, selectedIndex);
}
