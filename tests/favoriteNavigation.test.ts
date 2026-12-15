import test from 'node:test';
import assert from 'node:assert/strict';
import { isCineFavoriteChannel } from '../src/utils/favoriteNavigation.ts';
import type { Channel, CineItem } from '../src/types/tv.ts';

const baseChannel: Channel = {
  id: 'news-argentina',
  name: 'Canal de noticias',
  streamUrl: 'https://example.com/live.m3u8',
  group: 'Noticias',
};

test('recognizes current TMDB, Apple and TVMaze favorite IDs as Modo Cine', () => {
  for (const id of ['tmdb-movie-12', 'tmdb-tv-34', 'itunes-movie-ar-56', 'tvmaze-show-78']) {
    assert.equal(isCineFavoriteChannel({ ...baseChannel, id }), true, id);
  }
});

test('recognizes saved CineItem metadata even when the legacy channel ID is unfamiliar', () => {
  const cineItem = { id: 'catalog-item-1' } as CineItem;
  assert.equal(isCineFavoriteChannel({ ...baseChannel, id: 'catalog-item-1', cineItem }), true);
});

test('recognizes legacy Modo Cine group labels', () => {
  assert.equal(isCineFavoriteChannel({ ...baseChannel, group: 'Modo Cine · Drama' }), true);
});

test('does not misclassify ordinary live TV or radio favorites', () => {
  assert.equal(isCineFavoriteChannel(baseChannel), false);
  assert.equal(isCineFavoriteChannel({ ...baseChannel, id: 'radio-argentina', group: 'Radio en Vivo' }), false);
});
