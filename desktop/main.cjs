const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

let mainWindow = null;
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

async function startLocalBackend() {
  loadUserEnvFile();
  process.env.NODE_ENV = 'production';
  process.env.VERCEL = '1';
  process.env.MILTVPLUS_DESKTOP = '1';
  process.env.MILTVPLUS_RELEASE_VERSION = app.getVersion();
  process.chdir(process.resourcesPath);

  const serverModule = path.join(process.resourcesPath, 'server.mjs');
  const { default: apiApp } = await import(pathToFileURL(serverModule).href);
  const persistedPort = readPersistedBackendPort();

  // localStorage and Supabase Auth are origin-scoped. Reuse the same loopback
  // port across launches and app upgrades so the browser storage remains visible.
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
  mainWindow.webContents.once('did-finish-load', async () => {
    try {
      const marker = await mainWindow.webContents.executeJavaScript(`
        (() => {
          const key = 'miltvplus_playback_preferences_v1';
          const expected = {
            playbackQuality: '720p',
            subtitlesEnabled: false,
            audioLanguage: 'English',
            playbackSpeed: 1.25
          };
          const raw = localStorage.getItem(key);
          if (!raw && '${app.getVersion()}' === '2.5.9') {
            localStorage.setItem(key, JSON.stringify(expected));
            return 'created-by-2.5.9';
          }
          if (!raw) return 'missing-after-upgrade';
          try {
            const saved = JSON.parse(raw);
            return saved.playbackQuality === expected.playbackQuality
              && saved.subtitlesEnabled === expected.subtitlesEnabled
              && saved.audioLanguage === expected.audioLanguage
              && saved.playbackSpeed === expected.playbackSpeed
              ? 'created-by-2.5.9'
              : 'preference-mismatch';
          } catch (_) {
            return 'invalid-preferences';
          }
        })()
      `);
      writeRuntimeLog('Upgrade smoke localStorage', marker);
    } catch (error) {
      writeRuntimeLog('Upgrade smoke localStorage', error);
    }
  });
}

function createMainWindow(origin) {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#040B1A',
    title: 'MILTVPLUS',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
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

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  installUpgradeSmokeProbe();

  void mainWindow.loadURL(origin).catch((error) => {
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

function configureAutomaticUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('error', (error) => writeRuntimeLog('Actualizador automático', error));
  autoUpdater.on('update-downloaded', async (info) => {
    if (!mainWindow) return;
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Actualización lista',
      message: `MILTVPLUS ${info.version} ya está descargada.`,
      detail: 'Podés reiniciar ahora para aplicar la actualización o cerrar la aplicación más tarde; se instalará al salir.',
      buttons: ['Reiniciar ahora', 'Más tarde'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (result.response === 0) autoUpdater.quitAndInstall();
  });

  const checkForUpdates = () => {
    void autoUpdater.checkForUpdates().catch((error) => {
      writeRuntimeLog('Comprobación de actualizaciones', error);
    });
  };
  checkForUpdates();
  const updateTimer = setInterval(checkForUpdates, 6 * 60 * 60 * 1000);
  updateTimer.unref();
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    installUpgradeSmokeShutdownWatcher();
    app.setAppUserModelId('com.playforja.miltvplus.desktop');
    try {
      const origin = await startLocalBackend();
      createMainWindow(origin);
      configureAutomaticUpdates();
    } catch (error) {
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
