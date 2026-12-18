import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPlaybackSessionKey, shouldReportPlaybackStarted } from '../src/utils/playbackSession.ts';

const channel = {
  id: 'channel-news-ar',
  streamUrl: 'https://media.example.com/news/index.m3u8?token=abc',
};

test('playback session identity requires both a channel id and stream URL', () => {
  assert.equal(typeof getPlaybackSessionKey(channel), 'string');
  assert.equal(getPlaybackSessionKey({ ...channel, id: '  ' }), null);
  assert.equal(getPlaybackSessionKey({ ...channel, streamUrl: '' }), null);
});

test('repeated playing events for the same channel and stream are deduplicated', () => {
  const key = getPlaybackSessionKey(channel);
  assert.ok(key);
  assert.equal(shouldReportPlaybackStarted(channel, null), true);
  assert.equal(shouldReportPlaybackStarted(channel, key), false);
});

test('a different channel or stream creates a new playback session', () => {
  const key = getPlaybackSessionKey(channel);
  assert.ok(key);
  assert.equal(shouldReportPlaybackStarted({ ...channel, id: 'channel-sports-ar' }, key), true);
  assert.equal(shouldReportPlaybackStarted({ ...channel, streamUrl: 'https://media.example.com/news/backup.m3u8' }, key), true);
});

test('TV and radio history are emitted on confirmed playing events, not on selection', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const hlsPlayer = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  const radioPlayer = readFileSync('src/components/RadioView.tsx', 'utf8');

  const selectHandler = app.match(/const handleSelectChannel = useCallback\(\(channel: Channel\) => \{[\s\S]*?\}, \[\]\);/)?.[0] || '';
  const historyHandler = app.match(/const handlePlaybackStarted = useCallback\(\(channel: Channel\) => \{[\s\S]*?\}, \[\]\);/)?.[0] || '';

  assert.ok(selectHandler, 'Falta el manejador de selección de canal');
  assert.ok(historyHandler, 'Falta el manejador de inicio real de reproducción');
  assert.doesNotMatch(selectHandler, /history|watchedAt/);
  assert.doesNotMatch(historyHandler, /setActiveChannel/);
  assert.match(historyHandler, /shouldRecordSharedWatchHistory\(channel\)/);
  assert.match(historyHandler, /history: \[entry, \.\.\.prev\.history\]/);
  assert.match(hlsPlayer, /onPlaying=\{\(\) => \{[\s\S]*?onPlaybackStarted\?\.\(effectiveChannel\)/);
  assert.match(radioPlayer, /onPlaying=\{\(\) => \{[\s\S]*?onPlaybackStarted\?\.\(selectedChannel\)/);
});

test('player state waits for actual media playback instead of trusting play() resolution', () => {
  const hlsPlayer = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  const radioPlayer = readFileSync('src/components/RadioView.tsx', 'utf8');
  const safePlay = hlsPlayer.match(/const safePlay = useCallback\([\s\S]*?\n\s{2}\}, \[\]\);/)?.[0] || '';
  const radioStartEffect = radioPlayer.match(/useEffect\(\(\) => \{\s*const audio = audioRef\.current;[\s\S]*?\}, \[selectedStation\]\);/)?.[0] || '';

  assert.ok(safePlay, 'No se encontró el controlador de reproducción HLS');
  assert.ok(radioStartEffect, 'No se encontró el arranque de audio de Radio');
  assert.doesNotMatch(safePlay, /setIsPlaying\(true\)/);
  assert.doesNotMatch(radioStartEffect, /then\(\(\) => setPlaying\(true\)\)/);
});
