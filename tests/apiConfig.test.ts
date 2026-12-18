import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NATIVE_API_BASE_URL,
  getApiBaseUrl,
  hasApiBackend,
  hasPublicApiBackend,
  isIsolatedClientRuntime,
  normalizeApiBaseUrl,
  resolveApiUrl,
} from '../src/utils/apiConfig.ts';

test('normalizeApiBaseUrl strips trailing slashes and rejects unsafe protocols', () => {
  assert.equal(normalizeApiBaseUrl('https://miltvplus.vercel.app///'), 'https://miltvplus.vercel.app');
  assert.equal(normalizeApiBaseUrl('http://127.0.0.1:3000/'), 'http://127.0.0.1:3000');
  assert.equal(normalizeApiBaseUrl('ftp://example.com'), '');
  assert.equal(normalizeApiBaseUrl('http://api.example.com'), '');
  assert.equal(normalizeApiBaseUrl('http://localhost:3000/api'), 'http://localhost:3000/api');
  assert.equal(normalizeApiBaseUrl('https://user:pass@api.example.com'), '');
  assert.equal(normalizeApiBaseUrl('not-a-url'), '');
});

test('public API availability allows only the verified production Vercel alias and blocks previews', () => {
  assert.equal(hasPublicApiBackend({ protocol: 'https:', hostname: 'miltvplus-preview.vercel.app' }), true);
  assert.equal(hasPublicApiBackend({ protocol: 'https:', hostname: 'miltvplus-preview-git-feature.vercel.app' }), false);
  assert.equal(hasPublicApiBackend({ protocol: 'http:', hostname: 'localhost' }), false);
  assert.equal(hasPublicApiBackend({ protocol: 'https:', hostname: 'miltvplus.com' }), true);
  assert.equal(hasPublicApiBackend({
    protocol: 'https:',
    hostname: 'miltvplus-preview.vercel.app',
    configuredBaseUrl: 'https://api.miltvplus.com',
  }), true);
  assert.equal(hasPublicApiBackend({
    protocol: 'https:',
    hostname: 'miltvplus.com',
    configuredBaseUrl: 'http://127.0.0.1:3100',
  }), false);
  assert.equal(hasPublicApiBackend({
    protocol: 'https:',
    hostname: 'miltvplus.com',
    configuredBaseUrl: 'https://miltvplus-preview.vercel.app',
  }), true);
  assert.equal(hasPublicApiBackend({
    protocol: 'https:',
    hostname: 'miltvplus.com',
    configuredBaseUrl: 'https://miltvplus-preview-git-feature.vercel.app',
  }), false);
});

test('resolveApiUrl and hasApiBackend behave accurately across web, Capacitor, and Smart TV runtimes', () => {
  const webEnv = { protocol: 'https:', hostname: 'miltvplus.vercel.app', configuredBaseUrl: '' };
  assert.equal(isIsolatedClientRuntime(webEnv), false);
  assert.equal(hasApiBackend(webEnv), true);
  assert.equal(resolveApiUrl('/api/tmdb/status', webEnv), '/api/tmdb/status');

  const tvWithoutBackend = { protocol: 'file:', hostname: '', configuredBaseUrl: '' };
  assert.equal(isIsolatedClientRuntime(tvWithoutBackend), true);
  assert.equal(hasApiBackend(tvWithoutBackend), false);
  assert.equal(getApiBaseUrl(tvWithoutBackend), '');

  const capacitorWithBackend = {
    protocol: 'capacitor:',
    hostname: 'localhost',
    isCapacitorNative: true,
    configuredBaseUrl: 'https://api.miltvplus.example/',
  };
  assert.equal(isIsolatedClientRuntime(capacitorWithBackend), true);
  assert.equal(hasApiBackend(capacitorWithBackend), true);
  assert.equal(hasPublicApiBackend(capacitorWithBackend), true);
  assert.equal(
    resolveApiUrl('/api/app/version', capacitorWithBackend),
    'https://api.miltvplus.example/api/app/version'
  );

  const capacitorWithVerifiedProductionAlias = {
    protocol: 'capacitor:',
    hostname: 'localhost',
    isCapacitorNative: true,
    configuredBaseUrl: 'https://miltvplus-preview.vercel.app',
  };
  assert.equal(hasPublicApiBackend(capacitorWithVerifiedProductionAlias), true);
  assert.equal(
    resolveApiUrl('/api/tmdb/status', capacitorWithVerifiedProductionAlias),
    'https://miltvplus-preview.vercel.app/api/tmdb/status'
  );

  const capacitorWithoutBackend = {
    protocol: 'capacitor:',
    hostname: 'localhost',
    isCapacitorNative: true,
    configuredBaseUrl: '',
  };
  assert.equal(getApiBaseUrl(capacitorWithoutBackend), DEFAULT_NATIVE_API_BASE_URL);
  assert.equal(hasApiBackend(capacitorWithoutBackend), true);
  assert.equal(hasPublicApiBackend(capacitorWithoutBackend), true);
  assert.equal(
    resolveApiUrl('/api/tmdb/status', capacitorWithoutBackend),
    `${DEFAULT_NATIVE_API_BASE_URL}/api/tmdb/status`
  );
});
