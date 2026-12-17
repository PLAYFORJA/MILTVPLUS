import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlaylistDirectoryStatus } from '../src/utils/playlistLoadStatus';

test('country playlist status distinguishes loading, ready, partial, empty and failed directories', () => {
  assert.equal(resolvePlaylistDirectoryStatus({
    loading: true, countryChannelsCount: 0, curatedChannelsCount: 0, countrySourceFailed: false,
  }), 'loading');
  assert.equal(resolvePlaylistDirectoryStatus({
    loading: false, countryChannelsCount: 12, curatedChannelsCount: 3, countrySourceFailed: false,
  }), 'ready');
  assert.equal(resolvePlaylistDirectoryStatus({
    loading: false, countryChannelsCount: 0, curatedChannelsCount: 4, countrySourceFailed: true,
  }), 'partial');
  assert.equal(resolvePlaylistDirectoryStatus({
    loading: false, countryChannelsCount: 0, curatedChannelsCount: 0, countrySourceFailed: false,
  }), 'empty');
  assert.equal(resolvePlaylistDirectoryStatus({
    loading: false, countryChannelsCount: 0, curatedChannelsCount: 0, countrySourceFailed: true,
  }), 'error');
});
