import electron from 'electron';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/esm_keys.json', JSON.stringify({
  keys: Object.keys(electron),
  hasApp: !!electron.app,
  hasBrowserWindow: !!electron.BrowserWindow,
  appType: typeof electron.app
}, null, 2));

if (electron.app) {
  electron.app.quit();
}

