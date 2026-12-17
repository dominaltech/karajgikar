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
            <FETCH>VOUCHERNUMBER,DATE,PARTYNAME,PARTYLEDGERNAME,AMOUNT</FETCH>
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
    'Content-Type': 'text/xml',
    'Content-Length': Buffer.byteLength(xml)
  }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    const vchMatches = body.match(/<VOUCHER\b[\s\S]*?<\/VOUCHER>/gi) || [];
    console.log('Total sales vouchers in Tally right now:', vchMatches.length);
    const last3 = vchMatches.slice(-3);
    for (const v of last3) {
      const num = (v.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/i) || [])[1];
      const date = (v.match(/<DATE[^>]*>([^<]+)<\/DATE>/i) || [])[1];
      const party = (v.match(/<PARTYNAME[^>]*>([^<]+)<\/PARTYNAME>/i) || [])[1];
      const amt = (v.match(/<AMOUNT[^>]*>([^<]+)<\/AMOUNT>/i) || [])[1];
      console.log(`Voucher #${num}, Date: ${date}, Party: ${party}, Amount: ${amt}`);
    }
  });
});

req.on('error', err => console.error(err));
req.write(xml);
req.end();
