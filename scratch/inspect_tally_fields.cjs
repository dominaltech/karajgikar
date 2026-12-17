const http = require('http');
const fs = require('fs');

function queryTally(xml) {
  return new Promise((resolve, reject) => {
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
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.write(xml);
    req.end();
  });
}

(async () => {
  // 1. Export Ledger Yahya Mundwadi with all fields
  const ledgerXml = `
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>SingleLedger</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SingleLedger">
            <TYPE>Ledger</TYPE>
            <FETCH>*</FETCH>
            <FILTER>LedgerFilter</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="LedgerFilter">
            $Name = "Yahya Mundwadi"
          </SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

  try {
    const resLedger = await queryTally(ledgerXml);
    fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/ledger_yahya.xml', resLedger);
    console.log('Saved ledger_yahya.xml. Length:', resLedger.length);
  } catch (e) {
    console.error('Ledger error:', e.message);
  }

  // 2. Export All Vouchers with FETCH *
  const voucherXml = `
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>AllVouchersDetailed</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="AllVouchersDetailed">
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

  try {
    const resVoucher = await queryTally(voucherXml);
    fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/vouchers_detailed.xml', resVoucher);
    console.log('Saved vouchers_detailed.xml. Length:', resVoucher.length);
  } catch (e) {
    console.error('Voucher error:', e.message);
  }
})();

