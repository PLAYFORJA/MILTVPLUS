import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('TV sidebar uses vertical arrows for sections and ArrowRight to enter the main content', () => {
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');

  assert.match(sidebar, /if \(e\.key === 'ArrowDown'\)[\s\S]*btnRefs\.current\[\(index \+ 1\) % MENU_ITEMS\.length\]/);
  assert.match(sidebar, /else if \(e\.key === 'ArrowUp'\)[\s\S]*btnRefs\.current\[\(index - 1 \+ MENU_ITEMS\.length\) % MENU_ITEMS\.length\]/);
  assert.match(sidebar, /else if \(e\.key === 'ArrowRight'\)[\s\S]*querySelector<HTMLElement>\('\[data-main-viewport\]'\)/);
  assert.match(sidebar, /getRemoteFocusableElements\(mainViewport\)\[0\]/);
  assert.match(sidebar, /firstMainControl\.focus\(\)/);
  assert.match(sidebar, /mainViewport\.focus\(\)/);
  assert.doesNotMatch(sidebar, /e\.key === 'ArrowDown' \|\| e\.key === 'ArrowRight'/);
  assert.doesNotMatch(sidebar, /e\.key === 'ArrowUp' \|\| e\.key === 'ArrowLeft'/);
  for (const section of ['deportes', 'infantil', 'musica']) {
    assert.ok(sidebar.includes(`id: '${section}'`), `La navegación lateral debe exponer ${section}.`);
  }
  assert.ok(sidebar.includes('const MOBILE_MENU_ITEMS = MENU_ITEMS.filter'), 'La navegación móvil mantiene su barra compacta.');
});
