const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function scanDir(dir, results = []) {
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    if (item.name === 'node_modules' || item.name === 'dist' || item.name === 'release' || item.name === '.git') continue;
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      scanDir(fullPath, results);
    } else if (/\.(js|cjs|mjs)$/i.test(item.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const rootDir = path.resolve('karajgikar jwellers/updated');
const files = scanDir(rootDir);
console.log(`Checking ${files.length} JavaScript files for syntax errors...`);

let errorCount = 0;
for (const file of files) {
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
  } catch (err) {
    console.error(`❌ SYNTAX ERROR in ${file}:\n${err.stderr ? err.stderr.toString() : err.message}`);
    errorCount++;
  }
}

if (errorCount === 0) {
  console.log(`✅ ALL ${files.length} JavaScript files PASSED syntax check cleanly! ZERO ERRORS!`);
} else {
  console.error(`Found ${errorCount} files with syntax errors.`);
}
