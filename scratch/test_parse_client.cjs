const fs = require('fs');

function readXml(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf[0] === 0xFF && buf[1] === 0xFE) {
    return buf.toString('utf16le');
  }
  return buf.toString('utf8');
}

// Extract parseTallyVouchers from server.js
const serverJs = fs.readFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/server.js', 'utf8');

// Test parseTallyVouchers on Sales_81.xml and Sales_24CT-298.xml
console.log('--- Testing Current server.js parseTallyVouchers on both files ---');

function extractXmlTag(text, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function testCurrentParser(xmlString) {
  const vouchers = [];
  if (!xmlString) return vouchers;

  const voucherBlocks = xmlString.split(/<VOUCHER\b[^>]*>/i).slice(1);
  console.log(`Split into ${voucherBlocks.length} voucher blocks.`);

  for (const block of voucherBlocks) {
    const vchType = extractXmlTag(block, 'VOUCHERTYPENAME') || extractXmlTag(block, 'VCHTYPE') || 'Sales';
    console.log(`Checking voucher block: vchType = "${vchType}"`);
    
    // CURRENT CHECK IN server.js LINE 333:
    const passesCheck = vchType.toLowerCase().includes('sale');
    console.log(`passes "vchType.toLowerCase().includes('sale')" ? -> ${passesCheck}`);

    if (!passesCheck) {
      console.log('===> DROPPED BY CURRENT PARSER!');
      continue;
    }

    const voucherNumber = extractXmlTag(block, 'VOUCHERNUMBER') || extractXmlTag(block, 'REFERENCENUMBER');
    console.log(`voucherNumber = "${voucherNumber}"`);
  }
}

console.log('\n>>> TESTING OUR Sales_81.xml:');
testCurrentParser(readXml('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_81.xml'));

console.log('\n>>> TESTING CLIENT Sales_24CT-298.xml:');
testCurrentParser(readXml('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/Sales_24CT-298.xml'));
