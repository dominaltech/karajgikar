/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - PURCHASE SERVICE LAYER (purchaseService.js)
   Matches the exact schema and workflow of the original CRM
   ========================================================================== */

import { getAllRecords, getRecord, putRecord, deleteRecord, getAllByIndex } from '../db/database.js';
import { normalizeCustomerName } from './customerService.js';

// Generate sequential or unique Purchase ID (e.g. PUR-0001)
export async function generatePurchaseID() {
  try {
    let counterRecord = await getRecord('settings', 'purchase_counter');
    if (!counterRecord) {
      counterRecord = { key: 'purchase_counter', value: 0 };
    }
    counterRecord.value = (counterRecord.value || 0) + 1;
    await putRecord('settings', counterRecord);

    return `PUR-${String(counterRecord.value).padStart(4, '0')}`;
  } catch (err) {
    return `PUR-${Date.now().toString().slice(-5)}`;
  }
}

// Add / Save a new purchase record
export async function addPurchase(purchaseData) {
  if (!purchaseData.customerId) {
    throw new Error('Customer is required.');
  }
  if (!purchaseData.productName || !purchaseData.productName.trim()) {
    throw new Error('Product Name / Description is required.');
  }
  if (!purchaseData.category) {
    throw new Error('Metal Category is required.');
  }
  if (!purchaseData.amount || Number(purchaseData.amount) <= 0) {
    throw new Error('Amount must be greater than zero.');
  }
  if (!purchaseData.purchaseDate) {
    throw new Error('Purchase Date is required.');
  }

  const id = purchaseData.id || await generatePurchaseID();
  const invoiceNo = String(purchaseData.invoiceNo || purchaseData.tallyVoucherId || id);
  const now = new Date().toISOString();

  const record = {
    id: id,
    invoiceNo: invoiceNo,
    voucherUid: purchaseData.voucherUid || id,
    companyName: purchaseData.companyName || '',
    voucherType: purchaseData.voucherType || '',
    customerId: purchaseData.customerId,
    customerName: purchaseData.customerName || '',
    customerMobile: purchaseData.customerMobile || '',
    productName: purchaseData.productName.trim(),
    category: purchaseData.category, // Gold, Silver, Diamond, Platinum, Other
    amount: Number(purchaseData.amount),
    purchaseDate: purchaseData.purchaseDate,
    productImageUrl: purchaseData.productImageUrl || '',
    notes: (purchaseData.notes || '').trim(),
    items: purchaseData.items || [],
    subtotal: purchaseData.subtotal !== undefined ? Number(purchaseData.subtotal) : Number(purchaseData.amount),
    taxableAmount: purchaseData.taxableAmount !== undefined ? Number(purchaseData.taxableAmount) : Number(purchaseData.amount),
    gstAmount: (purchaseData.gstAmount !== undefined && purchaseData.gstAmount !== null)
      ? Number(purchaseData.gstAmount)
      : Math.round(Number(purchaseData.amount) * 0.03),
    netTotal: purchaseData.netTotal !== undefined ? Number(purchaseData.netTotal) : Number(purchaseData.amount),
    paymentMode: purchaseData.paymentMode || 'CASH',
    tallyVoucherId: purchaseData.tallyVoucherId || invoiceNo,
    dateOfBirth: purchaseData.dateOfBirth || '',
    anniversaryDate: purchaseData.anniversaryDate || '',
    customerAddress: purchaseData.customerAddress || '',
    customerCity: purchaseData.customerCity || 'Solapur',
    customerVillage: purchaseData.customerVillage || '',
    createdAt: purchaseData.createdAt || now,
    updatedAt: now
  };

  await putRecord('purchases', record);
  return record;
}

// Backwards-compatible savePurchase alias
export const savePurchase = addPurchase;

function extractTrailingNumber(val) {
  const s = String(val || '0');
  const m = s.match(/(\d+)$/);
  return m ? parseInt(m[1], 10) : (parseInt(s.replace(/\D/g, ''), 10) || 0);
}

// Fetch all purchases (across all customers, newest bill first in descending order)
export async function getAllPurchases() {
  const purchases = await getAllRecords('purchases');
  return purchases.sort((a, b) => {
    if (b.purchaseDate && a.purchaseDate && b.purchaseDate !== a.purchaseDate) {
      return b.purchaseDate.localeCompare(a.purchaseDate);
    }
    const numA = extractTrailingNumber(a.invoiceNo || a.id);
    const numB = extractTrailingNumber(b.invoiceNo || b.id);
    if (numA !== 0 && numB !== 0 && numA !== numB) return numB - numA;
    return String(b.invoiceNo || b.id || '').localeCompare(String(a.invoiceNo || a.id || ''), undefined, { numeric: true });
  });
}

// Fetch purchases for a single customer (matching by name first, customerId, or non-conflicting mobile)
export async function getPurchasesByCustomer(customerId, customerName = '', customerMobile = '') {
  const all = await getAllRecords('purchases');
  const cleanMob = String(customerMobile || '').replace(/\D/g, '').slice(-10);
  const cleanName = (customerName || '').trim().toLowerCase();
  const normName = normalizeCustomerName(customerName);

  return all
    .filter(p => {
      const pName = (p.customerName || '').trim().toLowerCase();
      const normPName = normalizeCustomerName(p.customerName);

      // 1. Direct or Normalized Name Match (handles Bhai, Ji, Saheb, etc.)
      if (cleanName && pName && !cleanName.startsWith('walk-in') && !pName.startsWith('walk-in')) {
        if (cleanName === pName || (normName && normPName && normName === normPName)) return true;
      }

      // 2. Direct customer ID match, ensuring named bills do not cross-leak onto unrelated people
      if (p.customerId && String(p.customerId) === String(customerId)) {
        if (pName && cleanName && pName !== cleanName && normName !== normPName &&
          !(cleanName.startsWith('walk-in') && pName.startsWith('walk-in')) &&
          pName !== 'my_personal' && pName !== 'cash') {
          return false;
        }
        return true;
      }

      // 3. Fallback mobile match only if neither is an identifiable different person
      if (cleanMob && cleanMob.length === 10) {
        const pMob = String(p.customerMobile || '').replace(/\D/g, '').slice(-10);
        if (cleanMob === pMob) {
          if (!pName || pName === cleanName || (normName && normPName && normPName === normName) ||
            (cleanName.startsWith('walk-in') && pName.startsWith('walk-in')) ||
            pName === 'my_personal' || pName === 'cash') {
            return true;
          }
        }
      }
      return false;
    })
    .sort((a, b) => {
      if (b.purchaseDate && a.purchaseDate && b.purchaseDate !== a.purchaseDate) {
        return b.purchaseDate.localeCompare(a.purchaseDate);
      }
      const numA = extractTrailingNumber(a.invoiceNo || a.id);
      const numB = extractTrailingNumber(b.invoiceNo || b.id);
      if (numA !== 0 && numB !== 0 && numA !== numB) return numB - numA;
      return String(b.invoiceNo || b.id || '').localeCompare(String(a.invoiceNo || a.id || ''), undefined, { numeric: true });
    });
}

// Delete a purchase record
export async function deletePurchase(id) {
  if (!id) throw new Error('Purchase ID is required.');
  return await deleteRecord('purchases', id);
}

export const removePurchase = deletePurchase;
