const { calculateVIPTier } = require('../src/services/customerService.js');

// Mock 5 sample purchases from the screenshot
const purchases = [
  {
    id: "41",
    customerName: "ARCHANA ENTERPRISES",
    customerMobile: "9421044718",
    customerAddress: "SOLAPUR",
    purchaseDate: "2026-09-02",
    amount: 360000,
    items: [{ name: "Gold-Tops", netWeight: 2.4, category: "Gold" }]
  },
  {
    id: "40",
    customerName: "ARCHANA ENTERPRISES",
    customerMobile: "9421044718",
    customerAddress: "SOLAPUR",
    purchaseDate: "2026-09-02",
    amount: 6600,
    items: [{ name: "Silver-Tops", netWeight: 1.2, category: "Silver" }]
  },
  {
    id: "39",
    customerName: "Ayan Chikkali",
    customerMobile: "9879879878",
    customerAddress: "Hydrabad Road, Solapur",
    purchaseDate: "2026-09-02",
    amount: 330000,
    items: [{ name: "Gold-Tops", netWeight: 2.2, category: "Gold" }]
  },
  {
    id: "38",
    customerName: "Demo-1",
    customerMobile: "9322686850",
    customerAddress: "Solapur, Maharashtra",
    purchaseDate: "2026-09-02",
    amount: 5500,
    items: [{ name: "Silver-Tops", netWeight: 1, category: "Silver" }]
  }
];

// Test reconciliation logic
const customers = [];
const byId = new Map();
const byMobile = new Map();
const byName = new Map();

for (const p of purchases) {
  const pName = (p.customerName || '').trim();
  const cleanPName = pName.toLowerCase();
  const cleanPMob = String(p.customerMobile || '').replace(/\D/g, '').slice(-10);

  let matchedCust = (p.customerId && byId.get(String(p.customerId))) ||
                    (cleanPMob && byMobile.get(cleanPMob)) ||
                    (cleanPName && byName.get(cleanPName));

  if (!matchedCust) {
    const newId = `CUST-${String(100 + customers.length + 1).padStart(5, '0')}`;
    const newCust = {
      id: newId,
      name: pName,
      mobile: cleanPMob,
      address: p.customerAddress,
      city: 'Solapur'
    };
    customers.push(newCust);
    byId.set(newId, newCust);
    if (cleanPName) byName.set(cleanPName, newCust);
    if (cleanPMob) byMobile.set(cleanPMob, newCust);
    matchedCust = newCust;
  }
}

console.log('Synthesized Customers Count:', customers.length);
customers.forEach(c => {
  const cPurchases = purchases.filter(p => p.customerName.toLowerCase() === c.name.toLowerCase());
  const total = cPurchases.reduce((s, p) => s + p.amount, 0);
  const latest = cPurchases[0];
  const item = latest.items[0];
  console.log(`- ${c.name} | Contact: ${c.mobile} | Item: ${item.name} (${item.netWeight}g) | Spend: ₹${total.toLocaleString('en-IN')} (${cPurchases.length} bills) | Latest: #${latest.id}`);
});

