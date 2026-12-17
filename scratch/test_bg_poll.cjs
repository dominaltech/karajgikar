const http = require('http');

let TALLY_HOST = '127.0.0.1';
let TALLY_PORT = 9000;

function queryTallyPrimeXML(xmlPayload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const postData = Buffer.from(xmlPayload, 'utf8');
    const req = http.request({
      hostname: TALLY_HOST,
      port: TALLY_PORT,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml;charset=utf-8',
        'Content-Length': postData.length
      },
      timeout: timeoutMs
    }, (res) => {
      let responseBody = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { responseBody += chunk; });
      res.on('end', () => resolve(responseBody));
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Tally Prime connection timed out.'));
    });

    req.write(postData);
    req.end();
  });
}

function getSyncFromDate(companyName = '') {
  if (companyName && companyName.toLowerCase().includes('dominal')) {
    return '20260901';
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}${month}01`;
}

function getTallyExportXML(fromDate = '', toDate = '', companyName = '') {
  if (!fromDate) {
    fromDate = getSyncFromDate(companyName);
  }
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
            $$IsSales:$VoucherTypeName
          </SYSTEM>
          ${fromDate ? `<SYSTEM TYPE="Formulae" NAME="DateFilter">$Date >= $$Date:"${fromDate}"</SYSTEM>` : ''}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`.trim();
}

async function runTest() {
  console.log('Testing getTallyExportXML for Dominal Technology...');
  const xml = getTallyExportXML('', '', 'Dominal Technology');
  console.log('XML query generated:\n', xml.slice(0, 300));

  const res = await queryTallyPrimeXML(xml, 8000);
  console.log('Response length:', res.length);
  const vchs = res.match(/<VOUCHERNUMBER>[^<]+<\/VOUCHERNUMBER>/g) || [];
  console.log('Vouchers in response:', vchs.length);
  console.log('Latest 5 voucher numbers:', vchs.slice(-5).map(v => v.replace(/<\/?VOUCHERNUMBER>/g, '')));
}

runTest();
