import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNativeAudioTrackPreference,
  applyNativeSubtitleTrackPreference,
  audioLanguagePreferenceFromTrack,
  resolvePreferredAudioTrackIndex,
  resolveAudioTrackSelection,
  setNativeAudioTrackIndex,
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

test('uses track labels when audio language metadata is missing or unspecified', () => {
  const tracks = [
    { language: 'und', label: 'English Stereo', isDefault: true },
    { language: '', label: 'Español latino' },
    { language: undefined, label: 'Português (Brasil)' },
  ];
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'English'), 0);
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'Español'), 1);
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'Português'), 2);
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'Original'), 0);

  const nativeTracks = [
    { language: 'und', label: 'English Stereo', kind: 'main', enabled: true },
    { language: '', label: 'Español latino', kind: 'alternative', enabled: false },
  ];
  assert.equal(applyNativeAudioTrackPreference(nativeTracks, 'Español'), 1);
  assert.equal(nativeTracks[0].enabled, false);
  assert.equal(nativeTracks[1].enabled, true);
});

test('does not override an explicit unsupported language code with a misleading label', () => {
  const tracks = [
    { language: 'fr', label: 'English audio description' },
    { language: 'de', label: 'Deutsch', isDefault: true },
  ];
  assert.equal(resolvePreferredAudioTrackIndex(tracks, 'English'), 1);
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

test('automatic audio selection restores the source default and persists Original', () => {
  const tracks = [
    { language: 'es-419', isDefault: false },
    { language: 'en-US', isDefault: true },
    { language: 'pt-BR', isDefault: false },
  ];
  assert.deepEqual(resolveAudioTrackSelection(tracks, -1, 'Español'), {
    index: 1,
    preference: 'Original',
  });
});

test('manual audio selection persists the chosen language and safely handles invalid indexes', () => {
  const tracks = [
    { language: 'en-US', label: 'English' },
    { language: 'es-419', label: 'Español latino' },
  ];
  assert.deepEqual(resolveAudioTrackSelection(tracks, 1, 'English'), {
    index: 1,
    preference: 'Español',
  });
  assert.deepEqual(resolveAudioTrackSelection(tracks, 99, 'English'), {
    index: 0,
    preference: 'English',
  });
});

test('the audio automatic option remains selected while the source default track is active', () => {
  const player = readFileSync(new URL('../src/components/HlsPlayer.tsx', import.meta.url), 'utf8');
  assert.ok(player.includes("const [isAudioAutomatic, setIsAudioAutomatic] = useState(DEFAULT_PLAYBACK_PREFERENCES.audioLanguage === 'Original')"));
  assert.ok(player.includes('value={isAudioAutomatic ? -1 : currentAudioTrack}'));
  assert.ok(player.includes('setIsAudioAutomatic(requestedIndex === -1)'));
});

test('maps manually selected language codes and labels to supported saved preferences', () => {
  assert.equal(audioLanguagePreferenceFromTrack('es-419'), 'Español');
  assert.equal(audioLanguagePreferenceFromTrack('en-US'), 'English');
  assert.equal(audioLanguagePreferenceFromTrack('pt-BR'), 'Português');
  assert.equal(audioLanguagePreferenceFromTrack('spa'), 'Español');
  assert.equal(audioLanguagePreferenceFromTrack('eng'), 'English');
  assert.equal(audioLanguagePreferenceFromTrack('por'), 'Português');
  assert.equal(audioLanguagePreferenceFromTrack('', 'Español latino'), 'Español');
  assert.equal(audioLanguagePreferenceFromTrack('und', 'English Stereo'), 'English');
  assert.equal(audioLanguagePreferenceFromTrack('', 'Português (Brasil)'), 'Português');
  assert.equal(audioLanguagePreferenceFromTrack('fr'), 'Original');
  assert.equal(audioLanguagePreferenceFromTrack('fr', 'English audio description'), 'Original');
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


test('applies a saved audio language preference to native media tracks', () => {
  const tracks = [
    { language: 'en-US', label: 'English', kind: 'main', enabled: true },
    { language: 'es-419', label: 'Español latino', kind: 'alternative', enabled: false },
    { language: 'pt-BR', label: 'Português', kind: 'alternative', enabled: false },
  ];
  assert.equal(applyNativeAudioTrackPreference(tracks, 'Español'), 1);
  assert.equal(tracks[0].enabled, false);
  assert.equal(tracks[1].enabled, true);
  assert.equal(tracks[2].enabled, false);
});

test('native audio track preference falls back to the enabled track and can be changed manually', () => {
  const tracks = [
    { language: 'fr', label: 'Français', enabled: false },
    { language: 'de', label: 'Deutsch', enabled: true },
  ];
  assert.equal(applyNativeAudioTrackPreference(tracks, 'Español'), 1);
  assert.equal(setNativeAudioTrackIndex(tracks, 0), 0);
  assert.equal(tracks[0].enabled, true);
  assert.equal(tracks[1].enabled, false);
});


test('applies the saved subtitle language to native tracks and hides the alternatives', () => {
  const tracks = [
    { language: 'en-US', label: 'English', mode: 'showing' as const },
    { language: 'es-419', label: 'Español latino', mode: 'hidden' as const },
    { language: 'pt-BR', label: 'Português', mode: 'hidden' as const },
  ];
  assert.equal(applyNativeSubtitleTrackPreference(tracks, 'es', true), 1);
  assert.deepEqual(tracks.map((track) => track.mode), ['hidden', 'showing', 'hidden']);
});

test('native subtitle preference falls back to the currently showing track then first track', () => {
  const showing = [
    { language: 'en', label: 'English', mode: 'hidden' as const },
    { language: 'pt', label: 'Português', mode: 'showing' as const },
  ];
  assert.equal(applyNativeSubtitleTrackPreference(showing, 'fr', true), 1);
  assert.deepEqual(showing.map((track) => track.mode), ['hidden', 'showing']);

  const noDefault = [
    { language: 'en', label: 'English', mode: 'disabled' as const },
    { language: 'pt', label: 'Português', mode: 'hidden' as const },
  ];
  assert.equal(applyNativeSubtitleTrackPreference(noDefault, 'fr', true), 0);
  assert.deepEqual(noDefault.map((track) => track.mode), ['showing', 'hidden']);
});

test('disabling native subtitles turns every native track off and reports no selected track', () => {
  const tracks = [
    { language: 'en', label: 'English', mode: 'showing' as const },
    { language: 'es', label: 'Español', mode: 'hidden' as const },
  ];
  assert.equal(applyNativeSubtitleTrackPreference(tracks, 'es', false), -1);
  assert.deepEqual(tracks.map((track) => track.mode), ['disabled', 'disabled']);
});


test('subtitle selection never matches English inside the word French', () => {
  const tracks = [
    { language: 'fr', label: 'French' },
    { language: 'en', label: 'English' },
  ];
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'en'), 1);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'fr'), 0);
});

test('subtitle selection trusts explicit language codes over conflicting labels', () => {
  const tracks = [
    { language: 'fr', label: 'English subtitles' },
    { language: 'en-US', label: 'French subtitles' },
    { language: 'und', label: 'Português (Brasil)', isDefault: true },
  ];
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'en'), 1);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'fr'), 0);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'pt'), 2);
});

test('subtitle label fallback uses complete normalized words and supports Japanese labels', () => {
  const tracks = [
    { language: 'und', label: 'Français', isDefault: true },
    { language: '', label: '日本語' },
  ];
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'fr'), 0);
  assert.equal(resolvePreferredSubtitleTrackIndex(tracks, 'ja'), 1);
});

test('re-enabling native subtitles selects the requested language after tracks were disabled', () => {
  const tracks = [
    { language: 'en-US', label: 'English', mode: 'disabled' as const },
    { language: 'es-419', label: 'Español latino', mode: 'disabled' as const },
  ];
  assert.equal(applyNativeSubtitleTrackPreference(tracks, 'es', true), 1);
  assert.deepEqual(tracks.map((track) => track.mode), ['hidden', 'showing']);
});
