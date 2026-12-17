/**
 * ==========================================================================
 * KARAJGIKAR JEWELLERS CRM - TALLY PRIME BILLING SIMULATOR
 * 
 * Generates realistic jewellery billing invoices (Gold, Diamond, Antique, Silver)
 * and sends them to the local Sync Agent (http://localhost:54321/webhook)
 * to test the live automated background sync flow.
 * 
 * Usage:
 *   node tally-bridge/tally_test_simulator.js
 * ==========================================================================
 */

import http from 'node:http';

const SAMPLE_NAMES = [
  'Mahesh Chandrakant Patil',
  'Anuradha Dattatray Shinde',
  'Rajendra Bapurao Gaikwad',
  'Meena Ashok Kulkarni',
  'Prashant Narayan Deshpande',
  'Laxmi Vinayak Jagtap',
  'Sambhaji Raghunath Jadhav',
  'Priyanka Sachin More'
];

const SAMPLE_CITIES = ['Solapur', 'Pandharpur', 'Barshi', 'Mohol', 'Akkalkot', 'Karmala'];
const SAMPLE_VILLAGES = ['Saraf Katta', 'Navi Peth', 'Jule Solapur', 'Budhwar Peth', 'Station Road', 'Murarji Peth'];

const SAMPLE_JEWELLERY_ITEMS = [
  { name: '22K 916 Hallmark Kolhapuri Saaj Necklace', category: 'Gold', weight: 24.5, rate: 6850, making: 4500 },
  { name: '22K Traditional Antique Bridal Mangalsutra', category: 'Gold', weight: 18.2, rate: 6850, making: 3800 },
  { name: '22K Solid Gold Gahu Tode Bangles (Pair)', category: 'Gold', weight: 32.0, rate: 6850, making: 5200 },
  { name: 'VVS Diamond Solitaire Engagement Ring', category: 'Diamond', weight: 4.8, rate: 12500, making: 6500 },
  { name: '999 Pure Silver Pooja Thali Set (6 Pcs)', category: 'Silver', weight: 450.0, rate: 88, making: 2200 },
  { name: '24K Laxmi Gold Coin (10 Grams)', category: 'Gold', weight: 10.0, rate: 7450, making: 500 }
];

function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateRandomMobile() {
  const prefixes = ['9822', '9423', '9890', '9766', '8888', '7777'];
  const prefix = getRandomElement(prefixes);
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}${suffix}`;
}

function generateSampleTallyInvoice() {
  const item = getRandomElement(SAMPLE_JEWELLERY_ITEMS);
  const customerName = getRandomElement(SAMPLE_NAMES);
  const customerMobile = generateRandomMobile();
  const city = getRandomElement(SAMPLE_CITIES);
  const village = getRandomElement(SAMPLE_VILLAGES);

  const rawMetalCost = Math.round(item.weight * item.rate);
  const makingCharges = item.making;
  const subtotal = rawMetalCost + makingCharges;
  const gstAmount = Math.round(subtotal * 0.03); // 3% GST on jewellery
  const netTotal = subtotal + gstAmount;

  const invoiceNumber = `INV-${new Date().getFullYear().toString().slice(-2)}${Math.floor(1000 + Math.random() * 9000)}`;
  const modes = ['UPI', 'CASH', 'CARD', 'GOLD_EXCHANGE'];
  const paymentMode = getRandomElement(modes);

  return {
    voucherNumber: invoiceNumber,
    date: new Date().toISOString().slice(0, 10),
    customerName: customerName,
    customerMobile: customerMobile,
    customerCity: city,
    customerAddress: `${village}, ${city}`,
    paymentMode: paymentMode,
    productName: item.name,
    metalCategory: item.category,
    narration: `Tally Prime Sale - ${item.name} (${item.weight}g @ ₹${item.rate}/g)`,
    items: [
      {
        name: item.name,
        category: item.category,
        netWeight: item.weight,
        rate: item.rate,
        makingCharges: makingCharges,
        itemTotal: subtotal
      }
    ],
    subtotal: subtotal,
    taxableAmount: subtotal,
    gstAmount: gstAmount,
    netTotal: netTotal,
    amount: netTotal
  };
}

async function sendBillToSyncAgent(invoice) {
  const postData = JSON.stringify(invoice);

  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 54321,
      path: '/webhook',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 3000
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(body));
        } else {
          reject(new Error(`Agent returned status ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', err => reject(err));
    req.write(postData);
    req.end();
  });
}

async function main() {
  const invoice = generateSampleTallyInvoice();

  console.log('\n===============================================================');
  console.log(' 💎 KARAJGIKAR JEWELLERS - TALLY PRIME BILL SIMULATOR');
  console.log('===============================================================');
  console.log(` 🧾 Invoice Number : ${invoice.voucherNumber}`);
  console.log(` 👤 Customer Name   : ${invoice.customerName}`);
  console.log(` 📱 Mobile Number   : ${invoice.customerMobile}`);
  console.log(` 📍 Location        : ${invoice.customerAddress}`);
  console.log(` 💍 Item            : ${invoice.productName}`);
  console.log(` ⚖️  Weight / Rate   : ${invoice.items[0].netWeight}g @ ₹${invoice.items[0].rate}/g`);
  console.log(` 💵 Subtotal        : ₹${invoice.subtotal.toLocaleString('en-IN')}`);
  console.log(` 🏷️  GST (3%)       : ₹${invoice.gstAmount.toLocaleString('en-IN')}`);
  console.log(` 💰 Grand Total     : ₹${invoice.netTotal.toLocaleString('en-IN')}`);
  console.log(` 💳 Payment Mode    : ${invoice.paymentMode}`);
  console.log('---------------------------------------------------------------');
  console.log(' 🚀 Simulating Staff pressing Ctrl+A (Save Bill) in Tally...');

  try {
    const res = await sendBillToSyncAgent(invoice);
    console.log(' ✅ SUCCESS! Bill pushed to Tally Sync Agent.');
    console.log(' 📢 Check your Karajgikar Jewellers CRM browser tab now!');
    console.log('    • A live toast notification will appear.');
    console.log('    • The customer will appear in Customer Directory.');
    console.log('    • The bill will appear in Purchases List with full tax breakdown.');
    console.log('===============================================================\n');
  } catch (err) {
    console.error('\n ❌ ERROR: Could not connect to Tally Sync Agent on port 54321.');
    console.error('    Please start the sync agent first by running:');
    console.error('    npm run tally:agent\n');
  }
}

main();
