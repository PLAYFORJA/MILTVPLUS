import assert from 'node:assert/strict';
import test from 'node:test';
import type { Channel } from '../src/types/tv';
import { normalizeGlobalSearchText, searchChannels } from '../src/utils/globalSearch';

const channels: Channel[] = [
  {
    id: 'music-ar',
    name: 'Música Nacional',
    streamUrl: 'https://streams.example.com/music.m3u8',
    group: 'Música',
    country: 'Argentina',
    tvgName: 'Radio Nacional',
    tvgId: 'Radio.Nacional.ar',
  },
  {
    id: 'sports-es',
    name: 'ETB Deportes',
    streamUrl: 'https://streams.example.com/etb.m3u8',
    group: 'General',
    country: 'España',
    tvgName: 'ETB',
    tvgId: 'ETBD.TV',
  },
  {
    id: 'adult',
    name: 'Adult Channel',
    streamUrl: 'https://streams.example.com/adult.m3u8',
    group: 'Adultos',
    country: 'Global',
    isAdult: true,
  },
];

test('global search normalization ignores accents and case', () => {
  assert.equal(normalizeGlobalSearchText('MÚSICA España'), 'musica espana');
});

test('global channel search matches names, countries, groups and EPG metadata', () => {
  assert.deepEqual(searchChannels(channels, 'musica').map((channel) => channel.id), ['music-ar']);
  assert.deepEqual(searchChannels(channels, 'españa').map((channel) => channel.id), ['sports-es']);
  assert.deepEqual(searchChannels(channels, 'etbd.tv').map((channel) => channel.id), ['sports-es']);
});

test('global channel search excludes adult channels and limits results', () => {
  assert.deepEqual(searchChannels(channels, 'adult'), []);
  assert.equal(searchChannels([...channels, ...channels], 'general', 1).length, 1);
  assert.deepEqual(searchChannels(channels, 'a'), []);
});
