const fs = require('fs');

function readXml(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf[0] === 0xFF && buf[1] === 0xFE) {
    return buf.toString('utf16le');
  }
  return buf.toString('utf8');
}

function extractXmlTag(text, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function parseClientVoucher(block) {
  const vchType = extractXmlTag(block, 'VOUCHERTYPENAME') || extractXmlTag(block, 'VCHTYPE') || 'Sales';
  const voucherNumber = extractXmlTag(block, 'VOUCHERNUMBER') || extractXmlTag(block, 'REFERENCENUMBER');
  const dateRaw = extractXmlTag(block, 'DATE');
  let date = new Date().toISOString().slice(0, 10);
  if (dateRaw && dateRaw.length === 8 && !dateRaw.includes('-')) {
    date = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
  } else if (dateRaw) {
    date = dateRaw;
  }

  // Party Name
  const basicBuyerName = extractXmlTag(block, 'BASICBUYERNAME');
  const buyerName = extractXmlTag(block, 'BUYERNAME');
  const partyMailingName = extractXmlTag(block, 'PARTYMAILINGNAME');
  const partyLedgerName = extractXmlTag(block, 'PARTYLEDGERNAME');

  let partyName = basicBuyerName || buyerName || partyMailingName || partyLedgerName || 'Valued Customer';
  partyName = partyName.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  // Mobile extraction
  const rawMobile = extractXmlTag(block, 'LEDGERMOBILE') || 
                    extractXmlTag(block, 'BASICBUYERPHONENO') || 
                    extractXmlTag(block, 'KJCUSTMOBILE') ||
                    extractXmlTag(block, 'LEDGERPHONE');
  
  // Also check address lines for 10-digit mobile!
  const addrList = [];
  const addrRegex = /<ADDRESS[^>]*>([^<]+)<\/ADDRESS>/gi;
  let am;
  while ((am = addrRegex.exec(block)) !== null) {
    addrList.push(am[1].trim());
  }

  let mobileFromAddress = '';
  for (const line of addrList) {
    const m = line.match(/\b([6-9]\d{9})\b/);
    if (m) {
      mobileFromAddress = m[1];
      break;
    }
  }

  let effectiveMobile = rawMobile ? rawMobile.replace(/\D/g, '').slice(-10) : '';
  if (!effectiveMobile && mobileFromAddress) {
    effectiveMobile = mobileFromAddress;
  }

  // Items
  const items = [];
  const invRegex = /<ALLINVENTORYENTRIES\.LIST>([\s\S]*?)<\/ALLINVENTORYENTRIES\.LIST>/gi;
  let im;
  while ((im = invRegex.exec(block)) !== null) {
    const ibody = im[1];
    const sName = extractXmlTag(ibody, 'STOCKITEMNAME') || 'Jewellery Item';
    const rateStr = extractXmlTag(ibody, 'RATE');
    const rate = parseFloat(rateStr.replace(/[^0-9.]/g, '')) || 0;
    const qtyStr = extractXmlTag(ibody, 'ACTUALQTY') || extractXmlTag(ibody, 'BILLEDQTY') || '1 gms';
    const weight = parseFloat(qtyStr.replace(/[^0-9.]/g, '')) || 1;
    const itemAmount = Math.abs(parseFloat(extractXmlTag(ibody, 'AMOUNT')) || 0);

    let category = 'Gold';
    const lower = sName.toLowerCase();
    if (lower.includes('silver') || lower.includes('chandi')) category = 'Silver';
    else if (lower.includes('diamond') || lower.includes('heera')) category = 'Diamond';
    else if (lower.includes('platinum')) category = 'Platinum';

    items.push({
      name: sName,
      category,
      netWeight: weight,
      rate,
      makingCharges: 0,
      itemTotal: itemAmount
    });
  }

  // Amounts & Taxes
  let netTotal = 0;
  let taxAmount = 0;
  const legRegex = /<LEDGERENTRIES\.LIST>([\s\S]*?)<\/LEDGERENTRIES\.LIST>/gi;
  let lm;
  while ((lm = legRegex.exec(block)) !== null) {
    const lbody = lm[1];
    const lname = extractXmlTag(lbody, 'LEDGERNAME');
    const lamt = Math.abs(parseFloat(extractXmlTag(lbody, 'AMOUNT')) || 0);
    const isDeemedPos = extractXmlTag(lbody, 'ISDEEMEDPOSITIVE');

    if (/cgst|sgst|igst|tax/i.test(lname)) {
      taxAmount += lamt;
    } else if (isDeemedPos === 'Yes' || /dr/i.test(extractXmlTag(lbody, 'ISPARTYLEDGER'))) {
      if (lamt > netTotal) netTotal = lamt;
    }
  }

  const voucherAmount = Math.abs(parseFloat(extractXmlTag(block, 'AMOUNT')) || 0);
  if (!netTotal) netTotal = voucherAmount;

  // UDF check
  const udfReceipt = extractXmlTag(block, 'UDF:VCHRECEIPTINFO');
  const udfMode = extractXmlTag(block, 'UDF:VCHRECEIPTDR');

  return {
    voucherNumber,
    date,
    vchType,
    customerName: partyName,
    customerMobile: effectiveMobile,
    customerAddress: addrList.filter(l => !/^[6-9]\d{9}$/.test(l)).join(', ') || 'Solapur',
    amount: netTotal,
    taxableAmount: voucherAmount,
    taxAmount,
    paymentMode: udfMode || 'Cash',
    items
  };
}

const clientXml = readXml('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_24CT-298.xml');
const block = clientXml.split(/<VOUCHER\b[^>]*>/i)[1];
const parsed = parseClientVoucher(block);
console.log('PARSED CLIENT VOUCHER RESULT:');
console.log(JSON.stringify(parsed, null, 2));
