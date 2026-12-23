import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYBACK_PREFERENCES,
  normalizePlaybackPreferences,
  playbackQualityFromHeight,
} from '../src/utils/playbackPreferences.ts';

test('normalizes all supported playback preferences without changing valid values', () => {
  assert.deepEqual(normalizePlaybackPreferences({
    playbackQuality: '720p',
    subtitlesEnabled: false,
    audioLanguage: 'English',
    subtitleLanguage: 'fr',
    playbackSpeed: 1.5,
  }), {
    playbackQuality: '720p',
    subtitlesEnabled: false,
    audioLanguage: 'English',
    subtitleLanguage: 'fr',
    playbackSpeed: 1.5,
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
  }), {
    playbackQuality: '480p',
    subtitlesEnabled: false,
    audioLanguage: 'Original',
    subtitleLanguage: 'en',
    playbackSpeed: 0.75,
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
