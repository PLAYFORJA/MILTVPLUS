import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('MILTVPLUS brand assets use the premium black and metallic-gold identity', () => {
  const icon = readFileSync('public/icon.svg', 'utf8');
  const brand = readFileSync('src/components/BrandLogo.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  const html = readFileSync('index.html', 'utf8');

  assert.match(icon, /#050505/i);
  assert.match(icon, /#F5C451/i);
  assert.match(icon, /#A87512/i);
  assert.match(brand, /MILTV/);
  assert.match(styles, /--bg-canvas:\s*#050505/i);
  assert.match(styles, /--accent-bright:\s*#f5c451/i);
  assert.match(html, /theme-color" content="#050505"/i);
});

test('the homepage exposes original artwork hooks for every real destination', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-v5-category-card/);
  assert.match(home, /data-category=\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes('.home-v5-category-card[data-category="' + destination + '"]'), 'Falta la identidad visual de ' + destination + '.');
  }
});


test('all six homepage destinations render their own layered original artwork', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-v5-category-art/);
  assert.match(home, /data-art=\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes('.home-v5-category-art[data-art="' + destination + '"]'), 'Falta el arte de portada para ' + destination + '.');
  }
});


test('all six homepage categories use local artwork and the spotlight count matches visible rows', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  for (const asset of [
    'channel_news_studio_1796848327868.jpg',
    'channel_cinema_backdrop_1796848328139.jpg',
    'hero_sports_stadium_1796848327618.jpg',
    'kids_category_backdrop.svg',
    'music_category_backdrop.svg',
    'radio_category_backdrop.svg',
  ]) assert.ok(home.includes(asset), 'Falta el fondo local de categoría ' + asset + '.');
  assert.doesNotMatch(home, /image:\s*null/);
  assert.match(home, /channels\.slice\(0, 4\)/);
});

test('the redesigned home uses horizontal editorial rails and keeps every destination reachable on mobile', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8') + readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-experience-v5/);
  assert.match(home, /home-v5-spotlight-list/);
  assert.match(home, /home-v5-category-rail/);
  assert.match(styles, /\.home-v5-spotlight-item/);
  assert.match(styles, /\.home-v5-category-card/);
  assert.match(sidebar, /\{MENU_ITEMS\.map\(item=>/);
  assert.match(sidebar, /group: 'home'/);
  assert.match(sidebar, /mobile-navigation/);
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


test('startup and player surfaces use the original MILTVPLUS cinematic gold identity', () => {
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
  assert.match(player, /from-\[#a87512\] via-\[#f5c451\] to-\[#fff0b0\]/);
});


test('the homepage hero uses original MILTVPLUS signal artwork instead of a generic photo', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-v5-hero/);
  assert.doesNotMatch(home, /home-v5-hero-backdrop/);
  assert.match(styles, /\.home-v5-hero::before/);
  assert.match(styles, /repeating-radial-gradient/);
  assert.match(styles, /linear-gradient\(135deg,#0b2535/);
});

test('MILTVPLUS Live Interface v5 is the active TV-first visual system', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(home, /home-experience-v5/);
  assert.match(layout, /miltvplus-design-v5/);
  assert.match(styles, /MILTVPLUS Live Interface v5/);
  assert.match(styles, /\.home-v5-category-card/);
  assert.match(styles, /\.home-v5-spotlight-item/);
  assert.match(styles, /prefers-reduced-motion/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes('data-category="' + destination + '"'), 'Falta el tratamiento visual de ' + destination + '.');
  }
});

test('Live Interface v5 uses local artwork and coherent TV, Cine, radio and favorites card systems', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  for (const asset of [
    'channel_news_studio_1796848327868.jpg',
    'channel_cinema_backdrop_1796848328139.jpg',
    'hero_sports_stadium_1796848327618.jpg',
  ]) assert.ok(home.includes(asset), 'Falta la importación de arte local ' + asset + '.');
  for (const selector of [
    '.live-tv-filter-rail', '.live-channel-rail', '.live-channel-card',
    '.cine-poster-rail', '.cine-poster-card', '.favorite-card',
    '.radio-station-card', '.settings-premium-shell',
  ]) assert.ok(styles.includes(selector), 'Falta el acabado visual ' + selector + '.');
});


test('Vite resolves the local home artwork from component imports', () => {
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  for (const asset of [
    'channel_news_studio_1796848327868.jpg',
    'channel_cinema_backdrop_1796848328139.jpg',
    'hero_sports_stadium_1796848327618.jpg',
    'kids_category_backdrop.svg',
    'music_category_backdrop.svg',
    'radio_category_backdrop.svg',
  ]) assert.ok(home.includes("from '../assets/images/" + asset + "'"), 'Ruta de importación incorrecta para ' + asset + '.');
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
  assert.match(home, /home-experience-v5/);
  assert.doesNotMatch(home, /home-experience-v3|home-category-v2|home-v2/);
  assert.doesNotMatch(styles, /home-experience-v3/);
  assert.doesNotMatch(foundation, /home-category-v2|\.home-v2/);
  assert.match(styles, /MILTVPLUS Live Interface v5/);
});


test('channel marks use actual source logos or an original MILTVPLUS fallback', () => {
  const mark = readFileSync('src/components/ChannelBrandMark.tsx', 'utf8');
  assert.match(mark, /RadioTower/);
  assert.match(mark, /getChannelInitials/);
  assert.match(mark, /channel\.logoUrl/);
  assert.doesNotMatch(mark, /featured-espn|featured-tyc|featured-tnt|featured-fox|featured-directv|featured-telefe|featured-eltrece|featured-c5n|featured-tn|featured-disney/);
});

test('v5 light appearance retains a light canvas without removing branded dark content panels', () => {
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(styles, /\[data-screen-mode="light"\]\s+\.miltvplus-design-v5/);
  assert.match(styles, /\.home-v5-spotlight/);
  assert.match(styles, /\.home-v5-library-card/);
});

test('home exposes additional country channels and a visible retry when the directory fails', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const home = readFileSync('src/components/HomeView.tsx', 'utf8');
  const live = readFileSync('src/components/LiveTvView.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.match(app, /countryPlaylistError/);
  assert.match(app, /clearPlaylistCache/);
  assert.match(app, /const countrySourceFailed = !countrySource \|\| !primaryResult \|\| Boolean\(primaryResult\.error\)/);
  assert.match(home, /home-v5-channel-rail/);
  assert.match(home, /availableChannels/);
  assert.match(home, /onRetryCountryDirectory/);
  assert.match(live, /countryDirectoryError/);
  assert.match(live, /onRetryCountryDirectory/);
  assert.match(styles, /\.home-v5-channel-card/);
  assert.match(styles, /\.home-v5-directory-warning/);
});


test('MILTVPLUS navigation and Home v7 use the black and metallic-gold identity', () => {
  const brand = readFileSync('src/components/BrandLogo.tsx', 'utf8');
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  const styles = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  assert.ok(brand.includes('#F5C451'));
  assert.ok(brand.includes('#A87512'));
  assert.ok(layout.includes('data-active-tab={activeTab}'));
  assert.ok(styles.includes('MILTVPLUS Premium Gold — shared visual finish'));
  assert.ok(styles.includes('.sidebar-nav-item.is-active'));
  assert.ok(styles.includes('outline-color: #ffe29a'));
  for (const section of ['inicio','tv','cine','deportes','infantil','musica','radios','zona-privada','config']) {
    assert.ok(styles.includes('data-active-tab="' + section + '"'), 'Missing screen style: ' + section);
  }
});


test('all active screens share the black-and-gold visual system without cyan UI chrome', () => {
  const foundation = readFileSync('src/index.css', 'utf8');
  const design = readFileSync('src/styles/miltvplus-tv-design.css', 'utf8');
  const topbar = readFileSync('src/components/TopUtilityBar.tsx', 'utf8');
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');
  for (const selector of [
    '.miltvplus-design-v5.miltv-bg', '.sidebar-nav-item.is-active',
    '.home-v5-category-card', '.live-tv-v6-search', '.category-v6-hero',
    '.cine-featured-hero', '.radio-v6-hero', '.settings-premium-shell',
    '.private-premium-shell', '.miltv-player-premium',
  ]) assert.ok(design.includes(selector), 'Falta el acabado Premium Gold en ' + selector);
  assert.ok(design.includes('[data-screen-mode="light"]'));
  assert.ok(design.includes('[data-theme="morado"]'));
  assert.ok(foundation.includes('rgba(245,196,81,.14)!important'));
  assert.ok(topbar.includes('#F5C451'));
  assert.ok(sidebar.includes('#F5C451'));
  assert.doesNotMatch(topbar, /#78e5d7|text-cyan-200|hover:border-cyan-300/);
  assert.doesNotMatch(sidebar, /#4ce0ca|#8deee0/);
});
