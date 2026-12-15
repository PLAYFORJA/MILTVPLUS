import test from 'node:test';
import assert from 'node:assert/strict';
import { retryPlaybackProbeOnce } from '../src/utils/iptvPlaybackRetry.ts';

test('a successful first decode is not repeated', async () => {
  let calls = 0;
  const result = await retryPlaybackProbeOnce(async () => {
    calls += 1;
    return { ok: true, detail: 'decoded' };
  }, async () => {});

  assert.equal(calls, 1);
  assert.equal(result.attempts, 1);
  assert.equal(result.result.detail, 'decoded');
});

test('a failed decode is retried once and a recovered stream is recorded as successful', async () => {
  let calls = 0;
  const result = await retryPlaybackProbeOnce(async () => {
    calls += 1;
    return calls === 1
      ? { ok: false, detail: 'temporary corrupt frame' }
      : { ok: true, detail: 'decoded on retry' };
  }, async () => {}, 10);

  assert.equal(calls, 2);
  assert.equal(result.attempts, 2);
  assert.equal(result.firstResult.ok, false);
  assert.equal(result.result.ok, true);
  assert.equal(result.result.detail, 'decoded on retry');
});

test('a persistently failed decode stops after the single retry', async () => {
  let calls = 0;
  const result = await retryPlaybackProbeOnce(async () => {
    calls += 1;
    return { ok: false, detail: 'invalid media data' };
  }, async () => {});

  assert.equal(calls, 2);
  assert.equal(result.attempts, 2);
  assert.equal(result.result.ok, false);
});
