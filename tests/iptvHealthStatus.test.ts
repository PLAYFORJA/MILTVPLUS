import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyIptvAuditStatus, classifyIptvHealthStatus, isIptvResponseWithContent, isLikelyNonMediaSegmentResponse, summarizeIptvResultsByCountry, summarizeIptvResultsBySource } from '../src/utils/iptvHealthStatus.ts';

test('classifies accessible streams as passed', () => {
  assert.equal(classifyIptvHealthStatus({ ok: true, stage: 'complete', detail: 'Manifest and first segment accessible' }), 'passed');
});

test('treats empty directories as empty, not failed channels', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'parse', detail: 'No compatible channels in directory' }), 'empty');
});

test('does not mislabel a directory as empty when all its stream URLs were deduplicated', () => {
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'deduplicated', detail: 'All compatible stream URLs were already checked through another directory' }),
    'inconclusive',
  );
});

test('keeps non-24/7 channels inconclusive and separates empty/deduplicated directories', () => {
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP 404' }, 'NBC 1 [Not 24/7]'),
    'inconclusive',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP 404' }, 'Kanali 7'),
    'failed',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'parse', detail: 'No compatible channels in directory' }),
    'empty',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'deduplicated', detail: 'Already checked' }),
    'deduplicated',
  );
});

test('classifies malformed HLS manifests and missing media segments as failed', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'Invalid HLS manifest' }), 'failed');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'variant', detail: 'Invalid child HLS manifest' }), 'failed');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'segment', detail: 'No media segment found' }), 'failed');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'segment', detail: 'Empty segment response' }), 'inconclusive');
  for (const code of [406, 416, 441]) {
    assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: `HTTP ${code}` }), 'inconclusive');
  }
});

test('keeps HTTP redirects inconclusive because they do not prove a stream is offline', () => {
  for (const code of Array.from({ length: 100 }, (_, index) => 300 + index)) {
    assert.equal(
      classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: `HTTP ${code}` }),
      'inconclusive',
      `HTTP ${code} is a redirect response, not evidence that the stream is offline`,
    );
  }
});

test('keeps geo, authorization, proxy, transport and server responses inconclusive', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'HTTP 204' }), 'inconclusive');
  for (const code of [400, 401, 403, 407, 408, 416, 421, 425, 429, 431, 441, 451, 499, 500, 502, 503, 504]) {
    assert.equal(
      classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: `HTTP ${code}` }),
      'inconclusive',
      `HTTP ${code} must not be treated as a confirmed dead stream`,
    );
  }
});

test('keeps empty HTTP 204 and cached HTTP 304 manifest responses inconclusive in the full audit', () => {
  for (const code of [204, 205, 304]) {
    assert.equal(
      classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: `HTTP ${code}` }, 'Canal de prueba'),
      'inconclusive',
      `HTTP ${code} is not evidence that a stream is offline`,
    );
  }
});

test('keeps empty HTTP 204 and not-modified HTTP 304 playlists inconclusive', () => {
  for (const code of [204, 205, 304]) {
    assert.equal(
      classifyIptvHealthStatus({
        ok: false,
        stage: 'playlist',
        detail: 'Playlist HTTP ' + code,
      }),
      'inconclusive',
      'HTTP ' + code + ' playlist responses do not prove that a stream is offline',
    );
  }
});

test('keeps timeouts and transport/TLS/DNS errors inconclusive', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'timeout', detail: 'REQUEST_TIMED_OUT_10000_MS' }), 'inconclusive');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'request', detail: 'certificate has expired' }), 'inconclusive');
});

test('keeps oversized playlist manifests inconclusive instead of treating them as dead streams', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'RESPONSE_EXCEEDS_5242880_BYTES' }), 'inconclusive');
});

test('classifies missing and permanently removed URLs as failed', () => {
  for (const code of [404, 410]) {
    assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: `HTTP ${code}` }), 'failed');
  }
});

test('classifies missing country playlists as empty directories, not dead channels', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 404' }), 'empty');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 410' }), 'failed');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'playlist', detail: 'Invalid M3U header' }), 'failed');
});

test('keeps playlist authorization and transport failures inconclusive', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 403' }), 'inconclusive');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'playlist', detail: 'getaddrinfo ENOTFOUND playlist.example' }), 'inconclusive');
});

test('classifies malformed HLS manifests as failed and rejects unsupported media formats', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'Invalid HLS manifest' }), 'failed');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'unsupported', detail: 'Unsupported media format' }), 'failed');
});

test('browser byte-range checks accept progressive HTTP 206 while full-stream audit remains inconclusive', async () => {
  const { classifyBrowserHttpStatus } = await import('../src/utils/iptvHealthStatus.ts');
  assert.equal(classifyBrowserHttpStatus(200), 'ready');
  assert.equal(classifyBrowserHttpStatus(206), 'ready');
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'HTTP 206' }), 'inconclusive');
  assert.equal(classifyBrowserHttpStatus(204), 'inconclusive');
  assert.equal(classifyBrowserHttpStatus(205), 'inconclusive');
  assert.equal(classifyBrowserHttpStatus(304), 'inconclusive');
  assert.equal(classifyBrowserHttpStatus(404), 'unavailable');
  assert.equal(classifyBrowserHttpStatus(410), 'unavailable');
  for (const status of [...Array.from({ length: 100 }, (_, index) => 300 + index), 401, 403, 408, 429, 500, 502, 503, 504]) {
    assert.equal(classifyBrowserHttpStatus(status), 'inconclusive', `HTTP ${status} is not proof of an offline stream`);
  }
});

test('progressive media audit truncates oversized bodies and does not claim full playback', () => {
  const source = readFileSync(new URL('../scripts/check-iptv-streams.ts', import.meta.url), 'utf8');
  const start = source.indexOf('async function probeDirectMedia');
  const end = source.indexOf('async function probeStream', start);
  assert.ok(start >= 0 && end > start, 'The direct-media probe must remain independently identifiable.');
  const probe = source.slice(start, end);
  assert.match(probe, /Range: 'bytes=0-2047'/);
  assert.match(probe, /maxBytes: 2 \* 1024/);
  assert.match(probe, /truncateResponse: true/);
  assert.match(probe, /First progressive media bytes accessible; full playback is not decoded/);
});


test('summarizes channel-level IPTV health by country without counting playlist rows', () => {
  assert.deepEqual(summarizeIptvResultsByCountry([
    { type: 'featured', country: 'Argentina', status: 'passed' },
    { type: 'directory-channel', country: ' Argentina ', status: 'failed' },
    { type: 'directory-channel', country: 'Argentina', status: 'inconclusive' },
    { type: 'directory-channel', country: 'Chile', status: 'passed' },
    { type: 'directory', country: 'Argentina', status: 'failed' },
    { type: 'directory-channel', country: '', status: 'passed' },
  ]), [
    { country: 'Argentina', checked: 3, passed: 1, failed: 1, inconclusive: 1 },
    { country: 'Chile', checked: 1, passed: 1, failed: 0, inconclusive: 0 },
    { country: 'Sin país', checked: 1, passed: 1, failed: 0, inconclusive: 0 },
  ]);
});


test('summarizes channel-level IPTV health by source and groups featured channels separately', () => {
  assert.deepEqual(summarizeIptvResultsBySource([
    { type: 'featured', source: 'DW Español', status: 'passed' },
    { type: 'featured', source: 'Canal 26', status: 'passed' },
    { type: 'directory-channel', source: 'Lista Argentina', status: 'failed' },
    { type: 'directory-channel', source: ' Lista Argentina ', status: 'inconclusive' },
    { type: 'directory-channel', source: 'Lista España', status: 'passed' },
    { type: 'directory', source: 'Lista Argentina', status: 'failed' },
    { type: 'directory-channel', source: '', status: 'passed' },
  ]), [
    { source: 'Lista Argentina', checked: 2, passed: 0, failed: 1, inconclusive: 1 },
    { source: 'Lista España', checked: 1, passed: 1, failed: 0, inconclusive: 0 },
    { source: 'Señales destacadas', checked: 2, passed: 2, failed: 0, inconclusive: 0 },
    { source: 'Sin fuente', checked: 1, passed: 1, failed: 0, inconclusive: 0 },
  ]);
});


test('IPTV audit reports stable channel metadata without exposing raw playlist labels', () => {
  const source = readFileSync(new URL('../scripts/check-iptv-streams.ts', import.meta.url), 'utf8');
  assert.ok(source.includes('channel: safeChannelName'));
  assert.ok(source.includes('tvgId: sanitizeAuditLabel(channel.tvgId)'));
  assert.ok(source.includes('tvgName: sanitizeAuditLabel(channel.tvgName)'));
  assert.ok(source.includes('group: sanitizeAuditLabel(channel.group)'));
  assert.ok(source.includes('country: sanitizeAuditLabel(channel.country)'));
  assert.ok(source.includes('classifyIptvAuditStatus(health, safeChannelName)'));
});

test('keeps cached, unauthorized and throttled playlist responses inconclusive while distinguishing empty and removed directories', () => {
  for (const code of [204, 304, 401, 403, 429, 451, 503]) {
    assert.equal(
      classifyIptvAuditStatus({
        ok: false,
        stage: 'playlist',
        detail: 'Playlist HTTP ' + code,
      }),
      'inconclusive',
      'HTTP ' + code + ' does not establish that a playlist source is permanently unavailable',
    );
  }

  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 404' }),
    'empty',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 410' }),
    'failed',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP 404' }, 'Channel [Not 24/7]'),
    'inconclusive',
  );
});

test('keeps proxy, range, early-data and nonstandard client HTTP statuses inconclusive in browser checks', async () => {
  const { classifyBrowserHttpStatus } = await import('../src/utils/iptvHealthStatus.ts');
  for (const status of [407, 416, 425, 431, 499]) {
    assert.equal(
      classifyBrowserHttpStatus(status),
      'inconclusive',
      'HTTP ' + status + ' does not prove a stream is offline',
    );
  }
});

test('keeps proxy and client-abort statuses inconclusive for both manifests and playlists', () => {
  for (const code of [407, 421, 431, 499]) {
    assert.equal(
      classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP ' + code }, 'Canal de prueba'),
      'inconclusive',
      'HTTP ' + code + ' is not evidence that the stream itself is offline',
    );
    assert.equal(
      classifyIptvAuditStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP ' + code }),
      'inconclusive',
      'HTTP ' + code + ' is not evidence that a directory is permanently unavailable',
    );
  }
});


test('keeps payment, request-condition and protocol-negotiation HTTP statuses inconclusive', () => {
  const statuses = [402, 409, 411, 412, 413, 414, 415, 417, 418, 422, 423, 424, 426, 428, 449];
  for (const code of statuses) {
    assert.equal(
      classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'HTTP ' + code }),
      'inconclusive',
      'HTTP ' + code + ' does not prove that a media stream is offline',
    );
    assert.equal(
      classifyIptvAuditStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP ' + code }),
      'inconclusive',
      'HTTP ' + code + ' does not prove that a directory source is permanently unavailable',
    );
  }
});


test('keeps HTTP 405 method restrictions inconclusive for playlists and media manifests', () => {
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'HTTP 405' }),
    'inconclusive',
    'an origin rejecting the probe method does not prove that the media stream is offline',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'playlist', detail: 'Playlist HTTP 405' }),
    'inconclusive',
    'an origin rejecting the probe method does not prove that a directory is permanently unavailable',
  );
  assert.equal(
    classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP 404' }),
    'failed',
    'a removed media manifest remains distinguishable from a method restriction',
  );
});


test('does not count HTTP no-content responses as successful IPTV probes', () => {
  for (const status of [204, 205, 304, 404, 410, 500]) {
    assert.equal(isIptvResponseWithContent(status), false, `HTTP ${status} has no usable successful representation`);
  }
  for (const status of [200, 206, 299]) {
    assert.equal(isIptvResponseWithContent(status), true, `HTTP ${status} is a successful response with content`);
  }
});

test('does not accept HTML or JSON error pages as accessible HLS media segments', () => {
  assert.equal(isLikelyNonMediaSegmentResponse('text/html; charset=utf-8', '<!doctype html><html>error</html>'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/json', '{"error":"unauthorized"}'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/problem+json', '{"title":"not found"}'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', '[{"error":"blocked"}]'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/octet-stream', '<?xml version="1.0"?><Error>blocked</Error>'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('video/mp2t', 'binary media segment'), false);
  assert.equal(isLikelyNonMediaSegmentResponse('application/octet-stream', 'binary media segment'), false);
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'segment', detail: 'Non-media HTML/JSON response' }),
    'inconclusive',
    'An HTML/JSON response is not proof that the broadcaster is offline',
  );
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'media', detail: 'Non-media HTML/JSON response' }),
    'inconclusive',
    'A progressive HTML/JSON error page is not proof that the broadcaster is offline',
  );
});

test('does not accept HTML or JSON error pages as progressive media responses', () => {
  assert.equal(isLikelyNonMediaSegmentResponse('text/html; charset=utf-8', '<html>gateway error</html>'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/json', '{"error":"upstream unavailable"}'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/problem+json', '{"title":"blocked"}'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('video/mp4', 'binary media prefix'), false);
  const source = readFileSync(new URL('../scripts/check-iptv-streams.ts', import.meta.url), 'utf8');
  const start = source.indexOf('async function probeDirectMedia');
  const end = source.indexOf('async function probeStream', start);
  const probe = source.slice(start, end);
  assert.ok(probe.includes('isLikelyNonMediaSegmentResponse('));
  assert.ok(probe.includes('result.body.subarray(0, 256)'));
  assert.ok(probe.includes("detail: 'Non-media HTML/JSON response'"));
});

test('applies the content-bearing HTTP guard to every playlist and media probe stage', () => {
  const source = readFileSync(new URL('../scripts/check-iptv-streams.ts', import.meta.url), 'utf8');
  const guards = source.match(/if \(!isIptvResponseWithContent\((?:response|segmentResult|result)\.status\)\)/g) || [];
  assert.equal(guards.length, 5, 'playlist, HLS manifest, HLS variant, HLS segment and progressive media probes must reject no-content responses');
});


test('classifies JSON-array and XML response bodies as non-media errors without marking streams offline', () => {
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', '[]'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', '[{"error":"forbidden"}]'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/octet-stream', '<?xml version="1.0"?><Error>blocked</Error>'), true);
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'media', detail: 'Non-media XML/JSON response' }),
    'inconclusive',
  );
});


test('rejects plain-text CDN errors served with HTTP 200 without rejecting real media prefixes', () => {
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain; charset=utf-8', 'Access Denied by edge policy'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'Service Unavailable'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('application/octet-stream', 'Bad Gateway'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('', 'Request blocked by upstream'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'A real public radio stream segment'), false);
  assert.equal(isLikelyNonMediaSegmentResponse('video/mp2t', 'binary media segment'), false);
  assert.equal(isLikelyNonMediaSegmentResponse('text/vtt', 'WEBVTT\\n\\n00:00:00.000 --> 00:00:02.000\\nCaptions'), false);
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'segment', detail: 'Non-media markup or text error response' }),
    'inconclusive',
    'A plain-text gateway error is not proof that the broadcaster is offline',
  );
});


test('recognizes additional CDN and upstream text errors while keeping ordinary text media untouched', () => {
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'Origin is unreachable'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'Upstream timed out'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'HTTP 502 Bad Gateway'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'Connection reset by peer'), true);
  assert.equal(isLikelyNonMediaSegmentResponse('text/plain', 'A live radio metadata line'), false);
  assert.equal(isLikelyNonMediaSegmentResponse('video/mp4', 'Upstream timed out'), false);
  assert.equal(
    classifyIptvHealthStatus({ ok: false, stage: 'media', detail: 'Non-media markup or text error response' }),
    'inconclusive',
  );
});


test('treats HTTP 206 Partial Content as inconclusive when the stream probe did not validate the full stream', () => {
  assert.equal(classifyIptvHealthStatus({ ok: false, stage: 'manifest', detail: 'HTTP 206' }), 'inconclusive');
  assert.equal(classifyIptvAuditStatus({ ok: false, stage: 'manifest', detail: 'HTTP 206' }, 'Canal de prueba'), 'inconclusive');
});
