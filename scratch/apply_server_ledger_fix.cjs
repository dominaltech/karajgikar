const fs = require('fs');

const serverFile = 'c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/server.js';
let content = fs.readFileSync(serverFile, 'utf8');

// 1. Add findCachedLedger and hydrateVouchersFromLedgers functions
const ledgerDefTarget = `const ledgerMasterCache = new Map();`;

const ledgerDefRepl = `const ledgerMasterCache = new Map();

function findCachedLedger(name) {
  if (!name) return null;
  const clean = String(name).trim().toLowerCase();
  for (const [key, val] of ledgerMasterCache.entries()) {
    if (String(key).trim().toLowerCase() === clean) return val;
  }
  return null;
}

function hydrateVouchersFromLedgers() {
  if (ledgerMasterCache.size === 0 || !lastKnownVouchers || lastKnownVouchers.length === 0) return;
  let updated = false;
  for (const v of lastKnownVouchers) {
    const l = findCachedLedger(v.partyLedger) || findCachedLedger(v.customerName) || findCachedLedger(v.ledgerName);
    if (l) {
      if ((!v.customerMobile || v.customerMobile.length < 10) && l.mobile && l.mobile.length === 10) {
        v.customerMobile = l.mobile;
        updated = true;
      }
      if (!v.dateOfBirth && l.dateOfBirth) {
        v.dateOfBirth = l.dateOfBirth;
        updated = true;
      }
      if (!v.anniversaryDate && l.anniversaryDate) {
        v.anniversaryDate = l.anniversaryDate;
        updated = true;
      }
    }
  }
  if (updated) {
    persistCache();
    console.log('[STORAGE] Hydrated ' + lastKnownVouchers.length + ' vouchers with latest ledger contacts and celebration dates.');
  }
}`;

if (content.includes(ledgerDefTarget)) {
  content = content.replace(ledgerDefTarget, ledgerDefRepl);
  console.log('Added findCachedLedger and hydrateVouchersFromLedgers');
} else {
  console.log('ledgerMasterCache declaration not found directly');
}

// 2. Update parseTallyVouchers fallback lookup
const lookupTarget = `      // Fallback: check cached ledger master for mobile
      const cachedLedger = ledgerMasterCache.get(partyLedgerName) || ledgerMasterCache.get(partyName);`;

const lookupRepl = `      // Fallback: check cached ledger master for mobile
      const cachedLedger = findCachedLedger(partyLedgerName) || findCachedLedger(partyName) || findCachedLedger(buyerName) || findCachedLedger(basicBuyerName);`;

if (content.includes(lookupTarget)) {
  content = content.replace(lookupTarget, lookupRepl);
  console.log('Updated parseTallyVouchers fallback lookup');
}

// 3. Ensure checkTallyForNewVouchers awaits fetchTallyLedgers if empty
const checkTarget = `    tallyConnected = true;
    activeTallyCompanyName = activeComp;`;

const checkRepl = `    tallyConnected = true;
    activeTallyCompanyName = activeComp;
    if (ledgerMasterCache.size === 0) {
      await fetchTallyLedgers().catch(() => {});
    }`;

if (content.includes(checkTarget)) {
  content = content.replace(checkTarget, checkRepl);
  console.log('Updated checkTallyForNewVouchers to await fetchTallyLedgers');
}

// 4. In fetchTallyLedgers, call hydrateVouchersFromLedgers at the end
const endLedgerTarget = `      ledgers.push(ledgerObj);
      ledgerMasterCache.set(name, ledgerObj);
    }
    return ledgers;`;

const endLedgerRepl = `      ledgers.push(ledgerObj);
      ledgerMasterCache.set(name, ledgerObj);
    }
    hydrateVouchersFromLedgers();
    return ledgers;`;

if (content.includes(endLedgerTarget)) {
  content = content.replace(endLedgerTarget, endLedgerRepl);
  console.log('Updated fetchTallyLedgers to call hydrateVouchersFromLedgers');
}

fs.writeFileSync(serverFile, content, 'utf8');
console.log('server.js updated successfully!');
