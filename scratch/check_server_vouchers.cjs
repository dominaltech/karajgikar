const http = require('http');

http.get('http://localhost:5173/status', res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', () => console.log('Server status:', d));
});

const req = http.request('http://localhost:5173/sync-now', {method: 'POST'}, res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', () => {
    const json = JSON.parse(d);
    console.log('Total synced vouchers returned:', json.vouchers ? json.vouchers.length : 0);
    const last5 = (json.vouchers || []).slice(-5);
    console.log('Last 5 vouchers from server:');
    last5.forEach(v => {
      console.log(`Voucher ${v.voucherNumber}: Name=${v.customerName}, Ledger=${v.partyLedger}, Mobile=${v.customerMobile}, DOB=${v.dateOfBirth}, Anniv=${v.anniversaryDate}, Amount=${v.amount}`);
    });
  });
});
req.end();

