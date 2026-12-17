const fs = require('fs');
const content = fs.readFileSync('C:/Users/HP/AppData/Roaming/karajgikar-jewellers-crm/Local Storage/leveldb/000188.log', 'utf8');
const start = content.indexOf('"name":"Badhsah Peth');
if (start !== -1) {
  let depth = 0;
  let objStart = start - 1;
  let objEnd = -1;
  for (let i = objStart; i < content.length; i++) {
    if (content[i] === '{') depth++;
    else if (content[i] === '}') {
      depth--;
      if (depth === 0) {
        objEnd = i + 1;
        break;
      }
    }
  }
  if (objEnd !== -1) {
    const raw = content.slice(objStart, objEnd);
    console.log('Badhsah JSON:\n', raw);
    try {
      const obj = JSON.parse(raw);
      console.log('Parsed object:', obj);
    } catch (e) {
      console.log('Parse error:', e.message);
    }
  }
}
