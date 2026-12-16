import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readResponseTextBounded,
  ResponseTextTooLargeError,
} from '../src/utils/boundedResponseText.ts';

test('reads bounded UTF-8 response bodies even when a multibyte character spans chunks', async () => {
  const bytes = new TextEncoder().encode('MILTVPLUS ñ');
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, 11));
      controller.enqueue(bytes.slice(11));
      controller.close();
    },
  });
  const response = new Response(stream);

  assert.equal(await readResponseTextBounded(response, 64), 'MILTVPLUS ñ');
});

test('rejects an oversized response early when Content-Length exceeds the configured ceiling', async () => {
  const response = new Response('too large', {
    headers: { 'content-length': '9' },
  });

  await assert.rejects(readResponseTextBounded(response, 8), ResponseTextTooLargeError);
});

test('cancels a streamed response as soon as the actual bytes exceed the ceiling', async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2, 3]));
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = new Response(stream);

  await assert.rejects(readResponseTextBounded(response, 2), ResponseTextTooLargeError);
  assert.equal(cancelled, true);
});
