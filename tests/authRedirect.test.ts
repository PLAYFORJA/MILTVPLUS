import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAuthRedirectUrl } from '../src/utils/authRedirect.ts';

test('uses the configured HTTPS app origin for password recovery', () => {
  assert.equal(
    resolveAuthRedirectUrl('https://miltvplus.vercel.app/auth/recovery', 'http://127.0.0.1:4173'),
    'https://miltvplus.vercel.app',
  );
});

test('falls back to the current origin when no redirect is configured', () => {
  assert.equal(resolveAuthRedirectUrl(undefined, 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
});

test('rejects insecure remote, malformed and credential-bearing redirect targets', () => {
  assert.equal(resolveAuthRedirectUrl('http://example.com', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
  assert.equal(resolveAuthRedirectUrl('not a URL', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
  assert.equal(resolveAuthRedirectUrl('https://user:pass@example.com', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
});
