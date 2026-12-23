import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanupLegacyLocalArtifacts,
  loadPersistedState,
  loadPlaybackPreferencesLocal,
  resetLocalPersistedState,
  savePersistedState,
  DEFAULT_PLAYBACK_PREFERENCES,
  type PersistedAppState,
} from '../src/lib/localState.ts';
import type { Channel, CineItem } from '../src/types/tv.ts';

class MemoryStorage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  key(index: number): string | null {
    return Array.from(this.values.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, String(value));
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  clear(): void {
    this.values.clear();
  }
}

const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
let storage: MemoryStorage;

const defaults: PersistedAppState = {
  privacy: {
    dataAnalyticsEnabled: false,
    parentalLockEnabled: true,
    cookiesAccepted: false,
  },
  appearance: {
    theme: 'oscuro',
    screenMode: 'dark',
    fontSize: 'normal',
    visualEffects: true,
  },
  controls: {
    remoteNavigationHints: true,
    autoPlayOnSelect: true,
    language: 'Español',
    country: 'Argentina',
    timezone: 'America/Argentina/Buenos_Aires',
  },
  favorites: [],
  history: [],
  customChannels: [],
};

beforeEach(() => {
  storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage: storage },
  });
});

afterEach(() => {
  resetLocalPersistedState();
  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'window');
  }
});

test('legacy cleanup removes account, MFA and push artifacts without deleting the parental PIN', async () => {
  storage.setItem('miltvplus_app_state_v3', JSON.stringify({
    ...defaults,
    account: { username: 'old-account', profiles: [{ id: 'nested-legacy-profile' }] },
    profiles: [{ id: 'legacy-profile', name: 'Perfil antiguo' }],
    activeProfileId: 'legacy-profile',
    currentProfile: { id: 'legacy-profile' },
    privacy: { ...defaults.privacy, parentalLockEnabled: false, twoFactorEnabled: true },
    favorites: [{ id: 'saved-live', name: 'Canal', streamUrl: 'https://example.com/live.m3u8', group: 'Noticias' }],
  }));
  storage.setItem('sb-project-auth-token', 'legacy-session');
  storage.setItem('miltvplus_auth_session_v1', 'legacy-session');
  storage.setItem('miltvplus_profile_main', 'legacy-profile');
  storage.setItem('miltvplus_notification_preferences_v1', '{}');
  storage.setItem('miltvplus_push_subscription_v1', '{}');
  storage.setItem('miltvplus_web_push_endpoint', 'legacy-endpoint');
  storage.setItem('miltvplus_playback_preferences_v1', JSON.stringify(DEFAULT_PLAYBACK_PREFERENCES));
  storage.setItem('miltvplus.parental-pin.v1', 'salt:hash');

  await cleanupLegacyLocalArtifacts();

  const cleaned = JSON.parse(storage.getItem('miltvplus_app_state_v3') || 'null');
  assert.equal(Object.hasOwn(cleaned, 'account'), false);
  assert.equal(Object.hasOwn(cleaned, 'profiles'), false);
  assert.equal(Object.hasOwn(cleaned, 'activeProfileId'), false);
  assert.equal(Object.hasOwn(cleaned, 'currentProfile'), false);
  assert.equal(Object.hasOwn(cleaned.privacy, 'twoFactorEnabled'), false);
  assert.equal(cleaned.privacy.parentalLockEnabled, true);
  assert.equal(cleaned.favorites[0].id, 'saved-live');
  for (const key of [
    'sb-project-auth-token',
    'miltvplus_auth_session_v1',
    'miltvplus_profile_main',
    'miltvplus_notification_preferences_v1',
    'miltvplus_push_subscription_v1',
    'miltvplus_web_push_endpoint',
  ]) {
    assert.equal(storage.getItem(key), null, key + ' should be removed');
  }
  assert.equal(storage.getItem('miltvplus.parental-pin.v1'), 'salt:hash');
  assert.notEqual(storage.getItem('miltvplus_playback_preferences_v1'), null);
});

test('legacy cleanup leaves unrelated Service Worker push subscriptions untouched', async () => {
  let legacySubscriptionLookups = 0;
  let legacyUnsubscribes = 0;
  let legacyUnregisters = 0;
  let unrelatedSubscriptionLookups = 0;
  let unrelatedUnregisters = 0;

  const registrations = [
    {
      active: { scriptURL: 'https://miltvplus.test/push-sw.js' },
      pushManager: {
        getSubscription: async () => {
          legacySubscriptionLookups += 1;
          return { unsubscribe: async () => { legacyUnsubscribes += 1; return true; } };
        },
      },
      unregister: async () => { legacyUnregisters += 1; return true; },
    },
    {
      active: { scriptURL: 'https://miltvplus.test/other-feature-sw.js' },
      pushManager: {
        getSubscription: async () => {
          unrelatedSubscriptionLookups += 1;
          return { unsubscribe: async () => true };
        },
      },
      unregister: async () => { unrelatedUnregisters += 1; return true; },
    },
  ] as unknown as ServiceWorkerRegistration[];

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { serviceWorker: { getRegistrations: async () => registrations } },
  });

  try {
    await cleanupLegacyLocalArtifacts();
    assert.equal(legacySubscriptionLookups, 1);
    assert.equal(legacyUnsubscribes, 1);
    assert.equal(legacyUnregisters, 1);
    assert.equal(unrelatedSubscriptionLookups, 0);
    assert.equal(unrelatedUnregisters, 0);
  } finally {
    if (originalNavigatorDescriptor) {
      Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'navigator');
    }
  }
});

test('loads and saves the mandatory parental lock as enabled even when old state says disabled', async () => {
  storage.setItem('miltvplus_app_state_v3', JSON.stringify({
    ...defaults,
    privacy: { ...defaults.privacy, parentalLockEnabled: false },
  }));

  const loaded = await loadPersistedState(defaults);
  assert.equal(loaded.privacy.parentalLockEnabled, true);

  await savePersistedState({
    ...loaded,
    privacy: { ...loaded.privacy, parentalLockEnabled: false },
  });
  const saved = JSON.parse(storage.getItem('miltvplus_app_state_v3') || 'null');
  assert.equal(saved.privacy.parentalLockEnabled, true);
});

test('general reset clears app and playback preferences but preserves the +18 parental PIN', async () => {
  storage.setItem('miltvplus_app_state_v3', JSON.stringify(defaults));
  storage.setItem('miltvplus_playback_preferences_v1', JSON.stringify({
    ...DEFAULT_PLAYBACK_PREFERENCES,
    playbackSpeed: 1.5,
    volume: 37,
    muted: true,
  }));
  storage.setItem('miltvplus.parental-pin.v1', 'salt:hash');
  storage.setItem('unrelated-site-setting', 'preserved');

  const restoredPlayback = await loadPlaybackPreferencesLocal();
  assert.equal(restoredPlayback.playbackSpeed, 1.5);
  assert.equal(restoredPlayback.volume, 37);
  assert.equal(restoredPlayback.muted, true);
  resetLocalPersistedState();

  assert.equal(storage.getItem('miltvplus_app_state_v3'), null);
  assert.equal(storage.getItem('miltvplus_playback_preferences_v1'), null);
  assert.equal(storage.getItem('miltvplus.parental-pin.v1'), 'salt:hash');
  assert.equal(storage.getItem('unrelated-site-setting'), 'preserved');
  assert.deepEqual(await loadPlaybackPreferencesLocal(), DEFAULT_PLAYBACK_PREFERENCES);
});

test('local persistence keeps Cine catalog metadata so favorites can reopen the same detail', async () => {
  const cineItem: CineItem = {
    id: 'tmdb-movie-42',
    tmdbId: 42,
    externalId: '42',
    provider: 'tmdb',
    mediaType: 'movie',
    title: 'Película guardada',
    kind: 'Película',
    year: '2026',
    genre: 'Drama',
    categories: ['Todo', 'Películas', 'Drama'],
    duration: 'Duración disponible en ficha',
    ageRating: 'Consultar ficha regional',
    qualityBadge: 'TMDB',
    techTags: [],
    cast: [],
    synopsis: 'Ficha guardada localmente.',
    streamUrl: '',
    trailerUrl: '',
    gradient: 'linear-gradient(155deg, #071a42, #040b1a)',
    artTheme: 'future',
    availableCountryCode: 'AR',
    availableCountryName: 'Argentina',
  };
  const favorite: Channel = {
    id: cineItem.id,
    name: cineItem.title,
    group: 'Modo Cine · Drama',
    country: 'Argentina',
    countryCode: 'AR',
    streamUrl: '',
    cineItem,
  };

  await savePersistedState({ ...defaults, favorites: [favorite] });
  const loaded = await loadPersistedState(defaults);
  assert.deepEqual(loaded.favorites[0]?.cineItem, cineItem);
  assert.equal(loaded.favorites[0]?.countryCode, 'AR');
});
