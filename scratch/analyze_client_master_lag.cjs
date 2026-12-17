const fs = require('fs');

const masterPath = 'c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Master (1).xml';

console.log('Analyzing Client Master (1).xml for lag & 7k+ entries cause...');

const fd = fs.openSync(masterPath, 'r');
const stats = fs.fstatSync(fd);
console.log('Total file size:', (stats.size / 1024 / 1024).toFixed(2), 'MB');

// Read first 40MB
const buf = Buffer.alloc(Math.min(40000000, stats.size));
fs.readSync(fd, buf, 0, buf.length, 0);
fs.closeSync(fd);

const text = buf[0] === 0xFF && buf[1] === 0xFE ? buf.toString('utf16le') : buf.toString('utf8');
console.log('Read sample chars:', text.length);

// Count ledgers and their PARENT groups
const ledgerRegex = /<LEDGER\b[^>]*NAME="([^"]+)"[^>]*>([\s\S]*?)<\/LEDGER>/gi;
let m;
let totalLedgersInSample = 0;
const parentCounts = {};
let sampleSundryDebtors = 0;
let sampleSundryCreditors = 0;
let sampleOthers = 0;

while ((m = ledgerRegex.exec(text)) !== null) {
  totalLedgersInSample++;
  const lXml = m[2];
  const parent = (lXml.match(/<PARENT[^>]*>([^<]+)<\/PARENT>/i) || [])[1] || 'None';
  parentCounts[parent] = (parentCounts[parent] || 0) + 1;
  if (/sundry debtor/i.test(parent)) sampleSundryDebtors++;
  else if (/sundry creditor/i.test(parent)) sampleSundryCreditors++;
  else sampleOthers++;
}

console.log('Total LEDGERS in sample (first 40MB):', totalLedgersInSample);
console.log(`Estimated total ledgers in full 175MB: ~${Math.round(totalLedgersInSample * (stats.size / buf.length))}`);
console.log('Sundry Debtors in sample:', sampleSundryDebtors);
console.log('Sundry Creditors in sample:', sampleSundryCreditors);
console.log('Other Ledgers (Expenses, Assets, Taxes, Suppliers, Bank) in sample:', sampleOthers);

console.log('\nTop 15 Parent Groups in sample:');
const sortedParents = Object.entries(parentCounts).sort((a, b) => b[1] - a[1]);
sortedParents.slice(0, 15).forEach(([p, count]) => {
  console.log(`  ${p}: ${count}`);
});
