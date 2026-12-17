const http = require('http');

// Test if $$IsSales matches custom voucher type
const xml = `
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>TestSales</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="TestSales">
            <TYPE>Voucher</TYPE>
            <FETCH>VOUCHERNUMBER,VOUCHERTYPENAME</FETCH>
            <FILTER>MyFilter</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="MyFilter">
            $$IsSales:$VoucherTypeName
          </SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`.trim();

const req = http.request({
  hostname: '127.0.0.1',
  port: 9000,
  path: '/',
  method: 'POST',
  headers: {
    'Content-Type': 'text/xml;charset=utf-8',
    'Content-Length': Buffer.byteLength(xml)
  }
}, (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    const vchs = data.match(/<VOUCHERNUMBER>[^<]+<\/VOUCHERNUMBER>/g) || [];
    console.log('Total vouchers returned with $$IsSales:', vchs.length);
  });
});
req.write(xml);
req.end();
