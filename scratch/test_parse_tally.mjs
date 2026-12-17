import http from 'node:http';

const xml = `<ENVELOPE>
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
        </STATICVARIABLES>
      </REQUESTDESC>
    </EXPORTDATA>
  </BODY>
</ENVELOPE>`;

function extractXmlTag(text, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function parseTallyVouchers(xmlString) {
  const vouchers = [];
  if (!xmlString) return vouchers;

  const voucherBlocks = xmlString.split(/<VOUCHER\b[^>]*>/i).slice(1);

  for (const block of voucherBlocks) {
    try {
      const vchType = extractXmlTag(block, 'VOUCHERTYPENAME') || extractXmlTag(block, 'VCHTYPE') || 'Sales';
      if (!vchType.toLowerCase().includes('sale')) continue;

      const voucherNumber = extractXmlTag(block, 'VOUCHERNUMBER') || extractXmlTag(block, 'REFERENCENUMBER') || `TALLY-${Date.now()}`;
      const dateRaw = extractXmlTag(block, 'DATE');
      let date = new Date().toISOString().slice(0, 10);
      if (dateRaw && dateRaw.length === 8 && !dateRaw.includes('-')) {
        date = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
      } else if (dateRaw) {
        date = dateRaw;
      }

      const partyName = extractXmlTag(block, 'PARTYLEDGERNAME') || extractXmlTag(block, 'PARTYNAME') || extractXmlTag(block, 'BASICBUYERNAME') || 'Walk-in Customer';
      const partyMobile = extractXmlTag(block, 'BASICBUYERPHONENO') || extractXmlTag(block, 'PHONENUMBER') || extractXmlTag(block, 'LEDGERPHONE') || '';
      const partyAddress = extractXmlTag(block, 'BASICBUYERADDRESS') || extractXmlTag(block, 'ADDRESS') || '';
      const narration = extractXmlTag(block, 'NARRATION') || '';

      // Amount extraction
      let totalAmountRaw = extractXmlTag(block, 'AMOUNT') || extractXmlTag(block, 'NETAMOUNT') || '0';
      if (!totalAmountRaw || totalAmountRaw === '0') {
        const ledgerAmounts = block.split(/<ALLLEDGERENTRIES\.LIST>/i).slice(1);
        for (const lblock of ledgerAmounts) {
          const lAmount = extractXmlTag(lblock, 'AMOUNT');
          if (lAmount) {
            totalAmountRaw = lAmount;
            break;
          }
        }
      }
      const totalAmount = Math.abs(parseFloat(totalAmountRaw.replace(/[^\d.-]/g, '')) || 0);

      // Inventory items extraction
      const items = [];
      const itemBlocks = block.split(/<ALLINVENTORYENTRIES\.LIST>/i).slice(1);

      for (const iblock of itemBlocks) {
        const itemName = extractXmlTag(iblock, 'STOCKITEMNAME');
        if (!itemName) continue;

        const billedQty = extractXmlTag(iblock, 'BILLEDQTY') || extractXmlTag(iblock, 'ACTUALQTY') || '1';
        const rateRaw = extractXmlTag(iblock, 'RATE') || '0';
        const itemAmountRaw = extractXmlTag(iblock, 'AMOUNT') || '0';

        const weightMatch = billedQty.match(/([\d.]+)/);
        const weight = weightMatch ? parseFloat(weightMatch[1]) : 0;
        const rate = Math.abs(parseFloat(rateRaw.replace(/[^\d.-]/g, '')) || 0);
        const itemAmount = Math.abs(parseFloat(itemAmountRaw.replace(/[^\d.-]/g, '')) || 0);

        let category = 'Gold';
        const lowerName = itemName.toLowerCase();
        if (lowerName.includes('silver') || lowerName.includes('chandi')) category = 'Silver';
        else if (lowerName.includes('diamond')) category = 'Diamond';
        else if (lowerName.includes('platinum')) category = 'Platinum';

        items.push({
          name: itemName,
          category: category,
          netWeight: weight,
          rate: rate,
          makingCharges: 0,
          itemTotal: itemAmount
        });
      }

      vouchers.push({
        voucherNumber,
        date,
        customerName: partyName,
        customerMobile: partyMobile,
        customerAddress: partyAddress,
        narration: narration,
        amount: totalAmount,
        netTotal: totalAmount,
        subtotal: totalAmount,
        taxableAmount: totalAmount,
        gstAmount: Math.round(totalAmount * 0.03),
        paymentMode: 'CASH',
        items: items.length > 0 ? items : [{
          name: 'Jewellery Purchase',
          category: 'Gold',
          netWeight: 0,
          rate: 0,
          itemTotal: totalAmount
        }]
      });
    } catch (e) {
      console.error('Error parsing voucher block:', e);
    }
  }

  return vouchers;
}

const req = http.request({
  hostname: '127.0.0.1',
  port: 9000,
  path: '/',
  method: 'POST',
  headers: {
    'Content-Type': 'text/xml;charset=utf-8',
    'Content-Length': Buffer.byteLength(xml)
  },
  timeout: 4000
}, (res) => {
  let data = '';
  res.on('data', chunk => { data += chunk; });
  res.on('end', () => {
    const vouchers = parseTallyVouchers(data);
    console.log('PARSED VOUCHERS COUNT:', vouchers.length);
    console.log('PARSED VOUCHERS:', JSON.stringify(vouchers, null, 2));
  });
});

req.on('error', (err) => {
  console.error('TALLY ERROR:', err.message);
});

req.write(xml);
req.end();
