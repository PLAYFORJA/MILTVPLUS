const { app, BrowserWindow, dialog, shell, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { getDesktopUpdateErrorStatus } = require('./updatePolicy.cjs');
const desktopIconPath = path.join(__dirname, 'build', 'icon.ico');

let mainWindow = null;
let splashWindow = null;
let desktopUpdateStatus = { supported: process.platform === 'win32', state: 'idle', version: app.getVersion(), message: 'Actualizador listo.' };

function publishDesktopUpdateStatus(patch) {
  desktopUpdateStatus = { ...desktopUpdateStatus, ...patch, checkedAt: new Date().toISOString() };
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('miltvplus:updates:status', desktopUpdateStatus);
  }
}
function publishDesktopUpdaterError(label, error) {
  const status = getDesktopUpdateErrorStatus(error);
  if (status.state === 'error') writeRuntimeLog(label, error);
  publishDesktopUpdateStatus(status);
  return status;
}

function assertTrustedUpdateSender(event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    throw new Error('Solicitud de actualización no autorizada.');
  }
}
const STARTUP_SPLASH_HTML = [
  '<!doctype html>',
  '<html lang="es">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>MILTVPLUS</title>',
  '<style>',
  ':root{color-scheme:dark;font-family:Segoe UI,Arial,sans-serif;background:#050505;color:#fff8e8}',
  '*{box-sizing:border-box}',
  'body{margin:0;min-height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 15% 5%,rgba(245,196,81,.16),transparent 42%),radial-gradient(circle at 95% 100%,rgba(22,83,105,.16),transparent 45%),#07111d}',
  'main{width:100%;padding:34px 38px;text-align:center}',
  '.logo{width:76px;height:76px;margin:0 auto 20px;display:grid;place-items:center;border:1px solid rgba(120,235,220,.45);border-radius:22px;background:linear-gradient(145deg,#143c4a,#0b1b2a 65%,#091b2a);box-shadow:0 0 34px rgba(67,213,196,.16);font-size:19px;font-weight:900;font-style:italic;letter-spacing:-1px}',
  '.logo span{color:#78e5d7}',
  '.kicker{color:#a8fff0;font-size:10px;font-weight:800;letter-spacing:3px;text-transform:uppercase}',
  'h1{margin:9px 0 7px;font-size:25px;letter-spacing:-.5px}',
  'p{margin:0;color:#aab8d0;font-size:12px;line-height:1.6}',
  '.track{height:9px;margin:25px 0 12px;overflow:hidden;border:1px solid rgba(255,255,255,.12);border-radius:99px;background:#020817}',
  '.fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#118c87,#37c9b9,#a8fff0);box-shadow:0 0 18px rgba(67,213,196,.42);transition:width .28s ease}',
  '.meta{display:flex;justify-content:space-between;gap:14px;color:#8294b3;font-size:10px}',
  '#percent{color:#c1fff4;font-weight:800;font-variant-numeric:tabular-nums}',
  '</style>',
  '</head>',
  '<body>',
  '<main>',
  '<div class="logo">MILTV<span>PLUS</span></div>',
  '<div class="kicker">Inicio de Windows · MILTVPLUS</div>',
  '<h1>Preparando tu experiencia</h1>',
  '<p id="status">Preparando el entorno de la aplicación…</p>',
  '<div class="track" role="progressbar" aria-label="Progreso de inicio" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="fill" class="fill"></div></div>',
  '<div class="meta"><span>El progreso avanza al completar tareas reales</span><strong id="percent">0%</strong></div>',
  '</main>',
  '</body>',
  '</html>',
].join('\n');

async function createSplashWindow() {
  const window = new BrowserWindow({
    width: 520,
    height: 360,
    minWidth: 520,
    minHeight: 360,
    maxWidth: 520,
    maxHeight: 360,
    center: true,
    frame: false,
    resizable: false,
    movable: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#050505',
    title: 'MILTVPLUS · Iniciando',
    icon: desktopIconPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  splashWindow = window;
  window.on('closed', () => {
    if (splashWindow === window) splashWindow = null;
  });
  await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(STARTUP_SPLASH_HTML));
  if (!window.isDestroyed()) window.show();
}

function updateSplash(status, progress) {
  if (!splashWindow || splashWindow.isDestroyed() || splashWindow.webContents.isDestroyed()) {
    return Promise.resolve();
  }
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const statusValue = JSON.stringify(status);
  const progressValue = JSON.stringify(String(safeProgress) + '%');
  const ariaValue = JSON.stringify(String(safeProgress));
  const script = [
    '(() => {',
    '  const status = document.getElementById("status");',
    '  const fill = document.getElementById("fill");',
    '  const percent = document.getElementById("percent");',
    '  const bar = document.querySelector("[role=\\"progressbar\\"]");',
    '  if (status) status.textContent = ' + statusValue + ';',
    '  if (fill) fill.style.width = ' + progressValue + ';',
    '  if (percent) percent.textContent = ' + progressValue + ';',
    '  if (bar) bar.setAttribute("aria-valuenow", ' + ariaValue + ');',
    '  return new Promise((resolve) => requestAnimationFrame(() => resolve(true)));',
    '})()',
  ].join('\n');
  return splashWindow.webContents.executeJavaScript(script).catch(() => undefined);
}

function closeSplashWindow() {
  const window = splashWindow;
  splashWindow = null;
  if (window && !window.isDestroyed()) window.close();
}

let backendServer = null;
let localOrigin = '';

function writeRuntimeLog(label, error) {
  const detail = error instanceof Error
    ? `${error.message}${error.stack ? `\n${error.stack}` : ''}`
    : String(error);
  const line = `[${new Date().toISOString()}] ${label}: ${detail}\n`;
  try {
    fs.appendFileSync(path.join(app.getPath('userData'), 'miltvplus-desktop.log'), line, 'utf8');
  } catch {
    // Logging must never prevent the application from starting or closing.
  }
}

function loadUserEnvFile() {
  try {
    const userEnvPath = path.join(app.getPath('userData'), '.env');
    if (fs.existsSync(userEnvPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(userEnvPath);
    }
  } catch (error) {
    writeRuntimeLog('Carga de .env de usuario', error);
  }
}

function readPersistedBackendPort() {
  const portFile = path.join(app.getPath('userData'), 'local-server-port.json');
  if (!fs.existsSync(portFile)) return null;

  const saved = JSON.parse(fs.readFileSync(portFile, 'utf8'));
  const port = Number(saved?.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('El puerto local guardado está dañado. Se detuvo el inicio para no cambiar el origen y ocultar los datos locales.');
  }
  return port;
}

function persistBackendPort(port) {
  const userDataPath = app.getPath('userData');
  const portFile = path.join(userDataPath, 'local-server-port.json');
  const temporaryFile = `${portFile}.tmp`;
  fs.mkdirSync(userDataPath, { recursive: true });
  fs.writeFileSync(temporaryFile, JSON.stringify({ port }), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temporaryFile, portFile);
}

async function startLocalBackend(onProgress = () => {}) {
  loadUserEnvFile();
  await onProgress('Configuración privada del equipo leída…', 10);
  process.env.NODE_ENV = 'production';
  process.env.VERCEL = '1';
  process.env.MILTVPLUS_DESKTOP = '1';
  process.env.MILTVPLUS_RELEASE_VERSION = app.getVersion();
  process.chdir(process.resourcesPath);

  const serverModule = path.join(process.resourcesPath, 'server.mjs');
  const { default: apiApp } = await import(pathToFileURL(serverModule).href);
  await onProgress('Motor Express local cargado…', 35);
  const persistedPort = readPersistedBackendPort();
  await onProgress('Iniciando el servidor local seguro…', 60);

  // Chromium browser storage is origin-scoped. Reuse the same loopback port
  // across launches and app upgrades so the app can read its existing local data.
  backendServer = apiApp.listen(persistedPort ?? 0, '127.0.0.1');
  backendServer.on('error', (error) => writeRuntimeLog('Servidor local', error));
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      backendServer.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      backendServer.off('error', onError);
      resolve();
    };
    backendServer.once('error', onError);
    backendServer.once('listening', onListening);
  });

  const address = backendServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('El servidor local no informó un puerto válido.');
  }
  if (persistedPort === null) persistBackendPort(address.port);
  localOrigin = `http://127.0.0.1:${address.port}`;
  await onProgress('Servidor local disponible. Cargando la interfaz…', 78);
  writeRuntimeLog('Origen local estable', localOrigin);
  return localOrigin;
}

function isLocalUrl(url) {
  try {
    return new URL(url).origin === localOrigin;
  } catch {
    return false;
  }
}

function openExternalSafely(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      void shell.openExternal(parsed.toString());
    }
  } catch {
    // Ignore malformed or unsupported external URLs.
  }
}

let upgradeSmokeShutdownTimer = null;

function installUpgradeSmokeShutdownWatcher() {
  if (process.env.MILTVPLUS_UPGRADE_SMOKE !== '1') return;
  const shutdownFlag = path.join(app.getPath('userData'), 'upgrade-smoke-quit.flag');
  upgradeSmokeShutdownTimer = setInterval(() => {
    try {
      if (!fs.existsSync(shutdownFlag)) return;
      fs.unlinkSync(shutdownFlag);
      writeRuntimeLog('Upgrade smoke shutdown requested');
      app.quit();
    } catch (error) {
      writeRuntimeLog('Upgrade smoke shutdown watcher error', error);
    }
  }, 250);
  upgradeSmokeShutdownTimer.unref();
}

function installUpgradeSmokeProbe() {
  if (process.env.MILTVPLUS_UPGRADE_SMOKE !== '1' || !mainWindow) return;
  const appVersion = app.getVersion();
  const probe = async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      // Let React hydrate and flush its local state before comparing the stored values.
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const marker = await mainWindow.webContents.executeJavaScript(`
        (async () => {
          const expected = {
            appState: {
              privacy: { dataAnalyticsEnabled: false, parentalLockEnabled: true, cookiesAccepted: false },
              appearance: { theme: 'oscuro', screenMode: 'dark', fontSize: 'large', visualEffects: false },
              controls: {
                remoteNavigationHints: false,
                autoPlayOnSelect: false,
                language: 'Español',
                country: 'Argentina',
                timezone: 'America/Argentina/Buenos_Aires'
              },
              favorites: [{
                id: 'upgrade-smoke-channel',
                name: 'Canal de prueba',
                streamUrl: 'https://example.com/live.m3u8',
                group: 'Prueba',
                country: 'Argentina',
                isAdult: false
              }],
              history: [{
                channelId: 'upgrade-smoke-channel',
                channelName: 'Canal de prueba',
                streamUrl: 'https://example.com/live.m3u8',
                watchedAt: '2026-12-12T12:00:00.000Z'
              }],
              customChannels: [{
                id: 'upgrade-smoke-custom',
                name: 'Canal personalizado',
                streamUrl: 'https://example.com/custom.m3u8',
                group: 'Prueba',
                country: 'Argentina',
                isAdult: false,
                isCustom: true
              }]
            },
            legacyAccount: {
              authUserId: null,
              username: 'Invitado',
              email: '',
              profiles: [{ id: 'main', name: 'Invitado', email: '' }],
              activeProfileId: 'main',
              signedIn: false
            },
            playbackPreferences: {
              playbackQuality: '720p',
              subtitlesEnabled: false,
              audioLanguage: 'English',
              subtitleLanguage: 'es',
              playbackSpeed: 1.25
            },
            notificationPreferences: {
              newReleases: false,
              newMovies: true,
              newSeries: false,
              reminders: true,
              appUpdates: false,
              accountActivity: true
            }
          };
          const appVersion = ${JSON.stringify(appVersion)};
          const appStateKey = 'miltvplus_app_state_v3';
          const playbackKey = 'miltvplus_playback_preferences_v1';
          const notificationKey = 'miltvplus_notification_preferences_v1';
          const initializedKey = 'miltvplus_upgrade_smoke_initialized_v1';
          const readJson = (key) => {
            try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; }
          };
          const initialized = localStorage.getItem(initializedKey) === '1';
          if (appVersion !== '2.5.9') {
            const hydrationStartedAt = Date.now();
            while (window.__MILTVPLUS_APP_HYDRATED__ !== true && Date.now() - hydrationStartedAt < 10000) {
              await new Promise((resolve) => setTimeout(resolve, 100));
            }
            if (window.__MILTVPLUS_APP_HYDRATED__ !== true) return 'app-not-hydrated';
          }
          if (!initialized && appVersion === '2.5.9') {
            const legacyAppState = {
              ...expected.appState,
              account: expected.legacyAccount,
              profiles: [{ id: 'legacy-profile', name: 'Perfil antiguo' }],
              activeProfileId: 'legacy-profile',
              currentProfile: { id: 'legacy-profile' },
              privacy: { ...expected.appState.privacy, twoFactorEnabled: false }
            };
            localStorage.setItem(appStateKey, JSON.stringify(legacyAppState));
            localStorage.setItem(playbackKey, JSON.stringify(expected.playbackPreferences));
            localStorage.setItem(notificationKey, JSON.stringify(expected.notificationPreferences));
            localStorage.setItem(initializedKey, '1');
            window.__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ = true;
            return 'created-by-2.5.9';
          }
          const appState = readJson(appStateKey);
          const playback = readJson(playbackKey);
          const appStateChecks = {
            legacyAccountRemoved: !Object.prototype.hasOwnProperty.call(appState || {}, 'account'),
            legacyProfilesRemoved: !['profiles', 'profile', 'activeProfileId', 'currentProfile', 'selectedProfile']
              .some((key) => Object.prototype.hasOwnProperty.call(appState || {}, key)),
            legacyTwoFactorRemoved: !Object.prototype.hasOwnProperty.call(appState?.privacy || {}, 'twoFactorEnabled'),
            legacyNotificationsRemoved: localStorage.getItem(notificationKey) === null,
            parentalLockPreserved: appState?.privacy?.parentalLockEnabled === true,
            theme: appState?.appearance?.theme === expected.appState.appearance.theme,
            timezone: appState?.controls?.timezone === expected.appState.controls.timezone,
            autoPlayPreference: appState?.controls?.autoPlayOnSelect === expected.appState.controls.autoPlayOnSelect,
            cookiesAccepted: appState?.privacy?.cookiesAccepted === false,
            favorite: appState?.favorites?.[0]?.id === expected.appState.favorites[0].id,
            history: appState?.history?.[0]?.channelId === expected.appState.history[0].channelId,
            customChannel: appState?.customChannels?.[0]?.id === expected.appState.customChannels[0].id
          };
          const appStateFailures = Object.keys(appStateChecks).filter((key) => !appStateChecks[key]);
          const appStateOk = appStateFailures.length === 0;
          const playbackOk = playback?.playbackQuality === expected.playbackPreferences.playbackQuality
            && playback?.subtitlesEnabled === expected.playbackPreferences.subtitlesEnabled
            && playback?.audioLanguage === expected.playbackPreferences.audioLanguage
            && playback?.subtitleLanguage === expected.playbackPreferences.subtitleLanguage
            && playback?.playbackSpeed === expected.playbackPreferences.playbackSpeed;
          return appStateOk && playbackOk
            ? 'created-by-2.5.9'
            : !appStateOk ? 'app-state-mismatch:' + appStateFailures.join(',')
              : 'playback-preferences-mismatch';
        })()
      `);
      writeRuntimeLog('Upgrade smoke localStorage', marker);
    } catch (error) {
      writeRuntimeLog('Upgrade smoke localStorage', error);
    }
  };
  mainWindow.webContents.once('did-finish-load', probe);
}
function createMainWindow(origin, onReady = () => {}, onLoadFailure = () => {}) {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#050505',
    title: 'MILTVPLUS',
    icon: desktopIconPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isLocalUrl(url)) openExternalSafely(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isLocalUrl(url)) {
      event.preventDefault();
      openExternalSafely(url);
    }
  });

  mainWindow.once('ready-to-show', async () => {
    try {
      await onReady();
    } catch (error) {
      writeRuntimeLog('Cierre de pantalla de inicio', error);
      closeSplashWindow();
    }
    if (mainWindow) mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  installUpgradeSmokeProbe();

  void mainWindow.loadURL(origin).catch((error) => {
    onLoadFailure(error);
    writeRuntimeLog('Carga de la interfaz', error);
    if (mainWindow) {
      void dialog.showMessageBox(mainWindow, {
        type: 'error',
        title: 'MILTVPLUS no pudo cargar',
        message: 'El motor local inició, pero la interfaz no respondió correctamente.',
        detail: 'Cerrá la aplicación y volvé a abrirla. Si el problema continúa, compartí el archivo de diagnóstico local.',
        buttons: ['Cerrar']
      });
    }
  });
}

function readDesktopDistributionMode() {
  try {
    const modePath = path.join(process.resourcesPath, 'distribution-mode.json');
    const config = JSON.parse(fs.readFileSync(modePath, 'utf8'));
    return config?.mode === 'manual-unsigned' ? 'manual-unsigned' : 'automatic';
  } catch {
    return 'automatic';
  }
}

function configureAutomaticUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;

  if (readDesktopDistributionMode() === 'manual-unsigned') {
    desktopUpdateStatus = {
      supported: false,
      state: 'current',
      version: app.getVersion(),
      message: 'Esta versión no tiene firma comercial. Por seguridad, las actualizaciones automáticas están desactivadas. Descargá manualmente el instalador desde las versiones oficiales de MILTVPLUS.',
    };
    ipcMain.handle('miltvplus:updates:get-status', (event) => {
      assertTrustedUpdateSender(event);
      return desktopUpdateStatus;
    });
    ipcMain.handle('miltvplus:updates:check', (event) => {
      assertTrustedUpdateSender(event);
      return desktopUpdateStatus;
    });
    ipcMain.handle('miltvplus:updates:download', (event) => {
      assertTrustedUpdateSender(event);
      throw new Error('Esta distribución se actualiza manualmente desde las versiones oficiales de MILTVPLUS.');
    });
    ipcMain.handle('miltvplus:updates:install', (event) => {
      assertTrustedUpdateSender(event);
      throw new Error('Esta distribución se actualiza manualmente desde las versiones oficiales de MILTVPLUS.');
    });
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => publishDesktopUpdateStatus({
    state: 'checking', message: 'Comprobando si hay una versión estable publicada…'
  }));
  autoUpdater.on('update-available', (info) => publishDesktopUpdateStatus({
    state: 'available', version: info.version, message: `Hay una actualización disponible: v${info.version}.`
  }));
  autoUpdater.on('update-not-available', (info) => publishDesktopUpdateStatus({
    state: 'current', version: info.version || app.getVersion(), message: 'Ya tenés instalada la última versión estable.'
  }));
  autoUpdater.on('download-progress', (progress) => publishDesktopUpdateStatus({
    state: 'downloading', percent: Math.max(0, Math.min(100, Math.round(progress.percent || 0))),
    message: `Descargando actualización: ${Math.round(progress.percent || 0)}%.`
  }));
  autoUpdater.on('update-downloaded', (info) => publishDesktopUpdateStatus({
    state: 'downloaded', version: info.version, percent: 100,
    message: `La versión ${info.version} está descargada y lista para instalar.`
  }));
  autoUpdater.on('error', (error) => {
    publishDesktopUpdaterError('Actualizador automático', error);
  });

  ipcMain.handle('miltvplus:updates:get-status', (event) => {
    assertTrustedUpdateSender(event);
    return desktopUpdateStatus;
  });
  ipcMain.handle('miltvplus:updates:check', async (event) => {
    assertTrustedUpdateSender(event);
    if (desktopUpdateStatus.state === 'checking') return desktopUpdateStatus;
    try {
      await autoUpdater.checkForUpdates();
      return desktopUpdateStatus;
    } catch (error) {
      const status = publishDesktopUpdaterError('Comprobación manual de actualizaciones', error);
      if (status.state === 'error') throw error;
      return desktopUpdateStatus;
    }
  });
  ipcMain.handle('miltvplus:updates:download', async (event) => {
    assertTrustedUpdateSender(event);
    if (desktopUpdateStatus.state !== 'available') throw new Error('No hay una actualización disponible para descargar.');
    publishDesktopUpdateStatus({ state: 'downloading', percent: 0, message: 'Iniciando descarga segura…' });
    await autoUpdater.downloadUpdate();
    return desktopUpdateStatus;
  });
  ipcMain.handle('miltvplus:updates:install', (event) => {
    assertTrustedUpdateSender(event);
    if (desktopUpdateStatus.state !== 'downloaded') throw new Error('La actualización todavía no está descargada.');
    publishDesktopUpdateStatus({ state: 'installing', message: 'Reiniciando para instalar la actualización…' });
    setImmediate(() => autoUpdater.quitAndInstall(false, true));
    return { ...desktopUpdateStatus };
  });

  void autoUpdater.checkForUpdates().catch((error) => {
    publishDesktopUpdaterError('Comprobación inicial de actualizaciones', error);
  });
  const updateTimer = setInterval(() => {
    void autoUpdater.checkForUpdates().catch((error) => {
      publishDesktopUpdaterError('Comprobación programada de actualizaciones', error);
    });
  }, 6 * 60 * 60 * 1000);
  updateTimer.unref();
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      if (splashWindow && !splashWindow.isDestroyed()) splashWindow.focus();
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    installUpgradeSmokeShutdownWatcher();
    app.setAppUserModelId('com.playforja.miltvplus.desktop');
    try {
      try {
        await createSplashWindow();
        await updateSplash('Preparando el entorno de MILTVPLUS…', 0);
      } catch (splashError) {
        writeRuntimeLog('Pantalla de inicio no disponible', splashError);
        closeSplashWindow();
      }
      const origin = await startLocalBackend((status, progress) => updateSplash(status, progress));
      createMainWindow(
        origin,
        async () => {
          await updateSplash('Interfaz lista. Entrando a MILTVPLUS…', 100);
          closeSplashWindow();
        },
        () => closeSplashWindow(),
      );
      configureAutomaticUpdates();
    } catch (error) {
      closeSplashWindow();
      writeRuntimeLog('Inicio de MILTVPLUS', error);
      const message = error instanceof Error ? error.message : 'Error desconocido';
      await dialog.showMessageBox({
        type: 'error',
        title: 'MILTVPLUS no pudo iniciar',
        message: 'No se pudo iniciar el motor local de la aplicación.',
        detail: message,
        buttons: ['Cerrar']
      });
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && localOrigin) {
      createMainWindow(localOrigin);
    }
  });

  app.on('before-quit', () => {
    closeSplashWindow();
    if (upgradeSmokeShutdownTimer) clearInterval(upgradeSmokeShutdownTimer);
    if (backendServer) {
      backendServer.close();
      backendServer = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
