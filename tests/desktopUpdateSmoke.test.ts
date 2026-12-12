import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('desktop upgrade smoke mode can close Electron gracefully to flush browser storage', () => {
  const source = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  assert.match(source, /MILTVPLUS_UPGRADE_SMOKE/);
  assert.match(source, /upgrade-smoke-quit\\.flag/);
  assert.match(source, /writeRuntimeLog\\('Upgrade smoke shutdown requested'\\)/);
  assert.match(source, /app\\.quit\\(\\)/);
});
