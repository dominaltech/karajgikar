const http = require('http');

function queryTally(xml) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: 9000,
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'Content-Length': Buffer.byteLength(xml)
      }
    }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.write(xml);
    req.end();
  });
}

// Query ALL vouchers in Tally without the IsSales filter
const xml = `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>AllVouchersCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="AllVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>VOUCHERNUMBER,DATE,VOUCHERTYPENAME,PARTYLEDGERNAME,PARTYNAME,NARRATION</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;

queryTally(xml).then(res => {
  const vouchers = [];
  const regex = /<VOUCHER[^>]*>([\s\S]*?)<\/VOUCHER>/gi;
  let match;
  while ((match = regex.exec(res)) !== null) {
    const block = match[1];
    const num = (block.match(/<VOUCHERNUMBER>([^<]+)<\/VOUCHERNUMBER>/i) || [])[1];
    const type = (block.match(/<VOUCHERTYPENAME>([^<]+)<\/VOUCHERTYPENAME>/i) || [])[1];
    const party = (block.match(/<PARTYLEDGERNAME>([^<]+)<\/PARTYLEDGERNAME>/i) || [])[1];
    const date = (block.match(/<DATE>([^<]+)<\/DATE>/i) || [])[1];
    vouchers.push({ num, type, party, date });
  }
  console.log('Total ALL vouchers in Tally:', vouchers.length);
  const vNums = vouchers.map(v => ({ num: Number(v.num), raw: v.num, type: v.type, party: v.party })).sort((a,b) => a.num - b.num);
  console.log('Voucher numbers found:');
  console.log(vNums.map(v => `${v.raw} (${v.type})`).join(', '));
}).catch(console.error);
