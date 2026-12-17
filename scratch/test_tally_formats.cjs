const http = require('http');

const tests = [
  // Test 1: Simple Export Data Daybook
  `<ENVELOPE>
    <HEADER>
      <TALLYREQUEST>Export Data</TALLYREQUEST>
    </HEADER>
    <BODY>
      <EXPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>Day Book</REPORTNAME>
          <STATICVARIABLES>
            <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          </STATICVARIABLES>
        </REQUESTDESC>
      </EXPORTDATA>
    </BODY>
  </ENVELOPE>`,

  // Test 2: Standard Ledger Master
  `<ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>LedgerColl</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="LedgerColl">
              <TYPE>Ledger</TYPE>
              <FETCH>Name</FETCH>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`,

  // Test 3: Standard Vouchers Collection without Filters
  `<ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>AllVchs</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          <SVFROMDATE>20260901</SVFROMDATE>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="AllVchs">
              <TYPE>Voucher</TYPE>
              <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME</FETCH>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`
];

async function testAll() {
  for (let i = 0; i < tests.length; i++) {
    await new Promise(res => {
      const req = http.request({ host: '127.0.0.1', port: 9000, method: 'POST', headers: { 'Content-Type': 'text/xml' } }, r => {
        let d = '';
        r.on('data', c => d += c);
        r.on('end', () => {
          console.log(`TEST ${i + 1} (code ${r.statusCode}, len ${d.length}):`, d.slice(0, 300));
          res();
        });
      });
      req.on('error', e => {
        console.log(`TEST ${i + 1} error:`, e.message);
        res();
      });
      req.write(tests[i]);
      req.end();
    });
  }
}

testAll();
