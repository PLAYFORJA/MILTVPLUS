import test from 'node:test';
import assert from 'node:assert/strict';
import { createSerializedWriter } from '../src/utils/serializedPreferenceWriter.ts';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

test('serializes rapid preference writes and preserves their order', async () => {
  const firstWrite = deferred();
  const started: number[] = [];
  let active = 0;
  let maxConcurrent = 0;
  const writer = createSerializedWriter(async (value: number) => {
    started.push(value);
    active += 1;
    maxConcurrent = Math.max(maxConcurrent, active);
    if (value === 1) await firstWrite.promise;
    active -= 1;
  });
  const first = writer(1);
  const second = writer(2);
  const third = writer(3);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(started, [1]);
  firstWrite.resolve();
  await Promise.all([first, second, third]);
  assert.deepEqual(started, [1, 2, 3]);
  assert.equal(maxConcurrent, 1);
});

test('a failed write does not block the next persistence attempt', async () => {
  const started: number[] = [];
  const writer = createSerializedWriter(async (value: number) => {
    started.push(value);
    if (value === 1) throw new Error('storage full');
  });
  await assert.rejects(writer(1), /storage full/);
  await writer(2);
  assert.deepEqual(started, [1, 2]);
});
