const http = require('http');
const fs = require('fs');

const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>LedgerMasterCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="LedgerMasterCollection">
            <TYPE>Ledger</TYPE>
            <FETCH>*</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1',
  port: 9000,
  path: '/',
  method: 'POST',
  headers: {
    'Content-Type': 'text/xml',
    'Content-Length': Buffer.byteLength(xml)
  }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/ledgers_dump.xml', body, 'utf8');
    console.log('Saved ledgers_dump.xml. Length:', body.length);
    console.log('Contains 9421044718 in ledgers?', body.includes('9421044718'));
    console.log('Contains 20260427 in ledgers?', body.includes('20260427'));
    console.log('Contains 20260419 in ledgers?', body.includes('20260419'));
    if (body.includes('9421044718')) {
      const idx = body.indexOf('9421044718');
      console.log('--- FOUND IN LEDGER DUMP! ---');
      console.log(body.slice(Math.max(0, idx - 150), idx + 250));
    } else {
      console.log('Searching for ARCHANA ENTERPRISES in ledgers:');
      const idx = body.indexOf('ARCHANA ENTERPRISES');
      if (idx !== -1) {
        console.log('Found ARCHANA ENTERPRISES at', idx);
        console.log(body.slice(idx - 100, idx + 800));
      }
    }
  });
});
req.on('error', e => console.error('Error:', e.message));
req.write(xml);
req.end();

