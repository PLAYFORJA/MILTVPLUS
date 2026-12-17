import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('MILTVPLUS brand assets use the original midnight and aqua identity', () => {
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

test('the active homepage is the original MILTVPLUS Live Interface v5', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-experience-v5/);
  assert.match(home, /home-v5-hero/);
  assert.match(home, /home-v5-category-card/);
  assert.match(layout, /miltvplus-design-v5/);
  assert.match(styles, /MILTVPLUS Live Interface v5/);
  assert.doesNotMatch(home, /home-experience-v2|home-experience-v3|home-experience-v4|home-category-v2|home-v2/);
  assert.doesNotMatch(styles, /home-experience-v4|home-category-card/);
});

test('all six destinations have real actions and original category art treatments', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  for (const label of ['TV EN VIVO', 'MODO CINE', 'DEPORTES', 'INFANTIL', 'MÚSICA', 'RADIOS']) {
    assert.ok(home.includes("label: '" + label + "'"), 'Falta el destino ' + label);
    const category = label.toLowerCase().replaceAll(' ', '-');
    assert.ok(styles.includes('[data-category="' + category + '"]'), 'Falta el diseño de ' + category);
  }
  for (const asset of ['channel_news_studio_1796848327868.jpg','channel_cinema_backdrop_1796848328139.jpg','hero_sports_stadium_1796848327618.jpg']) assert.ok(home.includes(asset), 'Falta arte local ' + asset);
});

test('channel marks use actual source logos or an original MILTVPLUS fallback', () => {
  const mark = readFileSync('src/components/ChannelBrandMark.tsx', 'utf8');
  assert.match(mark, /RadioTower/);
  assert.match(mark, /getChannelInitials/);
  assert.match(mark, /channel\.logoUrl/);
  assert.doesNotMatch(mark, /featured-espn|featured-tyc|featured-tnt|featured-fox|featured-directv|featured-telefe|featured-eltrece|featured-c5n|featured-tn|featured-disney/);
});

test('TV and Cine rails and real startup diagnostics remain available', () => {
  const live = readFileSync('src/components/LiveTvView.tsx', 'utf8');
  const categories = readFileSync('src/components/CategoryChannelsView.tsx', 'utf8');
  const cine = readFileSync('src/components/CineView.tsx', 'utf8');
  const startup = readFileSync('src/components/StartupScreen.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(live, /live-tv-filter-rail/);
  assert.match(live, /live-channel-rail/);
  assert.match(categories, /live-channel-rail/);
  assert.match(cine, /cine-poster-rail/);
  assert.match(styles, /\.live-channel-rail/);
  assert.match(styles, /\.cine-poster-rail/);
  assert.match(startup, /startup-v4/);
  assert.match(startup, /Detalles de inicialización/);
});

test('mobile and TV navigation expose every section with directional focus', () => {
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  assert.match(sidebar, /Navegación móvil/);
  assert.match(sidebar, /MENU_ITEMS\.map/);
  assert.match(sidebar, /ArrowDown/);
  assert.match(sidebar, /ArrowUp/);
  assert.match(sidebar, /ArrowRight/);
  assert.match(sidebar, /group: 'home'/);
  assert.match(layout, /miltvplus-design-v5/);
});

test('old homepage artwork selectors are retired while reduced motion remains supported', () => {
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  const foundation = readFileSync('src/index.css', 'utf8');
  assert.match(styles, /prefers-reduced-motion/);
  assert.doesNotMatch(styles + foundation, /home-experience-v4|\.home-category-card|\.home-hero-visual/);
  assert.match(styles, /MILTVPLUS Live Interface v5/);
});
