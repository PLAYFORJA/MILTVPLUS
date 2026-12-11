import test from 'node:test';
import assert from 'node:assert/strict';
import {
  audioLanguagePreferenceFromTrack,
  resolvePreferredAudioTrackIndex,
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
