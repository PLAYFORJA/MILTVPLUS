import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const requireFromTest = createRequire(import.meta.url);
const updatePolicy = requireFromTest('../desktop/updatePolicy.cjs') as { getDesktopUpdateErrorStatus: (error: unknown) => { state: string; message: string } };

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


test('upgrade smoke removes legacy account and notification data while preserving supported local data', () => {
  const source = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  assert.ok(source.includes('miltvplus_app_state_v3'));
  assert.ok(source.includes('miltvplus_playback_preferences_v1'));
  assert.ok(source.includes('miltvplus_notification_preferences_v1'));
  assert.ok(source.includes('legacyAccountRemoved:'));
  assert.ok(source.includes('legacyProfilesRemoved:'));
  assert.ok(source.includes('legacyTwoFactorRemoved:'));
  assert.ok(source.includes('legacyNotificationsRemoved:'));
  assert.ok(source.includes('miltvplus_upgrade_smoke_initialized_v1'));
  assert.ok(source.includes('window.__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ = true'));
  const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.ok(appSource.includes('__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__'));
  assert.ok(appSource.includes('__MILTVPLUS_APP_HYDRATED__'));
  assert.ok(source.includes('__MILTVPLUS_APP_HYDRATED__'));
  assert.ok(source.includes('app-not-hydrated'));
  assert.ok(source.includes('favorites?.[0]?.id'));
  assert.ok(source.includes('history?.[0]?.channelId'));
  assert.ok(source.includes('customChannels?.[0]?.id'));
  assert.ok(!source.includes('notification-preferences-mismatch'));
  const localStateSource = readFileSync(new URL('../src/lib/localState.ts', import.meta.url), 'utf8');
  assert.ok(localStateSource.includes('delete appState.account'));
  assert.ok(localStateSource.includes('delete appState.profiles'));
  assert.ok(localStateSource.includes('delete privacy.twoFactorEnabled'));
  assert.ok(localStateSource.includes('window.localStorage.removeItem(key)'));
  assert.ok(source.includes("mainWindow.webContents.once('did-finish-load', probe)"));
});


test('desktop updater exposes only explicit check, download and install actions through an isolated preload', () => {
  const main = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  const preload = readFileSync(new URL('../desktop/preload.cjs', import.meta.url), 'utf8');
  const packageJson = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  assert.ok(main.includes("ipcMain.handle('miltvplus:updates:check'"));
  assert.ok(main.includes("ipcMain.handle('miltvplus:updates:download'"));
  assert.ok(main.includes("ipcMain.handle('miltvplus:updates:install'"));
  assert.ok(main.includes('assertTrustedUpdateSender(event)'));
  assert.ok(main.includes('autoUpdater.autoDownload = false'));
  assert.ok(main.includes('autoUpdater.autoInstallOnAppQuit = false'));
  assert.ok(main.includes("preload: path.join(__dirname, 'preload.cjs')"));
  assert.ok(preload.includes("contextBridge.exposeInMainWorld('miltvplusDesktopUpdates'"));
  assert.ok(preload.includes("ipcRenderer.invoke('miltvplus:updates:install')"));
  assert.ok(packageJson.build.files.includes('preload.cjs'));
});


test('Windows installer smoke validation derives the current version from desktop/package.json', () => {
  const workflow = readFileSync(new URL('../.github/workflows/build-windows.yml', import.meta.url), 'utf8');
  const packageJson = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  assert.match(workflow, /\$expectedInstallerVersion = \(Get-Content "desktop\/package\.json" -Raw \| ConvertFrom-Json\)\.version/);
  assert.ok(!workflow.includes('2.6.0'), 'Windows validation must not pin the expected version to an old release.');
  assert.match(workflow, /\$expectedVersion = \(Get-Content "package\.json" -Raw \| ConvertFrom-Json\)\.version/);
  assert.ok(workflow.includes('MILTVPLUS-Setup-$expectedInstallerVersion-x64.exe'));
  assert.ok(workflow.includes('La actualización 2.5.9 -> $expectedInstallerVersion'));
  assert.match(packageJson.version, /^\d+\.\d+\.\d+$/);
});


test('unsigned Windows distribution disables automatic updates and exposes official manual downloads', () => {
  const main = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  const packageJson = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  const distribution = JSON.parse(readFileSync(new URL('../desktop/distribution-mode.json', import.meta.url), 'utf8'));
  const settings = readFileSync(new URL('../src/components/SettingsUpdatesView.tsx', import.meta.url), 'utf8');
  const workflow = readFileSync(new URL('../.github/workflows/build-windows.yml', import.meta.url), 'utf8');
  assert.equal(distribution.mode, 'automatic');
  assert.ok(packageJson.build.extraResources.some((item) => item.from === 'distribution-mode.json'));
  assert.ok(main.includes("readDesktopDistributionMode() === 'manual-unsigned'"));
  assert.ok(main.includes('Por seguridad, las actualizaciones automáticas están desactivadas'));
  assert.ok(settings.includes('https://github.com/PLAYFORJA/MILTVPLUS/releases/latest'));
  assert.ok(workflow.includes('manual-unsigned'));
  assert.ok(workflow.includes('Get-AuthenticodeSignature'));
  assert.ok(workflow.includes('gh release create'));
  assert.ok(!workflow.includes('WINDOWS_CERTIFICATE_BASE64'));
});


test('desktop updater treats an unpublished first GitHub Release as unavailable, not as an application error', () => {
  const status = updatePolicy.getDesktopUpdateErrorStatus(new Error('No published versions on GitHub'));
  assert.equal(status.state, 'unavailable');
  assert.match(status.message, /Todavía no hay una versión estable publicada/);
  assert.match(status.message, /MILTVPLUS sigue funcionando/);
});

test('desktop updater still reports genuine network and feed errors', () => {
  const status = updatePolicy.getDesktopUpdateErrorStatus(new Error('ECONNRESET'));
  assert.equal(status.state, 'error');
  assert.equal(status.message, 'ECONNRESET');
});

test('Windows app, title bar, installer and uninstaller use the MILTVPLUS icon', () => {
  const main = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8');
  const packageJson = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8'));
  const icon = readFileSync(new URL('../desktop/build/icon.ico', import.meta.url));
  assert.equal(packageJson.build.win.icon, 'build/icon.ico');
  assert.equal(packageJson.build.nsis.installerIcon, 'build/icon.ico');
  assert.equal(packageJson.build.nsis.uninstallerIcon, 'build/icon.ico');
  assert.equal(packageJson.build.nsis.installerHeaderIcon, 'build/icon.ico');
  assert.ok(packageJson.build.files.includes('build/icon.ico'));
  assert.ok(packageJson.build.files.includes('updatePolicy.cjs'));
  assert.ok(main.includes("path.join(__dirname, 'build', 'icon.ico')"));
  assert.ok(icon.length > 3000);
  assert.equal(icon.readUInt16LE(0), 0);
  assert.equal(icon.readUInt16LE(2), 1);
  assert.equal(icon.readUInt16LE(4), 1);
  // In ICO metadata, zero width/height bytes represent 256 pixels.
  assert.equal(icon.readUInt8(6), 0);
  assert.equal(icon.readUInt8(7), 0);
  assert.equal(icon.readUInt16LE(12), 32);
});


test('Windows update settings show the non-error unavailable state and render the message from the updater policy', () => {
  const settings = readFileSync(new URL('../src/components/SettingsUpdatesView.tsx', import.meta.url), 'utf8');
  const updatePolicy = readFileSync(new URL('../desktop/updatePolicy.cjs', import.meta.url), 'utf8');
  assert.ok(settings.includes("desktopUpdate?.state === 'unavailable'"));
  assert.ok(settings.includes('Sin versión estable publicada todavía'));
  assert.ok(settings.includes('desktopUpdate?.message'));
  assert.ok(settings.includes("desktopUpdate?.state === 'error' || desktopError"));
  assert.ok(updatePolicy.includes('Todavía no hay una versión estable publicada en GitHub Releases'));
});
