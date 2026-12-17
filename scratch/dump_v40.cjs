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
  method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    const idx = body.indexOf('<VOUCHERNUMBER>40</VOUCHERNUMBER>');
    if (idx !== -1) {
      const s = body.lastIndexOf('<VOUCHER ', idx);
      const e = body.indexOf('</VOUCHER>', idx);
      const blk = body.slice(s, e + 10);
      fs.writeFileSync('C:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/v40.xml', blk, 'utf8');
      console.log('Saved v40.xml. Length:', blk.length);
    } else {
      console.log('Voucher 40 not found');
    }
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

