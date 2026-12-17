const http = require('http');

const query = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>CompanyInfo</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <REPORT NAME="CompanyInfo">
            <FORMS>CompanyInfoForm</FORMS>
          </REPORT>
          <FORM NAME="CompanyInfoForm">
            <PARTS>CompanyInfoPart</PARTS>
          </FORM>
          <PART NAME="CompanyInfoPart">
            <LINES>CompanyInfoLine</LINES>
          </PART>
          <LINE NAME="CompanyInfoLine">
            <FIELDS>CompName,CompBooksFrom,CompLastDate</FIELDS>
          </LINE>
          <FIELD NAME="CompName">
            <SET>##SVCURRENTCOMPANY</SET>
          </FIELD>
          <FIELD NAME="CompBooksFrom">
            <SET>$$String:$BooksFrom:Company:##SVCURRENTCOMPANY</SET>
          </FIELD>
          <FIELD NAME="CompLastDate">
            <SET>$$String:$StartingAt:Company:##SVCURRENTCOMPANY</SET>
          </FIELD>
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
    'Content-Length': Buffer.byteLength(query)
  }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Company info response:', body);
  });
});

req.on('error', err => console.error(err));
req.write(query);
req.end();
