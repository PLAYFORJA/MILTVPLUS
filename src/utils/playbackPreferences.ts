export type PlaybackQuality = 'auto' | '1080p' | '720p' | '480p';
export type PlaybackAudioLanguage = 'Español' | 'English' | 'Português' | 'Original';
export type PlaybackSubtitleLanguage = 'original' | 'es' | 'en' | 'pt' | 'fr' | 'de' | 'it' | 'ja';
export type PlaybackSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export interface PlaybackPreferences {
  playbackQuality: PlaybackQuality;
  subtitlesEnabled: boolean;
  audioLanguage: PlaybackAudioLanguage;
  subtitleLanguage: PlaybackSubtitleLanguage;
  playbackSpeed: PlaybackSpeed;
  volume: number;
  muted: boolean;
}

export interface PlaybackVideoLevel {
  index: number;
  height: number;
}

export const DEFAULT_PLAYBACK_PREFERENCES: PlaybackPreferences = {
  playbackQuality: 'auto',
  subtitlesEnabled: true,
  audioLanguage: 'Español',
  subtitleLanguage: 'original',
  playbackSpeed: 1,
  volume: 85,
  muted: false,
};

const PLAYBACK_QUALITIES = new Set<PlaybackQuality>(['auto', '1080p', '720p', '480p']);
const AUDIO_LANGUAGES = new Set<PlaybackAudioLanguage>(['Español', 'English', 'Português', 'Original']);
const SUBTITLE_LANGUAGES = new Set<PlaybackSubtitleLanguage>(['original', 'es', 'en', 'pt', 'fr', 'de', 'it', 'ja']);
const PLAYBACK_SPEEDS = new Set<number>([0.5, 0.75, 1, 1.25, 1.5, 2]);

/** Validate values coming from localStorage or the database before they reach the player. */
export function normalizePlaybackPreferences(
  value: Partial<Record<keyof PlaybackPreferences, unknown>> | null | undefined,
  fallback: PlaybackPreferences = DEFAULT_PLAYBACK_PREFERENCES,
): PlaybackPreferences {
  const quality = value?.playbackQuality;
  const language = value?.audioLanguage;
  const subtitleLanguage = value?.subtitleLanguage;
  const speed = typeof value?.playbackSpeed === 'number'
    ? value.playbackSpeed
    : Number(value?.playbackSpeed);
  const volume = typeof value?.volume === 'number'
    ? value.volume
    : Number(value?.volume);

  return {
    playbackQuality: typeof quality === 'string' && PLAYBACK_QUALITIES.has(quality as PlaybackQuality)
      ? quality as PlaybackQuality
      : fallback.playbackQuality,
    subtitlesEnabled: typeof value?.subtitlesEnabled === 'boolean'
      ? value.subtitlesEnabled
      : fallback.subtitlesEnabled,
    audioLanguage: typeof language === 'string' && AUDIO_LANGUAGES.has(language as PlaybackAudioLanguage)
      ? language as PlaybackAudioLanguage
      : fallback.audioLanguage,
    subtitleLanguage: typeof subtitleLanguage === 'string' && SUBTITLE_LANGUAGES.has(subtitleLanguage as PlaybackSubtitleLanguage)
      ? subtitleLanguage as PlaybackSubtitleLanguage
      : fallback.subtitleLanguage,
    playbackSpeed: Number.isFinite(speed) && PLAYBACK_SPEEDS.has(speed)
      ? speed as PlaybackSpeed
      : fallback.playbackSpeed,
    volume: Number.isFinite(volume) && volume >= 0 && volume <= 100
      ? Math.round(volume)
      : fallback.volume,
    muted: typeof value?.muted === 'boolean' ? value.muted : fallback.muted,
  };
}

/**
 * Select the best available HLS level for a user's requested quality.
 * It never chooses a level above the device cap; if the exact target is absent,
 * it chooses the closest lower level, or the lowest supported level when all
 * available levels exceed the requested target. Unknown-height levels are ignored.
 */
export function resolvePreferredPlaybackLevelIndex(
  levels: readonly PlaybackVideoLevel[],
  quality: PlaybackQuality,
  maxHeight = 1080,
): number {
  if (quality === 'auto') return -1;

  const safeMaxHeight = Number.isFinite(maxHeight) && maxHeight > 0 ? maxHeight : 1080;
  const targetHeight = Math.min(Number.parseInt(quality, 10), safeMaxHeight);
  const eligible = levels
    .filter((level) => Number.isInteger(level.index) && level.index >= 0
      && Number.isFinite(level.height) && level.height > 0 && level.height <= safeMaxHeight);

  if (eligible.length === 0) return -1;

  const atOrBelowTarget = eligible
    .filter((level) => level.height <= targetHeight)
    .sort((left, right) => right.height - left.height || left.index - right.index);
  if (atOrBelowTarget.length > 0) return atOrBelowTarget[0].index;

  return [...eligible]
    .sort((left, right) => left.height - right.height || left.index - right.index)[0].index;
}

export function playbackQualityFromHeight(height: number): PlaybackPreferences['playbackQuality'] {
  if (!Number.isFinite(height) || height <= 0) return 'auto';
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  return '480p';
}
