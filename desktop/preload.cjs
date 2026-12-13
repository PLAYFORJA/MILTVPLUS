const { contextBridge, ipcRenderer } = require('electron');

const allowedStates = new Set([
  'idle', 'checking', 'available', 'current', 'downloading', 'downloaded', 'installing', 'error'
]);

contextBridge.exposeInMainWorld('miltvplusDesktopUpdates', Object.freeze({
  getStatus: () => ipcRenderer.invoke('miltvplus:updates:get-status'),
  check: () => ipcRenderer.invoke('miltvplus:updates:check'),
  download: () => ipcRenderer.invoke('miltvplus:updates:download'),
  install: () => ipcRenderer.invoke('miltvplus:updates:install'),
  onStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, status) => {
      if (status && allowedStates.has(status.state)) callback(status);
    };
    ipcRenderer.on('miltvplus:updates:status', listener);
    return () => ipcRenderer.removeListener('miltvplus:updates:status', listener);
  }
}));
