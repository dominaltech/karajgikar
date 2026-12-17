const http = require('http');

const xml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>VColl</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="VColl"><TYPE>Voucher</TYPE><FETCH>VOUCHERNUMBER,PARTYNAME,PARTYLEDGERNAME,BASICBUYERNAME,NARRATION</FETCH><FILTER>IsSales</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="IsSales">$$IsSales:$VoucherTypeName</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1', port: 9000, method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let b = ''; res.on('data', c => b += c); res.on('end', () => {
    const vblocks = b.split(/<VOUCHER\b[^>]*>/i).slice(1);
    for (const vb of vblocks) {
      const num = (vb.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/i) || [])[1];
      const party = (vb.match(/<PARTYNAME[^>]*>([^<]+)<\/PARTYNAME>/i) || [])[1];
      const buyer = (vb.match(/<BASICBUYERNAME[^>]*>([^<]+)<\/BASICBUYERNAME>/i) || [])[1];
      const narr = (vb.match(/<NARRATION[^>]*>([^<]+)<\/NARRATION>/i) || [])[1];
      console.log(`Vch #${num} | Party: ${party} | Buyer: ${buyer} | Narr: ${narr || '(no narration)'}`);
    }
  });
});
req.write(xml); req.end();

