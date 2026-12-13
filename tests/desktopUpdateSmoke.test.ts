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


test('desktop startup splash reports completed backend milestones and preserves upgrade smoke hooks', () => {
  const source = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  assert.ok(source.includes('STARTUP_SPLASH_HTML'));
  assert.ok(source.includes('function updateSplash'));
  assert.ok(source.includes("await onProgress('Motor Express local cargado…', 35)"));
  assert.ok(source.includes("await onProgress('Servidor local disponible. Cargando la interfaz…', 78)"));
  assert.ok(source.includes("await updateSplash('Interfaz lista. Entrando a MILTVPLUS…', 100)"));
  assert.ok(source.includes('installUpgradeSmokeProbe();'));
  assert.ok(source.includes('installUpgradeSmokeShutdownWatcher();'));
});
