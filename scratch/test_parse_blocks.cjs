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

function extractXmlTag(text, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

async function test() {
  const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>SalesVouchersCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>20260901</SVFROMDATE></STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SalesVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,VCHTYPE,PARTYLEDGERNAME,PARTYNAME,BASICBUYERNAME,BUYERNAME,PARTYMAILINGNAME,ADDRESS,BASICBUYERADDRESS,NARRATION,ALLLEDGERENTRIES.LIST,LEDGERENTRIES.LIST,ALLINVENTORYENTRIES.LIST,INVENTORYENTRIES.LIST,KJCUSTMOBILE,KJCUSTDOB,KJCUSTANNIV,LEDGERMOBILE,LEDGERPHONE,BASICBUYERPHONENO,BASICBUYERDOB,BASICBUYERANNIV,PARTYDOB,PARTYANNIV,DOB,ANNIVERSARY,UDF:VCHRECEIPTINFO,UDF:VCHRECEIPTDR</FETCH>
            <FILTER>IsSalesFilter, DateFilter</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsSalesFilter">$$IsSales:$VoucherTypeName OR $$IsSales:$Parent OR $$IsSales:$VchType OR $VoucherTypeName CONTAINS "Sales" OR $VoucherTypeName CONTAINS "MAR" OR $VoucherTypeName CONTAINS "CR" OR $VoucherTypeName CONTAINS "CT"</SYSTEM>
          <SYSTEM TYPE="Formulae" NAME="DateFilter">$Date >= $$Date:"20260901"</SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

  const responseXml = await query(xml);
  const blocks = responseXml.split(/<VOUCHER\b[^>]*>/i).slice(1);
  console.log('Total voucher blocks:', blocks.length);

  for (const block of blocks) {
    const vnum = extractXmlTag(block, 'VOUCHERNUMBER');
    if (vnum === '93' || vnum === '94') {
      const vtype = extractXmlTag(block, 'VOUCHERTYPENAME');
      const party = extractXmlTag(block, 'PARTYNAME');
      const partyLedger = extractXmlTag(block, 'PARTYLEDGERNAME');
      const basicBuyer = extractXmlTag(block, 'BASICBUYERNAME');
      const date = extractXmlTag(block, 'DATE');
      const amt = extractXmlTag(block, 'AMOUNT');
      console.log('Parsed block:', { vnum, vtype, party, partyLedger, basicBuyer, date, amt });
    }
  }
}

test().catch(console.error);
