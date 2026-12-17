const fs = require('fs');
const path = require('path');

function readXml(filePath, maxBytes = null) {
  const size = fs.statSync(filePath).size;
  const toRead = maxBytes ? Math.min(maxBytes, size) : size;
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(toRead);
  fs.readSync(fd, buf, 0, toRead, 0);
  fs.closeSync(fd);
  if (buf[0] === 0xFF && buf[1] === 0xFE) {
    return buf.toString('utf16le');
  }
  return buf.toString('utf8');
}

console.log('================================================================');
console.log('DEEP FORENSIC COMPARISON OF ALL 4 XML FILES');
console.log('================================================================\n');

// 1. SALES VOUCHERS COMPARISON
const salesOursPath = 'c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_81.xml';
const salesClientPath = 'c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_24CT-298.xml';

function inspectVoucherDetailed(label, filePath) {
  console.log(`\n>>> [${label}] <<<`);
  console.log(`Path: ${filePath}`);
  const content = readXml(filePath);
  console.log(`File Size: ${(fs.statSync(filePath).size / 1024).toFixed(1)} KB | Text Chars: ${content.length}`);

  // Company
  const compMatch = content.match(/<SVCURRENTCOMPANY>([^<]+)<\/SVCURRENTCOMPANY>/i);
  console.log(`Company: ${compMatch ? compMatch[1] : 'Unknown'}`);

  const vRegex = /<VOUCHER\b([^>]*)>([\s\S]*?)<\/VOUCHER>/gi;
  let m;
  let count = 0;
  while ((m = vRegex.exec(content)) !== null) {
    count++;
    const vAttrs = m[1];
    const vBody = m[2];

    const get = (tag) => {
      const match = vBody.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return match ? match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    };

    console.log(`\n--- Voucher #${count} ---`);
    console.log(`VOUCHERTYPENAME: "${get('VOUCHERTYPENAME')}"`);
    console.log(`VCHTYPE: "${get('VCHTYPE')}"`);
    console.log(`VOUCHERNUMBER: "${get('VOUCHERNUMBER')}"`);
    console.log(`DATE: "${get('DATE')}"`);
    console.log(`PARTYLEDGERNAME: "${get('PARTYLEDGERNAME')}"`);
    console.log(`PARTYNAME: "${get('PARTYNAME')}"`);
    console.log(`BASICBUYERNAME: "${get('BASICBUYERNAME')}"`);
    console.log(`PARTYMAILINGNAME: "${get('PARTYMAILINGNAME')}"`);
    console.log(`STATENAME: "${get('STATENAME')}"`);
    console.log(`NARRATION: "${get('NARRATION')}"`);
    console.log(`VOUCHER AMOUNT TAG: "${get('AMOUNT')}"`);

    // Address tags
    const addrMatches = [];
    const addrRegex = /<ADDRESS[^>]*>([^<]+)<\/ADDRESS>/gi;
    let am;
    while ((am = addrRegex.exec(vBody)) !== null) addrMatches.push(am[1].trim());
    console.log(`ADDRESS lines:`, addrMatches);

    // Inventory items
    const invRegex = /<ALLINVENTORYENTRIES\.LIST>([\s\S]*?)<\/ALLINVENTORYENTRIES\.LIST>/gi;
    let im;
    const invItems = [];
    while ((im = invRegex.exec(vBody)) !== null) {
      const ibody = im[1];
      const iget = (t) => {
        const match = ibody.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, 'i'));
        return match ? match[1].trim() : '';
      };
      invItems.push({
        stockItem: iget('STOCKITEMNAME'),
        rate: iget('RATE'),
        actualQty: iget('ACTUALQTY'),
        billedQty: iget('BILLEDQTY'),
        amount: iget('AMOUNT'),
        discount: iget('DISCOUNT')
      });
    }
    console.log(`Inventory Items (${invItems.length}):`, JSON.stringify(invItems, null, 2));

    // Ledger entries
    const ledgRegex = /<LEDGERENTRIES\.LIST>([\s\S]*?)<\/LEDGERENTRIES\.LIST>/gi;
    let lm;
    const ledgers = [];
    while ((lm = ledgRegex.exec(vBody)) !== null) {
      const lbody = lm[1];
      const lget = (t) => {
        const match = lbody.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`, 'i'));
        return match ? match[1].trim() : '';
      };
      ledgers.push({
        ledgerName: lget('LEDGERNAME'),
        amount: lget('AMOUNT'),
        isDeemedPositive: lget('ISDEEMEDPOSITIVE')
      });
    }
    console.log(`Ledger Entries (${ledgers.length}):`, JSON.stringify(ledgers, null, 2));

    // UDF / Custom Fields
    const udfs = [];
    const udfRegex = /<([a-zA-Z0-9_:]+)\s+DESC="`([^`]+)`"[^>]*>([^<]+)<\//gi;
    let um;
    while ((um = udfRegex.exec(vBody)) !== null) {
      udfs.push({ tag: um[1], desc: um[2], val: um[3].trim() });
    }
    if (udfs.length) console.log(`UDF / Custom Fields (${udfs.length}):`, JSON.stringify(udfs, null, 2));
  }
}

inspectVoucherDetailed('OUR TALLY SALES VOUCHER', salesOursPath);
inspectVoucherDetailed('CLIENT TALLY SALES VOUCHER', salesClientPath);
