import em from 'electron/main';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/em_default.json', JSON.stringify({
  type: typeof em,
  keys: Object.keys(em || {}),
  hasApp: !!(em && em.app),
  hasBrowserWindow: !!(em && em.BrowserWindow)
}, null, 2));

if (em && em.app) em.app.quit();

