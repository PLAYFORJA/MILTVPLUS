import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const live = readFileSync(new URL('../src/components/LiveTvView.tsx', import.meta.url), 'utf8');
const categories = readFileSync(new URL('../src/components/CategoryChannelsView.tsx', import.meta.url), 'utf8');
const radio = readFileSync(new URL('../src/components/RadioView.tsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/styles/miltvplus-tv-design.css', import.meta.url), 'utf8');

test('Live TV keeps its real player, category navigation, country selector and channel controls', () => {
  for (const token of ['live-tv-experience-v6', 'live-tv-v6-heading', 'live-tv-v6-player', 'live-tv-v6-filter-shell', 'live-tv-v6-category-list', 'live-tv-v6-country-panel', 'live-tv-v6-channel-rail']) {
    assert.ok(live.includes(token), 'Missing Live TV screen element: ' + token);
  }
  for (const token of ['onSelectChannel', 'handleStep', 'onCountryChange', 'handleLoadPlaylist', 'HlsPlayer']) {
    assert.ok(live.includes(token), 'Missing Live TV action or player integration: ' + token);
  }
});

test('Sports and kids screens use their own local hero artwork and retain real channel playback', () => {
  for (const token of ['sportsBackdrop', 'kidsBackdrop', 'musicBackdrop', 'category-v6-hero', 'category-v6-subcategory-rail', 'category-v6-channel-rail', 'data-section={config.key}']) {
    assert.ok(categories.includes(token), 'Missing category screen artwork or layout: ' + token);
  }
  assert.ok(categories.includes('HlsPlayer'), 'Category screens must keep the actual HLS player.');
  assert.ok(categories.includes('onSelectChannel'), 'Category screens must keep channel selection wired.');
});

test('Radio keeps live station search, favorites, playback and its local microphone artwork', () => {
  for (const token of ['radioBackdrop', 'radio-v6-hero', 'radio-v6-genres', 'radio-v6-stations-grid', 'radio-v6-station-card', 'radio-v6-player']) {
    assert.ok(radio.includes(token), 'Missing Radio screen element: ' + token);
  }
  for (const token of ['fetchRadioStations', 'onToggleFavorite', 'audioRef', 'onPlaybackStarted', '<audio']) {
    assert.ok(radio.includes(token), 'Missing real radio behavior: ' + token);
  }
});

test('section screens share responsive premium black, gold and purple focus styling', () => {
  for (const token of ['live-tv-v6-filter-shell', 'category-v6-hero', 'radio-v6-hero', '#ffc83d', '@media (max-width:767px)', 'focus-visible']) {
    assert.ok(styles.includes(token), 'Missing shared section design rule: ' + token);
  }
});
