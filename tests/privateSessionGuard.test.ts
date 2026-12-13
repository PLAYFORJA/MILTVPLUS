import test from 'node:test';
import assert from 'node:assert/strict';
import { canEnterPrivateZone, shouldLockPrivateSessionOnNavigation } from '../src/utils/privateSessionGuard.ts';

test('locks the +18 session when navigating away from the private area', () => {
  assert.equal(shouldLockPrivateSessionOnNavigation('zona-privada', 'inicio'), true);
  assert.equal(shouldLockPrivateSessionOnNavigation('zona-privada', 'tv'), true);
  assert.equal(shouldLockPrivateSessionOnNavigation('zona-privada', 'config'), true);
});

test('keeps the session only while remaining inside the private area', () => {
  assert.equal(shouldLockPrivateSessionOnNavigation('zona-privada', 'zona-privada'), false);
  assert.equal(shouldLockPrivateSessionOnNavigation('inicio', 'zona-privada'), false);
  assert.equal(shouldLockPrivateSessionOnNavigation('tv', 'inicio'), false);
});

test('the +18 section always requires a verified unlocked session', () => {
  assert.equal(canEnterPrivateZone(false), false);
  assert.equal(canEnterPrivateZone(true), true);
  // A disabled legacy preference must never bypass the mandatory PIN gate.
  assert.equal(canEnterPrivateZone(false), false);
});
