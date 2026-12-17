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

function parseUniversalTallyVoucher(block, companyName = '') {
  const vchType = extractXmlTag(block, 'VOUCHERTYPENAME') || extractXmlTag(block, 'VCHTYPE') || 'Sales';
  
  // 1. Exclude non-sales vouchers (Receipt, Payment, Contra, Journal, Purchase)
  const isNonSales = /^(receipt|payment|contra|journal|purchase|credit\s*note|debit\s*note|order|memo|reversing)/i.test(vchType.trim());
  if (isNonSales) return null;

  const voucherNumber = extractXmlTag(block, 'VOUCHERNUMBER') || extractXmlTag(block, 'REFERENCENUMBER');
  if (!voucherNumber) return null;

  const dateRaw = extractXmlTag(block, 'DATE');
  let date = new Date().toISOString().slice(0, 10);
  if (dateRaw && dateRaw.length === 8 && !dateRaw.includes('-')) {
    date = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
  } else if (dateRaw) {
    date = dateRaw;
  }

  // Current Month Filter: Only take entries from 1st of current month (Nov 1st 2026 onwards)
  // (Allow Sept 2026 for Dominal Technology test company)
  const isDominal = companyName.toLowerCase().includes('dominal');
  const dateClean = (dateRaw || '').replace(/\D/g, '');
  const minDate = isDominal ? '20260901' : '20261101';
  if (dateClean && dateClean.length >= 8 && dateClean.slice(0, 8) < minDate) {
    console.log(`[FILTER] Skipping historical voucher #${voucherNumber} with date ${dateClean} (< ${minDate})`);
    return null;
  }

  // 2. Party Name
  const basicBuyerName = extractXmlTag(block, 'BASICBUYERNAME');
  const buyerName = extractXmlTag(block, 'BUYERNAME');
  const partyMailingName = extractXmlTag(block, 'PARTYMAILINGNAME');
  const partyLedgerName = extractXmlTag(block, 'PARTYLEDGERNAME');

  const isGeneric = (n) => !n || !n.trim() || /^(cash|cash\s*a\/c|cash\s*account|sundry\s*debtor(s)?|sales|sales\s*a\/c|sales\s*account)$/i.test(n.trim());
  let partyName = 'Walk-in Customer';
  for (const n of [partyMailingName, basicBuyerName, buyerName, partyLedgerName]) {
    if (n && n.trim() && !isGeneric(n)) {
      partyName = n.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      break;
    }
  }

  // 3. Address & Mobile
  let partyAddress = '';
  const addrMatches = block.match(/<ADDRESS[^>]*>([\s\S]*?)<\/ADDRESS>/gi) || block.match(/<BASICBUYERADDRESS[^>]*>([\s\S]*?)<\/BASICBUYERADDRESS>/gi);
  if (addrMatches && addrMatches.length > 0) {
    partyAddress = addrMatches.map(m => m.replace(/<[^>]+>/g, '').trim()).filter(Boolean).join(', ');
  } else {
    partyAddress = extractXmlTag(block, 'BASICBUYERADDRESS') || extractXmlTag(block, 'ADDRESS') || '';
  }
  partyAddress = partyAddress.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const narration = extractXmlTag(block, 'NARRATION') || '';

  // Extract mobile
  let partyMobile = extractXmlTag(block, 'KJCUSTMOBILE') ||
    extractXmlTag(block, 'LEDGERMOBILE') ||
    extractXmlTag(block, 'BASICBUYERPHONENO') ||
    extractXmlTag(block, 'PHONENUMBER') ||
    extractXmlTag(block, 'LEDGERPHONE') || '';
  partyMobile = partyMobile.replace(/\D/g, '');
  if (partyMobile.length > 10) partyMobile = partyMobile.slice(-10);

  if (partyMobile.length < 10) {
    const combinedText = `${partyAddress} ${narration}`;
    const phoneMatch = combinedText.match(/\b([6-9]\d{9})\b/);
    if (phoneMatch) partyMobile = phoneMatch[1];
  }

  // Clean mobile from address
  if (partyMobile && partyMobile.length === 10) {
    partyAddress = partyAddress.replace(new RegExp(`\\b${partyMobile}\\b`, 'g'), '').replace(/,\s*,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '').trim();
  }

  // 4. Ledger & Taxes Breakdown
  const allLedgers = block.split(/<(?:ALL)?LEDGERENTRIES\.LIST>/i).slice(1);
  let netTotalFromParty = 0;
  let taxAmount = 0;
  for (const lb of allLedgers) {
    const lName = extractXmlTag(lb, 'LEDGERNAME') || '';
    const lAmt = Math.abs(parseFloat((extractXmlTag(lb, 'AMOUNT') || '0').replace(/[^\d.-]/g, '')) || 0);
    const isDeemedPos = extractXmlTag(lb, 'ISDEEMEDPOSITIVE');
    const isParty = extractXmlTag(lb, 'ISPARTYLEDGER');

    if (/cgst|sgst|igst|\bgst\b|output\s*gst|tax/i.test(lName)) {
      taxAmount += lAmt;
    } else if (isDeemedPos === 'Yes' || /yes/i.test(isParty)) {
      if (lAmt > netTotalFromParty) netTotalFromParty = lAmt;
    }
  }

  const voucherAmount = Math.abs(parseFloat((extractXmlTag(block, 'AMOUNT') || '0').replace(/[^\d.-]/g, '')) || 0);
  const udfReceiptRaw = extractXmlTag(block, 'UDF:VCHRECEIPTINFO') || extractXmlTag(block, 'VCHRECEIPTINFO');
  const udfAmount = Math.abs(parseFloat(udfReceiptRaw.replace(/[^\d.-]/g, '')) || 0);
  const udfMode = extractXmlTag(block, 'UDF:VCHRECEIPTDR') || extractXmlTag(block, 'VCHRECEIPTDR');

  let finalNetTotal = voucherAmount;
  if (udfAmount > 0) finalNetTotal = udfAmount;
  else if (netTotalFromParty > 0 && netTotalFromParty >= voucherAmount) finalNetTotal = netTotalFromParty;
  else if (taxAmount > 0 && voucherAmount > 0) finalNetTotal = voucherAmount + taxAmount;

  let taxableAmount = voucherAmount;
  if (taxAmount > 0 && finalNetTotal > taxAmount) {
    taxableAmount = Math.round((finalNetTotal - taxAmount) * 100) / 100;
  }

  // 5. Items
  const items = [];
  const itemBlocks = block.split(/<(?:ALL)?INVENTORYENTRIES\.LIST>/i).slice(1);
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
    else if (lowerName.includes('diamond') || lowerName.includes('hira')) category = 'Diamond';
    else if (lowerName.includes('platinum')) category = 'Platinum';

    items.push({
      name: itemName,
      category,
      netWeight: weight,
      rate,
      makingCharges: 0,
      itemTotal: itemAmount
    });
  }

  return {
    voucherNumber,
    date,
    vchType,
    customerName: partyName,
    customerMobile: partyMobile,
    customerAddress: partyAddress || 'Solapur',
    amount: finalNetTotal,
    taxableAmount,
    gstAmount: taxAmount,
    paymentMode: udfMode ? udfMode.replace(/<[^>]+>/g, '').trim() : 'Cash',
    items
  };
}

console.log('=== TEST CLIENT VOUCHER (Sales_24CT-298.xml) ===');
const cXml = readXml('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_24CT-298.xml');
const cBlock = cXml.split(/<VOUCHER\b[^>]*>/i)[1];
const cResult = parseUniversalTallyVoucher(cBlock, 'KARAJGIKAR JEWLLERS 2022-23(Office)');
console.log(JSON.stringify(cResult, null, 2));

console.log('\n=== TEST OUR VOUCHER (Sales_81.xml) ===');
const oXml = readXml('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_81.xml');
const oBlock = oXml.split(/<VOUCHER\b[^>]*>/i)[1];
const oResult = parseUniversalTallyVoucher(oBlock, 'Dominal Technology');
console.log(JSON.stringify(oResult, null, 2));
