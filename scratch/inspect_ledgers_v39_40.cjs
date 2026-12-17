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
            <FETCH>VOUCHERNUMBER,ALLLEDGERENTRIES.LIST</FETCH>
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
    const vblocks = body.split(/<VOUCHER\b[^>]*>/i).slice(1);
    for (const b of vblocks) {
      const vNum = (b.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/i) || [])[1];
      if (['38', '39', '40'].includes(vNum)) {
        console.log(`=== Voucher ${vNum} Ledgers ===`);
        const lBlocks = b.split(/<ALLLEDGERENTRIES\.LIST>/i).slice(1);
        lBlocks.forEach(lb => {
          const lName = (lb.match(/<LEDGERNAME[^>]*>([^<]+)<\/LEDGERNAME>/i) || [])[1];
          const lAmt = (lb.match(/<AMOUNT[^>]*>([^<]+)<\/AMOUNT>/i) || [])[1];
          console.log(`  Ledger: ${lName}, Amount: ${lAmt}`);
        });
      }
    }
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

