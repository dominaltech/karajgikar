const http = require('http');

const req = http.request({ hostname: '127.0.0.1', port: 5173, path: '/sync-now', method: 'POST' }, res => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    const data = JSON.parse(body);
    console.log(`Total vouchers in Tally: ${data.vouchers ? data.vouchers.length : 0}`);
    if (data.vouchers) {
      console.log('--- Summary of all Vouchers in Tally ---');
      data.vouchers.forEach(v => {
        console.log(`Bill #${v.voucherNumber} | Name: "${v.customerName}" | Mobile: ${v.customerMobile} | Ledger: "${v.paymentMode || v.partyLedger}" | Amount: ₹${v.netTotal} | Item: ${(v.items && v.items[0]?.name) || '-'}`);
      });
    }
  });
});
req.on('error', err => console.error(err.message));
req.end();

