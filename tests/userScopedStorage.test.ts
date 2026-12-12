import test from 'node:test';
import assert from 'node:assert/strict';
import { canReuseCachedUserData, getUserScopedStorageKey } from '../src/utils/userScopedStorage.ts';

test('uses separate local storage keys for each signed-in account', () => {
  assert.equal(getUserScopedStorageKey('miltvplus_playback_preferences_v1', 'user-a'), 'miltvplus_playback_preferences_v1:user-a');
  assert.equal(getUserScopedStorageKey('miltvplus_playback_preferences_v1', 'user-b'), 'miltvplus_playback_preferences_v1:user-b');
  assert.equal(getUserScopedStorageKey('miltvplus_playback_preferences_v1', null), 'miltvplus_playback_preferences_v1');
});

test('allows guest cache reuse but rejects another account cached state', () => {
  assert.equal(canReuseCachedUserData(null, 'user-a'), true);
  assert.equal(canReuseCachedUserData('user-a', 'user-a'), true);
  assert.equal(canReuseCachedUserData('user-a', 'user-b'), false);
  assert.equal(canReuseCachedUserData('user-a', null), false);
});


test('does not treat a legacy signed-in cache without a user ID as guest data', () => {
  assert.equal(canReuseCachedUserData(null, 'user-a', true), false);
  assert.equal(canReuseCachedUserData(undefined, null, true), false);
  assert.equal(canReuseCachedUserData(null, 'user-a', false), true);
});
