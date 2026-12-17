/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - TALLY PRIME SYNC SERVICE (tallySyncService.js)
   Parses Tally XML Vouchers, handles live automated background sync,
   and auto-creates customer profiles & purchase records in IndexedDB.
   ========================================================================== */

import { getRecord, putRecord, putManyRecords, deleteRecord, getAllRecords } from '../db/database.js';
import { saveCustomer, getAllCustomers, getCustomerById, isAccountingLedger, normalizeCustomerName, sanitizeCityName } from './customerService.js';
import { addPurchase, getAllPurchases } from './purchaseService.js';

export const DEFAULT_TALLY_CONFIG = {
  agentUrl: 'http://localhost:54321',
  tallyHost: '127.0.0.1',
  tallyPort: 9000,
  activeCompany: 'AUTO',
  syncFromDate: 'AUTO',
  autoSyncEnabled: true,
  syncIntervalSeconds: 4
};

function slugifyKey(str = '') {
  return String(str || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function buildVoucherPurchaseId(voucher) {
  if (voucher && voucher.uid) return String(voucher.uid);
  const comp = slugifyKey(voucher?.companyName || 'default') || 'default';
  const vtype = slugifyKey(voucher?.voucherType || 'sales') || 'sales';
  const num = String(voucher?.voucherNumber || voucher?.invoiceNo || '').trim();
  const dt = String(voucher?.date || '').replace(/\D/g, '').slice(0, 8) || 'nodate';
  return `TALLY__${comp}__${vtype}__${num}__${dt}`;
}

// Get stored Tally configuration
export async function getTallyConfig() {
  const rec = await getRecord('settings', 'tally_config');
  const merged = { ...DEFAULT_TALLY_CONFIG, ...(rec?.value || {}) };
  if (merged.tallyHost === 'localhost') merged.tallyHost = '127.0.0.1';
  return merged;
}

// Push saved Tally config to backend server, or hydrate browser config from backend on fresh browser boot
export async function syncTallyConfigToServer(cfg = null, options = {}) {
  const targets = [getBackendOrigin()];
  let effectiveCfg = cfg;
  const syncNowFlag = options && options.syncNow === false ? false : true;

  if (!effectiveCfg) {
    const rec = await getRecord('settings', 'tally_config');
    if (!rec || !rec.value) {
      // Fresh browser profile: pull authoritative server config from %APPDATA%/tally_config.json instead of overwriting it with defaults
      for (const base of [...targets, DEFAULT_TALLY_CONFIG.agentUrl]) {
        if (!base) continue;
        try {
          const res = await fetch(`${base}/api/tally/config`);
          if (res.ok) {
            const serverCfg = await res.json();
            if (serverCfg && serverCfg.success) {
              const hydrated = {
                ...DEFAULT_TALLY_CONFIG,
                agentUrl: base,
                tallyHost: serverCfg.tallyHost || DEFAULT_TALLY_CONFIG.tallyHost,
                tallyPort: serverCfg.tallyPort || DEFAULT_TALLY_CONFIG.tallyPort,
                activeCompany: serverCfg.activeCompany || DEFAULT_TALLY_CONFIG.activeCompany,
                syncFromDate: serverCfg.syncFromDate || DEFAULT_TALLY_CONFIG.syncFromDate
              };
              await putRecord('settings', { key: 'tally_config', value: hydrated });
              return serverCfg;
            }
          }
        } catch (e) { }
      }
      effectiveCfg = DEFAULT_TALLY_CONFIG;
    } else {
      effectiveCfg = { ...DEFAULT_TALLY_CONFIG, ...rec.value };
      if (effectiveCfg.tallyHost === 'localhost') effectiveCfg.tallyHost = '127.0.0.1';
    }
  }

  const bodyPayload = JSON.stringify({
    tallyPort: effectiveCfg.tallyPort,
    tallyHost: effectiveCfg.tallyHost || '127.0.0.1',
    activeCompany: effectiveCfg.activeCompany || 'AUTO',
    syncFromDate: effectiveCfg.syncFromDate || 'AUTO',
    syncNow: syncNowFlag
  });

  if (effectiveCfg.agentUrl && !targets.includes(effectiveCfg.agentUrl)) {
    targets.push(effectiveCfg.agentUrl);
  }

  for (const base of targets) {
    try {
      const res = await fetch(`${base}/api/tally/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) { }
  }
  return null;
}

// Save Tally configuration
export async function saveTallyConfig(cfg) {
  const payload = { ...DEFAULT_TALLY_CONFIG, ...cfg };
  await putRecord('settings', { key: 'tally_config', value: payload });
  const serverResult = await syncTallyConfigToServer(payload);
  return { ...payload, serverResult };
}

/**
 * Check health / connectivity of both the Local Sync Agent and Tally Prime
 * Dual-port resilient check: probes configured agentUrl (54321), with automatic fallback to app origin (5173).
 */
export async function checkTallyHealth(agentUrl = 'http://localhost:54321') {
  const originUrl = getBackendOrigin();
  const urls = [];
  if (originUrl) urls.push(originUrl);
  if (agentUrl && !urls.includes(agentUrl)) urls.push(agentUrl);
  if (!urls.includes('http://localhost:54321')) urls.push('http://localhost:54321');

  const probe = async (url) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${url}/status`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      return {
        agentOnline: true,
        tallyOnline: !!data.tallyConnected,
        activeCompany: data.activeCompany || '',
        configuredCompany: data.configuredCompany || 'AUTO',
        openCompanies: Array.isArray(data.openCompanies) ? data.openCompanies : [],
        syncFromDate: data.syncFromDate || 'AUTO',
        tallyHost: data.tallyHost || '127.0.0.1',
        tallyPort: data.tallyPort || 9000,
        tallyLatencyMs: data.tallyLatencyMs ?? null,
        ledgerCount: data.ledgerCount || 0,
        serverVersion: data.serverVersion || '',
        lastError: data.lastError || '',
        lastErrorCode: data.lastErrorCode || '',
        lastErrorHint: data.lastErrorHint || '',
        pendingSmsCount: data.pendingSmsCount || 0,
        logCount: data.logCount || 0,
        errorLogCount: data.errorLogCount || 0,
        warnLogCount: data.warnLogCount || 0,
        lastSync: data.lastSync || null,
        syncedCount: data.syncedCount || 0,
        details: data
      };
    }
    return null;
  };

  for (const url of urls) {
    try {
      const r = await probe(url);
      if (r) return r;
    } catch (e) { }
  }

  return { agentOnline: false, tallyOnline: false, openCompanies: [], error: 'Agent offline' };
}

/**
 * Process a single normalized voucher from Tally Prime into the CRM database
 */
// Sequential ingestion queue to eliminate async race conditions
let ingestionPromise = Promise.resolve();

export function ingestTallyVoucher(voucher) {
  ingestionPromise = ingestionPromise.then(() => _ingestTallyVoucherInternal(voucher)).catch(err => {
    console.error('Ingestion queue error:', err);
    return { status: 'ERROR', error: err.message };
  });
  return ingestionPromise;
}

async function _ingestTallyVoucherInternal(voucher) {
  if (!voucher || !voucher.voucherNumber) {
    return { status: 'SKIPPED', reason: 'Invalid voucher data from Tally' };
  }

  // Validate amount, cancellation status, and accounting ledger BEFORE mutating customers
  // (Prevents creating ghost customers when bill saving is skipped or fails)
  if (voucher.isDeleted || voucher.isCancelled || voucher.isOptional) {
    return { status: 'SKIPPED', reason: 'Voucher deleted/cancelled in Tally' };
  }

  const totalAmount = Number(voucher.netTotal || voucher.amount || 0);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return { status: 'SKIPPED', reason: 'Voucher amount must be greater than zero' };
  }

  if (isAccountingLedger(voucher.customerName)) {
    return { status: 'SKIPPED', reason: `Skipping accounting ledger: ${voucher.customerName}` };
  }

  const scopedPurchaseId = buildVoucherPurchaseId(voucher);
  const rawVoucherNum = String(voucher.voucherNumber).trim();
  const rawMobile = (voucher.customerMobile || '').replace(/\D/g, '').slice(-10);
  const cleanName = (voucher.customerName || '').trim().toLowerCase();
  const normVName = normalizeCustomerName(cleanName);
  const voucherCompSlug = slugifyKey(voucher.companyName || '');

  // 1. Check if this exact Tally bill is already recorded
  const allPurchases = await getAllPurchases();
  const existingPurchase = allPurchases.find(p => {
    if (String(p.id) === scopedPurchaseId || (p.voucherUid && String(p.voucherUid) === scopedPurchaseId)) {
      return true;
    }
    // Safe legacy unscoped match ONLY when record was stored before scoping AND belongs to same company + same customer/date
    const isLegacyId = !String(p.id || '').startsWith('TALLY__');
    const sameNumber = String(p.id) === rawVoucherNum ||
      String(p.invoiceNo || '') === rawVoucherNum ||
      (p.tallyVoucherId && String(p.tallyVoucherId) === rawVoucherNum);
    if (isLegacyId && sameNumber) {
      const pCompSlug = slugifyKey(p.companyName || '');
      if (voucherCompSlug && pCompSlug && pCompSlug !== voucherCompSlug) return false;
      const pNormName = normalizeCustomerName(p.customerName || '');
      const isLegacyGeneric = pNormName === 'walkin' || pNormName === 'mypersonal' || pNormName === 'cash';
      if (normVName && pNormName && normVName !== pNormName && !isLegacyGeneric && normVName !== 'walkin') {
        return false;
      }
      if (voucher.date && p.purchaseDate && voucher.date !== p.purchaseDate) return false;
      return true;
    }
    return false;
  });

  // If purchase already exists, only enrich its linked customer/purchase (NEVER create an extra orphan customer)
  if (existingPurchase) {
    let existingCust = null;
    if (existingPurchase.customerId) {
      const candidate = await getCustomerById(existingPurchase.customerId);
      if (candidate) {
        const cNorm = normalizeCustomerName(candidate.name || '');
        if (!normVName || !cNorm || cNorm === normVName || cNorm.startsWith('walkin') || normVName.startsWith('walkin')) {
          existingCust = candidate;
        }
      }
    }
    if (!existingCust && cleanName && cleanName !== 'cash' && !cleanName.startsWith('walk-in')) {
      const allCusts = await getAllCustomers();
      existingCust = allCusts.find(c => {
        const cClean = (c.name || '').trim().toLowerCase();
        return cClean === cleanName || (normVName && normalizeCustomerName(c.name) === normVName);
      });
    }

    if (existingCust) {
      let custUpdated = false;
      if (existingCust.name && existingCust.name.startsWith('Walk-in Customer') && voucher.customerName && !voucher.customerName.toLowerCase().startsWith('walk-in') && voucher.customerName.toLowerCase() !== 'cash') {
        existingCust.name = voucher.customerName.trim();
        custUpdated = true;
      }
      if (voucher.dateOfBirth && existingCust.dateOfBirth !== voucher.dateOfBirth) {
        existingCust.dateOfBirth = voucher.dateOfBirth;
        custUpdated = true;
      }
      if (voucher.anniversaryDate && existingCust.anniversaryDate !== voucher.anniversaryDate) {
        existingCust.anniversaryDate = voucher.anniversaryDate;
        custUpdated = true;
      }
      if (rawMobile && rawMobile.length === 10 && !existingCust.mobile) {
        existingCust.mobile = rawMobile;
        custUpdated = true;
      }
      if (voucher.customerAddress && (!existingCust.address || existingCust.address.length < 3)) {
        existingCust.address = voucher.customerAddress;
        custUpdated = true;
      }
      if (custUpdated) {
        await saveCustomer(existingCust);
      }

      let purchaseUpdated = false;
      if (custUpdated) {
        existingPurchase.customerName = existingCust.name;
        existingPurchase.customerMobile = existingCust.mobile || rawMobile || existingPurchase.customerMobile;
        existingPurchase.dateOfBirth = existingCust.dateOfBirth || existingPurchase.dateOfBirth;
        existingPurchase.anniversaryDate = existingCust.anniversaryDate || existingPurchase.anniversaryDate;
        purchaseUpdated = true;
      }
      if (!existingPurchase.customerId || existingPurchase.customerId !== existingCust.id) {
        existingPurchase.customerId = existingCust.id;
        purchaseUpdated = true;
      }
      if (!existingPurchase.invoiceNo) {
        existingPurchase.invoiceNo = rawVoucherNum;
        purchaseUpdated = true;
      }
      if (!existingPurchase.voucherUid) {
        existingPurchase.voucherUid = scopedPurchaseId;
        purchaseUpdated = true;
      }
      if (!existingPurchase.companyName && voucher.companyName) {
        existingPurchase.companyName = voucher.companyName;
        purchaseUpdated = true;
      }
      const nextAmt = Number(voucher.netTotal || voucher.amount || 0);
      if (voucher.alterId && String(existingPurchase.alterId || '') !== String(voucher.alterId)) {
        existingPurchase.alterId = String(voucher.alterId);
        if (nextAmt > 0 && Number(existingPurchase.amount || 0) !== nextAmt) {
          existingPurchase.amount = nextAmt;
          existingPurchase.netTotal = nextAmt;
          if (Array.isArray(voucher.items) && voucher.items.length > 0) existingPurchase.items = voucher.items;
        }
        existingPurchase.syncedAt = voucher.syncedAt || new Date().toISOString();
        purchaseUpdated = true;
      } else if (!existingPurchase.syncedAt && voucher.syncedAt) {
        existingPurchase.syncedAt = voucher.syncedAt;
        purchaseUpdated = true;
      }
      if (purchaseUpdated) {
        await addPurchase(existingPurchase);
      }
      return { status: (custUpdated || purchaseUpdated) ? 'UPDATED' : 'DUPLICATE', purchase: existingPurchase, customer: existingCust };
    }

    // Existing purchase matched cleanly but referenced customer wasn't present
    return { status: 'DUPLICATE', purchase: existingPurchase, customer: null };
  }

  // 2. Prepare purchase payload before touching customer store
  const primaryItemName = voucher.items && voucher.items.length > 0
    ? voucher.items.map(i => i.name).join(', ')
    : (voucher.productName || 'Tally Jewellery Bill');
  const metalCategory = voucher.metalCategory || (voucher.items && voucher.items[0]?.category) || 'Gold';
  const purchaseDate = voucher.date || new Date().toISOString().slice(0, 10);

  // 3. Resolve Customer (Prioritize Name match first, then non-conflicting Mobile)
  const customers = await getAllCustomers();
  let customer = null;

  if (cleanName && cleanName !== 'cash' && cleanName !== 'walk-in' && !cleanName.startsWith('walk-in customer') && cleanName !== 'sundry debtor') {
    customer = customers.find(c => {
      const cClean = (c.name || '').trim().toLowerCase();
      if (cClean === cleanName) return true;
      if (normVName && normalizeCustomerName(c.name) === normVName) return true;
      return false;
    });
  }

  if (!customer && rawMobile && rawMobile.length === 10) {
    customer = customers.find(c => {
      const cMobile = (c.mobile || '').replace(/\D/g, '').slice(-10);
      if (cMobile !== rawMobile) return false;
      const cName = (c.name || '').trim().toLowerCase();
      if (cleanName && cName && cName !== cleanName && !cName.startsWith('walk-in')) {
        return false;
      }
      return true;
    });
  }

  let createdNewCustomer = false;
  if (!customer) {
    const displayName = voucher.customerName && voucher.customerName.toLowerCase() !== 'cash'
      ? voucher.customerName.trim()
      : `Walk-in Customer (${rawVoucherNum})`;

    customer = await saveCustomer({
      name: displayName,
      mobile: rawMobile || '',
      address: voucher.customerAddress || '',
      city: sanitizeCityName(voucher.customerCity, voucher.customerAddress),
      village: voucher.customerVillage || '',
      dateOfBirth: voucher.dateOfBirth || '',
      anniversaryDate: voucher.anniversaryDate || '',
      category: 'New',
      notes: `Auto-registered via Tally Prime Bill #${rawVoucherNum}`,
      tags: ['Tally Sync', metalCategory]
    });
    createdNewCustomer = true;
  } else {
    let shouldUpdate = false;
    const updatedCust = { ...customer };

    if (customer.name && customer.name.startsWith('Walk-in Customer') && voucher.customerName && !voucher.customerName.toLowerCase().startsWith('walk-in') && voucher.customerName.toLowerCase() !== 'cash') {
      updatedCust.name = voucher.customerName.trim();
      shouldUpdate = true;
    }
    if (!customer.mobile && rawMobile) {
      updatedCust.mobile = rawMobile;
      shouldUpdate = true;
    }
    if (voucher.dateOfBirth && customer.dateOfBirth !== voucher.dateOfBirth) {
      updatedCust.dateOfBirth = voucher.dateOfBirth;
      shouldUpdate = true;
    }
    if (voucher.anniversaryDate && customer.anniversaryDate !== voucher.anniversaryDate) {
      updatedCust.anniversaryDate = voucher.anniversaryDate;
      shouldUpdate = true;
    }
    if ((!customer.address || customer.address.length < 3) && voucher.customerAddress) {
      updatedCust.address = voucher.customerAddress;
      shouldUpdate = true;
    }
    const safeCity = sanitizeCityName(voucher.customerCity, voucher.customerAddress);
    if (safeCity && (!customer.city || customer.city === 'Solapur' || /^\d+$/.test(String(customer.city).trim()))) {
      updatedCust.city = safeCity;
      shouldUpdate = true;
    }
    if (voucher.customerVillage && !customer.village) {
      updatedCust.village = voucher.customerVillage;
      shouldUpdate = true;
    }
    if (shouldUpdate) {
      customer = await saveCustomer(updatedCust);
    }
  }

  // 4. Atomically save Purchase Record (rollback new customer if purchase write throws)
  let purchaseRecord;
  try {
    purchaseRecord = await addPurchase({
      id: scopedPurchaseId,
      invoiceNo: rawVoucherNum,
      voucherUid: scopedPurchaseId,
      alterId: voucher.alterId ? String(voucher.alterId) : '',
      syncedAt: voucher.syncedAt || new Date().toISOString(),
      companyName: voucher.companyName || '',
      voucherType: voucher.voucherType || 'Sales',
      customerId: customer.id,
      customerName: customer.name,
      customerMobile: customer.mobile || rawMobile || '',
      dateOfBirth: voucher.dateOfBirth || customer.dateOfBirth || '',
      anniversaryDate: voucher.anniversaryDate || customer.anniversaryDate || '',
      customerAddress: voucher.customerAddress || customer.address || '',
      customerCity: voucher.customerCity || customer.city || 'Solapur',
      customerVillage: voucher.customerVillage || customer.village || '',
      productName: primaryItemName,
      category: metalCategory,
      amount: totalAmount,
      purchaseDate: purchaseDate,
      notes: `Synced from Tally Prime (Mode: ${voucher.paymentMode || 'CASH'}) ${voucher.narration || ''}`.trim(),
      items: voucher.items || [],
      subtotal: Number(voucher.subtotal !== undefined ? voucher.subtotal : totalAmount),
      taxableAmount: Number(voucher.taxableAmount !== undefined ? voucher.taxableAmount : totalAmount),
      gstAmount: Number(voucher.gstAmount !== undefined ? voucher.gstAmount : 0),
      netTotal: totalAmount,
      paymentMode: voucher.paymentMode || 'CASH',
      tallyVoucherId: rawVoucherNum
    });
  } catch (err) {
    if (createdNewCustomer && customer && customer.id) {
      await deleteRecord('customers', customer.id).catch(() => { });
    }
    throw err;
  }

  const todayIso = new Date().toLocaleDateString('en-CA');
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yestIso = yestDate.toLocaleDateString('en-CA');
  const isRecentBill = !voucher.date || voucher.date === todayIso || voucher.date === yestIso;

  // Note: New live Tally bills trigger SMS on server.js; frontend fallback only rescues missing-phone CRM matches if bill is recent & server didn't attempt/lock
  const effectiveMob = String(customer.mobile || rawMobile || '').replace(/\D/g, '').slice(-10);
  const billSmsKey = scopedPurchaseId || rawVoucherNum;
  if (effectiveMob.length === 10 && billSmsKey && isRecentBill && !voucher.historicalBaseline && !voucher.smsAlreadySent) {
    import('./campaignService.js').then(({ sendThankYouSMS, hasBillSMSSent, markBillSMSSent }) => {
      Promise.all([hasBillSMSSent(billSmsKey), hasBillSMSSent(rawVoucherNum)]).then(([sentUid, sentRaw]) => {
        if (!sentUid && !sentRaw) {
          console.log(`[FRONTEND AUTO-SMS] 🚀 Dispatching Thank You SMS for bill #${rawVoucherNum} to ${effectiveMob}`);
          sendThankYouSMS(effectiveMob, customer.name, billSmsKey, { autoSms: true }).then(res => {
            if (res && res.return && rawVoucherNum && rawVoucherNum !== billSmsKey) {
              markBillSMSSent(rawVoucherNum).catch(() => { });
            }
          });
        }
      }).catch(() => { });
    }).catch(() => { });
  }

  return { status: 'SUCCESS', customer, purchase: purchaseRecord };
}

/**
 * High-speed O(V + C + P) batch ingestion for initial load & manual Sync Now (zero per-voucher IndexedDB roundtrips)
 */
export async function ingestTallyVouchersBatch(vouchers, { isColdStart = false } = {}) {
  if (!Array.isArray(vouchers) || vouchers.length === 0) return [];

  const [existingPurchases, existingCustomers, counterRec] = await Promise.all([
    getAllRecords('purchases'),
    getAllRecords('customers'),
    getRecord('settings', 'customer_counter')
  ]);

  const initialPurchaseCount = (existingPurchases || []).length;
  let maxCustNum = counterRec && Number.isFinite(Number(counterRec.value)) ? Number(counterRec.value) : 100;
  (existingCustomers || []).forEach(c => {
    const m = String(c.id || '').match(/(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxCustNum) maxCustNum = n;
    }
  });
  const startingCounter = maxCustNum;

  const purchaseById = new Map();
  const purchaseByUid = new Map();
  const legacyByNum = new Map();
  (existingPurchases || []).forEach(p => {
    if (!p || !p.id) return;
    purchaseById.set(String(p.id), p);
    if (p.voucherUid) purchaseByUid.set(String(p.voucherUid), p);
    if (!String(p.id).startsWith('TALLY__')) {
      const nums = new Set([String(p.id), String(p.invoiceNo || ''), String(p.tallyVoucherId || '')].filter(Boolean));
      nums.forEach(num => {
        if (!legacyByNum.has(num)) legacyByNum.set(num, []);
        legacyByNum.get(num).push(p);
      });
    }
  });

  const custById = new Map();
  const custByCleanName = new Map();
  const custByNormName = new Map();
  const custByMobile = new Map();
  (existingCustomers || []).forEach(c => {
    if (!c || !c.id) return;
    custById.set(String(c.id), c);
    const clean = String(c.name || '').trim().toLowerCase();
    const norm = normalizeCustomerName(c.name);
    const mob = String(c.mobile || '').replace(/\D/g, '').slice(-10);
    if (clean && !clean.startsWith('walk-in')) custByCleanName.set(clean, c);
    if (norm && norm !== 'walkin') custByNormName.set(norm, c);
    if (mob.length === 10 && !custByMobile.has(mob)) custByMobile.set(mob, c);
  });

  const dirtyCustomers = new Map();
  const dirtyPurchases = new Map();
  const results = [];
  const pendingSmsDispatches = [];
  const now = new Date().toISOString();

  for (const voucher of vouchers) {
    if (!voucher || !voucher.voucherNumber || voucher.isDeleted || voucher.isCancelled || voucher.isOptional) {
      results.push({ status: 'SKIPPED', reason: 'Invalid or deleted voucher' });
      continue;
    }
    const totalAmount = Number(voucher.netTotal || voucher.amount || 0);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      results.push({ status: 'SKIPPED', reason: 'Zero amount' });
      continue;
    }
    if (isAccountingLedger(voucher.customerName)) {
      results.push({ status: 'SKIPPED', reason: 'Accounting ledger' });
      continue;
    }

    const scopedPurchaseId = buildVoucherPurchaseId(voucher);
    const rawVoucherNum = String(voucher.voucherNumber).trim();
    const rawMobile = (voucher.customerMobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = (voucher.customerName || '').trim().toLowerCase();
    const normVName = normalizeCustomerName(cleanName);
    const voucherCompSlug = slugifyKey(voucher.companyName || '');
    const safeCity = sanitizeCityName(voucher.customerCity, voucher.customerAddress);

    let existingPurchase = purchaseById.get(scopedPurchaseId) || purchaseByUid.get(scopedPurchaseId) || null;
    if (!existingPurchase && legacyByNum.has(rawVoucherNum)) {
      existingPurchase = legacyByNum.get(rawVoucherNum).find(p => {
        const pCompSlug = slugifyKey(p.companyName || '');
        if (voucherCompSlug && pCompSlug && pCompSlug !== voucherCompSlug) return false;
        const pNormName = normalizeCustomerName(p.customerName || '');
        const isLegacyGeneric = pNormName === 'walkin' || pNormName === 'mypersonal' || pNormName === 'cash';
        if (normVName && pNormName && normVName !== pNormName && !isLegacyGeneric && normVName !== 'walkin') return false;
        if (voucher.date && p.purchaseDate && voucher.date !== p.purchaseDate) return false;
        return true;
      }) || null;
    }

    if (existingPurchase) {
      let existingCust = null;
      if (existingPurchase.customerId && custById.has(String(existingPurchase.customerId))) {
        const candidate = custById.get(String(existingPurchase.customerId));
        const cNorm = normalizeCustomerName(candidate.name || '');
        if (!normVName || !cNorm || cNorm === normVName || cNorm.startsWith('walkin') || normVName.startsWith('walkin') || cNorm === 'mypersonal') {
          existingCust = candidate;
        }
      }
      if (!existingCust && cleanName && cleanName !== 'cash' && !cleanName.startsWith('walk-in')) {
        existingCust = custByCleanName.get(cleanName) || (normVName ? custByNormName.get(normVName) : null) || null;
      }

      if (existingCust) {
        let custChanged = false;
        if (existingCust.name && existingCust.name.startsWith('Walk-in Customer') && voucher.customerName && !voucher.customerName.toLowerCase().startsWith('walk-in') && voucher.customerName.toLowerCase() !== 'cash') {
          existingCust.name = voucher.customerName.trim();
          custChanged = true;
        }
        if (voucher.dateOfBirth && existingCust.dateOfBirth !== voucher.dateOfBirth) {
          existingCust.dateOfBirth = voucher.dateOfBirth;
          custChanged = true;
        }
        if (voucher.anniversaryDate && existingCust.anniversaryDate !== voucher.anniversaryDate) {
          existingCust.anniversaryDate = voucher.anniversaryDate;
          custChanged = true;
        }
        if (rawMobile && rawMobile.length === 10 && !existingCust.mobile) {
          existingCust.mobile = rawMobile;
          custChanged = true;
        }
        if (voucher.customerAddress && (!existingCust.address || existingCust.address.length < 3)) {
          existingCust.address = voucher.customerAddress;
          custChanged = true;
        }
        if (safeCity && existingCust.city !== safeCity && (!existingCust.city || existingCust.city === 'Solapur' || /^\d+$/.test(String(existingCust.city).trim()))) {
          existingCust.city = safeCity;
          custChanged = true;
        }
        if (custChanged) {
          existingCust.updatedAt = now;
          dirtyCustomers.set(String(existingCust.id), existingCust);
        }

        let purchChanged = false;
        if (custChanged) {
          existingPurchase.customerName = existingCust.name;
          existingPurchase.customerMobile = existingCust.mobile || rawMobile || existingPurchase.customerMobile;
          existingPurchase.dateOfBirth = existingCust.dateOfBirth || existingPurchase.dateOfBirth;
          existingPurchase.anniversaryDate = existingCust.anniversaryDate || existingPurchase.anniversaryDate;
          existingPurchase.customerCity = existingCust.city || safeCity;
          purchChanged = true;
        }
        if (!existingPurchase.customerId || existingPurchase.customerId !== existingCust.id) {
          existingPurchase.customerId = existingCust.id;
          purchChanged = true;
        }
        if (!existingPurchase.invoiceNo) {
          existingPurchase.invoiceNo = rawVoucherNum;
          purchChanged = true;
        }
        if (!existingPurchase.voucherUid) {
          existingPurchase.voucherUid = scopedPurchaseId;
          purchChanged = true;
        }
        if (!existingPurchase.companyName && voucher.companyName) {
          existingPurchase.companyName = voucher.companyName;
          purchChanged = true;
        }
        const nextAmt = Number(voucher.netTotal || voucher.amount || 0);
        if (voucher.alterId && String(existingPurchase.alterId || '') !== String(voucher.alterId)) {
          existingPurchase.alterId = String(voucher.alterId);
          if (nextAmt > 0 && Number(existingPurchase.amount || 0) !== nextAmt) {
            existingPurchase.amount = nextAmt;
            existingPurchase.netTotal = nextAmt;
            if (Array.isArray(voucher.items) && voucher.items.length > 0) existingPurchase.items = voucher.items;
          }
          existingPurchase.syncedAt = voucher.syncedAt || now;
          purchChanged = true;
        } else if (!existingPurchase.syncedAt && voucher.syncedAt) {
          existingPurchase.syncedAt = voucher.syncedAt;
          purchChanged = true;
        }
        if (purchChanged) {
          existingPurchase.updatedAt = now;
          dirtyPurchases.set(String(existingPurchase.id), existingPurchase);
        }
        results.push({ status: (custChanged || purchChanged) ? 'UPDATED' : 'DUPLICATE', purchase: existingPurchase, customer: existingCust });
      } else {
        results.push({ status: 'DUPLICATE', purchase: existingPurchase, customer: null });
      }
      continue;
    }

    // Resolve or create customer in memory
    let customer = null;
    if (cleanName && cleanName !== 'cash' && cleanName !== 'walk-in' && !cleanName.startsWith('walk-in customer') && cleanName !== 'sundry debtor') {
      customer = custByCleanName.get(cleanName) || (normVName ? custByNormName.get(normVName) : null) || null;
    }
    if (!customer && rawMobile && rawMobile.length === 10) {
      const candidate = custByMobile.get(rawMobile);
      if (candidate) {
        const cName = (candidate.name || '').trim().toLowerCase();
        if (!cleanName || cName === cleanName || cName.startsWith('walk-in')) {
          customer = candidate;
        }
      }
    }

    if (!customer) {
      maxCustNum += 1;
      const newCustId = `CUST-${String(maxCustNum).padStart(5, '0')}`;
      const displayName = voucher.customerName && voucher.customerName.toLowerCase() !== 'cash'
        ? voucher.customerName.trim()
        : `Walk-in Customer (${rawVoucherNum})`;
      const metalCategory = voucher.metalCategory || (voucher.items && voucher.items[0]?.category) || 'Gold';
      customer = {
        id: newCustId,
        name: displayName,
        mobile: rawMobile || '',
        address: voucher.customerAddress || '',
        city: safeCity,
        village: voucher.customerVillage || '',
        dateOfBirth: voucher.dateOfBirth || '',
        anniversaryDate: voucher.anniversaryDate || '',
        category: 'New',
        notes: `Auto-registered via Tally Prime Bill #${rawVoucherNum}`,
        tags: ['Tally Sync', metalCategory],
        createdAt: now,
        updatedAt: now
      };
      custById.set(newCustId, customer);
      if (displayName && !displayName.toLowerCase().startsWith('walk-in')) {
        custByCleanName.set(displayName.toLowerCase(), customer);
        const dn = normalizeCustomerName(displayName);
        if (dn) custByNormName.set(dn, customer);
      }
      if (rawMobile && rawMobile.length === 10 && !custByMobile.has(rawMobile)) custByMobile.set(rawMobile, customer);
      dirtyCustomers.set(newCustId, customer);
    } else {
      let shouldUpdate = false;
      if (customer.name && customer.name.startsWith('Walk-in Customer') && voucher.customerName && !voucher.customerName.toLowerCase().startsWith('walk-in') && voucher.customerName.toLowerCase() !== 'cash') {
        customer.name = voucher.customerName.trim();
        shouldUpdate = true;
      }
      if (!customer.mobile && rawMobile) { customer.mobile = rawMobile; shouldUpdate = true; }
      if (voucher.dateOfBirth && customer.dateOfBirth !== voucher.dateOfBirth) { customer.dateOfBirth = voucher.dateOfBirth; shouldUpdate = true; }
      if (voucher.anniversaryDate && customer.anniversaryDate !== voucher.anniversaryDate) { customer.anniversaryDate = voucher.anniversaryDate; shouldUpdate = true; }
      if ((!customer.address || customer.address.length < 3) && voucher.customerAddress) { customer.address = voucher.customerAddress; shouldUpdate = true; }
      if (safeCity && (!customer.city || customer.city === 'Solapur' || /^\d+$/.test(String(customer.city).trim()))) {
        customer.city = safeCity;
        shouldUpdate = true;
      }
      if (voucher.customerVillage && !customer.village) { customer.village = voucher.customerVillage; shouldUpdate = true; }
      if (shouldUpdate) {
        customer.updatedAt = now;
        dirtyCustomers.set(String(customer.id), customer);
      }
    }

    const primaryItemName = voucher.items && voucher.items.length > 0
      ? voucher.items.map(i => i.name).join(', ')
      : (voucher.productName || 'Tally Jewellery Bill');
    const metalCategory = voucher.metalCategory || (voucher.items && voucher.items[0]?.category) || 'Gold';
    const purchaseDate = voucher.date || now.slice(0, 10);

    const purchaseRecord = {
      id: scopedPurchaseId,
      invoiceNo: rawVoucherNum,
      voucherUid: scopedPurchaseId,
      alterId: voucher.alterId ? String(voucher.alterId) : '',
      syncedAt: voucher.syncedAt || now,
      companyName: voucher.companyName || '',
      voucherType: voucher.voucherType || 'Sales',
      customerId: customer.id,
      customerName: customer.name,
      customerMobile: customer.mobile || rawMobile || '',
      dateOfBirth: voucher.dateOfBirth || customer.dateOfBirth || '',
      anniversaryDate: voucher.anniversaryDate || customer.anniversaryDate || '',
      customerAddress: voucher.customerAddress || customer.address || '',
      customerCity: safeCity,
      customerVillage: voucher.customerVillage || customer.village || '',
      productName: primaryItemName,
      category: metalCategory,
      amount: totalAmount,
      purchaseDate: purchaseDate,
      productImageUrl: '',
      notes: `Synced from Tally Prime (Mode: ${voucher.paymentMode || 'CASH'}) ${voucher.narration || ''}`.trim(),
      items: voucher.items || [],
      subtotal: Number(voucher.subtotal !== undefined ? voucher.subtotal : totalAmount),
      taxableAmount: Number(voucher.taxableAmount !== undefined ? voucher.taxableAmount : totalAmount),
      gstAmount: (voucher.gstAmount !== undefined && voucher.gstAmount !== null) ? Number(voucher.gstAmount) : 0,
      netTotal: totalAmount,
      paymentMode: voucher.paymentMode || 'CASH',
      tallyVoucherId: rawVoucherNum,
      createdAt: now,
      updatedAt: now
    };

    purchaseById.set(scopedPurchaseId, purchaseRecord);
    purchaseByUid.set(scopedPurchaseId, purchaseRecord);
    dirtyPurchases.set(scopedPurchaseId, purchaseRecord);
    results.push({ status: 'SUCCESS', customer, purchase: purchaseRecord });

    const effectiveMob = String(customer.mobile || rawMobile || '').replace(/\D/g, '').slice(-10);
    const todayIso = new Date().toLocaleDateString('en-CA');
    const yestDate = new Date();
    yestDate.setDate(yestDate.getDate() - 1);
    const yestIso = yestDate.toLocaleDateString('en-CA');
    const isRecentVoucher = !voucher.date || voucher.date === todayIso || voucher.date === yestIso;
    const isBulkColdImport = (initialPurchaseCount === 0 && vouchers.length > 5) || isColdStart;
    if (effectiveMob.length === 10 && isRecentVoucher && !voucher.historicalBaseline && !voucher.smsAlreadySent && !isBulkColdImport) {
      pendingSmsDispatches.push({
        mobile: effectiveMob,
        customerName: customer.name,
        billSmsKey: scopedPurchaseId,
        rawVoucherNum
      });
    }
  }

  // Persist all customers first, then purchases in two single IndexedDB transactions
  if (dirtyCustomers.size > 0) {
    await putManyRecords('customers', Array.from(dirtyCustomers.values()));
  }
  if (dirtyPurchases.size > 0) {
    await putManyRecords('purchases', Array.from(dirtyPurchases.values()));
  }
  if (maxCustNum > startingCounter) {
    await putRecord('settings', { key: 'customer_counter', value: maxCustNum });
  }

  const savedNewCount = results.filter(r => r && r.status === 'SUCCESS').length;
  const updatedCount = results.filter(r => r && r.status === 'UPDATED').length;
  const skippedAccountingCount = results.filter(r => r && r.status === 'SKIPPED').length;
  if (savedNewCount > 0 || updatedCount > 0) {
    reportClientLog({
      level: savedNewCount > 0 ? 'SUCCESS' : 'INFO',
      category: 'CLIENT',
      code: 'CUSTOMER_BATCH_SYNCED',
      message: `Customer & Purchase Section Synced: +${savedNewCount} new, ${updatedCount} updated${skippedAccountingCount > 0 ? `, ${skippedAccountingCount} internal ledger(s) skipped` : ''}`,
      detail: `Saved customers=${dirtyCustomers.size}, purchases=${dirtyPurchases.size}, batchInput=${vouchers.length}`
    }).catch(() => { });
  }

  // Safe frontend Auto-SMS for genuine newly created live bills not already dispatched on server
  if (pendingSmsDispatches.length > 0 && pendingSmsDispatches.length <= 5) {
    import('./campaignService.js').then(async ({ sendThankYouSMS, hasBillSMSSent, markBillSMSSent }) => {
      for (const item of pendingSmsDispatches) {
        try {
          const [sentUid, sentRaw] = await Promise.all([
            hasBillSMSSent(item.billSmsKey),
            hasBillSMSSent(item.rawVoucherNum)
          ]);
          if (!sentUid && !sentRaw) {
            console.log(`[FRONTEND AUTO-SMS] 🚀 Dispatching Thank You SMS for bill #${item.rawVoucherNum} to ${item.mobile}`);
            const res = await sendThankYouSMS(item.mobile, item.customerName, item.billSmsKey, { autoSms: true });
            if (res && res.return && item.rawVoucherNum && item.rawVoucherNum !== item.billSmsKey) {
              await markBillSMSSent(item.rawVoucherNum).catch(() => { });
            }
          }
        } catch (e) { }
      }
    }).catch(() => { });
  }

  return results;
}

export function getBackendOrigin() {
  if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

/**
 * Trigger sync from Tally Prime via the local Sync Agent
 * Pass { incremental: true } for fast background reconciliation on large desktop DBs.
 */
export async function triggerTallySyncNow(options = {}) {
  try {
    const cfg = await getTallyConfig();
    const originUrl = getBackendOrigin();
    const targets = [];
    if (originUrl) targets.push(originUrl);
    if (cfg.agentUrl && !targets.includes(cfg.agentUrl)) targets.push(cfg.agentUrl);
    if (!targets.includes('http://localhost:54321')) targets.push('http://localhost:54321');

    const bodyStr = JSON.stringify({
      incremental: Boolean(options && options.incremental),
      fullSync: Boolean(options && options.fullSync)
    });

    let res = null;
    for (const url of targets) {
      try {
        const candidate = await fetch(`${url}/sync-now`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyStr
        });
        if (candidate && candidate.ok) {
          res = candidate;
          break;
        }
      } catch (e) { }
    }

    if (!res || !res.ok) {
      throw new Error('Could not connect to Tally Sync agent');
    }

    const fallbackUrl = originUrl || cfg.agentUrl || 'http://localhost:5173';
    const data = await res.json();
    let vouchers = data.vouchers || [];

    // Fallback: If 0 vouchers returned (e.g. Tally offline), load all cached vouchers from master disk store
    if (vouchers.length === 0) {
      try {
        const cacheRes = await fetch(`${fallbackUrl}/api/all-vouchers`);
        if (cacheRes.ok) {
          const cacheData = await cacheRes.json();
          if (cacheData.vouchers && cacheData.vouchers.length > 0) {
            vouchers = cacheData.vouchers;
          }
        }
      } catch (ce) { }
    }

    // Respect backend's active date window (supports 'ALL', custom dates, or Sep 1 2026 default)
    const activeFromDate = String(data.syncFromDate || cfg.syncFromDate || '').replace(/\D/g, '').slice(0, 8);
    if (activeFromDate && activeFromDate.length === 8) {
      vouchers = vouchers.filter(v => {
        const d = (v.date || '').replace(/\D/g, '');
        if (!d || d.length < 8) return true;
        return d.slice(0, 8) >= activeFromDate;
      });
    }

    const results = await ingestTallyVouchersBatch(vouchers);
    const newBillsCount = results.filter(r => r && (r.status === 'SUCCESS' || r.status === 'UPDATED')).length;
    return {
      success: true,
      tallyConnected: data.tallyConnected,
      activeCompany: data.activeCompany || '',
      openCompanies: Array.isArray(data.openCompanies) ? data.openCompanies : [],
      lastError: data.lastError || '',
      lastErrorCode: data.lastErrorCode || '',
      lastErrorHint: data.lastErrorHint || '',
      tallyLatencyMs: data.tallyLatencyMs ?? null,
      totalDetected: vouchers.length,
      newBillsCount,
      results
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Failed to connect to Tally Sync Agent'
    };
  }
}

export async function fetchSystemLogs() {
  const originUrl = getBackendOrigin();
  const res = await fetch(`${originUrl}/api/logs`);
  if (!res.ok) throw new Error('Failed to fetch logs');
  return await res.json();
}

export async function clearSystemLogs() {
  const originUrl = getBackendOrigin();
  const res = await fetch(`${originUrl}/api/logs/clear`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to clear logs');
  return await res.json();
}

export async function fetchSystemDiagnostics() {
  const originUrl = getBackendOrigin();
  const res = await fetch(`${originUrl}/api/diagnostics`);
  if (!res.ok) throw new Error('Failed to fetch diagnostics');
  return await res.json();
}

export async function scanAndDiscoverTally() {
  try {
    const originUrl = getBackendOrigin();
    const res = await fetch(`${originUrl}/api/tally/discover`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to scan Tally endpoints');
    const data = await res.json();
    if (data && data.discovered && data.tallyHost && data.tallyPort) {
      const existing = await getTallyConfig();
      await putRecord('settings', {
        key: 'tally_config',
        value: {
          ...existing,
          tallyHost: data.tallyHost,
          tallyPort: data.tallyPort
        }
      }).catch(() => { });
    }
    return data;
  } catch (e) {
    return { success: false, discovered: false, error: e.message };
  }
}

export async function reportClientLog(payload) {
  try {
    const originUrl = getBackendOrigin();
    await fetch(`${originUrl}/api/logs/client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
  } catch (e) { }
}

/**
 * Connect to Server-Sent Events (SSE) from the Local Sync Agent
 * for instant push notifications whenever a voucher is saved in Tally Prime.
 */
export function startTallyLiveStream(onNewVoucher, onStatusChange) {
  let eventSource = null;
  let isStopped = false;
  let reconnectTimer = null;

  async function connect() {
    if (isStopped) return;

    try {
      const cfg = await getTallyConfig();
      if (!cfg.autoSyncEnabled) {
        if (onStatusChange) onStatusChange({ agentOnline: false, tallyOnline: false, disabled: true });
        return;
      }

      const defaultOrigin = getBackendOrigin();
      const agentUrl = defaultOrigin || cfg.agentUrl || 'http://localhost:54321';
      eventSource = new EventSource(`${agentUrl}/events`);

      eventSource.onopen = () => {
        if (onStatusChange) onStatusChange({ agentOnline: true });
      };

      eventSource.onmessage = async (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'NEW_VOUCHER' && payload.voucher) {
            const outcome = await ingestTallyVoucher(payload.voucher);
            if (outcome && (outcome.status === 'SUCCESS' || outcome.status === 'UPDATED') && onNewVoucher) {
              onNewVoucher({ ...outcome, smsSent: payload.smsSent });
            }
          } else if (payload.type === 'COMPANY_SWITCHED') {
            if (onStatusChange) {
              onStatusChange({
                agentOnline: true,
                tallyOnline: true,
                activeCompany: payload.activeCompany || '',
                openCompanies: payload.openCompanies || [],
                companySwitched: true
              });
            }
            await triggerTallySyncNow().catch(() => { });
          } else if (payload.type === 'ALL_DATA_CLEARED') {
            const { resetAllData } = await import('./backupService.js');
            await resetAllData();
          } else if (payload.type === 'STATUS' && onStatusChange) {
            onStatusChange(payload);
          } else if (payload.type === 'LOG_EVENT' && payload.log && onStatusChange) {
            onStatusChange({ latestLog: payload.log });
          }
        } catch (e) {
          console.warn('Error processing Tally SSE message:', e);
        }
      };

      eventSource.onerror = () => {
        if (eventSource) eventSource.close();
        if (onStatusChange) onStatusChange({ agentOnline: false, tallyOnline: false });
        if (!isStopped) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    } catch (e) {
      if (!isStopped) {
        reconnectTimer = setTimeout(connect, 3000);
      }
    }
  }

  connect();

  return () => {
    isStopped = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (eventSource) eventSource.close();
  };
}
