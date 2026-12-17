import { app, BrowserWindow, Menu, Tray, ipcMain } from 'electron/main';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/esm_main_test.json', JSON.stringify({
  hasApp: !!app,
  hasBrowserWindow: !!BrowserWindow,
  appName: app ? app.getName() : null
}, null, 2));

if (app) {
  app.quit();
}

