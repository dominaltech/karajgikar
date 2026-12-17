const http = require('http');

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
    console.log('Tally Response length:', body.length);
    console.log('Contains 9421044718?', body.includes('9421044718'));
    console.log('Contains Archana?', body.includes('ARCHANA'));
    if (body.includes('9421044718')) {
      const idx = body.indexOf('9421044718');
      console.log('--- SURROUNDING XML FOR 9421044718 ---');
      console.log(body.slice(Math.max(0, idx - 200), idx + 200));
    } else {
      console.log('First 1500 chars of response:');
      console.log(body.slice(0, 1500));
    }
  });
});
req.on('error', e => console.error('Error:', e.message));
req.write(xml);
req.end();

