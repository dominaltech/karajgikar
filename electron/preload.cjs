const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  onRefreshData: (callback) => {
    ipcRenderer.on('app:refresh-data', () => {
      try {
        callback();
      } catch (err) {
        console.error('Error executing refresh callback:', err);
      }
    });
  },
  triggerTallySync: () => ipcRenderer.invoke('tally:sync-now'),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close')
});

