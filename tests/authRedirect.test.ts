import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAuthRedirectUrl } from '../src/utils/authRedirect.ts';

test('uses the configured HTTPS app origin for password recovery', () => {
  assert.equal(
    resolveAuthRedirectUrl('https://miltvplus.vercel.app/auth/recovery', 'http://127.0.0.1:4173'),
    'https://miltvplus.vercel.app',
  );
});

test('blocks auth email flows from loopback origins when no public redirect is configured', () => {
  assert.throws(
    () => resolveAuthRedirectUrl(undefined, 'http://127.0.0.1:4173'),
    /AUTH_REDIRECT_DOMAIN_REQUIRED/,
  );
  assert.throws(
    () => resolveAuthRedirectUrl(undefined, 'http://localhost:3000'),
    /AUTH_REDIRECT_DOMAIN_REQUIRED/,
  );
});

test('blocks auth email flows from a Vercel preview when no public redirect is configured', () => {
  assert.throws(
    () => resolveAuthRedirectUrl(undefined, 'https://miltvplus-preview.vercel.app'),
    /AUTH_REDIRECT_DOMAIN_REQUIRED/,
  );
});

test('rejects insecure remote, malformed and credential-bearing redirect targets', () => {
  assert.equal(resolveAuthRedirectUrl('http://example.com', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
  assert.equal(resolveAuthRedirectUrl('not a URL', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
  assert.equal(resolveAuthRedirectUrl('https://user:pass@example.com', 'http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
});

test('allows HTTP only for loopback development origins and rejects other schemes', () => {
  assert.equal(resolveAuthRedirectUrl('http://localhost:4173/recovery', 'https://app.example.com'), 'http://localhost:4173');
  assert.equal(resolveAuthRedirectUrl('http://127.0.0.1:4173/recovery', 'https://app.example.com'), 'http://127.0.0.1:4173');
  assert.equal(resolveAuthRedirectUrl('ftp://localhost/recovery', 'https://app.example.com'), 'https://app.example.com');
  assert.equal(resolveAuthRedirectUrl('http://example.com/recovery', 'https://app.example.com'), 'https://app.example.com');
});
