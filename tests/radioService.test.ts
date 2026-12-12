import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRadioStations, normalizeRadioStation } from '../src/services/radioService.ts';

test('radio station normalization accepts HTTPS streams and rejects unsafe or unsupported entries', () => {
  const valid = normalizeRadioStation({
    stationuuid: 'station-1',
    name: '  Radio Demo  ',
    url_resolved: 'https://radio.example/live',
    codec: 'mp3',
    tags: 'rock, news',
    bitrate: 128,
    countrycode: 'ar',
  });

  assert.equal(valid?.name, 'Radio Demo');
  assert.equal(valid?.codec, 'MP3');
  assert.equal(valid?.countrycode, 'AR');
  assert.deepEqual(valid?.tags, ['rock', 'news']);

  assert.equal(normalizeRadioStation({
    stationuuid: 'station-2',
    name: 'Insecure station',
    url_resolved: 'http://radio.example/live',
  }), null);

  assert.equal(normalizeRadioStation({
    stationuuid: 'station-3',
    name: 'Unsupported station',
    url_resolved: 'https://radio.example/live',
    codec: 'UNKNOWN',
  }), null);
});

test('radio directory requests time out and fall back across all configured servers', async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;

  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    requestCount += 1;
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error('Expected a bounded AbortSignal.'));
        return;
      }
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  }) as typeof fetch;

  try {
    await assert.rejects(fetchRadioStations({ timeoutMs: 5 }), /timed out after 5ms/);
    assert.equal(requestCount, 3, 'each configured directory server should be tried once');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('caller cancellation stops radio directory fallback immediately', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  let requestCount = 0;
  controller.abort(new Error('caller cancelled'));

  globalThis.fetch = (() => {
    requestCount += 1;
    return Promise.reject(new Error('fetch should not be called for an aborted request'));
  }) as typeof fetch;

  try {
    await assert.rejects(fetchRadioStations({ signal: controller.signal }), /caller cancelled/);
    assert.equal(requestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
