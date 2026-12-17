const fs = require('fs');

// We will test the exact parsing logic
function run() {
  ['Sales_81.xml', 'Sales_24CT-298.xml'].forEach(file => {
    const buf = fs.readFileSync(file);
    const xml = buf[0] === 0xff && buf[1] === 0xfe ? buf.toString('utf16le') : buf.toString('utf8');
    const vBlocks = xml.split(/<VOUCHER\b[^>]*>/i).slice(1);
    console.log(file, 'blocks:', vBlocks.length);
    vBlocks.forEach(b => {
      const vnum = b.match(/<VOUCHERNUMBER[^>]*>([^<]+)<\/VOUCHERNUMBER>/i)?.[1];
      const mob = b.match(/\b([6-9]\d{9})\b/)?.[1];
      const party = b.match(/<PARTYNAME[^>]*>([^<]+)<\/PARTYNAME>/i)?.[1];
      const date = b.match(/<DATE[^>]*>([^<]+)<\/DATE>/i)?.[1];
      console.log('Parsed:', { vnum, date, party, mob });
    });
  });
}
run();
