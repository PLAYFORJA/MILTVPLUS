import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveScreenModePreference } from '../src/utils/appearancePreferences.ts';

test('automatic screen mode follows the current operating system color preference', () => {
  assert.equal(resolveScreenModePreference('auto', true), 'light');
  assert.equal(resolveScreenModePreference('auto', false), 'dark');
});

test('explicit screen mode overrides the operating system preference', () => {
  assert.equal(resolveScreenModePreference('light', false), 'light');
  assert.equal(resolveScreenModePreference('dark', true), 'dark');
});
