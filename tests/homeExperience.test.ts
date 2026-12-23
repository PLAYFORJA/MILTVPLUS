import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/components/HomeView.tsx', import.meta.url), 'utf8');
const design = readFileSync(new URL('../src/styles/miltvplus-tv-design.css', import.meta.url), 'utf8');
const brand = readFileSync(new URL('../src/components/BrandLogo.tsx', import.meta.url), 'utf8');

test('home exposes five public destinations and the protected adult shortcut in the requested order', () => {
  const labels = ["label: 'TV EN VIVO'", "label: 'MODO CINE'", "label: 'DEPORTES'", "label: 'INFANTIL'", "label: 'RADIOS'", "label: 'SOLO ADULTOS'"];
  const positions = labels.map((label) => home.indexOf(label));
  assert.ok(positions.every((position) => position >= 0), 'Every public category must exist.');
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'Public categories must keep the reference order.');
  for (const token of ['action: onStartWatching', 'action: onOpenCine', 'action: onOpenSports', 'action: onOpenKids', 'action: onOpenRadio', 'action: onOpenZonaPrivada']) {
    assert.ok(home.includes(token), 'Missing category action: ' + token);
  }
  for (const token of ['home-v7-category-grid', 'home-v7-category-card', 'home-v7-category-art', "data-category={item.label.toLowerCase().replaceAll(' ', '-')}"]) {
    assert.ok(home.includes(token), 'Missing v7 category markup: ' + token);
  }
  assert.ok(home.includes("data-art={item.label.toLowerCase().replaceAll(' ', '-')}"));
});

test('adult-only access stays separate and retains its actual PIN-protected actions', () => {
  assert.ok(home.includes('TarjetaAccesoRestringido'));
  assert.ok(home.includes('onEntrarZonaPrivada={onOpenZonaPrivada}'));
  assert.ok(home.includes('onBloquear={onLockAdultSession}'));
  assert.ok(home.includes('parentalLockEnabled={parentalLockEnabled}'));
  assert.ok(home.includes('isUnlocked={isAdultUnlocked}'));
  assert.ok(home.includes("label: 'SOLO ADULTOS'"));
  assert.ok(home.includes('action: onOpenZonaPrivada'));
  assert.ok(home.includes("import adultBackdrop from '../assets/images/adult_category_backdrop.svg'"));

});

test('hero CTAs, real featured channels and secondary navigation remain actionable', () => {
  for (const token of ['onStartWatching', 'onMoreInfo', 'onPlayChannel(channel)', 'channels.slice(0, 4)', 'onOpenFavorites', 'onOpenPrivacyControls']) {
    assert.ok(home.includes(token), 'Missing functional action or real data hook: ' + token);
  }
  assert.ok(home.includes('Empezar a ver'));
  assert.ok(home.includes('Más información'));
  assert.ok(home.includes('onMoreInfo={onMoreInfo}'));
  assert.ok(home.includes('onRetryCountryDirectory'));
  assert.ok(home.includes('countryDirectoryStatus'));
  assert.ok(home.includes('availableChannels'));
});

test('home uses the black and metallic-gold reference system with responsive remote focus', () => {
  for (const token of ['home-experience-v7', 'home-v7-hero', 'home-v7-hero-art', 'home-v7-category-grid', 'home-v7-category-card', '#f5c451', 'focus-visible', '@media (max-width:767px)', 'prefers-reduced-motion']) {
    assert.ok(design.includes(token), 'Missing visual rule: ' + token);
  }
  assert.ok(home.includes('home_hero_neon_backdrop.svg'));
});

test('MILTVPLUS logo is accessible and uses the metallic-gold play identity', () => {
  assert.ok(brand.includes('role="img"'));
  assert.ok(brand.includes('aria-label="Símbolo de pantalla MILTVPLUS"'));
  assert.ok(brand.includes('#F5C451'));
  assert.ok(brand.includes('#A87512'));
  assert.ok(brand.includes('MILTV'));
  assert.ok(brand.includes('PLUS'));
});
