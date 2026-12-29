// Packs the built game (dist/) into one HTML file that opens straight from disk.
// Handy for sending a test build to someone. Run "npm run build:single".
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_tag, src) => {
  const code = fs.readFileSync(path.join(dist, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  // A function replacement keeps "$" sequences in the code from being read as patterns.
  return '<script type="module">' + code + '</script>';
});
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');

const out = path.join(dist, 'coin-chase.html');
fs.writeFileSync(out, html);
console.log('Wrote ' + out + ' (' + Math.round(fs.statSync(out).size / 1024) + ' kB)');
