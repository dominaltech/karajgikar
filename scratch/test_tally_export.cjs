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
  const tdlXml = `<ENVELOPE>
  <HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>SalesVouchersCollection</ID></HEADER>
  <BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>20261101</SVFROMDATE></STATICVARIABLES>
  <TDL><TDLMESSAGE>
    <COLLECTION NAME="SalesVouchersCollection">
      <TYPE>Voucher</TYPE>
      <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,VCHTYPE,PARTYLEDGERNAME,PARTYNAME,BASICBUYERNAME,BUYERNAME,PARTYMAILINGNAME,ADDRESS,BASICBUYERADDRESS,NARRATION,ALLLEDGERENTRIES.LIST,LEDGERENTRIES.LIST,ALLINVENTORYENTRIES.LIST,INVENTORYENTRIES.LIST,KJCUSTMOBILE,KJCUSTDOB,KJCUSTANNIV,LEDGERMOBILE,LEDGERPHONE,BASICBUYERPHONENO,BASICBUYERDOB,BASICBUYERANNIV,PARTYDOB,PARTYANNIV,DOB,ANNIVERSARY,UDF:VCHRECEIPTINFO,UDF:VCHRECEIPTDR</FETCH>
      <FILTER>IsSalesFilter, DateFilter</FILTER>
    </COLLECTION>
    <SYSTEM TYPE="Formulae" NAME="IsSalesFilter">$$IsSales:$VoucherTypeName</SYSTEM>
    <SYSTEM TYPE="Formulae" NAME="DateFilter">$Date >= $$Date:"20261101"</SYSTEM>
  </TDLMESSAGE></TDL></DESC></BODY>
</ENVELOPE>`;

  const res = await query(tdlXml);
  const vNums = res.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/gi) || [];
  console.log('SalesVouchersCollection with IsSalesFilter & DateFilter returned:', vNums.length);
}

run().catch(console.error);
