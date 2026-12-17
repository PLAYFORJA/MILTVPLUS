import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('MILTVPLUS brand assets use the original midnight, aqua and coral identity', () => {
  const icon = readFileSync('public/icon.svg', 'utf8');
  const brand = readFileSync('src/components/BrandLogo.tsx', 'utf8');
  const styles = readFileSync('src/index.css', 'utf8');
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
  const styles = readFileSync('src/index.css', 'utf8');
  assert.match(home, /home-category-card/);
  assert.match(home, /data-category=\{item\.label\.toLowerCase\(\)\.replaceAll\(' ', '-'\)\}/);
  for (const destination of ['tv-en-vivo', 'modo-cine', 'deportes', 'infantil', 'música', 'radios']) {
    assert.ok(styles.includes(`.home-category-card[data-category="${destination}"]`), `Falta la identidad visual de ${destination}.`);
  }
});
