import type {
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
  privacy: PrivacyState;
  appearance: AppearanceState;
  controls: ControlsRegionState;
  favorites: Channel[];
  history: WatchHistoryEntry[];
  customChannels: Channel[];
}

const APP_STORAGE_KEY = 'miltvplus_app_state_v3';
const PLAYBACK_STORAGE_KEY = 'miltvplus_playback_preferences_v1';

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

/**
 * Removes obsolete local state and remote subscriptions left by older installations.
 * Supported playback and offline application data is preserved.
 */
export async function cleanupLegacyLocalArtifacts(): Promise<void> {
  try {
    const previous = readJson<Record<string, unknown>>(APP_STORAGE_KEY);
    if (previous) {
      const appState = { ...previous };
      delete appState.account;
      delete appState.profiles;
      delete appState.profile;
      delete appState.activeProfileId;
      delete appState.currentProfile;
      delete appState.selectedProfile;
      const privacy = appState.privacy && typeof appState.privacy === 'object'
        ? { ...(appState.privacy as Record<string, unknown>) }
        : {};
      delete privacy.twoFactorEnabled;
      // The +18 PIN gate is mandatory; old preferences must not turn it off.
      privacy.parentalLockEnabled = true;
      appState.privacy = privacy;
      window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(appState));
    }

    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (!key) continue;
      const lower = key.toLowerCase();
      const isLegacyAccountKey = lower.startsWith('sb-')
        || lower.startsWith('miltvplus_auth_')
        || lower.startsWith('miltvplus_session_')
        || lower.startsWith('miltvplus_profile_')
        || lower === 'miltvplus_device_key_v1';
      const isLegacyNotificationKey = lower === 'miltvplus_notification_preferences_v1'
        || lower.startsWith('miltvplus_push_')
        || lower.includes('web_push');
      if (isLegacyAccountKey || isLegacyNotificationKey) {
        window.localStorage.removeItem(key);
      }
    }
  } catch (error) {
    console.warn('[MILTVPLUS] No se pudo completar la limpieza de datos anteriores:', error);
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      const workerUrls = [
        registration.active?.scriptURL,
        registration.waiting?.scriptURL,
        registration.installing?.scriptURL,
      ].filter((url): url is string => Boolean(url));
      const isLegacyPushWorker = workerUrls.some((url) => {
        try {
          return new URL(url).pathname.endsWith('/push-sw.js');
        } catch {
          return false;
        }
      });

      // Never unsubscribe or unregister a Service Worker owned by another feature or site.
      if (!isLegacyPushWorker) continue;

      try {
        const subscription = await registration.pushManager?.getSubscription();
        if (subscription) await subscription.unsubscribe();
      } catch {
        // Continue removing the legacy worker even when the browser refuses an unsubscribe.
      }

      try {
        await registration.unregister();
      } catch {
        // A failed unregister must not prevent cleanup of the remaining legacy registrations.
      }
    }
  } catch {
    // Service Worker cleanup is best-effort; local data migration has already completed.
  }
}

/** Clears only MILTVPLUS-owned local data. */
export function resetLocalPersistedState(): void {
  for (const key of [APP_STORAGE_KEY, PLAYBACK_STORAGE_KEY]) {
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      console.error('[MILTVPLUS] No se pudo borrar un dato local:', error);
    }
  }
  playbackPrefsCache = null;
}

/** Loads the complete application state from this device only. */
export async function loadPersistedState(defaults: PersistedAppState): Promise<PersistedAppState> {
  const parsed = readJson<Partial<PersistedAppState> & { account?: unknown }>(APP_STORAGE_KEY);
  if (!parsed) return defaults;
  const privacy = { ...(parsed.privacy || {}) } as Partial<PrivacyState> & { twoFactorEnabled?: unknown };
  delete privacy.twoFactorEnabled;

  return {
    privacy: { ...defaults.privacy, ...privacy, parentalLockEnabled: true },
    appearance: { ...defaults.appearance, ...parsed.appearance },
    controls: { ...defaults.controls, ...parsed.controls },
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : defaults.favorites,
    history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
    customChannels: Array.isArray(parsed.customChannels) ? parsed.customChannels : defaults.customChannels,
  };
}

/** Saves app state locally only. */
export async function savePersistedState(state: PersistedAppState): Promise<void> {
  writeJson(APP_STORAGE_KEY, {
    ...state,
    privacy: { ...state.privacy, parentalLockEnabled: true },
  });
}

let playbackPrefsCache: PlaybackPreferences | null = null;

export async function loadPlaybackPreferencesLocal(): Promise<PlaybackPreferences> {
  if (playbackPrefsCache) return playbackPrefsCache;
  const preferences = normalizePlaybackPreferences(
    readJson<Partial<PlaybackPreferences>>(PLAYBACK_STORAGE_KEY),
  );
  playbackPrefsCache = preferences;
  return preferences;
}

export async function savePlaybackPreferencesLocal(
  preferences: PlaybackPreferences,
): Promise<void> {
  const normalized = normalizePlaybackPreferences(preferences);
  writeJson(PLAYBACK_STORAGE_KEY, normalized);
  playbackPrefsCache = normalized;
}
