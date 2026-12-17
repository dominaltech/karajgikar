const http = require('http');

const xml = `<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>SalesVouchersCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SalesVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME</FETCH>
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
  headers: {
    'Content-Type': 'text/xml;charset=utf-8',
    'Content-Length': Buffer.byteLength(xml)
  }
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Status code:', res.statusCode);
    console.log('Raw body length:', body.length);
    console.log('Body preview (first 500 chars):', body.slice(0, 500));
    console.log('Body preview (last 500 chars):', body.slice(-500));
  });
});

req.on('error', err => console.error('Tally error:', err.message));
req.end(xml);
