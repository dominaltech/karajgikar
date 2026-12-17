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

async function getTallyActiveCompany() {
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const checkXml = `<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Export Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <EXPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Voucher Register</REPORTNAME>
        <STATICVARIABLES>
          <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
          <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
          <SVFROMDATE>${todayStr}</SVFROMDATE>
          <SVTODATE>${todayStr}</SVTODATE>
        </STATICVARIABLES>
      </REQUESTDESC>
    </EXPORTDATA>
  </BODY>
</ENVELOPE>`;

  try {
    const res = await queryTallyPrimeXML(checkXml, 3500);
    console.log('[getTallyActiveCompany] Raw response:', res ? res.slice(0, 200) : 'null');
    if (!res) return null;
    if (res.includes('TallyPrime Server is Running') || res.includes('No Company Open')) {
      console.log('[getTallyActiveCompany] Matched "TallyPrime Server is Running" -> returning NULL!');
      return null;
    }
    const match = res.match(/<SVCURRENTCOMPANY>([^<]+)<\/SVCURRENTCOMPANY>/i);
    if (match && match[1] && match[1].trim()) {
      return match[1].trim();
    }
    if (res.includes('<VOUCHER') || res.includes('<ENVELOPE>')) {
      return 'Active Tally Company';
    }
    return null;
  } catch (e) {
    console.error('[getTallyActiveCompany] Error:', e.message);
    return null;
  }
}

async function runTest() {
  console.log('--- TESTING getTallyActiveCompany ---');
  const comp = await getTallyActiveCompany();
  console.log('Active Company Result:', comp);
}

runTest();
