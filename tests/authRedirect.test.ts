import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAuthRedirectUrl } from '../src/utils/authRedirect.ts';

test('uses the configured public HTTPS app origin for password recovery', () => {
  assert.equal(
    resolveAuthRedirectUrl('https://miltvplus.com/auth/recovery', 'http://127.0.0.1:4173'),
    'https://miltvplus.com',
  );
});

test('uses the current public HTTPS origin when no explicit redirect is configured', () => {
  assert.equal(
    resolveAuthRedirectUrl(undefined, 'https://miltvplus.com'),
    'https://miltvplus.com',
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

test('allows only the verified public production Vercel alias for auth email flows', () => {
  assert.equal(
    resolveAuthRedirectUrl(undefined, 'https://miltvplus-preview.vercel.app'),
    'https://miltvplus-preview.vercel.app',
  );
  assert.equal(
    resolveAuthRedirectUrl('https://miltvplus-preview.vercel.app/auth/recovery', 'http://127.0.0.1:4173'),
    'https://miltvplus-preview.vercel.app',
  );
  assert.throws(
    () => resolveAuthRedirectUrl(undefined, 'https://miltvplus-preview-git-feature.vercel.app'),
    /AUTH_REDIRECT_DOMAIN_REQUIRED/,
  );
  assert.throws(
    () => resolveAuthRedirectUrl('https://miltvplus-preview-git-feature.vercel.app/auth/recovery', 'https://miltvplus-preview.vercel.app'),
    /AUTH_REDIRECT_DOMAIN_REQUIRED/,
  );
});

test('rejects insecure, loopback, private-IP, local-domain and credential-bearing redirect targets', () => {
  assert.throws(() => resolveAuthRedirectUrl('http://example.com', 'http://127.0.0.1:4173'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('http://localhost:4173/recovery', 'https://app.example.com'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('ftp://localhost/recovery', 'https://app.example.com'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://192.168.1.20/recovery', 'https://app.example.com'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://auth.local/recovery', 'https://app.example.com'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://user:pass@example.com', 'https://app.example.com'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
});

test('falls back to a safe current public origin when the configured URL is malformed', () => {
  assert.equal(resolveAuthRedirectUrl('not a URL', 'https://app.example.com'), 'https://app.example.com');
});
