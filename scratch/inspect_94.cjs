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
  const vXml = `<ENVELOPE>
  <HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>V9394</ID></HEADER>
  <BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES>
  <TDL><TDLMESSAGE>
    <COLLECTION NAME="V9394">
      <TYPE>Voucher</TYPE>
      <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,PARTYNAME,PARTYLEDGERNAME,AMOUNT,BASICBUYERNAME,ADDRESS,BASICBUYERADDRESS,NARRATION,ALLINVENTORYENTRIES.LIST,ALLLEDGERENTRIES.LIST,KJCUSTMOBILE,LEDGERMOBILE,LEDGERPHONE,BASICBUYERPHONENO</FETCH>
      <FILTER>Only9394</FILTER>
    </COLLECTION>
    <SYSTEM TYPE="Formulae" NAME="Only9394">$VoucherNumber = "93" OR $VoucherNumber = "94"</SYSTEM>
  </TDLMESSAGE></TDL></DESC></BODY>
</ENVELOPE>`;

  const r = await query(vXml);
  console.log(r);
}
run().catch(console.error);
