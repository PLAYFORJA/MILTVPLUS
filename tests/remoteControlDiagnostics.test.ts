import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_REMOTE_INPUT_HISTORY,
  appendRemoteInputEvent,
  classifyRemoteInputKey,
  createRemoteInputEvent,
  resolveRemoteInputKey,
  summarizeRemoteInputEvents,
} from '../src/utils/remoteControlDiagnostics.ts';

test('classifies D-pad, confirmation and Back key aliases received by TV browsers', () => {
  assert.equal(classifyRemoteInputKey('ArrowUp'), 'direction');
  assert.equal(classifyRemoteInputKey('Unidentified', 'ArrowLeft'), 'direction');
  assert.equal(classifyRemoteInputKey('Enter'), 'confirm');
  assert.equal(classifyRemoteInputKey('OK'), 'confirm');
  assert.equal(classifyRemoteInputKey('GoBack'), 'back');
  assert.equal(classifyRemoteInputKey('Escape'), 'back');
  assert.equal(classifyRemoteInputKey('Unidentified', 'BrowserBack'), 'back');
});

test('classifies legacy Android TV key codes when WebView omits key and code names', () => {
  assert.equal(classifyRemoteInputKey('Unidentified', '', 4), 'back');
  assert.equal(classifyRemoteInputKey('Unidentified', '', 19), 'direction');
  assert.equal(classifyRemoteInputKey('Unidentified', '', 23), 'confirm');
  assert.equal(classifyRemoteInputKey('Unidentified', '', 166), 'channel');
  assert.equal(classifyRemoteInputKey('Unidentified', '', 85), 'media');
  assert.equal(classifyRemoteInputKey('Unidentified', '', 24), 'volume');
});

test('normalizes legacy Android TV key codes for actual navigation and playback actions', () => {
  assert.equal(resolveRemoteInputKey('Unidentified', '', 4), 'Back');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 19), 'ArrowUp');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 21), 'ArrowLeft');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 23), 'Enter');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 85), 'MediaPlayPause');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 87), 'MediaTrackNext');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 126), 'MediaPlay');
  assert.equal(resolveRemoteInputKey('Unidentified', '', 166), 'ChannelUp');
  assert.equal(resolveRemoteInputKey('ArrowRight', '', 22), 'ArrowRight');
  assert.equal(resolveRemoteInputKey('Unidentified', 'BrowserBack', 4), 'BrowserBack');
});

test('application Back navigation and player shortcuts consume normalized Android TV keys', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../src/components/HlsPlayer.tsx', import.meta.url), 'utf8');
  assert.ok(app.includes('resolveRemoteInputKey(event.key, event.code, event.keyCode)'));
  assert.ok(app.includes("'Back'].includes(key)"));
  assert.ok(player.includes('resolveRemoteInputKey(e.key, e.code, e.keyCode)'));
  assert.ok(player.includes("key === 'MediaPlayPause'"));
  assert.ok(player.includes("key === 'Back' || key === 'BrowserBack'"));
});

test('classifies channel, media and volume controls without assuming they exist on every remote', () => {
  assert.equal(classifyRemoteInputKey('ChannelUp'), 'channel');
  assert.equal(classifyRemoteInputKey('PageDown'), 'channel');
  assert.equal(classifyRemoteInputKey('MediaPlayPause'), 'media');
  assert.equal(classifyRemoteInputKey('PlayPause'), 'media');
  assert.equal(classifyRemoteInputKey('MediaTrackNext'), 'media');
  assert.equal(classifyRemoteInputKey('AudioVolumeUp'), 'volume');
  assert.equal(classifyRemoteInputKey('Mute'), 'volume');
  assert.equal(classifyRemoteInputKey('Unidentified', 'KeyA'), 'other');
});

test('records key labels and repeat presses while keeping only a bounded in-memory history', () => {
  const first = createRemoteInputEvent({ key: 'ArrowUp', repeat: true, capturedAt: 100 });
  assert.equal(first.label, 'Flecha arriba');
  assert.equal(first.repeat, true);
  assert.equal(first.keyCode, null);
  assert.equal(first.capturedAt, 100);

  const androidBack = createRemoteInputEvent({ key: 'Unidentified', keyCode: 4, capturedAt: 101 });
  assert.equal(androidBack.label, 'Atrás');
  assert.equal(androidBack.category, 'back');
  assert.equal(androidBack.keyCode, 4);

  const history = Array.from({ length: MAX_REMOTE_INPUT_HISTORY + 4 }, (_, index) =>
    createRemoteInputEvent({ key: index % 2 ? 'Enter' : 'ArrowRight', capturedAt: index }),
  ).reduce((current, event) => appendRemoteInputEvent(current, event), [] as ReturnType<typeof createRemoteInputEvent>[]);

  assert.equal(history.length, MAX_REMOTE_INPUT_HISTORY);
  assert.equal(history[0].capturedAt, 4);
  assert.equal(history[history.length - 1].capturedAt, MAX_REMOTE_INPUT_HISTORY + 3);
});

test('summarizes only the bounded event history by interaction category', () => {
  const events = [
    createRemoteInputEvent({ key: 'ArrowUp' }),
    createRemoteInputEvent({ key: 'Enter' }),
    createRemoteInputEvent({ key: 'Escape' }),
    createRemoteInputEvent({ key: 'ChannelDown' }),
    createRemoteInputEvent({ key: 'MediaPlayPause' }),
    createRemoteInputEvent({ key: 'VolumeUp' }),
    createRemoteInputEvent({ key: 'KeyA' }),
  ];
  assert.deepEqual(summarizeRemoteInputEvents(events), {
    total: 7,
    direction: 1,
    confirm: 1,
    back: 1,
    channel: 1,
    media: 1,
    volume: 1,
    other: 1,
  });
});

test('the diagnostics screen exposes the real input test and clearly states the browser limitation', () => {
  const view = readFileSync(new URL('../src/components/DeviceDiagnosticsView.tsx', import.meta.url), 'utf8');
  const component = readFileSync(new URL('../src/components/RemoteControlTest.tsx', import.meta.url), 'utf8');
  assert.ok(view.includes('<RemoteControlTest />'));
  assert.match(component, /onKeyDown=\{handleKeyDown\}/);
  assert.match(component, /event\.nativeEvent\.keyCode/);
  assert.match(component, /item\.keyCode/);
  assert.match(component, /event\.stopPropagation\(\)/);
  assert.match(component, /no distingue si una tecla llegó desde el mando físico o desde un teclado/i);
  assert.equal(component.includes('localStorage'), false);
});
