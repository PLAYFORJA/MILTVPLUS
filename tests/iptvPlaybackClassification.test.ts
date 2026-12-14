import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIptvPlaybackFailure } from '../src/utils/iptvPlaybackClassification.ts';

test('classifies provider authorization and regional blocks separately', () => {
  assert.equal(classifyIptvPlaybackFailure('Server returned 403 Forbidden (access denied)'), 'blocked');
  assert.equal(classifyIptvPlaybackFailure('HTTP 451 Unavailable For Legal Reasons'), 'blocked');
});

test('classifies missing streams and invalid manifests as hard failures', () => {
  assert.equal(classifyIptvPlaybackFailure('Server returned 404 Not Found'), 'failed');
  assert.equal(classifyIptvPlaybackFailure('Invalid data found when processing input'), 'failed');
});

test('keeps transport and temporary decoder errors inconclusive', () => {
  assert.equal(classifyIptvPlaybackFailure('Connection timed out'), 'inconclusive');
  assert.equal(classifyIptvPlaybackFailure('End of file'), 'inconclusive');
  assert.equal(classifyIptvPlaybackFailure('A TLS fatal alert has been received'), 'inconclusive');
});

test('unknown decoder errors fail closed instead of being reported as healthy', () => {
  assert.equal(classifyIptvPlaybackFailure('Unsupported playlist format'), 'failed');
});
