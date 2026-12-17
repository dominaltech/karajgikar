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
            <FETCH>*, UDF:*</FETCH>
            <FILTER>IsVoucher35</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsVoucher35">
            $$ExactMatch:$VoucherNumber:"35"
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
    console.log('Voucher 35 with UDF length:', body.length);
    console.log('Contains 9421044718?', body.includes('9421044718'));
    console.log('Contains 20260427?', body.includes('20260427'));
    console.log('Contains 20260419?', body.includes('20260419'));
    console.log('Contains Apr?', body.includes('Apr'));
    // Look for any UDF in the body
    const udfs = [...body.matchAll(/<UDF:[^>]+>[\s\S]*?<\/UDF:[^>]+>/gi)].map(m => m[0]);
    console.log('UDF matches:', udfs);
  });
});
req.on('error', e => console.error(e.message));
req.write(xml);
req.end();

