const http = require('http');
const fs = require('fs');

const xml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>VColl</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="VColl"><TYPE>Voucher</TYPE><FETCH>*</FETCH><FILTER>IsV38</FILTER></COLLECTION><SYSTEM TYPE="Formulae" NAME="IsV38">$$ExactMatch:$VoucherNumber:"38"</SYSTEM></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;

const req = http.request({
  hostname: '127.0.0.1', port: 9000, method: 'POST',
  headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(xml) }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    fs.writeFileSync('C:/Aamir Delta/PROJECTS/karajgikar jwellers/updated/scratch/v38.xml', body);
    console.log('Saved v38.xml. Length:', body.length);
    console.log('Contains narration?', body.includes('<NARRATION>'));
    console.log('Contains UDF?', body.includes('<UDF'));
    console.log('Contains 2026 or 200?', body.match(/\b(19\d{2}|20\d{2})[-/.]\d{1,2}[-/.]\d{1,2}\b/g));
  });
});
req.on('error', console.error);
req.write(xml);
req.end();

