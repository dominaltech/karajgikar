const http = require('http');

// Load functions or mock test against server.js logic
const TALLY_FY_BATCHES = [
  { label: 'FY 2022-23', fromDate: '20220401', toDate: '20230331' },
  { label: 'FY 2023-24', fromDate: '20230401', toDate: '20240331' },
  { label: 'FY 2024-25', fromDate: '20240401', toDate: '20250331' },
  { label: 'FY 2025-26', fromDate: '20250401', toDate: '20260331' },
  { label: 'FY 2026-27 (Current)', fromDate: '20260401', toDate: '20270331' }
];

console.log('--- TEST 1: 5 Financial Year Batches Defined ---');
console.log('Total batches:', TALLY_FY_BATCHES.length);
TALLY_FY_BATCHES.forEach(b => {
  console.log(` Batch: ${b.label} -> From: ${b.fromDate} To: ${b.toDate}`);
});

console.log('\n--- TEST 2: Active Company Check Test ---');
const checkXml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>CheckCompany</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <REPORT NAME="CheckCompany">
            <FORMS>CheckCompanyForm</FORMS>
          </REPORT>
          <FORM NAME="CheckCompanyForm">
            <PARTS>CheckCompanyPart</PARTS>
          </FORM>
          <PART NAME="CheckCompanyPart">
            <LINES>CheckCompanyLine</LINES>
          </PART>
          <LINE NAME="CheckCompanyLine">
            <FIELDS>CurrentCompField</FIELDS>
          </LINE>
          <FIELD NAME="CurrentCompField">
            <SET>##SVCURRENTCOMPANY</SET>
          </FIELD>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

function queryTally(xml) {
  return new Promise((resolve, reject) => {
    const postData = Buffer.from(xml, 'utf8');
    const req = http.request({
      hostname: '127.0.0.1',
      port: 9000,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml;charset=utf-8',
        'Content-Length': postData.length
      },
      timeout: 3000
    }, res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(b));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.write(postData);
    req.end();
  });
}

(async () => {
  try {
    const res = await queryTally(checkXml);
    const match = res.match(/<FIELD[^>]*CurrentCompField[^>]*>([\s\S]*?)<\/FIELD>/i) ||
                  res.match(/<ENVELOPE>([\s\S]+?)<\/ENVELOPE>/i);
    const compName = match ? match[1].replace(/<[^>]+>/g, '').trim() : '';
    console.log('Tally Active Company result:', compName || '(NONE - At Select Company Screen)');
    console.log('Safety gate status:', compName ? 'SAFE_TO_QUERY' : 'PAUSED_WAITING_FOR_COMPANY');
  } catch (e) {
    console.log('Tally port 9000 status:', e.message);
  }
})();
