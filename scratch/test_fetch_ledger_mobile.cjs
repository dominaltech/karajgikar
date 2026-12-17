const http = require('http');

const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>LedgerCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="LedgerCollection">
            <TYPE>Ledger</TYPE>
            <NATIVEMETHOD>Name, Parent, ClosingBalance, OpeningBalance, LedgerMobile, LedgerPhone, LedgerContact, Address</NATIVEMETHOD>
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
    console.log('Ledger Collection Response Length:', body.length);
    const archanaMatch = body.match(/<LEDGER[^>]*NAME="ARCHANA ENTERPRISES"[^>]*>([\s\S]*?)<\/LEDGER>/i);
    if (archanaMatch) {
      console.log('Archana Ledger Info:', archanaMatch[1]);
    } else {
      console.log('Sample from body:', body.slice(0, 1000));
    }
  });
});
req.on('error', e => console.error(e.message));
req.write(xml);
req.end();

