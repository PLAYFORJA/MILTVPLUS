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
}

export const DEFAULT_PLAYBACK_PREFERENCES: PlaybackPreferences = {
  playbackQuality: 'auto',
  subtitlesEnabled: true,
  audioLanguage: 'Español',
  subtitleLanguage: 'original',
  playbackSpeed: 1,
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
  };
}

/** Live streams always remain at normal speed; the saved speed applies to on-demand playback. */
export function effectivePlaybackRate(
  isLive: boolean,
  savedSpeed: PlaybackPreferences['playbackSpeed'],
): PlaybackPreferences['playbackSpeed'] {
  return isLive ? 1 : savedSpeed;
}

export function playbackQualityFromHeight(height: number): PlaybackPreferences['playbackQuality'] {
  if (!Number.isFinite(height) || height <= 0) return 'auto';
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  return '480p';
}
