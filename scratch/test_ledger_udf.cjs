const http = require('http');

const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>TestLedgerUDFColl</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="TestLedgerUDFColl">
            <TYPE>Ledger</TYPE>
            <METHOD NAME="MyDob">$KJCUSTDOB</METHOD>
            <METHOD NAME="MyAnniv">$KJCUSTANNIV</METHOD>
            <FETCH>Name,MyDob,MyAnniv</FETCH>
            <FILTER>IsAyan</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsAyan">$$ExactMatch:$Name:"Ayan Chikkali"</SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1', port: 9000, method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Result for computed methods on Ledger Ayan Chikkali:');
    console.log(body);
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

