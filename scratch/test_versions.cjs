const fs = require('fs');
fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/versions.json', JSON.stringify({
  versions: process.versions,
  isElectron: !!process.versions.electron
}, null, 2));

