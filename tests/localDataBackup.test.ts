import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLocalDataBackup } from '../src/utils/localDataBackup.ts';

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
    favorites: [{ id: 'fav-1', name: 'Canal de prueba', streamUrl: 'https://example.test/live.m3u8', group: 'Noticias' }],
    customChannels: [{ id: 'custom-1', name: 'Canal propio', streamUrl: 'https://example.test/custom.m3u8', group: 'Personal', isCustom: true }],
    watchHistory: [{ channelId: 'fav-1', channelName: 'Canal de prueba', watchedAt: '2026-12-19T10:00:00.000Z' }],
    parentalPin: 'must-never-be-imported',
  };
}

test('accepts a valid local backup and always preserves the parental lock', () => {
  const parsed = parseLocalDataBackup(validBackup());
  assert.equal(parsed.preferences.privacy.parentalLockEnabled, true);
  assert.equal(parsed.preferences.playback.playbackSpeed, 1.5);
  assert.equal(parsed.favorites.length, 1);
  assert.equal(parsed.customChannels.length, 1);
  assert.equal(parsed.watchHistory.length, 1);
  assert.equal('parentalPin' in parsed, false);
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

test('rejects malformed channels and history before import', () => {
  const badChannel = validBackup() as unknown as Record<string, unknown>;
  badChannel.favorites = [{ id: 'broken', name: 'Missing URL', group: 'News' }];
  assert.throws(() => parseLocalDataBackup(badChannel), /canales o historial incompletos/);

  const badHistory = validBackup() as unknown as Record<string, unknown>;
  badHistory.watchHistory = [{ channelId: 'x', channelName: '', watchedAt: 'now' }];
  assert.throws(() => parseLocalDataBackup(badHistory), /canales o historial incompletos/);
});

test('rejects non-HTTP channel URLs before they can reach the player', () => {
  const backup = validBackup() as unknown as Record<string, unknown>;
  backup.customChannels = [{ id: 'unsafe', name: 'Unsafe', streamUrl: 'javascript:alert(1)', group: 'Personal' }];
  assert.throws(() => parseLocalDataBackup(backup), /canales o historial incompletos/);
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

test('settings expose a validated import and an explicit restore confirmation', () => {
  const source = readFileSync(new URL('../src/components/SettingsView.tsx', import.meta.url), 'utf8');
  assert.match(source, /parseLocalDataBackup/);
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
