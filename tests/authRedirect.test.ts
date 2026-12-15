import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAuthRedirectUrl } from '../src/utils/authRedirect.ts';

const PRODUCTION_ORIGIN = 'https://miltvplus-preview.vercel.app';

test('uses the configured public HTTPS production origin for password recovery', () => {
  assert.equal(
    resolveAuthRedirectUrl(`${PRODUCTION_ORIGIN}/auth/recovery`, 'http://127.0.0.1:4173'),
    PRODUCTION_ORIGIN,
  );
});

test('uses the current public HTTPS production origin when no explicit redirect is configured', () => {
  assert.equal(resolveAuthRedirectUrl(undefined, PRODUCTION_ORIGIN), PRODUCTION_ORIGIN);
});

test('blocks auth email flows from loopback origins when no public redirect is configured', () => {
  assert.throws(() => resolveAuthRedirectUrl(undefined, 'http://127.0.0.1:4173'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl(undefined, 'http://localhost:3000'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
});

test('allows only the exact verified Vercel production alias for auth email flows', () => {
  assert.equal(resolveAuthRedirectUrl(undefined, PRODUCTION_ORIGIN), PRODUCTION_ORIGIN);
  assert.equal(resolveAuthRedirectUrl(`${PRODUCTION_ORIGIN}/auth/recovery`, 'http://127.0.0.1:4173'), PRODUCTION_ORIGIN);
});

test('blocks branch and arbitrary Vercel preview aliases from auth email flows', () => {
  assert.throws(() => resolveAuthRedirectUrl(undefined, 'https://miltvplus-preview-git-feature.vercel.app'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://miltvplus-preview-git-feature.vercel.app/auth/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://other-project.vercel.app/auth/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
});

test('rejects insecure, loopback, private-IP, local-domain and credential-bearing redirect targets', () => {
  assert.throws(() => resolveAuthRedirectUrl('http://example.com', 'http://127.0.0.1:4173'), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('http://localhost:4173/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('ftp://localhost/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://192.168.1.20/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://auth.local/recovery', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
  assert.throws(() => resolveAuthRedirectUrl('https://user:pass@example.com', PRODUCTION_ORIGIN), /AUTH_REDIRECT_DOMAIN_REQUIRED/);
});

test('falls back to a safe current public origin when the configured URL is malformed', () => {
  assert.equal(resolveAuthRedirectUrl('not a URL', 'https://app.example.com'), 'https://app.example.com');
});
