import electron from 'electron';
import fs from 'node:fs';

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/esm_default.json', JSON.stringify({
  type: typeof electron,
  val: String(electron)
}, null, 2));

