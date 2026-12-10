const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const net = require('node:net');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let mainWindow = null;
let backendServer = null;
let localOrigin = '';

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('No se pudo reservar un puerto local para MILTVPLUS.'));
        return;
      }
      const { port } = address;
      probe.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function startLocalBackend() {
  const port = await findAvailablePort();
  process.env.NODE_ENV = 'production';
  process.env.VERCEL = '1';
  process.env.PORT = String(port);
  process.env.MILTVPLUS_DESKTOP = '1';
  process.chdir(process.resourcesPath);

  const serverModule = path.join(process.resourcesPath, 'server.mjs');
  const { default: apiApp } = await import(pathToFileURL(serverModule).href);

  await new Promise((resolve, reject) => {
    backendServer = apiApp.listen(port, '127.0.0.1', resolve);
    backendServer.once('error', reject);
  });

  localOrigin = `http://127.0.0.1:${port}`;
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

  void mainWindow.loadURL(origin);
}

function configureAutomaticUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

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

  void autoUpdater.checkForUpdates().catch(() => {});
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.playforja.miltvplus.desktop');
  try {
    const origin = await startLocalBackend();
    createMainWindow(origin);
    configureAutomaticUpdates();
  } catch (error) {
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
  if (backendServer) {
    backendServer.close();
    backendServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
