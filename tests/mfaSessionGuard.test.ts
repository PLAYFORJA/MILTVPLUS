import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldDeferCloudSync } from '../src/utils/mfaSessionGuard.ts';

test('defers account sync when an enrolled TOTP factor requires AAL2', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: true, assuranceCheckFailed: false }), true);
});

test('fails closed when Supabase cannot confirm the session assurance level', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: false, assuranceCheckFailed: true }), true);
});

test('allows cloud sync only after assurance is confirmed and no challenge is pending', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: false, assuranceCheckFailed: false }), false);
});
