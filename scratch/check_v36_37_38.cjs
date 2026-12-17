const http = require('http');

const xml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>VColl</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="VColl"><TYPE>Voucher</TYPE><FETCH>*</FETCH><FILTER>IsSales</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="IsSales">$$IsSales:$VoucherTypeName</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1', port: 9000, method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    ['36', '37', '38'].forEach(num => {
      const idx = body.indexOf('<VOUCHERNUMBER>' + num + '</VOUCHERNUMBER>');
      if (idx !== -1) {
        const s = body.lastIndexOf('<VOUCHER ', idx);
        const e = body.indexOf('</VOUCHER>', idx);
        const blk = body.slice(s, e + 10);
        console.log('=== VOUCHER ' + num + ' ===');
        const pName = blk.match(/<PARTYNAME[^>]*>([^<]+)<\/PARTYNAME>/i);
        const lName = blk.match(/<PARTYLEDGERNAME[^>]*>([^<]+)<\/PARTYLEDGERNAME>/i);
        const bName = blk.match(/<BASICBUYERNAME[^>]*>([^<]+)<\/BASICBUYERNAME>/i);
        const amt = blk.match(/<AMOUNT[^>]*>([^<]+)<\/AMOUNT>/i);
        console.log('PARTYNAME:', pName ? pName[1] : 'none');
        console.log('PARTYLEDGERNAME:', lName ? lName[1] : 'none');
        console.log('BASICBUYERNAME:', bName ? bName[1] : 'none');
        console.log('AMOUNT:', amt ? amt[1] : 'none');
      } else {
        console.log('Voucher ' + num + ' NOT FOUND in Tally');
      }
    });
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

