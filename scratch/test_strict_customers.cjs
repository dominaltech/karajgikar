const http = require('http');

const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/sync-now', method: 'POST' }, res => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    const data = JSON.parse(body);
    const vouchers = data.vouchers || [];
    console.log(`Processing ${vouchers.length} vouchers...`);

    // Group vouchers strictly by clean customer name
    const customerMap = new Map();

    vouchers.forEach(v => {
      const rawName = (v.customerName || '').trim();
      if (!rawName || /^(cash|cash\s*a\/c|purchase|purchase-account|sales|sales-account)$/i.test(rawName)) return;

      const key = rawName.toLowerCase();
      if (!customerMap.has(key)) {
        customerMap.set(key, {
          name: rawName,
          mobile: v.customerMobile || '',
          address: v.customerAddress || '',
          bills: []
        });
      }
      const entry = customerMap.get(key);
      if (!entry.mobile && v.customerMobile) entry.mobile = v.customerMobile;
      if (!entry.address && v.customerAddress) entry.address = v.customerAddress;
      entry.bills.push(v);
    });

    console.log(`\n=== STRICT CUSTOMER DIRECTORY (${customerMap.size} Customers Found) ===`);
    for (const [key, c] of customerMap.entries()) {
      const totalSpend = c.bills.reduce((sum, b) => sum + Number(b.netTotal || b.amount || 0), 0);
      const latest = c.bills[c.bills.length - 1];
      const item = latest.items && latest.items[0] ? `${latest.items[0].name} (${latest.items[0].netWeight}g)` : '-';
      const billNums = c.bills.map(b => '#' + b.voucherNumber).join(', ');
      console.log(`Customer: "${c.name}" | Mobile: "${c.mobile}" | Total: ₹${totalSpend.toLocaleString('en-IN')} (${c.bills.length} bills: ${billNums}) | Latest: #${latest.voucherNumber} ${item}`);
    }
  });
});
req.end();

