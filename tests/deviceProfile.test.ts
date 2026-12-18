import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDeviceKind, resolvePerformanceMode } from '../src/utils/deviceProfile.ts';

test('classifies Android TV and non-mobile Android boxes as Android TV devices', () => {
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Linux; Android 11; Android TV)', 'Linux armv8l', false), 'android-tv-box');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Linux; Android 10; AFTMM Build)', 'Linux armv7l', false), 'android-tv-box');
});

test('keeps Samsung/LG Smart TV classification separate from Android TV', () => {
  assert.equal(classifyDeviceKind('Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0)', 'Linux armv7l', false), 'smart-tv');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Web0S; Linux/SmartTV)', 'Linux armv7l', false), 'smart-tv');
});

test('classifies phones, tablets, desktop, and unknown user agents', () => {
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Linux; Android 14; Pixel) Mobile', 'Linux arm64', true), 'mobile');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Linux; Android 14; Tablet)', 'Linux arm64', true), 'tablet');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', false), 'desktop');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'MacIntel', true, 1), 'desktop');
  assert.equal(classifyDeviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'MacIntel', true, 5), 'tablet');
  assert.equal(classifyDeviceKind('', 'Desconocida', false), 'unknown');
});

test('selects lite performance mode on a two-core desktop like the reference Windows PC', () => {
  assert.equal(resolvePerformanceMode({
    cores: 2,
    memoryGb: 8,
    isTv: false,
    kind: 'desktop',
    saveData: false,
  }), 'lite');
});

test('keeps balanced mode on capable desktops and uses lite mode for constrained TVs or data saver', () => {
  assert.equal(resolvePerformanceMode({
    cores: 4,
    memoryGb: 8,
    isTv: false,
    kind: 'desktop',
    saveData: false,
  }), 'balanced');
  assert.equal(resolvePerformanceMode({
    cores: null,
    memoryGb: null,
    isTv: true,
    kind: 'android-tv-box',
    saveData: false,
  }), 'lite');
  assert.equal(resolvePerformanceMode({
    cores: 8,
    memoryGb: 16,
    isTv: false,
    kind: 'desktop',
    saveData: true,
  }), 'lite');
});
