const http = require('http');

function query(xml) {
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
      }
    }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function run() {
  const compXml = `<ENVELOPE>
  <HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>CurrentCompany</ID></HEADER>
  <BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES>
  <TDL><TDLMESSAGE><REPORT NAME="CurrentCompany"><FORMS>CurrentCompanyForm</FORMS></REPORT>
  <FORM NAME="CurrentCompanyForm"><PARTS>CurrentCompanyPart</PARTS></FORM>
  <PART NAME="CurrentCompanyPart"><LINES>CurrentCompanyLine</LINES></PART>
  <LINE NAME="CurrentCompanyLine"><FIELDS>CurrentCompanyField</FIELDS></LINE>
  <FIELD NAME="CurrentCompanyField"><SET>$$CurrentCompany</SET></FIELD></TDLMESSAGE></TDL></DESC></BODY>
</ENVELOPE>`;
  
  const compRes = await query(compXml);
  console.log('Company raw:', compRes.slice(0, 300));

  const vXml = `<ENVELOPE>
  <HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>AllSalesVouchers</ID></HEADER>
  <BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES>
  <TDL><TDLMESSAGE>
    <COLLECTION NAME="AllSalesVouchers">
      <TYPE>Voucher</TYPE>
      <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,PARTYNAME,PARTYLEDGERNAME,AMOUNT,BASICBUYERNAME,ADDRESS,BASICBUYERADDRESS</FETCH>
    </COLLECTION>
  </TDLMESSAGE></TDL></DESC></BODY>
</ENVELOPE>`;

  const vRes = await query(vXml);
  const vNums = vRes.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/gi) || [];
  const dates = vRes.match(/<DATE[^>]*>([^<]+)<\/DATE>/gi) || [];
  const parties = vRes.match(/<PARTYNAME[^>]*>([^<]+)<\/PARTYNAME>/gi) || [];
  const vtypes = vRes.match(/<VOUCHERTYPENAME[^>]*>([^<]+)<\/VOUCHERTYPENAME>/gi) || [];
  console.log('Total vouchers in Tally:', vNums.length);
  console.log('Last 15 vouchers in Tally:');
  for (let i = Math.max(0, vNums.length - 15); i < vNums.length; i++) {
    console.log(i, vNums[i], vtypes[i], dates[i], parties[i]);
  }
}

run().catch(console.error);
