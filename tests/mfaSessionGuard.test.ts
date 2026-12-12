import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldDeferCloudSync, shouldDeferPrivateAccountData } from '../src/utils/mfaSessionGuard.ts';

test('defers account sync when an enrolled TOTP factor requires AAL2', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: true, assuranceCheckFailed: false }), true);
});

test('fails closed when Supabase cannot confirm the session assurance level', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: false, assuranceCheckFailed: true }), true);
});

test('allows cloud sync only after assurance is confirmed and no challenge is pending', () => {
  assert.equal(shouldDeferCloudSync({ requiresMfaChallenge: false, assuranceCheckFailed: false }), false);
});

test('uses verified Supabase TOTP factors as the source of truth for MFA status', async () => {
  const { hasVerifiedTotpFactor } = await import('../src/utils/mfaSessionGuard.ts');
  assert.equal(hasVerifiedTotpFactor([]), false);
  assert.equal(hasVerifiedTotpFactor([{ status: 'unverified' }]), false);
  assert.equal(hasVerifiedTotpFactor([{ status: 'verified' }]), true);
  assert.equal(hasVerifiedTotpFactor([{ status: 'unverified' }, { status: 'verified' }]), true);
});


test('allows a backup authenticator only after AAL2 is confirmed', async () => {
  const { canEnrollBackupTotp } = await import('../src/utils/mfaSessionGuard.ts');
  assert.equal(canEnrollBackupTotp({ factorsLoaded: false, assurance: 'aal2', verifiedFactorCount: 1 }), false);
  assert.equal(canEnrollBackupTotp({ factorsLoaded: true, assurance: 'aal1', verifiedFactorCount: 1 }), false);
  assert.equal(canEnrollBackupTotp({ factorsLoaded: true, assurance: 'unknown', verifiedFactorCount: 1 }), false);
  assert.equal(canEnrollBackupTotp({ factorsLoaded: true, assurance: 'aal2', verifiedFactorCount: 0 }), false);
  assert.equal(canEnrollBackupTotp({ factorsLoaded: true, assurance: 'aal2', verifiedFactorCount: 1 }), true);
});


test('selects only a verified TOTP factor for a session challenge', async () => {
  const { isVerifiedTotpFactor } = await import('../src/utils/mfaSessionGuard.ts');
  const factors = [
    { id: 'primary', status: 'verified' },
    { id: 'pending', status: 'unverified' },
    { id: 'backup', status: 'verified' },
  ];
  assert.equal(isVerifiedTotpFactor(factors, 'primary'), true);
  assert.equal(isVerifiedTotpFactor(factors, 'backup'), true);
  assert.equal(isVerifiedTotpFactor(factors, 'pending'), false);
  assert.equal(isVerifiedTotpFactor(factors, 'missing'), false);
});

test('returns every verified TOTP factor so login can offer the backup authenticator', async () => {
  const { getVerifiedTotpFactors } = await import('../src/utils/mfaSessionGuard.ts');
  const factors = [
    { id: 'primary', status: 'verified' },
    { id: 'pending', status: 'unverified' },
    { id: 'backup', status: 'verified' },
    { id: '', status: 'verified' },
  ];
  assert.deepEqual(getVerifiedTotpFactors(factors).map((factor) => factor.id), ['primary', 'backup']);
});


test('does not restore local account cache before MFA or when assurance cannot be confirmed', () => {
  assert.equal(shouldDeferPrivateAccountData({ requiresMfaChallenge: true, assuranceCheckFailed: false }), true);
  assert.equal(shouldDeferPrivateAccountData({ requiresMfaChallenge: false, assuranceCheckFailed: true }), true);
});

test('allows local account cache only after the session assurance gate is clear', () => {
  assert.equal(shouldDeferPrivateAccountData({ requiresMfaChallenge: false, assuranceCheckFailed: false }), false);
});
