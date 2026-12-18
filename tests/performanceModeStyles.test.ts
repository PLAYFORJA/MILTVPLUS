import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tvStyles = readFileSync(new URL('../src/styles/miltvplus-tv-design.css', import.meta.url), 'utf8');

test('lite performance mode disables the expensive startup ambient blur', () => {
  assert.match(tvStyles, /\[data-performance-mode="lite"\] \.startup-ambient[\s\S]*?display:\s*none/);
  assert.match(tvStyles, /\[data-effects="off"\] \.startup-ambient[\s\S]*?display:\s*none/);
});
