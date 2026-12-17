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

// We will use the exact getTallyExportXML function from server.js
function getTallyExportXML(fromDate = '', toDate = '', companyName = '') {
  if (!fromDate) fromDate = '20260901';
  const dateFilters = [];
  if (fromDate) dateFilters.push(`<SVFROMDATE>${fromDate}</SVFROMDATE>`);
  if (toDate) dateFilters.push(`<SVTODATE>${toDate}</SVTODATE>`);

  const formulaFilters = ['IsSalesFilter'];
  if (fromDate) formulaFilters.push('DateFilter');

  return `
<ENVELOPE>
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
        ${dateFilters.join('\n        ')}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SalesVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,VCHTYPE,PARTYLEDGERNAME,PARTYNAME,BASICBUYERNAME,BUYERNAME,PARTYMAILINGNAME,ADDRESS,BASICBUYERADDRESS,NARRATION,ALLLEDGERENTRIES.LIST,LEDGERENTRIES.LIST,ALLINVENTORYENTRIES.LIST,INVENTORYENTRIES.LIST,KJCUSTMOBILE,KJCUSTDOB,KJCUSTANNIV,LEDGERMOBILE,LEDGERPHONE,BASICBUYERPHONENO,BASICBUYERDOB,BASICBUYERANNIV,PARTYDOB,PARTYANNIV,DOB,ANNIVERSARY,UDF:VCHRECEIPTINFO,UDF:VCHRECEIPTDR</FETCH>
            <FILTER>${formulaFilters.join(', ')}</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsSalesFilter">
            $$IsSales:$VoucherTypeName OR $$IsSales:$Parent OR $$IsSales:$VchType OR $VoucherTypeName CONTAINS "Sales" OR $VoucherTypeName CONTAINS "MAR" OR $VoucherTypeName CONTAINS "CR" OR $VoucherTypeName CONTAINS "CT"
          </SYSTEM>
          ${fromDate ? `<SYSTEM TYPE="Formulae" NAME="DateFilter">$Date >= $$Date:"${fromDate}"</SYSTEM>` : ''}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`.trim();
}

async function run() {
  const xml = getTallyExportXML();
  const res = await query(xml);
  const vNums = res.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/gi) || [];
  console.log('Query returned count:', vNums.length);
  console.log('Last 5 vouchers from query:', vNums.slice(-5));
}

run().catch(console.error);
