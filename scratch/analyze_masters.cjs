const fs = require('fs');

function inspectMaster(name, filePath, maxBytes = 30000000) {
  console.log('=== INSPECTING MASTER:', name, '===');
  const size = fs.statSync(filePath).size;
  console.log('File total size on disk:', (size / (1024 * 1024)).toFixed(2), 'MB');
  
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(Math.min(maxBytes, size));
  fs.readSync(fd, buf, 0, buf.length, 0);
  fs.closeSync(fd);
  
  const isUtf16 = buf[0] === 0xFF && buf[1] === 0xFE;
  const text = isUtf16 ? buf.toString('utf16le') : buf.toString('utf8');
  console.log('Sampled buffer chars:', text.length);

  // Count tags in sample
  const tagCounts = {};
  ['LEDGER', 'STOCKITEM', 'COSTCENTRE', 'GROUP', 'UNIT', 'VOUCHERTYPE', 'VOUCHER'].forEach(tag => {
    const matches = text.match(new RegExp('<' + tag + '\\b', 'gi'));
    tagCounts[tag] = matches ? matches.length : 0;
  });
  console.log('Sampled Tag Counts:', JSON.stringify(tagCounts));

  // Find first 5 LEDGERs
  const ledgerRegex = /<LEDGER\b[^>]*NAME="([^"]+)"[^>]*>([\s\S]*?)<\/LEDGER>/gi;
  let m;
  let count = 0;
  while ((m = ledgerRegex.exec(text)) !== null && count < 5) {
    count++;
    console.log(`\n--- Ledger #${count}: ${m[1]} ---`);
    const lXml = m[2];
    const extract = (tag) => {
      const match = lXml.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
      return match ? match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : null;
    };
    console.log('PARENT:', extract('PARENT'));
    console.log('LEDGERPHONE:', extract('LEDGERPHONE'));
    console.log('LEDGERMOBILE:', extract('LEDGERMOBILE'));
    console.log('LEDGERCONTACT:', extract('LEDGERCONTACT'));
    console.log('EMAIL:', extract('EMAIL'));
    console.log('ADDRESS:', extract('ADDRESS'));
    console.log('PINCODE:', extract('PINCODE'));
    console.log('STATENAME:', extract('STATENAME'));
    console.log('INCOMETAXNUMBER (PAN):', extract('INCOMETAXNUMBER'));
    console.log('PARTYGSTIN:', extract('PARTYGSTIN'));
    console.log('CLOSINGBALANCE:', extract('CLOSINGBALANCE'));
  }
}

inspectMaster('OUR MASTER', 'C:/Users/HP/Downloads/Master.xml');
console.log('\n=======================================================\n');
inspectMaster('CLIENT MASTER', 'C:/Users/HP/Downloads/Master (1).xml');
