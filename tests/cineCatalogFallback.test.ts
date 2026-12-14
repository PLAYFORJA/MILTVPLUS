import assert from 'node:assert/strict';
import test from 'node:test';
import { CINE_CATALOG } from '../src/data/playlists.ts';

test('Modo Cine conserva un catálogo local cuando TMDB no está disponible', () => {
  assert.ok(CINE_CATALOG.length >= 8, 'El catálogo de respaldo no debe estar vacío.');
  assert.ok(CINE_CATALOG.every((item) => item.title.trim().length > 0));
  assert.ok(CINE_CATALOG.every((item) => item.synopsis.trim().length > 0));
  assert.ok(CINE_CATALOG.every((item) => item.artTheme));
});

test('el catálogo local no inventa enlaces de reproducción', () => {
  assert.ok(CINE_CATALOG.every((item) => item.streamUrl === ''));
  assert.ok(CINE_CATALOG.every((item) => item.trailerUrl === ''));
});
