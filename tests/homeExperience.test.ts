import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/components/HomeView.tsx', import.meta.url), 'utf8');
const design = readFileSync(new URL('../src/styles/miltvplus-tv-design.css', import.meta.url), 'utf8');

test('home exposes the six primary sections in the reference order', () => {
  const labels = ['TV EN VIVO', 'MODO CINE', 'DEPORTES', 'INFANTIL', 'RADIOS', 'SOLO ADULTOS'];
  const positions = labels.map((label) => home.indexOf("label: '" + label + "'"));
  assert.ok(positions.every((position) => position >= 0), 'Every primary reference category must be present.');
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'Primary categories must keep the reference order.');
  assert.ok(home.includes('action: onOpenZonaPrivada'), 'The adult tile must enter the existing protected flow.');
  assert.ok(home.includes('onOpenMusic'), 'Music remains reachable as a secondary shortcut.');
});

test('home keeps real channel, favorites, directory, privacy and information actions wired', () => {
  for (const token of ['onPlayFeaturedChannel', 'onOpenFavorites', 'onRetryCountryDirectory', 'onOpenPrivacyControls', 'onMoreInfo']) {
    assert.ok(home.includes(token), 'Missing real Home action: ' + token);
  }
  assert.ok(home.includes('TarjetaAccesoRestringido'), 'The parental access component must remain mounted.');
  assert.ok(home.includes("displayLabel: 'CANALES EN VIVO'"), 'The visible live-TV label must follow the reference design.');
  assert.ok(home.includes('home-experience-v5'), 'Existing automated TV navigation selectors must remain compatible.');
});

test('home uses a responsive gold-on-black visual system with visible focus states', () => {
  for (const token of ['home-v6-category-grid', 'home-v6-category-card', 'home-v6-hero', '#ffc83d', 'focus-visible', '@media (max-width:767px)']) {
    assert.ok(design.includes(token), 'Missing reference design rule: ' + token);
  }
});


test('adult-only category has its own dedicated artwork and keeps the protected entry action', () => {
  assert.ok(home.includes("import adultBackdrop from '../assets/images/adult_category_backdrop.svg';"));
  assert.ok(home.includes("image: adultBackdrop"), 'The +18 card must not reuse cinema artwork.');
  assert.ok(home.includes("action: onOpenZonaPrivada"), 'The dedicated art must not bypass the existing PIN gate.');
});
