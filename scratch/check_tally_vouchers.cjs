const http = require('http');

const queries = [
  // Query 1: Collection of Company
  `<ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>CompanyColl</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="CompanyColl">
              <TYPE>Company</TYPE>
              <FETCH>NAME,GUID,STARTINGAT</FETCH>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`,

  // Query 2: Current Company variable
  `<ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Data</TYPE>
      <ID>CurrentCompany</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <REPORT NAME="CurrentCompany">
              <FORMS>CurrentCompanyForm</FORMS>
            </REPORT>
            <FORM NAME="CurrentCompanyForm">
              <PARTS>CurrentCompanyPart</PARTS>
            </FORM>
            <PART NAME="CurrentCompanyPart">
              <LINES>CurrentCompanyLine</LINES>
            </PART>
            <LINE NAME="CurrentCompanyLine">
              <FIELDS>CurrentCompanyField</FIELDS>
            </LINE>
            <FIELD NAME="CurrentCompanyField">
              <SET>##SVCURRENTCOMPANY</SET>
            </FIELD>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`,

  // Query 3: SysName formula for Current Company
  `<ENVELOPE>
    <HEADER>
      <VERSION>1</VERSION>
      <TALLYREQUEST>Export</TALLYREQUEST>
      <TYPE>Collection</TYPE>
      <ID>CComp</ID>
    </HEADER>
    <BODY>
      <DESC>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        </STATICVARIABLES>
        <TDL>
          <TDLMESSAGE>
            <COLLECTION NAME="CComp">
              <TYPE>Company</TYPE>
              <NATIVEMETHOD>Name</NATIVEMETHOD>
            </COLLECTION>
          </TDLMESSAGE>
        </TDL>
      </DESC>
    </BODY>
  </ENVELOPE>`
];

async function run() {
  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    await new Promise(resolve => {
      const req = http.request({ host: '127.0.0.1', port: 9000, method: 'POST', headers: { 'Content-Type': 'text/xml' } }, res => {
        let d = '';
        res.on('data', c => d += c);
        res.on('end', () => {
          console.log(`QUERY ${i + 1} (len ${d.length}):`, d.slice(0, 300));
          resolve();
        });
      });
      req.on('error', e => {
        console.log(`QUERY ${i + 1} ERR:`, e.message);
        resolve();
      });
      req.write(q);
      req.end();
    });
  }
}

run();
