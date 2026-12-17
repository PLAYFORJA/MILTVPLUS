import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('MILTVPLUS brand assets use the original midnight, aqua and coral identity', () => {
  const icon = readFileSync('public/icon.svg', 'utf8');
  const brand = readFileSync('src/components/BrandLogo.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  const html = readFileSync('index.html', 'utf8');

  assert.match(icon, /#07111D/i);
  assert.match(icon, /#43D5C4/i);
  assert.match(icon, /#FF806D/i);
  assert.match(brand, /MILTV/);
  assert.match(styles, /--bg-canvas:\s*#07111d/i);
  assert.match(styles, /--accent-bright:\s*#43d5c4/i);
  assert.match(html, /theme-color" content="#07111D"/i);
});

test('the homepage exposes visual artwork hooks for every real destination', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-category-card/);
  assert.match(home, /data-category=\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes(`.home-category-card[data-category="${destination}"]`), `Falta la identidad visual de ${destination}.`);
  }
});


test('the redesigned home uses horizontal editorial rails and keeps every destination reachable on mobile', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-experience-v4/);
  assert.match(home, /home-channel-rail/);
  assert.match(home, /home-category-rail/);
  assert.match(styles, /\.home-experience-v4 \.home-channel-card/);
  assert.match(styles, /\.home-experience-v4 \.home-category-card/);
  assert.match(sidebar, /\{MENU_ITEMS\.map\(item=>/);
  assert.doesNotMatch(sidebar, /MOBILE_MENU_ITEMS/);
});


test('Live TV, category channels and Cine use horizontal streaming rails', () => {
  const live = readFileSync('src/components/LiveTvView.tsx', 'utf8');
  const categories = readFileSync('src/components/CategoryChannelsView.tsx', 'utf8');
  const cine = readFileSync('src/components/CineView.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(live, /live-tv-filter-rail/);
  assert.match(live, /live-channel-rail/);
  assert.match(categories, /live-tv-filter-rail/);
  assert.match(categories, /live-channel-rail/);
  assert.match(cine, /cine-poster-rail/);
  assert.match(styles, /\.live-channel-rail/);
  assert.match(styles, /\.cine-poster-rail/);
});


test('startup and player surfaces use the original MILTVPLUS cinematic aqua identity', () => {
  const startup = readFileSync('src/components/StartupScreen.tsx', 'utf8');
  const player = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(startup, /startup-experience-panel/);
  assert.match(startup, /startup-v4/);
  assert.match(startup, /Detalles de inicialización/);
  assert.match(styles, /\.startup-experience-panel/);
  assert.match(styles, /\.startup-v4-panel/);
  assert.match(styles, /\.startup-v4-diagnostics/);
  assert.match(styles, /\.miltv-player-premium/);
  assert.match(player, /from-\[#118c87\] via-\[#43d5c4\] to-\[#b6fff4\]/);
});


test('the original homepage hero uses brand artwork rather than a generic news-studio image', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-hero-visual/);
  assert.match(styles, /\.home-hero-visual/);
});


test('MILTVPLUS editorial v4 is the active TV-first visual system', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-experience-v4/);
  assert.match(layout, /miltvplus-design-v4/);
  assert.match(styles, /MILTVPLUS Editorial System v4/);
  assert.match(styles, /home-experience-v4 \.home-category-card/);
  assert.match(styles, /home-experience-v4 \.home-channel-card/);
  assert.match(styles, /prefers-reduced-motion/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes(`data-category="${destination}"`), `Falta el tratamiento visual de ${destination}.`);
  }
});


test('editorial v4 uses local artwork and coherent TV, Cine, radio and favorites card systems', () => {
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  for (const asset of [
    'channel_news_studio_1796848327868.jpg',
    'channel_cinema_backdrop_1796848328139.jpg',
    'hero_sports_stadium_1796848327618.jpg',
  ]) assert.ok(styles.includes(asset), `Falta arte local ${asset}.`);
  for (const selector of [
    '.live-tv-filter-rail', '.live-channel-rail', '.live-channel-card',
    '.cine-poster-rail', '.cine-poster-card', '.favorite-card',
    '.radio-station-card', '.settings-premium-shell',
  ]) assert.ok(styles.includes(selector), `Falta el acabado visual ${selector}.`);
});


test('editorial artwork uses resolvable Vite source-relative asset paths', () => {
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  for (const asset of [
    'channel_news_studio_1796848327868.jpg',
    'channel_cinema_backdrop_1796848328139.jpg',
    'hero_sports_stadium_1796848327618.jpg',
  ]) assert.ok(styles.includes(`url('../assets/images/${asset}')`), `Ruta no resoluble para ${asset}.`);
  assert.doesNotMatch(styles, /url\('\/assets\/images\//);
});


test('the startup screen prioritizes the MILTVPLUS brand and hides technical diagnostics by default', () => {
  const startup = readFileSync('src/components/StartupScreen.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(startup, /startup-v4-brand/);
  assert.match(startup, /MILTVPLUS OFICIAL/);
  assert.match(startup, /role="progressbar"/);
  assert.match(startup, /<details className="startup-diagnostics startup-v4-diagnostics">/);
  assert.doesNotMatch(startup, /<details[^>]+open/);
  assert.match(styles, /Startup v4 — branded TV splash first/);
  assert.match(styles, /startup-v4-device-hint/);
});


test('retired home visual v2/v3 hooks are removed from the active home and design stylesheet', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  const foundation = readFileSync('src/index.css', 'utf8');
  assert.match(home, /home-experience-v4/);
  assert.doesNotMatch(home, /home-experience-v3|home-category-v2|home-v2/);
  assert.doesNotMatch(styles, /home-experience-v3/);
  assert.doesNotMatch(foundation, /home-category-v2|\.home-v2/);
  assert.match(styles, /MILTVPLUS Editorial System v4/);
});
