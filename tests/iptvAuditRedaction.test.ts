import test from 'node:test';
import assert from 'node:assert/strict';
import { redactAuditUrl, redactUrlsInText } from '../scripts/iptv-audit-redaction.ts';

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
