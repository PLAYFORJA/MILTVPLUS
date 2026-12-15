import type {
  AccountState,
  AppearanceState,
  Channel,
  ControlsRegionState,
  PrivacyState,
  WatchHistoryEntry,
} from '../types/tv';
import {
  DEFAULT_PLAYBACK_PREFERENCES,
  normalizePlaybackPreferences,
  type PlaybackPreferences,
} from '../utils/playbackPreferences';

export { DEFAULT_PLAYBACK_PREFERENCES };
export type { PlaybackPreferences };

export interface PersistedAppState {
  account: AccountState;
  privacy: PrivacyState;
  appearance: AppearanceState;
  controls: ControlsRegionState;
  favorites: Channel[];
  history: WatchHistoryEntry[];
  customChannels: Channel[];
}

export interface NotificationPreferences {
  newReleases: boolean;
  newMovies: boolean;
  newSeries: boolean;
  reminders: boolean;
  appUpdates: boolean;
  accountActivity: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  newReleases: true,
  newMovies: true,
  newSeries: true,
  reminders: true,
  appUpdates: false,
  accountActivity: false,
};

const APP_STORAGE_KEY = 'miltvplus_app_state_v3';
const PLAYBACK_STORAGE_KEY = 'miltvplus_playback_preferences_v1';
const NOTIFICATION_STORAGE_KEY = 'miltvplus_notification_preferences_v1';

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('[MILTVPLUS] No se pudieron guardar los datos locales:', error);
    throw new Error('No hay espacio disponible o el almacenamiento local está bloqueado.');
  }
}

/** Clears only MILTVPLUS-owned local data. It never touches browser data from other sites. */
export function resetLocalPersistedState(): void {
  for (const key of [APP_STORAGE_KEY, PLAYBACK_STORAGE_KEY, NOTIFICATION_STORAGE_KEY, 'miltvplus_device_key_v1']) {
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      console.error('[MILTVPLUS] No se pudo borrar un dato local:', error);
    }
  }
  playbackPrefsCache = null;
}

/** Loads the app state from this device. Cloud/account options are accepted for compatibility and ignored. */
export async function loadPersistedState(
  defaults: PersistedAppState,
  _options: { includeCloud?: boolean; strictCloud?: boolean } = {},
): Promise<PersistedAppState> {
  void _options;
  const parsed = readJson<Partial<PersistedAppState>>(APP_STORAGE_KEY);
  if (!parsed) return defaults;

  const safePrivacy = { ...(parsed.privacy || {}) } as Partial<PrivacyState> & { parentalPin?: string };
  delete safePrivacy.parentalPin;

  return {
    account: { ...defaults.account, ...parsed.account, authUserId: null, email: '', signedIn: false },
    privacy: { ...defaults.privacy, ...safePrivacy },
    appearance: { ...defaults.appearance, ...parsed.appearance },
    controls: { ...defaults.controls, ...parsed.controls },
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : defaults.favorites,
    history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
    customChannels: Array.isArray(parsed.customChannels) ? parsed.customChannels : defaults.customChannels,
  };
}

/** Saves app state locally only. The legacy syncCloud argument is ignored intentionally. */
export async function savePersistedState(state: PersistedAppState, _syncCloud = false): Promise<void> {
  void _syncCloud;
  const localState: PersistedAppState = {
    ...state,
    account: { ...state.account, authUserId: null, email: '', signedIn: false },
  };
  writeJson(APP_STORAGE_KEY, localState);
}

function readLocalPreferences<T>(key: string, defaults: T): T {
  const stored = readJson<Partial<T>>(key);
  return stored ? { ...defaults, ...stored } : defaults;
}

let playbackPrefsCache: PlaybackPreferences | null = null;

export async function loadPlaybackPreferencesSupabase(): Promise<PlaybackPreferences> {
  if (playbackPrefsCache) return playbackPrefsCache;
  const preferences = normalizePlaybackPreferences(
    readLocalPreferences(PLAYBACK_STORAGE_KEY, DEFAULT_PLAYBACK_PREFERENCES),
  );
  playbackPrefsCache = preferences;
  return preferences;
}

export async function savePlaybackPreferencesSupabase(
  preferences: PlaybackPreferences,
): Promise<{ synced: boolean }> {
  const normalized = normalizePlaybackPreferences(preferences);
  writeJson(PLAYBACK_STORAGE_KEY, normalized);
  playbackPrefsCache = normalized;
  return { synced: false };
}

export async function loadNotificationPreferencesSupabase(): Promise<NotificationPreferences> {
  return readLocalPreferences(NOTIFICATION_STORAGE_KEY, DEFAULT_NOTIFICATION_PREFERENCES);
}

export async function saveNotificationPreferencesSupabase(
  preferences: NotificationPreferences,
): Promise<{ synced: boolean }> {
  writeJson(NOTIFICATION_STORAGE_KEY, preferences);
  return { synced: false };
}
