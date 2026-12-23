import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYBACK_PREFERENCES,
  normalizePlaybackPreferences,
  playbackQualityFromHeight,
  resolvePreferredPlaybackLevelIndex,
} from '../src/utils/playbackPreferences.ts';

test('normalizes all supported playback preferences without changing valid values', () => {
  assert.deepEqual(normalizePlaybackPreferences({
    playbackQuality: '720p',
    subtitlesEnabled: false,
    audioLanguage: 'English',
    subtitleLanguage: 'fr',
    playbackSpeed: 1.5,
    volume: 42,
    muted: true,
  }), {
    playbackQuality: '720p',
    subtitlesEnabled: false,
    audioLanguage: 'English',
    subtitleLanguage: 'fr',
    playbackSpeed: 1.5,
    volume: 42,
    muted: true,
  });
});

test('falls back for null, missing, unsupported and non-finite preference values', () => {
  assert.deepEqual(normalizePlaybackPreferences({
    playbackQuality: '2160p',
    subtitlesEnabled: null,
    audioLanguage: 'French',
    subtitleLanguage: 'xx',
    playbackSpeed: Number.NaN,
  }), DEFAULT_PLAYBACK_PREFERENCES);
  assert.deepEqual(normalizePlaybackPreferences({
    playbackQuality: null,
    subtitlesEnabled: undefined,
    audioLanguage: null,
    playbackSpeed: 'Infinity',
  }, {
    playbackQuality: '480p',
    subtitlesEnabled: false,
    audioLanguage: 'Original',
    subtitleLanguage: 'en',
    playbackSpeed: 0.75,
    volume: 61,
    muted: true,
  }), {
    playbackQuality: '480p',
    subtitlesEnabled: false,
    audioLanguage: 'Original',
    subtitleLanguage: 'en',
    playbackSpeed: 0.75,
    volume: 61,
    muted: true,
  });
});

test('accepts only the exact playback speed values supported by the player', () => {
  for (const speed of [0.5, 0.75, 1, 1.25, 1.5, 2]) {
    assert.equal(normalizePlaybackPreferences({ playbackSpeed: speed }).playbackSpeed, speed);
  }
  for (const speed of [0, 0.6, 1.1, 1.75, 3, -1]) {
    assert.equal(normalizePlaybackPreferences({ playbackSpeed: speed }).playbackSpeed, 1);
  }
});

test('maps selected HLS heights to persisted playback quality preferences', () => {
  assert.equal(playbackQualityFromHeight(2160), '1080p');
  assert.equal(playbackQualityFromHeight(1080), '1080p');
  assert.equal(playbackQualityFromHeight(900), '720p');
  assert.equal(playbackQualityFromHeight(720), '720p');
  assert.equal(playbackQualityFromHeight(480), '480p');
  assert.equal(playbackQualityFromHeight(Number.NaN), 'auto');
});


test('player exposes a persisted in-player playback speed selector', () => {
  const player = readFileSync(new URL('../src/components/HlsPlayer.tsx', import.meta.url), 'utf8');
  assert.ok(player.includes('aria-label="Velocidad de reproducción"'));
  assert.ok(player.includes('playbackSpeed: speed'));
  assert.ok(player.includes('videoRef.current.playbackRate = speed'));
  for (const speed of ['0.5', '0.75', '1.25', '1.5', '2']) {
    assert.ok(player.includes(`<option value="${speed}">`));
  }
});


test('normalizes volume bounds and mute state from persisted local values', () => {
  assert.equal(normalizePlaybackPreferences({ volume: 0 }).volume, 0);
  assert.equal(normalizePlaybackPreferences({ volume: 100 }).volume, 100);
  assert.equal(normalizePlaybackPreferences({ volume: 45.6 }).volume, 46);
  assert.equal(normalizePlaybackPreferences({ volume: -1 }).volume, DEFAULT_PLAYBACK_PREFERENCES.volume);
  assert.equal(normalizePlaybackPreferences({ volume: 101 }).volume, DEFAULT_PLAYBACK_PREFERENCES.volume);
  assert.equal(normalizePlaybackPreferences({ volume: Number.NaN }).volume, DEFAULT_PLAYBACK_PREFERENCES.volume);
  assert.equal(normalizePlaybackPreferences({ muted: true }).muted, true);
  assert.equal(normalizePlaybackPreferences({ muted: 'true' as unknown as boolean }).muted, false);
});

test('selects a quality level without exceeding the device cap or overshooting the requested height', () => {
  const levels = [
    { index: 0, height: 360 },
    { index: 1, height: 480 },
    { index: 2, height: 720 },
    { index: 3, height: 1080 },
  ];
  assert.equal(resolvePreferredPlaybackLevelIndex(levels, '480p', 1080), 1);
  assert.equal(resolvePreferredPlaybackLevelIndex(levels, '1080p', 720), 2);
  assert.equal(resolvePreferredPlaybackLevelIndex(levels, 'auto', 720), -1);
  assert.equal(resolvePreferredPlaybackLevelIndex([
    { index: 2, height: 720 },
    { index: 3, height: 1080 },
  ], '480p', 1080), 2, 'When no lower rendition exists, choose the lowest available rendition.');
  assert.equal(resolvePreferredPlaybackLevelIndex([{ index: 0, height: 0 }], '720p', 1080), -1);
});

test('player applies and persists volume/mute along with the other playback preferences', () => {
  const player = readFileSync(new URL('../src/components/HlsPlayer.tsx', import.meta.url), 'utf8');
  const settings = readFileSync(new URL('../src/components/SettingsExtendedViews.tsx', import.meta.url), 'utf8');
  assert.ok(player.includes('setVolume(preferences.volume)'));
  assert.ok(player.includes('setIsMuted(preferences.muted)'));
  assert.ok(player.includes('videoEl.muted = isMuted'));
  assert.ok(player.includes('videoEl.volume = volume / 100'));
  assert.ok(player.includes('persistPlaybackPreferencePatch({ muted: nextMuted })'));
  assert.ok(player.includes('volume: v'));
  assert.ok(settings.includes('Volumen preferido'));
  assert.ok(settings.includes('preferences.muted'));
});
