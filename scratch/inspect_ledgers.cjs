const fs = require('fs');

function inspect(file, label) {
  if (!fs.existsSync(file)) {
    console.log(label, 'not found');
    return;
  }
  const text = fs.readFileSync(file, 'utf8');
  console.log(`=== ${label} ===`);
  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.includes('><') || trimmed.endsWith('/>')) continue;
    if (trimmed.includes('>No<') || trimmed.includes('>0<') || trimmed.includes('>0.00<')) continue;
    if (trimmed.includes('LANGUAGEID') || trimmed.includes('SORTPOSITION') || trimmed.includes('ALTERID') || trimmed.includes('MASTERID')) continue;
    if (trimmed.includes('CRC') || trimmed.includes('STATUS') || trimmed.includes('KEY')) continue;
    console.log('  ', trimmed);
  }
}

inspect('updated/scratch/lAyan.xml', 'AYAN CHIKKALI');
inspect('updated/scratch/lDemo.xml', 'DEMO-1');

