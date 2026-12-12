import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('desktop upgrade smoke mode can close Electron gracefully to flush browser storage', () => {
  const source = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  assert.ok(source.includes('MILTVPLUS_UPGRADE_SMOKE'));
  assert.ok(source.includes('upgrade-smoke-quit.flag'));
  assert.ok(source.includes("writeRuntimeLog('Upgrade smoke shutdown requested')"));
  assert.ok(source.includes('app.quit()'));
});
