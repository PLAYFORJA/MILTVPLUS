import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveHlsPlaybackEngine } from '../src/utils/hlsPlaybackEngine.ts';

test('honors native HLS preference when the media element supports HLS', () => {
  assert.equal(resolveHlsPlaybackEngine({
    preferNativeHls: true,
    nativeHlsSupported: true,
    hlsJsSupported: true,
  }), 'native');
});

test('falls back to hls.js when native HLS is preferred but the device cannot play it', () => {
  assert.equal(resolveHlsPlaybackEngine({
    preferNativeHls: true,
    nativeHlsSupported: false,
    hlsJsSupported: true,
  }), 'hls-js');
});

test('prefers hls.js on balanced profiles when Media Source Extensions are available', () => {
  assert.equal(resolveHlsPlaybackEngine({
    preferNativeHls: false,
    nativeHlsSupported: true,
    hlsJsSupported: true,
  }), 'hls-js');
});

test('uses native HLS when hls.js is unavailable but the media element supports HLS', () => {
  assert.equal(resolveHlsPlaybackEngine({
    preferNativeHls: false,
    nativeHlsSupported: true,
    hlsJsSupported: false,
  }), 'native');
});

test('reports unsupported only when neither HLS engine is available', () => {
  assert.equal(resolveHlsPlaybackEngine({
    preferNativeHls: true,
    nativeHlsSupported: false,
    hlsJsSupported: false,
  }), 'unsupported');
});
