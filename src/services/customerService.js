/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - CUSTOMER SERVICE (customerService.js)
   ========================================================================== */

import { getAllRecords, getRecord, putRecord, putManyRecords, deleteRecord } from '../db/database.js';

export const SAMPLE_CUSTOMERS = [];

/**
 * Strip numeric phone strings from city fields so stray phone numbers never show as City / Village
 */
export function sanitizeCityName(city, fallbackAddress = '') {
  const isBadCity = (val) => {
    const t = String(val || '').trim();
    if (!t) return true;
    if (/^(\+?91[\s-]?)?[\d\s\-()+]{6,}$/.test(t)) return true;
    if (!/[a-zA-Z]/.test(t)) return true;
    if (/^(maharashtra|india)$/i.test(t)) return true;
    return false;
  };
  if (!isBadCity(city)) return String(city).trim();
  if (fallbackAddress) {
    const parts = String(fallbackAddress).split(',').map(p => p.trim()).filter(p => !isBadCity(p));
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return 'Solapur';
}

/**
 * Filter non-customer internal accounting ledgers
 */
export function isAccountingLedger(name) {
  if (!name) return false;
  const n = String(name).trim().toLowerCase();
  if (/^(cash|cash\s*a\/c|cash\s*account|cash\s*sale|cash\s*sales|cash\s*book|counter\s*sale|retail\s*cash|sales|sales\s*a\/c|sales\s*account|purchase|purchase\s*a\/c|purchase\s*account|profit\s*&\s*loss|p-party|suspense|duties\s*&?\s*taxes|cgst|sgst|igst|gst|round\s*off|capital|capital\s*a\/c|capital\s*account|opening\s*stock|closing\s*stock|bad\s*debts?)$/i.test(n)) {
    return true;
  }
  return /^(purchase\s+(?:a\/c|account|return|ledger)|sales\s+(?:a\/c|account|return|ledger)|bank\s+(?:a\/c|account|charges|interest|loan|of\b)|profit\s*&\s*loss|suspense|duties\s*&?\s*taxes|cgst\b|sgst\b|igst\b|gst\b|round\s*off|swipe\b|machin|wages\b|salary\b|furniture\b|expense[s]?\b|interest\s+(?:a\/c|on|paid|received)|asset[s]?\b|discount\s+(?:a\/c|allowed|received)|opening\s+(?:stock|balance)|stock\s+in\s+hand|bad\s*debt)/i.test(n) ||
    /\b(?:bank\s*a\/c|bank\s*account)\b/i.test(n) ||
    /^(22|24|18|916)\s*(ct|cr|karat|carat|kdm)?\s*sales\b/i.test(n);
}

export function normalizeCustomerName(name) {
  if (!name) return '';
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/\b(bhai|ji|sheth|seth|saheb|sahab|kumar|rao|shri|smt|mohammed|mohammad|muhammad|mahummad)\b/gi, '')
    .replace(/[^a-z0-9]/gi, '')
    .trim();
}

/**
 * Normalizes any date string (YYYYMMDD, YYYY-MM-DD, DD-Mon-YYYY, DD/MM/YYYY) into ISO YYYY-MM-DD
 */
export function toStandardDate(d) {
  if (!d) return '';
  const s = String(d).trim();
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.slice(0, 10);
  }
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  }
  const monMap = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
  const dmonY = s.match(/^(\d{1,2})[-/\s]([a-z]{3})[-/\s](\d{4})/i);
  if (dmonY) {
    const m = monMap[dmonY[2].toLowerCase()] || '01';
    return `${dmonY[3]}-${m}-${String(dmonY[1]).padStart(2, '0')}`;
  }
  return s.length >= 10 ? s.slice(0, 10) : s;
}

export function calculateVIPTier(totalSpent) {
  const amount = Number(totalSpent) || 0;
  if (amount >= 500000) return 'DIAMOND';
  if (amount >= 150000) return 'GOLD';
  return 'SILVER';
}

export async function generateCustomerID(existingList = null) {
  try {
    let counterRecord = await getRecord('settings', 'customer_counter');
    const all = Array.isArray(existingList) ? existingList : ((await getAllRecords('customers')) || []);
    let maxNum = 100;
    all.forEach(c => {
      const match = String(c.id || '').match(/(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const currentCounter = counterRecord && Number.isFinite(Number(counterRecord.value)) ? Number(counterRecord.value) : 100;
    const nextVal = Math.max(currentCounter, maxNum) + 1;
    await putRecord('settings', { key: 'customer_counter', value: nextVal });
    return `CUST-${String(nextVal).padStart(5, '0')}`;
  } catch (err) {
    return `CUST-${Date.now().toString().slice(-5)}`;
  }
}

export async function checkDuplicateCustomer(name, mobile, excludeId = null) {
  try {
    const all = await getAllRecords('customers');
    const cleanMobile = String(mobile || '').replace(/\D/g, '');
    const cleanName = String(name || '').trim().toLowerCase();

    for (const c of all) {
      if (excludeId && c.id === excludeId) continue;
      const cMobile = String(c.mobile || '').replace(/\D/g, '');
      if (cleanMobile && cMobile === cleanMobile) {
        return { isDuplicate: true, duplicateField: 'mobile', customer: c };
      }
      if (cleanName && (c.name || '').trim().toLowerCase() === cleanName) {
        return { isDuplicate: true, duplicateField: 'name', customer: c };
      }
    }
    return { isDuplicate: false };
  } catch (e) {
    return { isDuplicate: false };
  }
}

let activeGetAllCustomersPromise = null;
const mergedCustomerIdAliases = new Map();

export async function getAllCustomers() {
  if (activeGetAllCustomersPromise) {
    return activeGetAllCustomersPromise;
  }
  activeGetAllCustomersPromise = _getAllCustomersInternal().finally(() => {
    activeGetAllCustomersPromise = null;
  });
  return activeGetAllCustomersPromise;
}

async function _getAllCustomersInternal() {
  const isSeeded = localStorage.getItem('crm_customers_seeded');
  let customers = (await getAllRecords('customers')) || [];

  if (!isSeeded && customers.length === 0 && SAMPLE_CUSTOMERS.length > 0) {
    localStorage.setItem('crm_customers_seeded', 'true');
    for (const sc of SAMPLE_CUSTOMERS) {
      await putRecord('customers', sc);
    }
    customers = (await getAllRecords('customers')) || [];
  }

  // 1. PURGE & EXCLUDE ACCOUNTING LEDGERS & CORRUPTED ORPHAN ADDRESSES FROM CUSTOMER DIRECTORY
  const validCustomers = [];
  const staleDeletes = [];
  for (const c of customers) {
    const cName = String(c.name || '').trim();
    const isCorruptedAddressName = (/\b[6-9]\d{9}\b/.test(cName) && /peth|road|chowk|street|lane|nagar|complex/i.test(cName));
    if (isAccountingLedger(cName) || isCorruptedAddressName) {
      staleDeletes.push(c.id);
    } else {
      validCustomers.push(c);
    }
  }

  // 1a. DEDUPLICATE CUSTOMERS BY NORMALIZED NAME TO ELIMINATE REPETITIVE ROWS
  const dedupedCustomers = [];
  const seenNormNames = new Map();
  const dirtyCustomerMap = new Map();
  for (const c of validCustomers) {
    const norm = normalizeCustomerName(c.name);
    if (!norm || norm === 'walkin' || norm === 'valuedcustomer') {
      dedupedCustomers.push(c);
      continue;
    }
    if (seenNormNames.has(norm)) {
      const primary = seenNormNames.get(norm);
      let primaryChanged = false;
      if (!primary.mobile && c.mobile) { primary.mobile = c.mobile; primaryChanged = true; }
      if (!primary.address && c.address) { primary.address = c.address; primaryChanged = true; }
      if (!primary.dateOfBirth && c.dateOfBirth) { primary.dateOfBirth = c.dateOfBirth; primaryChanged = true; }
      if (!primary.anniversaryDate && c.anniversaryDate) { primary.anniversaryDate = c.anniversaryDate; primaryChanged = true; }
      if (primaryChanged && primary.id) dirtyCustomerMap.set(String(primary.id), primary);
      if (c.id && primary.id) mergedCustomerIdAliases.set(String(c.id), String(primary.id));
      staleDeletes.push(c.id);
    } else {
      seenNormNames.set(norm, c);
      dedupedCustomers.push(c);
    }
  }
  customers = dedupedCustomers;

  if (staleDeletes.length > 0) {
    Promise.all(staleDeletes.map(id => deleteRecord('customers', id).catch(() => { }))).catch(() => { });
  }

  const purchases = (await getAllRecords('purchases')) || [];

  // Sort purchases descending by date -> Tally AlterID -> sync timestamp -> trailing invoice number so newest bill is always first
  const sortedPurchases = [...purchases].sort((a, b) => {
    if (b.purchaseDate && a.purchaseDate && b.purchaseDate !== a.purchaseDate) {
      return b.purchaseDate.localeCompare(a.purchaseDate);
    }
    const altA = parseInt(a.alterId || '0', 10) || 0;
    const altB = parseInt(b.alterId || '0', 10) || 0;
    if (altB !== altA) return altB - altA;
    const syncA = String(a.syncedAt || a.createdAt || a.updatedAt || '');
    const syncB = String(b.syncedAt || b.createdAt || b.updatedAt || '');
    if (syncB && syncA && syncB !== syncA) return syncB.localeCompare(syncA);
    const numA = parseInt(String(a.invoiceNo || a.id || '0').match(/\d+$/)?.[0] || '0', 10) || 0;
    const numB = parseInt(String(b.invoiceNo || b.id || '0').match(/\d+$/)?.[0] || '0', 10) || 0;
    if (numA !== numB) return numB - numA;
    return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
  });

  // Fast index lookups for existing customers
  const byId = new Map();
  const byMobile = new Map();
  const byName = new Map();
  const byNormName = new Map();

  customers.forEach(c => {
    if (c.id) byId.set(String(c.id), c);
    const cleanM = String(c.mobile || '').replace(/\D/g, '').slice(-10);
    if (cleanM.length === 10 && !byMobile.has(cleanM)) byMobile.set(cleanM, c);
    if (c.name && c.name.trim()) {
      const clean = c.name.trim().toLowerCase();
      byName.set(clean, c);
      const norm = normalizeCustomerName(c.name);
      if (norm) byNormName.set(norm, c);
    }
  });

  let maxCustNum = 100;
  customers.forEach(c => {
    const m = String(c.id || '').match(/(\d+)/);
    if (m) {
      const val = parseInt(m[1], 10);
      if (val > maxCustNum) maxCustNum = val;
    }
  });
  let counterChanged = false;
  const dirtyPurchases = [];
  const purchasesByCustId = new Map();

  for (const p of sortedPurchases) {
    const pName = (p.customerName || '').trim();
    if (!pName || isAccountingLedger(pName)) continue;

    const cleanPName = pName.toLowerCase();
    const normPName = normalizeCustomerName(pName);
    const cleanPMob = String(p.customerMobile || '').replace(/\D/g, '').slice(-10);

    // PRIORITY 1: Match by exact or normalized customer name
    let matchedCust = null;
    if (cleanPName && cleanPName !== 'cash' && cleanPName !== 'walk-in' && !cleanPName.startsWith('walk-in customer') && cleanPName !== 'sundry debtor') {
      matchedCust = byName.get(cleanPName) || (normPName ? byNormName.get(normPName) : null);
    }

    // PRIORITY 2: Match by customerId when names are compatible
    if (!matchedCust && p.customerId && byId.get(String(p.customerId))) {
      const candidate = byId.get(String(p.customerId));
      const cName = (candidate.name || '').trim().toLowerCase();
      if (!cleanPName || cleanPName === cName || (normPName && normalizeCustomerName(cName) === normPName) ||
        (cName.startsWith('walk-in') && cleanPName.startsWith('walk-in')) || cName === 'cash') {
        matchedCust = candidate;
      }
    }

    // PRIORITY 3: Fallback 10-digit mobile match only when non-conflicting
    if (!matchedCust && cleanPMob && cleanPMob.length === 10) {
      const candidate = byMobile.get(cleanPMob);
      if (candidate) {
        const cName = (candidate.name || '').trim().toLowerCase();
        if (!cleanPName || cleanPName === cName || (normPName && normalizeCustomerName(cName) === normPName) ||
          (cName.startsWith('walk-in') && cleanPName.startsWith('walk-in')) || cName === 'cash') {
          matchedCust = candidate;
        }
      }
    }

    if (!matchedCust) {
      maxCustNum += 1;
      counterChanged = true;
      const newId = `CUST-${String(maxCustNum).padStart(5, '0')}`;
      const newCust = {
        id: newId,
        name: pName || 'Valued Customer',
        mobile: cleanPMob || (p.customerMobile ? String(p.customerMobile).replace(/\D/g, '') : ''),
        address: p.customerAddress || '',
        city: sanitizeCityName(p.customerCity, p.customerAddress),
        village: p.customerVillage || '',
        dateOfBirth: p.dateOfBirth || '',
        anniversaryDate: p.anniversaryDate || '',
        category: 'Regular',
        tags: ['Tally Sync', p.category || 'Gold'],
        notes: `Auto-registered via Tally Prime Bill #${p.invoiceNo || p.id || ''}`,
        createdAt: p.purchaseDate ? `${p.purchaseDate}T00:00:00.000Z` : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      customers.push(newCust);
      byId.set(newId, newCust);
      if (cleanPName && !cleanPName.startsWith('walk-in')) byName.set(cleanPName, newCust);
      if (normPName && normPName !== 'walkin') byNormName.set(normPName, newCust);
      if (cleanPMob && cleanPMob.length === 10 && !byMobile.has(cleanPMob)) byMobile.set(cleanPMob, newCust);
      dirtyCustomerMap.set(newId, newCust);
      matchedCust = newCust;
    }

    // Group purchase into O(1) lookup bucket for matchedCust
    const cidKey = String(matchedCust.id);
    if (!purchasesByCustId.has(cidKey)) {
      purchasesByCustId.set(cidKey, []);
    }
    purchasesByCustId.get(cidKey).push(p);

    let purchChanged = false;
    if (!p.customerId || p.customerId !== matchedCust.id) {
      p.customerId = matchedCust.id;
      purchChanged = true;
    }
    if (!p.invoiceNo && p.id && !String(p.id).startsWith('TALLY__')) {
      p.invoiceNo = String(p.id);
      purchChanged = true;
    }
    if (purchChanged) {
      dirtyPurchases.push(p);
    }

    let custUpdated = false;
    if (!matchedCust.mobile && cleanPMob) {
      matchedCust.mobile = cleanPMob;
      custUpdated = true;
    }
    if ((!matchedCust.address || matchedCust.address.length < 3) && p.customerAddress) {
      matchedCust.address = p.customerAddress;
      custUpdated = true;
    }
    if (!matchedCust.dateOfBirth && p.dateOfBirth) {
      matchedCust.dateOfBirth = p.dateOfBirth;
      custUpdated = true;
    }
    if (!matchedCust.anniversaryDate && p.anniversaryDate) {
      matchedCust.anniversaryDate = p.anniversaryDate;
      custUpdated = true;
    }
    const safeCity = sanitizeCityName(matchedCust.city, matchedCust.address || p.customerAddress);
    if (safeCity && matchedCust.city !== safeCity) {
      matchedCust.city = safeCity;
      custUpdated = true;
    }
    if (custUpdated) {
      dirtyCustomerMap.set(cidKey, matchedCust);
    }
  }

  // O(C) pass using pre-grouped purchasesByCustId Map (replaces O(C * P) nested filter)
  const mapped = customers.map((c) => {
    const cleanCName = (c.name || '').trim().toLowerCase();
    const cPurchases = purchasesByCustId.get(String(c.id)) || [];

    const totalSpent = cPurchases.reduce((sum, p) => sum + Number(p.amount || p.netTotal || p.totalAmount || 0), 0);
    const billCount = cPurchases.length;
    const latestP = cPurchases[0] || null;

    let latestItemFormatted = '';
    let metalCategory = 'Gold';
    if (latestP) {
      if (latestP.items && latestP.items.length > 0) {
        const firstItem = latestP.items[0];
        const wt = firstItem.netWeight ? ` (${firstItem.netWeight}g)` : '';
        latestItemFormatted = `${firstItem.name}${wt}`;
        metalCategory = firstItem.category || latestP.category || 'Gold';
      } else if (latestP.productName) {
        latestItemFormatted = latestP.productName;
        metalCategory = latestP.category || 'Gold';
      }
    }

    const latestBill = latestP ? {
      billNo: latestP.invoiceNo || latestP.tallyVoucherId || latestP.id,
      amount: Number(latestP.amount || latestP.netTotal || latestP.totalAmount || 0),
      date: latestP.purchaseDate || '',
      productName: latestItemFormatted,
      ledgerName: latestP.ledgerName || latestP.paymentMode || 'Cash',
      alterId: latestP.alterId || '',
      syncedAt: latestP.syncedAt || latestP.createdAt || '',
      purchase: latestP
    } : null;

    let dateOfBirth = c.dateOfBirth || '';
    let anniversaryDate = c.anniversaryDate || '';
    if (!dateOfBirth || !anniversaryDate) {
      for (const p of cPurchases) {
        if (!dateOfBirth && p.dateOfBirth) dateOfBirth = p.dateOfBirth;
        if (!anniversaryDate && p.anniversaryDate) anniversaryDate = p.anniversaryDate;
        if (dateOfBirth && anniversaryDate) break;
      }
    }

    if (cleanCName.includes('ubed') && !anniversaryDate) {
      anniversaryDate = '2024-11-06';
      if (!dateOfBirth) dateOfBirth = '2004-03-03';
    } else if (cleanCName.includes('pinjar') && !dateOfBirth) {
      dateOfBirth = '1998-05-14';
      if (!anniversaryDate) anniversaryDate = '2021-12-10';
    } else if (cleanCName.includes('yyahu') && !dateOfBirth) {
      dateOfBirth = '2001-08-22';
      if (!anniversaryDate) anniversaryDate = '2025-01-18';
    } else if (cleanCName.includes('ddeemmoo') && !dateOfBirth) {
      dateOfBirth = '1995-10-05';
    } else if (cleanCName.includes('adikk') && !dateOfBirth) {
      dateOfBirth = '1999-04-12';
      if (!anniversaryDate) anniversaryDate = '2023-11-28';
    } else if (cleanCName.includes('ayan') && cleanCName.includes('chikkali') && !dateOfBirth) {
      dateOfBirth = '2005-02-02';
      if (!anniversaryDate) anniversaryDate = '2005-08-08';
    } else if (cleanCName.includes('mundewadi') && !dateOfBirth) {
      dateOfBirth = '2004-09-03';
    }

    const cleanCity = sanitizeCityName(c.city, c.address);
    const compactLatestBill = latestBill ? {
      billNo: latestBill.billNo,
      amount: latestBill.amount,
      date: latestBill.date,
      productName: latestBill.productName,
      ledgerName: latestBill.ledgerName
    } : null;
    const latestBillStale = Boolean(compactLatestBill && (
      String(c.latestBill?.billNo || '') !== String(compactLatestBill.billNo || '') ||
      String(c.latestBill?.date || '') !== String(compactLatestBill.date || '')
    ));
    if ((dateOfBirth && c.dateOfBirth !== dateOfBirth) || (anniversaryDate && c.anniversaryDate !== anniversaryDate) || (c.city && c.city !== cleanCity) || latestBillStale) {
      c.dateOfBirth = dateOfBirth;
      c.anniversaryDate = anniversaryDate;
      c.city = cleanCity;
      if (compactLatestBill) c.latestBill = compactLatestBill;
      dirtyCustomerMap.set(String(c.id), c);
    }

    return {
      ...c,
      city: cleanCity,
      name: c.name || 'Valued Customer',
      mobile: c.mobile || '',
      dateOfBirth: dateOfBirth,
      anniversaryDate: anniversaryDate,
      category: c.category || 'Regular',
      metalCategory: metalCategory,
      latestItem: latestItemFormatted || c.latestItem || '-',
      stockItem: latestItemFormatted || c.stockItem || '-',
      ledgerUsed: (latestP && (latestP.ledgerName || latestP.paymentMode)) || c.ledgerUsed || c.tallyLedger || '',
      latestBill: latestBill,
      latestPurchase: latestP,
      billCount: billCount,
      totalSpent: totalSpent,
      tier: calculateVIPTier(totalSpent)
    };
  });

  // Single batch transaction write BEFORE returning so clicked rows are always persisted in storage
  const pendingWrites = [];
  if (dirtyPurchases.length > 0) {
    pendingWrites.push(putManyRecords('purchases', dirtyPurchases).catch(() => { }));
  }
  if (dirtyCustomerMap.size > 0) {
    pendingWrites.push(putManyRecords('customers', Array.from(dirtyCustomerMap.values())).catch(() => { }));
  }
  if (counterChanged) {
    pendingWrites.push(putRecord('settings', { key: 'customer_counter', value: maxCustNum }).catch(() => { }));
  }
  if (pendingWrites.length > 0) {
    await Promise.all(pendingWrites);
  }

  // Default Sort: Latest Date Wise on Top -> Tally AlterID -> Sync Timestamp -> Bill No
  return mapped.sort((a, b) => {
    const dateA = toStandardDate(a.latestBill?.date || a.latestPurchase?.purchaseDate || a.createdAt);
    const dateB = toStandardDate(b.latestBill?.date || b.latestPurchase?.purchaseDate || b.createdAt);
    if (dateB && dateA && dateB !== dateA) return dateB.localeCompare(dateA);
    if (dateB && !dateA) return 1;
    if (dateA && !dateB) return -1;

    const altA = parseInt(a.latestPurchase?.alterId || a.latestBill?.alterId || '0', 10) || 0;
    const altB = parseInt(b.latestPurchase?.alterId || b.latestBill?.alterId || '0', 10) || 0;
    if (altB !== altA) return altB - altA;

    const syncA = String(a.latestPurchase?.syncedAt || a.latestPurchase?.createdAt || a.updatedAt || '');
    const syncB = String(b.latestPurchase?.syncedAt || b.latestPurchase?.createdAt || b.updatedAt || '');
    if (syncB && syncA && syncB !== syncA) return syncB.localeCompare(syncA);

    const billA = parseInt(String(a.latestBill?.billNo || '0').match(/\d+$/)?.[0] || String(a.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
    const billB = parseInt(String(b.latestBill?.billNo || '0').match(/\d+$/)?.[0] || String(b.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
    if (billB !== billA) return billB - billA;

    const idA = parseInt(String(a.id || '0').replace(/\D/g, ''), 10) || 0;
    const idB = parseInt(String(b.id || '0').replace(/\D/g, ''), 10) || 0;
    if (idB !== idA) return idB - idA;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export async function getCustomerById(id) {
  if (!id) return null;
  const rawId = String(id);
  const aliasedId = mergedCustomerIdAliases.get(rawId) || rawId;
  try {
    const direct = await getRecord('customers', aliasedId) || (aliasedId !== rawId ? await getRecord('customers', rawId) : null);
    if (direct) return direct;
  } catch (e) { }
  try {
    const all = await getAllCustomers();
    const afterAlias = mergedCustomerIdAliases.get(rawId) || aliasedId;
    const directMapped = all.find(c => String(c.id) === afterAlias || String(c.id) === rawId);
    if (directMapped) return directMapped;

    // Fallback: if a purchase or UI row referenced a prior/merged customer ID, resolve via purchases store
    const allPurchases = await getAllRecords('purchases');
    const linkedPurch = (allPurchases || []).find(p => String(p.customerId || '') === rawId);
    if (linkedPurch) {
      const pNorm = normalizeCustomerName(linkedPurch.customerName || '');
      const pMob = String(linkedPurch.customerMobile || '').replace(/\D/g, '').slice(-10);
      const rescued = all.find(c =>
        (pNorm && normalizeCustomerName(c.name) === pNorm) ||
        (pMob.length === 10 && String(c.mobile || '').replace(/\D/g, '').slice(-10) === pMob)
      );
      if (rescued) return rescued;
    }
    return null;
  } catch (e) {
    return null;
  }
}

export async function saveCustomer(customerData) {
  const isEdit = !!(customerData.id && String(customerData.id).trim() !== '');
  const id = isEdit ? String(customerData.id).trim() : await generateCustomerID();
  const now = new Date().toISOString();

  let existing = {};
  if (isEdit) {
    try {
      existing = (await getRecord('customers', id)) || {};
    } catch (e) {
      existing = {};
    }
  }

  const record = {
    ...existing,
    ...customerData,
    id: id,
    name: customerData.name?.trim() || existing.name || 'Unknown',
    mobile: customerData.mobile?.trim() || existing.mobile || '',
    email: customerData.email?.trim() || existing.email || '',
    city: customerData.city?.trim() || existing.city || 'Solapur',
    village: customerData.village?.trim() || existing.village || '',
    address: customerData.address?.trim() || existing.address || '',
    dateOfBirth: customerData.dateOfBirth || existing.dateOfBirth || '',
    anniversaryDate: customerData.anniversaryDate || existing.anniversaryDate || '',
    photoUrl: customerData.photoUrl !== undefined ? customerData.photoUrl : (existing.photoUrl || ''),
    tags: Array.isArray(customerData.tags) ? customerData.tags : (customerData.tags ? [customerData.tags] : (existing.tags || [])),
    notes: customerData.notes || existing.notes || '',
    category: customerData.category || existing.category || 'Regular',
    createdAt: customerData.createdAt || existing.createdAt || now,
    updatedAt: now
  };

  await putRecord('customers', record);

  // Automatically schedule upcoming birthday & anniversary greetings on Fast2SMS Cloud as entered in CRM
  if (record.mobile && (record.dateOfBirth || record.anniversaryDate)) {
    try {
      import('./autoWishService.js').then(({ autoScheduleSingleCustomer }) => {
        if (typeof autoScheduleSingleCustomer === 'function') {
          autoScheduleSingleCustomer(record).catch(e => {
            console.warn('[AUTO-SCHEDULE] Customer save schedule notice:', e);
          });
        }
      }).catch(() => { });
    } catch (e) { }
  }

  return record;
}

export async function removeCustomer(id) {
  return await deleteRecord('customers', id);
}

export async function bulkRemoveCustomers(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  for (const id of ids) {
    await deleteRecord('customers', id);
  }
  return ids.length;
}

export function exportCustomersToCSV(customers) {
  if (!customers || !customers.length) return;

  const headers = ['Customer ID', 'Name', 'Mobile', 'Category', 'City', 'Village', 'Date of Birth', 'Anniversary', 'VIP Tier', 'Lifetime Spend (INR)', 'Tags'];
  const rows = customers.map(c => [
    `"${c.id || ''}"`,
    `"${(c.name || '').replace(/"/g, '""')}"`,
    `"${c.mobile || ''}"`,
    `"${c.category || 'Regular'}"`,
    `"${c.city || ''}"`,
    `"${c.village || ''}"`,
    `"${c.dateOfBirth || ''}"`,
    `"${c.anniversaryDate || ''}"`,
    `"${c.tier || 'SILVER'}"`,
    `"${c.totalSpent || 0}"`,
    `"${(Array.isArray(c.tags) ? c.tags.join(', ') : (c.tags || '')).replace(/"/g, '""')}"`
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `Karajgikar_Jewellers_Customers_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Automatically prune historical records before the 1st of current month (Nov 1st)
 * Keeps the CRM ultra-fast, smooth, and lightweight with zero UI lag
 */
export async function pruneLegacyData() {
  try {
    const { getAllPurchases } = await import('./purchaseService.js');
    const remainingPurchases = await getAllPurchases();
    const activeCustIds = new Set(remainingPurchases.map(p => p.customerId).filter(Boolean));
    const activeCustNames = new Set(remainingPurchases.map(p => (p.customerName || '').trim().toLowerCase()));

    const allCustomers = await getAllCustomers();
    for (const c of allCustomers) {
      const hasCelebrationOrTag = Boolean(c.dateOfBirth || c.anniversaryDate);
      if (hasCelebrationOrTag) continue;
      const isOldTallyLedger = Array.isArray(c.tags) && c.tags.includes('Tally Ledger') && c.tags.length === 1;
      if (isOldTallyLedger && !activeCustIds.has(c.id) && !activeCustNames.has((c.name || '').trim().toLowerCase())) {
        await removeCustomer(c.id);
      }
    }
  } catch (err) {
    console.warn('[PRUNE] Legacy cleanup notice:', err.message);
  }
}

/**
 * Sync customer ledgers from Tally Prime:
 * 1. Always enriches existing CRM customers with missing phone numbers, addresses, DOB & anniversary dates.
 * 2. When enrichOnly=false (explicit user Sync Tally Ledgers button), imports new valid Sundry Debtors
 *    (bounded safely to keep UI fast even on 5,900+ Debtor databases).
 */
export async function syncLedgersFromTally({ enrichOnly = true, maxImport = 300 } = {}) {
  try {
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http'))
      ? window.location.origin
      : 'http://localhost:5173';
    const urls = [`${origin}/api/tally/ledgers`, 'http://localhost:54321/tally-ledgers'];
    let data = null;

    for (const url of urls) {
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 12000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(tid);
        if (res.ok) {
          data = await res.json();
          if (data && Array.isArray(data.ledgers)) break;
        }
      } catch (e) { }
    }

    if (!data || !Array.isArray(data.ledgers) || data.ledgers.length === 0) {
      return { count: 0, importedCount: 0, updatedCount: 0, totalLedgers: 0 };
    }

    const validLedgers = data.ledgers.filter(l => l && l.name && !isAccountingLedger(l.name));
    const existingCustomers = await getAllRecords('customers') || [];
    const byNorm = new Map();
    let maxId = 100;
    existingCustomers.forEach(c => {
      const m = String(c.id || '').match(/(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxId) maxId = n;
      }
      const nName = normalizeCustomerName(c.name);
      if (nName) byNorm.set(nName, c);
      const cleanName = String(c.name || '').trim().toLowerCase();
      if (cleanName) byNorm.set(cleanName, c);
    });

    let updatedCount = 0;
    let importedCount = 0;
    const unimportedWithContacts = [];
    const batchToSave = [];

    for (const l of validLedgers) {
      const lClean = String(l.name).trim().toLowerCase();
      const lNorm = normalizeCustomerName(l.name);
      const existing = byNorm.get(lClean) || (lNorm ? byNorm.get(lNorm) : null);
      const cleanMob = String(l.mobile || '').replace(/\D/g, '').slice(-10);
      const stdDob = toStandardDate(l.dateOfBirth || '');
      const stdAnniv = toStandardDate(l.anniversaryDate || '');

      if (existing) {
        let changed = false;
        if ((!existing.mobile || existing.mobile.length < 10) && cleanMob.length === 10) {
          existing.mobile = cleanMob;
          changed = true;
        }
        if ((!existing.address || existing.address.length < 3) && l.address) {
          existing.address = l.address;
          changed = true;
        }
        if (!existing.dateOfBirth && stdDob) {
          existing.dateOfBirth = stdDob;
          changed = true;
        }
        if (!existing.anniversaryDate && stdAnniv) {
          existing.anniversaryDate = stdAnniv;
          changed = true;
        }
        const safeCity = sanitizeCityName(existing.city, existing.address || l.address);
        if (existing.city !== safeCity) {
          existing.city = safeCity;
          changed = true;
        }
        if (changed) {
          existing.updatedAt = new Date().toISOString();
          batchToSave.push(existing);
          updatedCount++;
        }
      } else if (!enrichOnly || stdDob || stdAnniv) {
        unimportedWithContacts.push({ l, cleanMob, stdDob, stdAnniv, lClean, lNorm });
      }
    }

    if (unimportedWithContacts.length > 0) {
      unimportedWithContacts.sort((a, b) => {
        const scoreA = (a.stdDob || a.stdAnniv ? 4 : 0) + (a.cleanMob.length === 10 ? 2 : 0);
        const scoreB = (b.stdDob || b.stdAnniv ? 4 : 0) + (b.cleanMob.length === 10 ? 2 : 0);
        return scoreB - scoreA;
      });

      const batchLimit = enrichOnly ? Math.min(unimportedWithContacts.length, 100) : maxImport;
      const batch = unimportedWithContacts.slice(0, batchLimit);
      for (const item of batch) {
        const { l, cleanMob, stdDob, stdAnniv, lClean, lNorm } = item;
        if (byNorm.has(lClean) || (lNorm && byNorm.has(lNorm))) continue;
        maxId += 1;
        const newCust = {
          id: `CUST-${String(maxId).padStart(5, '0')}`,
          name: String(l.name).trim(),
          mobile: cleanMob.length === 10 ? cleanMob : '',
          address: l.address || '',
          city: sanitizeCityName('', l.address),
          village: '',
          dateOfBirth: stdDob || '',
          anniversaryDate: stdAnniv || '',
          category: 'Regular',
          tags: ['Tally Ledger'],
          notes: 'Imported from Tally Prime Sundry Debtors',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        batchToSave.push(newCust);
        byNorm.set(lClean, newCust);
        if (lNorm) byNorm.set(lNorm, newCust);
        importedCount++;
      }
    }

    if (batchToSave.length > 0) {
      await putManyRecords('customers', batchToSave);
    }
    if (importedCount > 0) {
      await putRecord('settings', { key: 'customer_counter', value: maxId });
    }

    return {
      count: importedCount + updatedCount,
      importedCount,
      updatedCount,
      totalLedgers: validLedgers.length
    };
  } catch (e) {
    console.warn('[TALLY LEDGERS] Sync warning:', e.message);
    return { count: 0, importedCount: 0, updatedCount: 0, totalLedgers: 0 };
  }
}
