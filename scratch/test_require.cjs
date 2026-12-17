const fs = require('fs');
const el = require('electron');
console.log('Type of el:', typeof el);
console.log('Keys of el:', Object.keys(el || {}));
console.log('Is app present?:', !!(el && el.app));
fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/test_el_result.json', JSON.stringify({
  type: typeof el,
  keys: Object.keys(el || {}),
  hasApp: !!(el && el.app)
}, null, 2));

