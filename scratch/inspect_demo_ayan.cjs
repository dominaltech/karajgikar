const http = require('http');
const fs = require('fs');

function query(xml) {
  return new Promise((res, rej) => {
    const req = http.request({
      hostname: '127.0.0.1', port: 9000, method: 'POST',
      headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
    }, r => {
      let b = ''; r.on('data', c => b += c); r.on('end', () => res(b));
    });
    req.on('error', rej); req.write(xml); req.end();
  });
}

async function run() {
  // 1. Check all vouchers (last 10)
  const vXml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>VColl</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="VColl"><TYPE>Voucher</TYPE><FETCH>*</FETCH><FILTER>IsSales</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="IsSales">$$IsSales:$VoucherTypeName</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
  const vRes = await query(vXml);
  const vnums = [...vRes.matchAll(/<VOUCHERNUMBER>([^<]+)<\/VOUCHERNUMBER>/gi)].map(m => m[1]);
  console.log('Saved voucher numbers in Tally:', vnums.slice(-10));

  // Check voucher 36 (Demo-1)
  const idx36 = vRes.indexOf('<VOUCHERNUMBER>36</VOUCHERNUMBER>');
  if (idx36 !== -1) {
    const s = vRes.lastIndexOf('<VOUCHER ', idx36);
    const e = vRes.indexOf('</VOUCHER>', idx36);
    const v36 = vRes.slice(s, e + 10);
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/v36.xml', v36);
    console.log('--- VOUCHER 36 XML (Demo-1) saved. All non-empty tags: ---');
    const tags = [...v36.matchAll(/<([A-Za-z0-9_:\.]+)[^>]*>([^<]+)<\/\1>/gi)].map(m => m[0]);
    console.log(tags.filter(t => !/^(IS|USE|IGNORE|CMP|VAT|CST|EXCISE|FBT|PERSISTED|NUMBERING|OBJECT|REMOTE|OLDAUDIT)/i.test(t.replace(/<([A-Za-z0-9_:\.]+)[^>]*>.*/, '$1'))));
  }

  // 2. Check Ledger Demo-1 and Ledger Ayan Chikkali
  const lXml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LColl</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="LColl"><TYPE>Ledger</TYPE><FETCH>*</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
  const lRes = await query(lXml);
  
  console.log('--- CHECKING LEDGER DEMO-1 ---');
  const idxDemo = lRes.indexOf('NAME="Demo-1"');
  if (idxDemo !== -1) {
    const s = lRes.lastIndexOf('<LEDGER ', idxDemo);
    const e = lRes.indexOf('</LEDGER>', idxDemo);
    const lDemo = lRes.slice(s, e + 9);
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/lDemo.xml', lDemo);
    const tags = [...lDemo.matchAll(/<([A-Za-z0-9_:\.]+)[^>]*>([^<]+)<\/\1>/gi)].map(m => m[0]);
    console.log('Demo-1 tags:');
    console.log(tags.filter(t => !/^(IS|USE|IGNORE|CMP|VAT|CST|EXCISE|FBT|PERSISTED|NUMBERING|OBJECT|REMOTE|OLDAUDIT)/i.test(t.replace(/<([A-Za-z0-9_:\.]+)[^>]*>.*/, '$1'))));
  } else {
    console.log('Ledger Demo-1 not found with exact name');
  }

  console.log('--- CHECKING LEDGER AYAN CHIKKALI ---');
  const idxAyan = lRes.indexOf('Ayan Chikkali');
  if (idxAyan !== -1) {
    const s = lRes.lastIndexOf('<LEDGER ', idxAyan);
    const e = lRes.indexOf('</LEDGER>', idxAyan);
    const lAyan = lRes.slice(s, e + 9);
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/lAyan.xml', lAyan);
    const tags = [...lAyan.matchAll(/<([A-Za-z0-9_:\.]+)[^>]*>([^<]+)<\/\1>/gi)].map(m => m[0]);
    console.log('Ayan Chikkali tags:');
    console.log(tags.filter(t => !/^(IS|USE|IGNORE|CMP|VAT|CST|EXCISE|FBT|PERSISTED|NUMBERING|OBJECT|REMOTE|OLDAUDIT)/i.test(t.replace(/<([A-Za-z0-9_:\.]+)[^>]*>.*/, '$1'))));
  } else {
    console.log('Ledger Ayan Chikkali not found in ledgers');
  }
}

run().catch(console.error);

