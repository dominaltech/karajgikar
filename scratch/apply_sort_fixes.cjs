const fs = require('fs');

const custFile = 'c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/src/services/customerService.js';
let custContent = fs.readFileSync(custFile, 'utf8');

const oldCust = `  // Default Sort: Latest Date Wise on Top (Newest Transaction Date First)
  return mapped.sort((a, b) => {
    // 1. Sort by Latest Date First (Newest / Most Recent Date on Top)
    const dateA = a.latestBill?.date || a.latestPurchase?.purchaseDate || a.updatedAt || a.createdAt || '';
    const dateB = b.latestBill?.date || b.latestPurchase?.purchaseDate || b.updatedAt || b.createdAt || '';
    if (dateB !== dateA) {
      return dateB.localeCompare(dateA);
    }
    // 2. Sort by Latest Bill Number (Highest Bill # First)
    const billA = parseInt(String(a.latestBill?.billNo || '0').replace(/\\D/g, ''), 10) || 0;
    const billB = parseInt(String(b.latestBill?.billNo || '0').replace(/\\D/g, ''), 10) || 0;
    if (billB !== billA) {
      return billB - billA;
    }
    // 3. Fallback to numeric Customer ID descending
    const idA = parseInt(String(a.id || '0').replace(/\\D/g, ''), 10) || 0;
    const idB = parseInt(String(b.id || '0').replace(/\\D/g, ''), 10) || 0;
    return idB - idA;
  });`;

const newCust = `  // Default Sort: Latest Date Wise on Top (Newest Transaction Date First)
  return mapped.sort((a, b) => {
    const hasBillA = a.latestBill ? 1 : 0;
    const hasBillB = b.latestBill ? 1 : 0;
    // 1. Customers with actual bills ALWAYS on top!
    if (hasBillB !== hasBillA) return hasBillB - hasBillA;

    // 2. Sort by Latest Bill Number (Highest Bill # First)
    const billA = parseInt(String(a.latestBill?.billNo || '0').replace(/\\D/g, ''), 10) || 0;
    const billB = parseInt(String(b.latestBill?.billNo || '0').replace(/\\D/g, ''), 10) || 0;
    if (billB !== billA) return billB - billA;

    // 3. Sort by Latest Date First
    const dateA = a.latestBill?.date || a.latestPurchase?.purchaseDate || '';
    const dateB = b.latestBill?.date || b.latestPurchase?.purchaseDate || '';
    if (dateB && dateA && dateB !== dateA) return dateB.localeCompare(dateA);

    // 4. Fallback for customers with no bills
    const idA = parseInt(String(a.id || '0').replace(/\\D/g, ''), 10) || 0;
    const idB = parseInt(String(b.id || '0').replace(/\\D/g, ''), 10) || 0;
    if (idB !== idA) return idB - idA;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });`;

if (custContent.replace(/\r\n/g, '\n').includes(oldCust.replace(/\r\n/g, '\n'))) {
  custContent = custContent.replace(/\r\n/g, '\n').replace(oldCust.replace(/\r\n/g, '\n'), newCust);
  fs.writeFileSync(custFile, custContent, 'utf8');
  console.log('customerService.js updated!');
} else {
  console.error('customerService oldCust still not found');
}
