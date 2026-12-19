import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatEpgTime, getChannelEpgNowNext, getEpgProgrammeProgress, parseXmltvNowNext, parseXmltvTimestamp } from '../src/services/epgService';

test('parseXmltvTimestamp converts XMLTV offsets to UTC', () => {
  assert.equal(
    parseXmltvTimestamp('20261218193000 +0130'),
    Date.UTC(2026, 11, 18, 18, 0, 0),
  );
  assert.equal(parseXmltvTimestamp('20261218180000'), Date.UTC(2026, 11, 18, 18, 0, 0));
  assert.equal(parseXmltvTimestamp('invalid'), null);
  assert.equal(parseXmltvTimestamp('20261340180000 +0000'), null);
});

test('parseXmltvNowNext returns the matching channel current and next programmes', () => {
  const xml = [
    '<tv>',
    '<programme start="20261218180000 +0000" stop="20261218190000 +0000" channel="news.ar">',
    '<title lang="es">Noticias &amp; actualidad</title><desc><![CDATA[Resumen del día]]></desc>',
    '</programme>',
    '<programme start="20261218190000 +0000" stop="20261218200000 +0000" channel="news.ar">',
    '<title lang="es">Deportes</title>',
    '</programme>',
    '<programme start="20261218180000 +0000" stop="20261218190000 +0000" channel="other.ar">',
    '<title>Otro canal</title>',
    '</programme>',
    '</tv>',
  ].join('\n');

  const result = parseXmltvNowNext(xml, 'news.ar', Date.UTC(2026, 11, 18, 18, 30, 0));
  assert.equal(result?.current?.title, 'Noticias & actualidad');
  assert.equal(result?.current?.description, 'Resumen del día');
  assert.equal(result?.next?.title, 'Deportes');
  assert.equal(result?.current?.channelId, 'news.ar');
});

test('parseXmltvNowNext ignores malformed programmes and reports the next scheduled programme', () => {
  const xml = [
    '<tv>',
    '<programme start="not-a-date" stop="20261218190000 +0000" channel="news.ar"><title>Inválido</title></programme>',
    '<programme start="20261218190000 +0000" stop="20261218200000 +0000" channel="news.ar"><title>Próximo</title></programme>',
    '<programme start="20261218180000 +0000" stop="20261218200000 +0000" channel="other.ar"><title>No corresponde</title></programme>',
    '</tv>',
  ].join('\n');

  const result = parseXmltvNowNext(xml, 'news.ar', Date.UTC(2026, 11, 18, 18, 30, 0));
  assert.equal(result?.current, null);
  assert.equal(result?.next?.title, 'Próximo');
});

test('parseXmltvNowNext returns null when the feed has no matching schedule', () => {
  assert.equal(parseXmltvNowNext('<tv></tv>', 'news.ar', Date.UTC(2026, 11, 18)), null);
});

test('getEpgProgrammeProgress clamps elapsed time and rejects invalid programme ranges', () => {
  const programme = { start: 1_000, stop: 5_000 };
  assert.equal(getEpgProgrammeProgress(programme, 0), 0);
  assert.equal(getEpgProgrammeProgress(programme, 2_000), 25);
  assert.equal(getEpgProgrammeProgress(programme, 3_000), 50);
  assert.equal(getEpgProgrammeProgress(programme, 9_000), 100);
  assert.equal(getEpgProgrammeProgress({ start: 5_000, stop: 5_000 }, 5_000), null);
  assert.equal(getEpgProgrammeProgress({ start: Number.NaN, stop: 5_000 }, 2_000), null);
});

test('formatEpgTime uses a stable 24-hour local display and accepts explicit time zones', () => {
  assert.match(formatEpgTime(Date.UTC(2026, 11, 18, 18, 5), 'es-AR', 'UTC'), /^18:05$/);
  assert.equal(formatEpgTime(Number.NaN), '—');
});


test('rejects an XMLTV response whose declared byte size exceeds the configured ceiling', async () => {
  const originalFetch = globalThis.fetch;
  let receivedSignal: AbortSignal | null = null;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    receivedSignal = init?.signal ?? null;
    return new Response('small body', {
      headers: { 'content-length': '3500001' },
    });
  }) as typeof fetch;

  try {
    await assert.rejects(
      getChannelEpgNowNext({
        epgUrl: 'https://guide.example/oversized-' + Date.now(),
        tvgId: 'news.ar',
      }),
      /La guía XMLTV supera el límite permitido/,
    );
    assert.ok(receivedSignal, 'the EPG request must receive an AbortSignal');
    assert.equal(receivedSignal.aborted, false, 'the signal must remain active for a successful response');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses an abortable timeout and the byte-bounded response reader for XMLTV feeds', () => {
  const source = readFileSync(new URL('../src/services/epgService.ts', import.meta.url), 'utf8');
  assert.match(source, /EPG_REQUEST_TIMEOUT_MS\s*=\s*12_000/);
  assert.match(source, /setTimeout\(\(\) => controller\.abort\(\), EPG_REQUEST_TIMEOUT_MS\)/);
  assert.match(source, /signal: controller\.signal/);
  assert.match(source, /readResponseTextBounded\(response, MAX_XMLTV_BYTES\)/);
  assert.doesNotMatch(source, /response\.text\(\)/);
});


test('rejects streamed XMLTV bytes above the ceiling when Content-Length is absent', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(new Uint8Array(3_500_001))) as typeof fetch;

  try {
    await assert.rejects(
      getChannelEpgNowNext({
        epgUrl: 'https://guide.example/streamed-oversized-' + Date.now(),
        tvgId: 'news.ar',
      }),
      /La guía XMLTV supera el límite permitido/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
