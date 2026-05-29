'use strict';
// Copies the system node.exe into the project root so electron-builder
// can include it as an extraResource. Run before electron-builder.
const fs   = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dest = path.join(__dirname, '..', 'node.exe');

if (fs.existsSync(dest)) {
  const mb = (fs.statSync(dest).size / 1024 / 1024).toFixed(1);
  console.log(`node.exe already present (${mb} MB), skipping copy.`);
  process.exit(0);
}

let nodeSrc;
try {
  nodeSrc = execFileSync('where', ['node'], { encoding: 'utf8' })
    .trim().split(/\r?\n/)[0].trim();
} catch (e) {
  nodeSrc = 'C:\\Program Files\\nodejs\\node.exe';
}

if (!fs.existsSync(nodeSrc)) {
  console.error('ERROR: Cannot find node.exe at', nodeSrc);
  process.exit(1);
}

console.log('Copying', nodeSrc, '→', dest);
fs.copyFileSync(nodeSrc, dest);
const mb = (fs.statSync(dest).size / 1024 / 1024).toFixed(1);
console.log(`Done. node.exe copied (${mb} MB).`);
