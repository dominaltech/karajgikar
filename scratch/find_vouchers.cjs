const fs = require('fs');
const path = require('path');

function search(dir) {
  try {
    for (const f of fs.readdirSync(dir)) {
      if (['node_modules', '.git', 'dist', 'release'].includes(f)) continue;
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        search(full);
      } else if (f.endsWith('.json') || f.endsWith('.xml') || f.endsWith('.txt')) {
        try {
          const text = fs.readFileSync(full, 'utf8');
          if (text.includes('"voucherNumber": "1"') || text.includes('VOUCHERNUMBER>1<') || text.includes('VOUCHERNUMBER>01<') || text.includes('"id": "1"') || text.includes('"voucherNumber": "01"')) {
            console.log('Found voucher 1 in:', full);
          }
        } catch (e) {}
      }
    }
  } catch (e) {}
}

search('c:/Users/HP/Downloads/karajgikar jwellers');
console.log('Search completed.');
