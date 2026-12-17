const http = require('http');
const fs = require('fs');

const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>SalesVouchersCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SalesVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>*</FETCH>
            <FILTER>IsSalesFilter</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsSalesFilter">
            $$IsSales:$VoucherTypeName
          </SYSTEM>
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
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/tally_dump.xml', body, 'utf8');
    console.log('Saved tally_dump.xml. Total length:', body.length);
    // Find voucher 35
    const v35Match = body.match(/<VOUCHER[^>]*>[\s\S]*?<VOUCHERNUMBER>35<\/VOUCHERNUMBER>[\s\S]*?<\/VOUCHER>/i);
    if (v35Match) {
      console.log('--- FOUND VOUCHER 35 ---');
      console.log(v35Match[0].slice(0, 2000));
    } else {
      console.log('Voucher 35 not matched with simple regex. Let us search for 35:');
      const idx = body.indexOf('<VOUCHERNUMBER>35</VOUCHERNUMBER>');
      if (idx !== -1) {
        console.log('Found 35 at index', idx);
        console.log(body.slice(idx - 100, idx + 500));
      }
    }
  });
});
req.on('error', e => console.error('Error:', e.message));
req.write(xml);
req.end();

