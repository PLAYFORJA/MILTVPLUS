import type {
  AppearanceState,
  Channel,
  ControlsRegionState,
  PrivacyState,
  WatchHistoryEntry,
} from '../types/tv';
import {
  normalizePlaybackPreferences,
  type PlaybackPreferences,
} from './playbackPreferences';

export interface LocalDataBackupPayload {
  preferences: {
    privacy: PrivacyState;
    appearance: AppearanceState;
    controls: ControlsRegionState;
    playback: PlaybackPreferences;
  };
  favorites: Channel[];
  customChannels: Channel[];
  watchHistory: WatchHistoryEntry[];
}

const MAX_BACKUP_ENTRIES = 10000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isHttpUrl(value: unknown): value is string {
  if (!isString(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:')
      && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isChannel(value: unknown): value is Channel {
  return isRecord(value)
    && isString(value.id) && value.id.length > 0
    && isString(value.name) && value.name.length > 0
    && isHttpUrl(value.streamUrl)
    && isString(value.group)
    && (value.fallbackUrls === undefined
      || (Array.isArray(value.fallbackUrls) && value.fallbackUrls.every(isHttpUrl)));
}

function isHistoryEntry(value: unknown): value is WatchHistoryEntry {
  return isRecord(value)
    && isString(value.channelId) && value.channelId.length > 0
    && isString(value.channelName) && value.channelName.length > 0
    && isString(value.watchedAt)
    && (value.streamUrl === undefined || isHttpUrl(value.streamUrl));
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`El respaldo no contiene una sección válida: ${label}.`);
  return value;
}

/**
 * Validate a local-device export before any application state is replaced.
 * The parental PIN is intentionally never read from or returned by this parser.
 */
export function parseLocalDataBackup(value: unknown): LocalDataBackupPayload {
  const root = requireRecord(value, 'archivo');
  if (root.product !== 'MILTVPLUS' || root.schemaVersion !== 1 || root.exportType !== 'local-device-data') {
    throw new Error('El archivo no es un respaldo MILTVPLUS compatible (versión 1).');
  }

  const preferences = requireRecord(root.preferences, 'preferencias');
  const privacy = requireRecord(preferences.privacy, 'privacidad');
  const appearance = requireRecord(preferences.appearance, 'apariencia');
  const controls = requireRecord(preferences.controls, 'controles');
  const playback = requireRecord(preferences.playback, 'reproducción');

  if (
    typeof privacy.dataAnalyticsEnabled !== 'boolean'
    || typeof privacy.cookiesAccepted !== 'boolean'
  ) throw new Error('Las preferencias de privacidad del respaldo están incompletas.');

  const themes = new Set(['azul-neon', 'morado', 'oscuro']);
  const screenModes = new Set(['auto', 'light', 'dark']);
  const fontSizes = new Set(['normal', 'large', 'xlarge']);
  if (
    !themes.has(String(appearance.theme))
    || !screenModes.has(String(appearance.screenMode))
    || !fontSizes.has(String(appearance.fontSize))
    || typeof appearance.visualEffects !== 'boolean'
  ) throw new Error('Las preferencias de apariencia del respaldo no son válidas.');

  if (
    typeof controls.remoteNavigationHints !== 'boolean'
    || typeof controls.autoPlayOnSelect !== 'boolean'
    || !isString(controls.language)
    || !isString(controls.country)
    || !isString(controls.timezone)
  ) throw new Error('Las preferencias de controles y región del respaldo no son válidas.');

  const favorites = root.favorites;
  const customChannels = root.customChannels;
  const watchHistory = root.watchHistory;
  if (
    !Array.isArray(favorites) || favorites.length > MAX_BACKUP_ENTRIES || !favorites.every(isChannel)
    || !Array.isArray(customChannels) || customChannels.length > MAX_BACKUP_ENTRIES || !customChannels.every(isChannel)
    || !Array.isArray(watchHistory) || watchHistory.length > MAX_BACKUP_ENTRIES || !watchHistory.every(isHistoryEntry)
  ) throw new Error('El respaldo contiene canales o historial incompletos o excede el límite de 10.000 elementos por sección.');

  return {
    preferences: {
      privacy: {
        dataAnalyticsEnabled: privacy.dataAnalyticsEnabled,
        parentalLockEnabled: true,
        cookiesAccepted: privacy.cookiesAccepted,
      },
      appearance: {
        theme: appearance.theme as AppearanceState['theme'],
        screenMode: appearance.screenMode as AppearanceState['screenMode'],
        fontSize: appearance.fontSize as AppearanceState['fontSize'],
        visualEffects: appearance.visualEffects,
      },
      controls: {
        remoteNavigationHints: controls.remoteNavigationHints,
        autoPlayOnSelect: controls.autoPlayOnSelect,
        language: controls.language,
        country: controls.country,
        timezone: controls.timezone,
      },
      playback: normalizePlaybackPreferences(playback),
    },
    favorites: favorites.map((channel) => ({ ...channel })),
    customChannels: customChannels.map((channel) => ({ ...channel })),
    watchHistory: watchHistory.map((entry) => ({ ...entry })),
  };
}
