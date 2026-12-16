export const MAX_PLAYLIST_TEXT_BYTES = 5 * 1024 * 1024;

export class ResponseTextTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`El contenido supera el límite de ${Math.floor(maxBytes / (1024 * 1024))} MB.`);
    this.name = 'ResponseTextTooLargeError';
  }
}

/** Reads a response body with a hard byte ceiling, including when Content-Length is absent or false. */
export async function readResponseTextBounded(
  response: Response,
  maxBytes = MAX_PLAYLIST_TEXT_BYTES,
): Promise<string> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('El límite de bytes debe ser un entero positivo.');
  }

  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new ResponseTextTooLargeError(maxBytes);
  }

  const body = response.body;
  if (!body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      throw new ResponseTextTooLargeError(maxBytes);
    }
    return text;
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new ResponseTextTooLargeError(maxBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(bytes);
}
