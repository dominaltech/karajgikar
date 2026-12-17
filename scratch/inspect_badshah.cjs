const fs = require('fs');
const path = require('path');

// Let's inspect the customers and purchases directly
const logPath = 'C:/Users/HP/AppData/Roaming/karajgikar-jewellers-crm/Local Storage/leveldb/000188.log';
const content = fs.readFileSync(logPath, 'utf8');

const custMatch = content.match(/crm_customers[\s\S]*?(\[[\s\S]*?\])\s*META/);
const purchMatch = content.match(/crm_purchases[\s\S]*?(\[[\s\S]*?\])\s*META/);

if (custMatch && purchMatch) {
  const custs = JSON.parse(custMatch[1]);
  const badshah = custs.find(c => c.name.includes('Badhsah'));
  console.log('Badhsah customer object:', badshah);
} else {
  console.log('Could not parse from log');
}
