/**
 * ==========================================================================
 * KARAJGIKAR JEWELLERS CRM - TALLY PRIME BACKGROUND SYNC AGENT
 * 
 * Standalone Node.js daemon that connects to Tally Prime's HTTP Server (Port 9000),
 * captures newly created/printed Sales Vouchers in real-time,
 * and pushes them to the Karajgikar Jewellers CRM web app via SSE / REST.
 * 
 * Usage:
 *   node tally-bridge/tally_sync_agent.js
 * ==========================================================================
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AGENT_PORT = 54321;
let TALLY_HOST = '127.0.0.1';
let TALLY_PORT = 9000;
let POLL_INTERVAL_MS = 3500;

// Set to track already-synced voucher numbers so we never process duplicates
const syncedVouchersCache = new Set();
const cacheFilePath = path.join(__dirname, '.tally_synced_cache.json');

// Load cache if exists
try {
  if (fs.existsSync(cacheFilePath)) {
    const raw = fs.readFileSync(cacheFilePath, 'utf8');
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      arr.forEach(id => syncedVouchersCache.add(id));
    }
  }
} catch (e) {
  // ignore
}

function persistCache() {
  try {
    const arr = Array.from(syncedVouchersCache);
    fs.writeFileSync(cacheFilePath, JSON.stringify(arr, null, 2), 'utf8');
  } catch (e) {
    // ignore
  }
}

// Active Server-Sent Events (SSE) subscribers (CRM browser windows)
const sseClients = new Set();

function broadcastToCRM(data) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (e) {
      sseClients.delete(res);
    }
  }
}

/**
 * Standard Tally Prime TDL XML Query to fetch Sales Vouchers
 */
function getCurrentMonthStartDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}${month}01`; // '20261101' for Nov 1st
}

function getSyncFromDate(companyName = '') {
  return '20260901';
}

/**
 * Standard Tally Prime TDL XML Query to fetch Sales Vouchers
 */
function getTallyExportXML(fromDate = '', toDate = '', companyName = '') {
  if (!fromDate) {
    fromDate = getSyncFromDate(companyName);
  }
  const dateFilters = [];
  if (companyName) dateFilters.push(`<SVCURRENTCOMPANY>${companyName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</SVCURRENTCOMPANY>`);
  if (fromDate) dateFilters.push(`<SVFROMDATE>${fromDate}</SVFROMDATE>`);
  if (toDate) dateFilters.push(`<SVTODATE>${toDate}</SVTODATE>`);

  return `
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>SalesVouchersCollection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
        ${dateFilters.join('\n        ')}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="SalesVouchersCollection">
            <TYPE>Voucher</TYPE>
            <FETCH>ISDELETED,ISCANCELLED,ISOPTIONAL,VOUCHERNUMBER,DATE,VOUCHERTYPENAME,VCHTYPE,PARTYLEDGERNAME,PARTYNAME,BASICBUYERNAME,BUYERNAME,PARTYMAILINGNAME,ADDRESS,BASICBUYERADDRESS,NARRATION,ALLLEDGERENTRIES.LIST,LEDGERENTRIES.LIST,ALLINVENTORYENTRIES.LIST,INVENTORYENTRIES.LIST,KJCUSTMOBILE,KJCUSTDOB,KJCUSTANNIV,LEDGERMOBILE,LEDGERPHONE,BASICBUYERPHONENO,BASICBUYERDOB,BASICBUYERANNIV,PARTYDOB,PARTYANNIV,DOB,ANNIVERSARY,UDF:VCHRECEIPTINFO,UDF:VCHRECEIPTDR</FETCH>
            <FILTER>IsSalesFilter${fromDate ? ', DateFilter' : ''}</FILTER>
          </COLLECTION>
          <SYSTEM TYPE="Formulae" NAME="IsSalesFilter">
            $$IsSales:$VoucherTypeName OR $$IsSales:$Parent OR $$IsSales:$VchType OR $VoucherTypeName CONTAINS "Sales" OR $VoucherTypeName CONTAINS "MAR" OR $VoucherTypeName CONTAINS "CR" OR $VoucherTypeName CONTAINS "CT" OR $VoucherTypeName CONTAINS "GOLD" OR $VoucherTypeName CONTAINS "SILVER" OR $VoucherTypeName CONTAINS "DIAMOND" OR $VoucherTypeName CONTAINS "BILL"
          </SYSTEM>
          ${fromDate ? `<SYSTEM TYPE="Formulae" NAME="DateFilter">$Date >= $$Date:"${fromDate}"</SYSTEM>` : ''}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`.trim();
}

/**
 * Query Tally Prime via HTTP POST (auto-decodes UTF-16LE and UTF-8)
 */
function queryTallyPrimeXML(xmlPayload) {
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
      timeout: 20000
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => { chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)); });
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
          resolve(buf.slice(2).toString('utf16le').replace(/^\uFEFF/, ''));
        } else if (buf.length >= 6 && buf[1] === 0 && buf[3] === 0 && buf[5] === 0) {
          resolve(buf.toString('utf16le'));
        } else {
          resolve(buf.toString('utf8'));
        }
      });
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

/**
 * Parse Tally XML output into clean, structured Jewellery Voucher objects
 */
function parseTallyVouchers(xmlString, companyName = '') {
  const vouchers = [];
  if (!xmlString) return vouchers;

  const voucherBlocks = xmlString.split(/<VOUCHER\b[^>]*>/i).slice(1);

  for (const block of voucherBlocks) {
    try {
      const isDeleted = extractXmlTag(block, 'ISDELETED').toLowerCase() === 'yes';
      const isCancelled = extractXmlTag(block, 'ISCANCELLED').toLowerCase() === 'yes';
      const isOptional = extractXmlTag(block, 'ISOPTIONAL').toLowerCase() === 'yes';
      if (isDeleted || isCancelled || isOptional) continue;

      const vchType = extractXmlTag(block, 'VOUCHERTYPENAME') || extractXmlTag(block, 'VCHTYPE') || 'Sales';
      // Exclude non-sales vouchers (Receipts, Payments, Journal, etc.), allowing all custom jewellery series
      const isNonSales = /^(receipt|payment|contra|journal|purchase|credit\s*note|debit\s*note|order|memo|reversing|stock\s*journal)/i.test(vchType.trim());
      if (isNonSales) continue;

      const voucherNumber = extractXmlTag(block, 'VOUCHERNUMBER') || extractXmlTag(block, 'REFERENCENUMBER');
      if (!voucherNumber) continue;
      const dateRaw = extractXmlTag(block, 'DATE'); // YYYYMMDD or YYYY-MM-DD
      let date = new Date().toISOString().slice(0, 10);
      if (dateRaw && dateRaw.length === 8 && !dateRaw.includes('-')) {
        date = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
      } else if (dateRaw) {
        date = dateRaw;
      }

      // Current Month Filter
      const isDominal = companyName && companyName.toLowerCase().includes('dominal');
      const minDate = isDominal ? '20260901' : getCurrentMonthStartDate();
      const dateClean = (dateRaw || '').replace(/\D/g, '');
      if (dateClean && dateClean.length >= 8 && dateClean.slice(0, 8) < minDate) {
        continue;
      }

      // 1. Party / Buyer Name extraction (prioritizing actual Buyer details over generic 'Cash' ledger)
      const basicBuyerName = extractXmlTag(block, 'BASICBUYERNAME') || extractXmlTag(block, 'BUYERNAME');
      const partyMailingName = extractXmlTag(block, 'PARTYMAILINGNAME') || extractXmlTag(block, 'CONSIGNEEMAILINGNAME');
      const partyNameTag = extractXmlTag(block, 'PARTYNAME');
      const partyLedgerName = extractXmlTag(block, 'PARTYLEDGERNAME');

      const isGeneric = (n) => !n || !n.trim() || /^(cash|cash\s*a\/c|cash\s*account|sundry\s*debtor(s)?|sales|sales\s*a\/c|sales\s*account)$/i.test(n.trim());
      const candidates = [partyMailingName, partyNameTag, basicBuyerName, partyLedgerName];
      let partyName = 'Walk-in Customer';
      for (const n of candidates) {
        if (n && n.trim() && !isGeneric(n)) {
          partyName = n.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          break;
        }
      }

      // 2. Party Address extraction (cleanly strip any XML tags)
      let partyAddress = '';
      const addrMatches = block.match(/<ADDRESS[^>]*>([\s\S]*?)<\/ADDRESS>/gi) || block.match(/<BASICBUYERADDRESS[^>]*>([\s\S]*?)<\/BASICBUYERADDRESS>/gi);
      if (addrMatches && addrMatches.length > 0) {
        partyAddress = addrMatches.map(m => m.replace(/<[^>]+>/g, '').trim()).filter(Boolean).join(', ');
      } else {
        partyAddress = extractXmlTag(block, 'BASICBUYERADDRESS') || extractXmlTag(block, 'ADDRESS') || extractXmlTag(block, 'CONSIGNEEADDRESS') || '';
      }
      partyAddress = partyAddress.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

      const narration = extractXmlTag(block, 'NARRATION') || '';

      // 3. Mobile extraction (from phone tags, address, or narration)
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
        if (phoneMatch) {
          partyMobile = phoneMatch[1];
        }
      }

      // Clean mobile number out of address text so address doesn't duplicate the phone number
      if (partyMobile && partyMobile.length === 10) {
        partyAddress = partyAddress.replace(new RegExp(`\\b${partyMobile}\\b`, 'g'), '').replace(/,\s*,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '').trim();
      }

      // 4. Extract DOB and Anniversary
      let dateOfBirth = '';
      let anniversaryDate = '';

      const dobMatch = narration.match(/(?:dob|birth(?:day)?|d\.o\.b)[\s:=]+(\d{1,4}[-/\.]\d{1,2}[-/\.]\d{1,4})/i);
      if (dobMatch) {
        const raw = dobMatch[1].replace(/[/.]/g, '-');
        const parts = raw.split('-');
        if (parts.length === 3) {
          dateOfBirth = parts[0].length === 4
            ? `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
            : `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }

      const annivMatch = narration.match(/(?:anniv(?:ersary)?|marr(?:iage)?|wedding)[\s:=]+(\d{1,4}[-/\.]\d{1,2}[-/\.]\d{1,4})/i);
      if (annivMatch) {
        const raw = annivMatch[1].replace(/[/.]/g, '-');
        const parts = raw.split('-');
        if (parts.length === 3) {
          anniversaryDate = parts[0].length === 4
            ? `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
            : `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }

      // Amount extraction
      const totalAmountRaw = extractXmlTag(block, 'AMOUNT') || extractXmlTag(block, 'NETAMOUNT') || '0';
      const totalAmount = Math.abs(parseFloat(totalAmountRaw.replace(/[^\d.-]/g, '')) || 0);

      // Tax (GST) extraction from ledger entries & Net Total calculation
      let actualGst = 0;
      let hasTaxLedger = false;
      let netTotalFromParty = 0;
      const allLedgers = block.split(/<(?:ALL)?LEDGERENTRIES\.LIST>/i).slice(1);
      for (const lb of allLedgers) {
        const lName = extractXmlTag(lb, 'LEDGERNAME') || '';
        const lAmt = Math.abs(parseFloat((extractXmlTag(lb, 'AMOUNT') || '0').replace(/[^\d.-]/g, '')) || 0);
        const isDeemedPos = extractXmlTag(lb, 'ISDEEMEDPOSITIVE');
        const isParty = extractXmlTag(lb, 'ISPARTYLEDGER');

        if (/cgst|sgst|igst|\bgst\b|output\s*gst|tax/i.test(lName)) {
          actualGst += lAmt;
          hasTaxLedger = true;
        } else if (isDeemedPos === 'Yes' || /yes/i.test(isParty)) {
          if (lAmt > netTotalFromParty) netTotalFromParty = lAmt;
        }
      }
      actualGst = Math.round(actualGst * 100) / 100;

      const udfReceiptRaw = extractXmlTag(block, 'UDF:VCHRECEIPTINFO') || extractXmlTag(block, 'VCHRECEIPTINFO');
      const udfAmount = Math.abs(parseFloat(udfReceiptRaw.replace(/[^\d.-]/g, '')) || 0);
      const udfMode = extractXmlTag(block, 'UDF:VCHRECEIPTDR') || extractXmlTag(block, 'VCHRECEIPTDR');

      let finalNetTotal = totalAmount;
      if (udfAmount > 0) finalNetTotal = udfAmount;
      else if (netTotalFromParty > 0 && netTotalFromParty >= totalAmount) finalNetTotal = netTotalFromParty;
      else if (hasTaxLedger && actualGst > 0 && totalAmount > 0) finalNetTotal = totalAmount + actualGst;

      let taxableAmount = totalAmount;
      let gstAmount = 0;
      if (hasTaxLedger && actualGst > 0) {
        gstAmount = actualGst;
        if (finalNetTotal > actualGst) {
          taxableAmount = Math.round((finalNetTotal - actualGst) * 100) / 100;
        }
      } else {
        gstAmount = 0;
        taxableAmount = totalAmount;
      }

      // Inventory items extraction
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

      const resolvedNet = (finalNetTotal && finalNetTotal > 0) ? finalNetTotal : totalAmount;
      if (!resolvedNet || resolvedNet <= 0) continue;

      vouchers.push({
        companyName: companyName || '',
        voucherType: vchType,
        invoiceNo: voucherNumber,
        voucherNumber,
        date,
        customerName: partyName,
        customerMobile: partyMobile,
        customerAddress: partyAddress || 'Solapur',
        dateOfBirth: dateOfBirth,
        anniversaryDate: anniversaryDate,
        narration: narration,
        amount: resolvedNet,
        netTotal: resolvedNet,
        subtotal: taxableAmount || resolvedNet,
        taxableAmount: taxableAmount || resolvedNet,
        gstAmount: gstAmount || 0,
        paymentMode: (udfMode ? udfMode.replace(/<[^>]+>/g, '').trim() : '') || partyLedgerName || 'Cash',
        items: items.length > 0 ? items : [{
          name: 'Jewellery Purchase',
          category: 'Gold',
          netWeight: 0,
          rate: 0,
          itemTotal: resolvedNet
        }]
      });
    } catch (e) {
      console.error('Error parsing voucher block:', e);
    }
  }

  return vouchers;
}

function extractXmlTag(text, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

/**
 * Poll Tally Prime for new vouchers
 */
let isCheckingTally = false;
let tallyConnected = false;

async function checkTallyForNewVouchers() {
  if (isCheckingTally) return;
  isCheckingTally = true;

  try {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}${mm}${dd}`;

    const xmlQuery = getTallyExportXML(dateStr, dateStr);
    const responseXml = await queryTallyPrimeXML(xmlQuery);

    tallyConnected = true;
    const vouchers = parseTallyVouchers(responseXml);

    let newCount = 0;
    for (const v of vouchers) {
      if (!syncedVouchersCache.has(v.voucherNumber)) {
        syncedVouchersCache.add(v.voucherNumber);
        newCount++;
        console.log(`[TALLY SYNC] 🔔 Detected new bill from Tally Prime: ${v.voucherNumber} (₹${v.netTotal}) for ${v.customerName}`);
        broadcastToCRM({ type: 'NEW_VOUCHER', voucher: v });
      }
    }

    if (newCount > 0) {
      persistCache();
    }
  } catch (err) {
    tallyConnected = false;
  } finally {
    isCheckingTally = false;
  }
}

// Start polling loop
setInterval(checkTallyForNewVouchers, POLL_INTERVAL_MS);

/**
 * Embedded HTTP Server for browser CRM communication
 */
const server = http.createServer((req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  const url = req.url;

  // 1. Health Status endpoint
  if (url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      agentStatus: 'RUNNING',
      tallyConnected: tallyConnected,
      tallyHost: TALLY_HOST,
      tallyPort: TALLY_PORT,
      syncedCount: syncedVouchersCache.size,
      connectedClients: sseClients.size,
      lastSync: new Date().toISOString()
    }));
  }

  // 2. Server-Sent Events (SSE) Stream for real-time push to CRM
  if (url === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });

    res.write(`data: ${JSON.stringify({ type: 'STATUS', agentOnline: true, tallyOnline: tallyConnected })}\n\n`);
    sseClients.add(res);

    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // 3. Trigger immediate sync
  if (url === '/sync-now' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        await checkTallyForNewVouchers();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          tallyConnected: tallyConnected,
          syncedCount: syncedVouchersCache.size
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // 4. Webhook endpoint for simulator or TDL push hook
  if (url === '/webhook' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const voucher = JSON.parse(body);
        if (!voucher.voucherNumber) {
          voucher.voucherNumber = `TALLY-${Date.now().toString().slice(-6)}`;
        }
        syncedVouchersCache.add(voucher.voucherNumber);
        persistCache();

        console.log(`[TALLY WEBHOOK] ⚡ Received bill ${voucher.voucherNumber}: ₹${voucher.netTotal || voucher.amount} for ${voucher.customerName}`);
        broadcastToCRM({ type: 'NEW_VOUCHER', voucher: voucher });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, voucherNumber: voucher.voucherNumber }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  // Default 404
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Karajgikar Jewellers Tally Sync Agent - 404');
});

server.listen(AGENT_PORT, () => {
  console.log('===============================================================');
  console.log(' ✨ KARAJGIKAR JEWELLERS CRM - TALLY PRIME BACKGROUND SYNC AGENT');
  console.log(` 🚀 Sync Agent Listening on: http://localhost:${AGENT_PORT}`);
  console.log(` 🔗 Monitoring Tally Prime at: http://${TALLY_HOST}:${TALLY_PORT}`);
  console.log(' 📡 Waiting for Tally Sales Invoices (Ctrl+A / Ctrl+P)...');
  console.log('===============================================================');
});
