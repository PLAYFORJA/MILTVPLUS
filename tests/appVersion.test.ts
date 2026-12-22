import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMiltvplusVersion } from '../src/server/appVersion.ts';

test('explicit release version has priority over npm and generated package versions', () => {
  assert.equal(resolveMiltvplusVersion({ releaseVersion: ' 2.7.0 ', packageVersion: '2.6.3', buildVersion: '2.6.3' }), '2.7.0');
});

test('npm package version is used when no release override is supplied', () => {
  assert.equal(resolveMiltvplusVersion({ packageVersion: ' 2.6.3 ', buildVersion: '2.6.2' }), '2.6.3');
});

test('bundled desktop server resolves its version without npm runtime variables', () => {
  assert.equal(resolveMiltvplusVersion({ buildVersion: '2.6.3' }), '2.6.3');
});

test('blank environment values fall through to the generated build version', () => {
  assert.equal(resolveMiltvplusVersion({ releaseVersion: ' ', packageVersion: '', buildVersion: ' 2.6.3 ' }), '2.6.3');
});

test('development remains explicit only when every version source is absent', () => {
  assert.equal(resolveMiltvplusVersion({ releaseVersion: '', packageVersion: ' ', buildVersion: null }), 'development');
});
