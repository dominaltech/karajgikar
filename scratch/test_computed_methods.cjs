const http = require('http');

const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>TestUDFMethodColl</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="TestUDFMethodColl">
            <TYPE>Voucher</TYPE>
            <METHOD NAME="MyDob">$KJCUSTDOB</METHOD>
            <METHOD NAME="MyAnniv">$KJCUSTANNIV</METHOD>
            <METHOD NAME="MyMobile">$KJCUSTMOBILE</METHOD>
            <METHOD NAME="MyBuyerDob">$BasicBuyerDOB</METHOD>
            <FETCH>VOUCHERNUMBER,PARTYNAME,MyDob,MyAnniv,MyMobile,MyBuyerDob</FETCH>
            <FILTER>IsV38</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsV38">$$ExactMatch:$VoucherNumber:"38"</SYSTEM>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1', port: 9000, method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Result for computed methods on V38:');
    console.log(body);
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

