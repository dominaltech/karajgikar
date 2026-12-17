const http = require('http');

const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/sync-now', method: 'POST' }, res => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    const data = JSON.parse(body);
    const purchases = data.vouchers || [];

    const isAccountingLedger = (name) => {
      if (!name) return true;
      return /^(purchase|purchase-account|purchase\s*account|sales|sales-account|sales\s*account|profit\s*&\s*loss|p-party1|cash|bank|suspense)/i.test(name.trim());
    };

    const customers = [];
    const byName = new Map();

    for (const p of purchases) {
      let pName = (p.customerName || '').trim();
      if (!pName || isAccountingLedger(pName)) {
        pName = 'Walk-in Customer';
      }
      const cleanPName = pName.toLowerCase();
      let matched = byName.get(cleanPName);
      if (!matched) {
        matched = {
          name: pName,
          mobile: p.customerMobile || '',
          address: p.customerAddress || '',
          purchases: []
        };
        customers.push(matched);
        byName.set(cleanPName, matched);
      }
      if (!matched.mobile && p.customerMobile) matched.mobile = p.customerMobile;
      if (!matched.address && p.customerAddress) matched.address = p.customerAddress;
      matched.purchases.push(p);
    }

    console.log(`\n=== RESULTING CUSTOMER DIRECTORY (${customers.length} CUSTOMERS) ===`);
    customers.forEach((c, i) => {
      const total = c.purchases.reduce((s, p) => s + Number(p.netTotal || p.amount || 0), 0);
      const latest = c.purchases[c.purchases.length - 1];
      const item = latest.items && latest.items[0] ? `${latest.items[0].name} (${latest.items[0].netWeight}g)` : '-';
      const billList = c.purchases.map(b => '#' + b.voucherNumber).join(', ');
      console.log(`${i+1}. [${c.name}] | Mobile: ${c.mobile || '-'} | Total: ₹${total.toLocaleString('en-IN')} (${c.purchases.length} bills: ${billList}) | Latest: Bill #${latest.voucherNumber} ${item}`);
    });
  });
});
req.end();

