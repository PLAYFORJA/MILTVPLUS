import test from 'node:test';
import assert from 'node:assert/strict';
import { fingerprintAuditUrl, redactAuditUrl, redactUrlsInText, sanitizeAuditLabel } from '../scripts/iptv-audit-redaction.ts';

test('audit URL reports remove user-info, path, query and fragment', () => {
  const safe = redactAuditUrl('https://viewer:secret@example.com/live/channel.m3u8?token=abc&sig=def#fragment');
  assert.equal(safe, 'https://example.com/[redacted]');
  assert.doesNotMatch(safe, /secret|token|sig|channel|fragment/);
});

test('URLs embedded in error details are redacted without losing surrounding text', () => {
  const safe = redactUrlsInText('HTTP request failed for https://provider.example/live/secret.m3u8?token=abc, retrying');
  assert.equal(safe, 'HTTP request failed for https://provider.example/[redacted], retrying');
});

test('invalid audit URLs are replaced with a safe marker', () => {
  assert.equal(redactAuditUrl('not a url'), '[invalid URL]');
});


test('audit channel labels redact embedded URLs, strip control characters, and stay bounded', () => {
  const safe = sanitizeAuditLabel(' Canal\n Uno\thttps://provider.example/live/secret.m3u8?token=abc ');
  const whitespace = '  \n\t  ';
  assert.equal(safe, 'Canal Uno https://provider.example/[redacted]');
  assert.equal(sanitizeAuditLabel('x'.repeat(140))?.length, 120);
  assert.equal(sanitizeAuditLabel(whitespace), null);
  assert.equal(sanitizeAuditLabel(whitespace, 'Canal sin nombre'), 'Canal sin nombre');
});


test('stream fingerprints match rotated query tokens without disclosing URL credentials or paths', () => {
  const first = fingerprintAuditUrl('https://viewer:secret@example.com/live/channel.m3u8?token=abc#fragment');
  const rotated = fingerprintAuditUrl('https://other:credentials@example.com/live/channel.m3u8?token=xyz#other');
  assert.equal(first, rotated);
  assert.match(first ?? '', /^[a-f0-9]{64}$/);
  assert.notEqual(first, fingerprintAuditUrl('https://example.com/live/other.m3u8?token=abc'));
  assert.equal(fingerprintAuditUrl('http://example.com/live/channel.m3u8'), null);
  assert.equal(fingerprintAuditUrl('not a url'), null);
});
