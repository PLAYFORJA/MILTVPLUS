const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

let mainWindow = null;
let splashWindow = null;
let backendServer = null;
let localOrigin = '';

const STARTUP_SPLASH_HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MILTVPLUS</title>
<style>
:root{color-scheme:dark;font-family:Segoe UI,Arial,sans-serif;background:#040b1a;color:#f8fbff}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 15% 5%,rgba(0,195,255,.22),transparent 42%),radial-gradient(circle at 95% 100%,rgba(92,54,220,.24),transparent 45%),#040b1a}
main{width:100%;padding:34px 38px;text-align:center}
.logo{width:76px;height:76px;margin:0 auto 20px;display:grid;place-items:center;border:1px solid rgba(0,212,255,.5);border-radius:22px;background:linear-gradient(145deg,#0a2d68,#06183b 65%,#130d3c);box-shadow:0 0 34px rgba(0,180,255,.2);font-size:19px;font-weight:900;font-style:italic;letter-spacing:-1px}
.logo span{color:#38dcff}
.kicker{color:#56dcff;font-size:10px;font-weight:800;letter-spacing:3px;text-transform:uppercase}
h1{margin:9px 0 7px;font-size:25px;letter-spacing:-.5px}
p{margin:0;color:#aab8d0;font-size:12px;line-height:1.6}
.track{height:9px;margin:25px 0 12px;overflow:hidden;border:1px solid rgba(255,255,255,.12);border-radius:99px;background:#020817}
.fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#2563eb,#22d3ee,#8b5cf6);box-shadow:0 0 18px rgba(34,211,238,.55);transition:width .28s ease}
.meta{display:flex;justify-content:space-between;gap:14px;color:#8294b3;font-size:10px}
#percent{color:#58ddff;font-weight:800;font-variant-numeric:tabular-nums}
</style>
</head>
<body>
<main>
<div class="logo">MILTV<span>PLUS</span></div>
<div class="kicker">Inicio de Windows · MILTVPLUS</div>
<h1>Preparando tu experiencia</h1>
<p id="status">Preparando el entorno de la aplicación…</p>
<div class="track" role="progressbar" aria-label="Progreso de inicio" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="fill" class="fill"></div></div>
<div class="meta"><span>El progreso avanza al completar tareas reales</span><strong id="percent">0%</strong></div>
</main>
</body>
</html>`;

async function createSplashWindow() {
  splashWindow = new BrowserWindow({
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
    backgroundColor: '#040B1A',
    title: 'MILTVPLUS · Iniciando',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  await splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(STARTUP_SPLASH_HTML)}`);
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.show();
}

function updateSplash(status, progress) {
  if (!splashWindow || splashWindow.isDestroyed() || splashWindow.webContents.isDestroyed()) return Promise.resolve();
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const script = `(() => {
    const status = document.getElementById('status');
    const fill = document.getElementById('fill');
    const percent = document.getElementById('percent');
    const bar = document.querySelector('[role="progressbar"]');
    if (status) status.textContent = ${JSON.stringify(status)};
    if (fill) fill.style.width = ${JSON.stringify(`${safeProgress}%`)};
    if (percent) percent.textContent = ${JSON.stringify(`${safeProgress}%`)};
    if (bar) bar.setAttribute('aria-valuenow', ${JSON.stringify(String(safeProgress))});
    return new Promise((resolve) => requestAnimationFrame(() => resolve(true)));
  })();`;
  return splashWindow.webContents.executeJavaScript(script).catch(() => {});
}

function closeSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  splashWindow = null;
}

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
  onProgress('Leyendo la configuración privada de este equipo…', 10);
  loadUserEnvFile();
  process.env.NODE_ENV = 'production';
  process.env.VERCEL = '1';
  process.env.MILTVPLUS_DESKTOP = '1';
  process.env.MILTVPLUS_RELEASE_VERSION = app.getVersion();
  process.chdir(process.resourcesPath);

  onProgress('Cargando el motor local de MILTVPLUS…', 35);
  const serverModule = path.join(process.resourcesPath, 'server.mjs');
  const { default: apiApp } = await import(pathToFileURL(serverModule).href);
  const persistedPort = readPersistedBackendPort();
  onProgress('Iniciando el servidor local seguro…', 60);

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
  onProgress('Servidor local disponible. Cargando la interfaz…', 78);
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

function createMainWindow(origin, onReady = () => {}, onLoadFailure = () => {}) {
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

  mainWindow.once('ready-to-show', async () => {
    await onReady();
    if (mainWindow) mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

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
    app.setAppUserModelId('com.playforja.miltvplus.desktop');
    try {
      await createSplashWindow();
      updateSplash('Preparando el entorno de MILTVPLUS…', 5);
      const origin = await startLocalBackend((status, progress) => updateSplash(status, progress));
      createMainWindow(origin, async () => {
        await updateSplash('Interfaz lista. Entrando a MILTVPLUS…', 100);
        closeSplashWindow();
      }, () => closeSplashWindow());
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
    if (backendServer) {
      backendServer.close();
      backendServer = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
