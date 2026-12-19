import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('player persists every playback preference through the serialized writer', () => {
  const source = readFileSync(new URL('../src/components/HlsPlayer.tsx', import.meta.url), 'utf8');
  assert.match(source, /createSerializedWriter\(savePlaybackPreferencesLocal\)/);
  assert.match(source, /savePreferencesQueueRef\.current\(nextPreferences\)/);
  assert.doesNotMatch(source, /void savePlaybackPreferencesLocal\(nextPreferences\)/);
  assert.ok((source.match(/savePreferencesQueueRef\.current\(nextPreferences\)/g) || []).length >= 4);
});
