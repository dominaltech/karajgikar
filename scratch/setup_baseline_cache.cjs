const http = require('http');
const fs = require('fs');
const path = require('path');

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
            <FETCH>VOUCHERNUMBER</FETCH>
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
  method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    const vNums = [...body.matchAll(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/gi)].map(m => m[1].trim());
    console.log(`Found ${vNums.length} existing vouchers in Tally Prime:`, vNums);

    const paths = [
      'C:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/tally-bridge/.tally_synced_cache.json',
      'C:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/karajgikar jwellers/tally-bridge/.tally_synced_cache.json'
    ];

    paths.forEach(p => {
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p, JSON.stringify(vNums, null, 2), 'utf8');
      console.log(`Wrote ${vNums.length} baseline vouchers to ${p}`);
    });
  });
});
req.on('error', err => {
  console.error('Error connecting to Tally Prime:', err.message);
});
req.write(xml);
req.end();

