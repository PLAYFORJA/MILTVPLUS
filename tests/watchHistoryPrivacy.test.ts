import test from 'node:test';
import assert from 'node:assert/strict';
import { parseM3uPlaylist } from '../src/utils/m3uParser.ts';
import { shouldRecordSharedWatchHistory } from '../src/utils/watchHistoryPrivacy.ts';

test('private adult channels are excluded from shared watch history', () => {
  assert.equal(shouldRecordSharedWatchHistory({ isAdult: true }), false);
  assert.equal(shouldRecordSharedWatchHistory({ isAdult: false }), true);
  assert.equal(shouldRecordSharedWatchHistory({}), true);
});

test('adult labels from imported M3U playlists are recognized before history can be recorded', () => {
  const channels = parseM3uPlaylist(
    '#EXTM3U\n#EXTINF:-1 group-title="Adultos",Canal +18\nhttps://media.example.com/adult.m3u8',
  );
  assert.equal(channels.length, 1);
  assert.equal(channels[0].isAdult, true);
  assert.equal(shouldRecordSharedWatchHistory(channels[0]), false);
});
