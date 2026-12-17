const http = require('http');

function testReport(reportName, extraStatic = '') {
  return new Promise((resolve) => {
    const xml = `<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Export Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <EXPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>${reportName}</REPORTNAME>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          ${extraStatic}
        </STATICVARIABLES>
      </REQUESTDESC>
    </EXPORTDATA>
  </BODY>
</ENVELOPE>`;

    const req = http.request({
      hostname: '127.0.0.1',
      port: 9000,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml;charset=utf-8',
        'Content-Length': Buffer.byteLength(xml)
      },
      timeout: 3000
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        const comp = data.match(/<SVCURRENTCOMPANY>([^<]+)<\/SVCURRENTCOMPANY>/i);
        const err = data.match(/<LINEERROR>([^<]+)<\/LINEERROR>/i);
        resolve({ reportName, status: res.statusCode, comp: comp ? comp[1] : null, err: err ? err[1] : null, length: data.length });
      });
    });

    req.on('error', (e) => resolve({ reportName, error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ reportName, error: 'timeout' }); });
    req.write(xml);
    req.end();
  });
}

(async () => {
  const r1 = await testReport('Voucher Register', '<VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>');
  console.log('1. Voucher Register (Sales):', r1);

  const r2 = await testReport('Statistics');
  console.log('2. Statistics:', r2);

  const r3 = await testReport('Balance Sheet');
  console.log('3. Balance Sheet:', r3);
})();
