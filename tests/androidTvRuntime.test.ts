import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Android supports portrait phones while retaining the Leanback TV launcher', () => {
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /android:screenOrientation="unspecified"/);
  assert.match(manifest, /android\.software\.leanback/);
  assert.match(manifest, /android\.required="false"/);
  assert.match(manifest, /android\.category\.LEANBACK_LAUNCHER/);
});

test('Android native keep-screen-on is limited to Leanback TVs', () => {
  const activity = readFileSync('android/app/src/main/java/com/playforja/miltvplus/MainActivity.java', 'utf8');
  assert.match(activity, /hasSystemFeature\(PackageManager\.FEATURE_LEANBACK\)/);
  assert.match(activity, /addFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/);
  assert.match(activity, /clearFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/);
});

test('the player requests and releases a Screen Wake Lock only while playing', () => {
  const player = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  assert.match(player, /wakeLockApi\.request\('screen'\)/);
  assert.match(player, /document\.addEventListener\('visibilitychange'/);
  assert.match(player, /current\.release\(\)/);
  assert.match(player, /\}, \[isPlaying\]\);/);
});
