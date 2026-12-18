import test from 'node:test';
import assert from 'node:assert/strict';
import { checkBackendHealth } from '../src/services/backendHealth.ts';

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

test('backend health confirms the real API version and optional production services', async () => {
  let requestedUrl = '';
  const result = await checkBackendHealth({
    fetcher: async (input, init) => {
      requestedUrl = String(input);
      assert.equal(init?.method, 'GET');
      assert.equal(init?.cache, 'no-store');
      assert.ok(init?.signal instanceof AbortSignal);
      return response({
        version: '2.6.1',
        tmdbConfigured: true,
        cinePlaybackConfigured: false,
      });
    },
  });

  assert.equal(requestedUrl, '/api/app/version');
  assert.deepEqual(result, {
    available: true,
    version: '2.6.1',
    tmdbConfigured: true,
    cinePlaybackConfigured: false,
    detail: 'API disponible · versión 2.6.1 · TMDB configurado · Proveedor Cine no configurado.',
  });
});

test('backend health reports HTTP failures without blocking local startup', async () => {
  const result = await checkBackendHealth({
    fetcher: async () => response({}, 503),
  });
  assert.equal(result.available, false);
  assert.match(result.detail, /HTTP 503/);
  assert.match(result.detail, /modo local/);
});

test('backend health rejects malformed version payloads', async () => {
  const result = await checkBackendHealth({
    fetcher: async () => response({ tmdbConfigured: true }),
  });
  assert.equal(result.available, false);
  assert.match(result.detail, /versión válida/);
});

test('backend health distinguishes network failures from timeouts', async () => {
  const networkFailure = await checkBackendHealth({
    fetcher: async () => { throw new Error('network unavailable'); },
  });
  assert.equal(networkFailure.available, false);
  assert.match(networkFailure.detail, /No se pudo conectar/);

  const timeout = await checkBackendHealth({
    timeoutMs: 5,
    fetcher: async (_input, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }),
  });
  assert.equal(timeout.available, false);
  assert.match(timeout.detail, /5 ms/);
});
