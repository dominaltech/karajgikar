import * as em from 'electron/main';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/em_exports.json', JSON.stringify({
  keys: Object.keys(em)
}, null, 2));

if (em.app) em.app.quit();

