import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_LOCAL_DATA_BACKUP_FILE_BYTES,
  parseLocalDataBackup,
  parseLocalDataBackupText,
} from '../src/utils/localDataBackup.ts';

function validCineItem() {
  return {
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
}

function validBackup() {
  return {
    product: 'MILTVPLUS',
    schemaVersion: 1,
    exportType: 'local-device-data',
    preferences: {
      privacy: { dataAnalyticsEnabled: false, parentalLockEnabled: false, cookiesAccepted: true },
      appearance: { theme: 'oscuro', screenMode: 'dark', fontSize: 'large', visualEffects: true },
      controls: { remoteNavigationHints: true, autoPlayOnSelect: false, language: 'es', country: 'AR', timezone: 'America/Argentina/Cordoba' },
      playback: { playbackQuality: '720p', subtitlesEnabled: true, audioLanguage: 'Español', subtitleLanguage: 'es', playbackSpeed: 1.5 },
    },
    favorites: [
      { id: 'fav-1', name: 'Canal de prueba', streamUrl: 'https://example.test/live.m3u8', group: 'Noticias' },
      {
        id: 'tmdb-movie-42',
        name: 'Película guardada',
        streamUrl: '',
        group: 'Modo Cine · Drama',
        country: 'Argentina',
        countryCode: 'AR',
        cineItem: validCineItem(),
      },
    ],
    customChannels: [{ id: 'custom-1', name: 'Canal propio', streamUrl: 'https://example.test/custom.m3u8', group: 'Personal', isCustom: true }],
    watchHistory: [{ channelId: 'fav-1', channelName: 'Canal de prueba', watchedAt: '2026-12-19T10:00:00.000Z' }],
    parentalPin: 'must-never-be-imported',
  };
}

test('accepts valid local backups and preserves the mandatory parental lock', () => {
  const parsed = parseLocalDataBackup(validBackup());
  assert.equal(parsed.preferences.privacy.parentalLockEnabled, true);
  assert.equal(parsed.preferences.playback.playbackSpeed, 1.5);
  assert.equal(parsed.favorites.length, 2);
  assert.equal(parsed.customChannels.length, 1);
  assert.equal(parsed.watchHistory.length, 1);
  assert.equal('parentalPin' in parsed, false);
});

test('restores Cine favorites with an empty channel stream URL and preserves their validated detail', () => {
  const parsed = parseLocalDataBackup(validBackup());
  const favorite = parsed.favorites.find((channel) => channel.cineItem);
  assert.ok(favorite);
  assert.equal(favorite.streamUrl, '');
  assert.equal(favorite.cineItem?.id, 'tmdb-movie-42');
  assert.equal(favorite.cineItem?.tmdbId, 42);
  assert.equal(favorite.cineItem?.gradient, 'linear-gradient(155deg, #071a42, #040b1a)');
});

test('rejects unknown Cine quality badges and artwork themes with type-safe guards', () => {
  for (const [field, invalidValue] of [
    ['qualityBadge', '8K'],
    ['artTheme', 'unlisted-theme'],
  ] as const) {
    const backup = validBackup();
    const cineItem = backup.favorites[1].cineItem as unknown as Record<string, unknown>;
    cineItem[field] = invalidValue;
    assert.throws(() => parseLocalDataBackup(backup), /canales o historial incompletos/);
  }
});

test('rejects another product, unsupported schema versions and invalid export types', () => {
  for (const patch of [
    { product: 'OTHER' },
    { schemaVersion: 2 },
    { exportType: 'cloud-account-data' },
  ]) {
    assert.throws(() => parseLocalDataBackup({ ...validBackup(), ...patch }), /respaldo MILTVPLUS compatible/);
  }
});

test('rejects empty live-channel URLs unless a validated Cine detail accompanies the favorite', () => {
  const backup = validBackup();
  backup.favorites = [{ id: 'broken', name: 'Missing URL', streamUrl: '', group: 'Noticias' }];
  assert.throws(() => parseLocalDataBackup(backup), /canales o historial incompletos/);
});

test('rejects malformed channel and history records before import', () => {
  const badChannel = validBackup() as unknown as Record<string, unknown>;
  badChannel.favorites = [{ id: 'broken', name: 'Missing URL', group: 'News' }];
  assert.throws(() => parseLocalDataBackup(badChannel), /canales o historial incompletos/);

  const badHistory = validBackup() as unknown as Record<string, unknown>;
  badHistory.watchHistory = [{ channelId: 'x', channelName: '', watchedAt: 'now' }];
  assert.throws(() => parseLocalDataBackup(badHistory), /canales o historial incompletos/);
});

test('rejects unsafe optional media URLs instead of passing them through to the UI', () => {
  const backup = validBackup();
  (backup.favorites[0] as Record<string, unknown>).logoUrl = 'javascript:alert(1)';
  assert.throws(() => parseLocalDataBackup(backup), /canales o historial incompletos/);

  const unsafeCineBackup = validBackup();
  (unsafeCineBackup.favorites[1] as Record<string, unknown>).cineItem = {
    ...validCineItem(),
    posterUrl: 'data:text/html,<script>alert(1)</script>',
  };
  assert.throws(() => parseLocalDataBackup(unsafeCineBackup), /canales o historial incompletos/);
});

test('discards unrecognized fields rather than importing arbitrary nested data', () => {
  const backup = validBackup();
  (backup.favorites[0] as Record<string, unknown>).unexpectedAdminData = { role: 'admin' };
  const parsed = parseLocalDataBackup(backup);
  assert.equal('unexpectedAdminData' in parsed.favorites[0], false);
  assert.equal('parentalPin' in parsed, false);
});

test('rejects invalid time zones and malformed history dates', () => {
  const badTimezone = validBackup();
  badTimezone.preferences.controls.timezone = 'Mars/Olympus_Mons';
  assert.throws(() => parseLocalDataBackup(badTimezone), /zona horaria/);

  const badHistory = validBackup();
  badHistory.watchHistory = [{ channelId: 'x', channelName: 'Canal', watchedAt: 'not-a-date' }];
  assert.throws(() => parseLocalDataBackup(badHistory), /canales o historial incompletos/);
});

test('rejects oversized collections instead of importing an unbounded file', () => {
  const backup = validBackup();
  backup.watchHistory = Array.from({ length: 10001 }, (_, index) => ({
    channelId: String(index),
    channelName: 'Canal',
    watchedAt: '2026-12-19T10:00:00.000Z',
  }));
  assert.throws(() => parseLocalDataBackup(backup), /excede el límite de 10.000/);
});

test('normalizes invalid playback values to safe defaults', () => {
  const backup = validBackup();
  backup.preferences.playback.playbackSpeed = 99;
  const parsed = parseLocalDataBackup(backup);
  assert.equal(parsed.preferences.playback.playbackSpeed, 1);
});

test('parses bounded JSON text and reports malformed JSON clearly', () => {
  const text = JSON.stringify(validBackup());
  assert.equal(parseLocalDataBackupText(text).favorites.length, 2);
  assert.throws(() => parseLocalDataBackupText('{malformed'), /JSON válido/);
  assert.ok(MAX_LOCAL_DATA_BACKUP_FILE_BYTES > 0);
});

test('rejects JSON text exceeding the 25 MB import limit before parsing', () => {
  const tooLarge = ' '.repeat(MAX_LOCAL_DATA_BACKUP_FILE_BYTES + 1);
  assert.throws(() => parseLocalDataBackupText(tooLarge), /25 MB/);
});

test('settings expose a validated import and an explicit restore confirmation', () => {
  const source = readFileSync(new URL('../src/components/SettingsView.tsx', import.meta.url), 'utf8');
  assert.match(source, /parseLocalDataBackupText/);
  assert.ok(source.includes('accept="application/json,.json"'));
  assert.match(source, /Restaurar respaldo/);
  assert.match(source, /setPendingLocalImport\(null\)/);
});

test('app restore writes playback and app state safely without touching the local PIN', () => {
  const source = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(source, /onImportLocalData=\{async/);
  assert.match(source, /parentalLockEnabled: true/);
  assert.match(source, /savePlaybackPreferencesLocal\(previousPlayback\)/);
  assert.match(source, /await savePersistedState\(nextState\)/);
});
