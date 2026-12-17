import * as electron from 'electron';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/esm_result.json', JSON.stringify({
  keys: Object.keys(electron),
  hasApp: !!electron.app,
  hasBrowserWindow: !!electron.BrowserWindow
}, null, 2));

if (electron.app) {
  electron.app.quit();
}

