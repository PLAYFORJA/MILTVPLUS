import type { PlaybackAudioLanguage, PlaybackSubtitleLanguage } from './playbackPreferences';

export interface AudioTrackPreferenceCandidate {
  language?: string | null;
  label?: string | null;
  isDefault?: boolean;
}

const AUDIO_LANGUAGE_LABEL_ALIASES: Record<Exclude<PlaybackAudioLanguage, 'Original'>, string[]> = {
  Español: ['espanol', 'spanish', 'castellano', 'castilian'],
  English: ['english', 'ingles'],
  Português: ['portugues', 'portuguese'],
};

function normalizeAudioTrackLabel(label: string | null | undefined): string[] {
  return (label || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function audioLanguageFromCode(language: string | null | undefined): PlaybackAudioLanguage | null {
  const normalized = (language || '').trim().toLowerCase().replace(/_/g, '-');
  const primary = normalized.split('-')[0];
  if (primary === 'es' || primary === 'spa') return 'Español';
  if (primary === 'en' || primary === 'eng') return 'English';
  if (primary === 'pt' || primary === 'por') return 'Português';
  return null;
}

function audioLanguageFromLabel(label: string | null | undefined): PlaybackAudioLanguage | null {
  const words = normalizeAudioTrackLabel(label);
  if (words.length === 0) return null;
  for (const preference of ['Español', 'English', 'Português'] as const) {
    if (AUDIO_LANGUAGE_LABEL_ALIASES[preference].some((alias) => words.includes(alias))) {
      return preference;
    }
  }
  return null;
}

function hasExplicitAudioLanguageCode(language: string | null | undefined): boolean {
  const primary = (language || '').trim().toLowerCase().replace(/_/g, '-').split('-')[0];
  return Boolean(primary && primary !== 'und' && primary !== 'zxx' && primary !== 'unknown');
}

/** Resolve a preferred audio track without assuming that every stream has every language. */
export function resolvePreferredAudioTrackIndex(
  tracks: AudioTrackPreferenceCandidate[],
  preference: PlaybackAudioLanguage,
): number {
  if (tracks.length === 0) return -1;
  if (preference !== 'Original') {
    const preferredIndex = tracks.findIndex((track) => {
      const languageFromCode = audioLanguageFromCode(track.language);
      if (languageFromCode) return languageFromCode === preference;
      if (hasExplicitAudioLanguageCode(track.language)) return false;
      return audioLanguageFromLabel(track.label) === preference;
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
  const languageFromCode = audioLanguageFromCode(language);
  if (languageFromCode) return languageFromCode;
  if (hasExplicitAudioLanguageCode(language)) return 'Original';
  return audioLanguageFromLabel(label) || 'Original';
}

/** Resolve a manual audio-track action and the preference that should persist with it. */
export function resolveAudioTrackSelection(
  tracks: AudioTrackPreferenceCandidate[],
  requestedIndex: number,
  currentPreference: PlaybackAudioLanguage,
): { index: number; preference: PlaybackAudioLanguage } {
  if (requestedIndex === -1) {
    return {
      index: resolvePreferredAudioTrackIndex(tracks, 'Original'),
      preference: 'Original',
    };
  }

  if (!Number.isInteger(requestedIndex) || requestedIndex < 0 || requestedIndex >= tracks.length) {
    return {
      index: resolvePreferredAudioTrackIndex(tracks, currentPreference),
      preference: currentPreference,
    };
  }

  const selectedTrack = tracks[requestedIndex];
  return {
    index: requestedIndex,
    preference: audioLanguagePreferenceFromTrack(selectedTrack.language, selectedTrack.label),
  };
}

const SUBTITLE_LANGUAGE_ALIASES: Record<Exclude<PlaybackSubtitleLanguage, 'original'>, string[]> = {
  es: ['es', 'spa', 'spanish', 'español'],
  en: ['en', 'eng', 'english'],
  pt: ['pt', 'por', 'portuguese', 'português'],
  fr: ['fr', 'fra', 'fre', 'french', 'français'],
  de: ['de', 'deu', 'ger', 'german', 'deutsch'],
  it: ['it', 'ita', 'italian', 'italiano'],
  ja: ['ja', 'jpn', 'japanese', '日本語'],
};

function hasExplicitSubtitleLanguageCode(language: string | null | undefined): boolean {
  const normalized = (language || '').trim().toLowerCase().replace(/_/g, '-');
  const primary = normalized.split('-')[0];
  return /^[a-z]{2,3}$/.test(primary) && primary !== 'und' && primary !== 'zxx';
}

function subtitleLabelMatchesAlias(label: string | null | undefined, alias: string): boolean {
  const rawLabel = (label || '').trim().toLowerCase();
  const rawAlias = alias.trim().toLowerCase();
  const aliasWords = normalizeAudioTrackLabel(alias);
  if (aliasWords.length === 0) return Boolean(rawAlias && rawLabel.includes(rawAlias));
  const labelWords = normalizeAudioTrackLabel(label);
  return aliasWords.every((word) => labelWords.includes(word));
}

/** Resolve a subtitle language by explicit code first, then whole label tokens; never match substrings such as "en" inside "French". */
export function resolvePreferredSubtitleTrackIndex(tracks: AudioTrackPreferenceCandidate[], preference: PlaybackSubtitleLanguage): number {
  if (tracks.length === 0) return -1;
  if (preference !== 'original') {
    const preferredAliases = SUBTITLE_LANGUAGE_ALIASES[preference];
    const preferredIndex = tracks.findIndex((track) => {
      const language = (track.language || '').trim().toLowerCase().replace(/_/g, '-');
      if (hasExplicitSubtitleLanguageCode(language)) {
        const primary = language.split('-')[0];
        return preferredAliases.some((alias) => primary === alias);
      }
      const label = track.label || language;
      return preferredAliases.some((alias) => subtitleLabelMatchesAlias(label, alias));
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


export interface NativeSubtitleTrackLike {
  mode: 'disabled' | 'hidden' | 'showing';
  language?: string | null;
  label?: string | null;
}

/** Apply the saved subtitle language to native TextTrack objects. */
export function applyNativeSubtitleTrackPreference(
  tracks: NativeSubtitleTrackLike[],
  preference: PlaybackSubtitleLanguage,
  enabled: boolean,
): number {
  const selectedIndex = resolvePreferredSubtitleTrackIndex(
    tracks.map((track) => ({
      language: track.language,
      label: track.label,
      isDefault: track.mode === 'showing',
    })),
    preference,
  );
  tracks.forEach((track, index) => {
    track.mode = !enabled
      ? 'disabled'
      : index === selectedIndex
        ? 'showing'
        : 'hidden';
  });
  return enabled ? selectedIndex : -1;
}
