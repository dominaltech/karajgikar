const fs = require('fs');
let r1, r2, r3, r4;
try { r1 = require('electron'); } catch (e) { r1 = e.message; }
try { r2 = require('node:electron'); } catch (e) { r2 = e.message; }
try { r3 = process.getBuiltinModule ? process.getBuiltinModule('electron') : null; } catch (e) { r3 = e.message; }
try { r4 = process._linkedBinding ? process._linkedBinding('electron_common_features') : null; } catch (e) { r4 = e.message; }

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/test_el_all.json', JSON.stringify({
  r1_type: typeof r1,
  r1_val: typeof r1 === 'string' ? r1 : Object.keys(r1 || {}),
  r2_type: typeof r2,
  r2_val: typeof r2 === 'string' ? r2 : Object.keys(r2 || {}),
  r3_type: typeof r3,
  r3_val: typeof r3 === 'string' ? r3 : Object.keys(r3 || {}),
  r4_type: typeof r4,
}, null, 2));

