import test from 'node:test';
import assert from 'node:assert/strict';
import {
  audioLanguagePreferenceFromTrack,
  resolvePreferredAudioTrackIndex,
  resolvePreferredSubtitleTrackIndex,
} from '../src/utils/playbackTrackPreferences.ts';

test('selects the preferred language when the stream provides it', () => {
  const tracks = [
    { language: 'en-US', isDefault: true },
    { language: 'es-419' },
    { language: 'pt-BR' },
  ];
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'Español'), 1);
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'English'), 0);
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'Português'), 2);
});

test('falls back to the stream default and then its first track', () => {
  assert.equal(resolvePreferredAudioTrackIndex([
    { language: 'fr', isDefault: false },
    { language: 'de', isDefault: true },
  ], 'Español'), 1);
  assert.equal(resolvePreferredAudioTrackIndex([
    { language: 'fr', isDefault: false },
    { language: 'de', isDefault: false },
  ], 'Original'), 0);
  assert.equal(resolvePreferredAudioTrackIndex([], 'Original'), -1);
});

test('maps manually selected track languages to supported saved preferences', () => {
  assert.equal(audioLanguagePreferenceFromTrack('es-419'), 'Español');
  assert.equal(audioLanguagePreferenceFromTrack('en-US'), 'English');
  assert.equal(audioLanguagePreferenceFromTrack('pt-BR'), 'Português');
  assert.equal(audioLanguagePreferenceFromTrack('fr'), 'Original');
  assert.equal(audioLanguagePreferenceFromTrack(undefined), 'Original');
});


test('selects the requested subtitle language and falls back to the default track', () => {
  const tracks = [
    { language: 'en-US', label: 'English', isDefault: true },
    { language: 'es-419', label: 'Español latino' },
    { language: 'pt-BR', label: 'Português' },
    { language: 'fr', label: 'Français' },
    { language: 'de', label: 'Deutsch' },
    { language: 'ja', label: '日本語' },
  ];
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'es'), 1);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'pt'), 2);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'fr'), 3);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'de'), 4);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'ja'), 5);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'original'), 0);
});

test('subtitle selection falls back safely when the preferred language is absent', () => {
  assert.equal(resolvePreferredSubtitleTrackIndex([{ language: 'en', isDefault: false }, { language: 'pt', isDefault: true }], 'es'), 1);
  assert.equal(resolvePreferredSubtitleTrackIndex([{ language: 'en', isDefault: false }, { language: 'pt', isDefault: false }], 'es'), 0);
  assert.equal(resolvePreferredSubtitleTrackIndex([], 'es'), -1);
});
