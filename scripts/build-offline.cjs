/*
 * Turns the single-file game into an installable, offline-capable web package.
 * Usage: node scripts/build-offline.cjs <single-file html> [out dir, default docs]
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ICONS = [
  { file: 'icon-180.png', size: 180, shape: 'bleed' }, // iOS rounds it itself and paints transparency black
  { file: 'icon-192.png', size: 192, shape: 'rounded' },
  { file: 'icon-512.png', size: 512, shape: 'rounded' },
  { file: 'icon-maskable-512.png', size: 512, shape: 'maskable' },
];
const OUTPUTS = ['index.html', 'sw.js', 'manifest.webmanifest', '.nojekyll', ...ICONS.map((i) => i.file)];

const [input, outDir = 'docs'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/build-offline.cjs <single-file html> [out dir]');
  process.exit(1);
}

/** A gold coin with a sparkle on deep blue, in a 512 x 512 box. */
function iconSvg(size, shape) {
  const corner = shape === 'rounded' ? 112 : 0;
  // Maskable: the coin stays inside the centre 60% (diameter under 307 of 512).
  const scale = shape === 'maskable' ? 0.8 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.4" r="0.75"><stop offset="0" stop-color="#2b4a86"/><stop offset="1" stop-color="#101a3c"/></radialGradient>
    <linearGradient id="rim" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.5" stop-color="#f4b321"/><stop offset="1" stop-color="#a8650a"/></linearGradient>
    <linearGradient id="face" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="0.55" stop-color="#ffc62e"/><stop offset="1" stop-color="#e08f10"/></linearGradient>
  </defs>
  <rect width="512" height="512" rx="${corner}" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <circle cx="256" cy="256" r="180" fill="url(#rim)" stroke="#6b3f08" stroke-width="10"/>
    <circle cx="256" cy="256" r="137" fill="url(#face)" stroke="#b97610" stroke-width="10"/>
    <path d="M256 170 L281 228 L344 234 L296 275 L311 337 L256 304 L201 337 L216 275 L168 234 L231 228 Z" fill="#fff0a8" stroke="#b97610" stroke-width="9" stroke-linejoin="round"/>
    <path d="M138 215 A125 125 0 0 1 222 135" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round" opacity="0.8"/>
    <path d="M375 85 Q385 130 430 140 Q385 150 375 195 Q365 150 320 140 Q365 130 375 85 Z" fill="#ffffff"/>
  </g>
</svg>`;
}

const HEAD = `
    <link rel="manifest" href="manifest.webmanifest" />
    <meta name="theme-color" content="#14202e" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Coin Chase" />
    <link rel="apple-touch-icon" href="icon-180.png" />
    <script>
      if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        window.addEventListener('load', function () {
          try {
            navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Offline mode unavailable:', e); });
          } catch (e) {
            console.warn('Offline mode unavailable:', e);
          }
        });
      }
    </script>`;

const serviceWorker = (hash) => `/* Written by scripts/build-offline.cjs. */
const PREFIX = 'coin-chase-';
const CACHE = PREFIX + '${hash}';
const FILES = ${JSON.stringify(['./', 'index.html', 'manifest.webmanifest', ...ICONS.map((i) => i.file)])};
const TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Only this game's caches: a GitHub Pages origin is shared by all of an owner's sites.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(request, copy).catch(() => {});
    }
    return response;
  });
  // A slow download may still finish and refresh the cache after the cached copy was served.
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const timeout = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
    const fresh = await Promise.race([network.catch(() => undefined), timeout]);
    if (fresh && fresh.status < 500) return fresh;
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(request, { ignoreSearch: true })) ||
      (request.mode === 'navigate' ? await cache.match('index.html') : undefined);
    return cached || network;
  })());
});
`;

const manifest = {
  name: 'Coin Chase',
  short_name: 'Coin Chase',
  start_url: './',
  scope: './',
  display: 'fullscreen',
  display_override: ['fullscreen', 'standalone'],
  orientation: 'landscape',
  background_color: '#14202e',
  theme_color: '#14202e',
  icons: ICONS.filter((i) => i.size !== 180).map((i) => ({
    src: i.file,
    sizes: `${i.size}x${i.size}`,
    type: 'image/png',
    purpose: i.shape === 'maskable' ? 'maskable' : 'any',
  })),
};

async function main() {
  const source = fs.readFileSync(input, 'utf8');
  const title = /<title>[^<]*<\/title>/.exec(source);
  if (!title || title.index > source.indexOf('<script')) throw new Error('No <title> line in <head> to add the tags after.');
  const at = title.index + title[0].length;
  const html = source.slice(0, at) + HEAD + source.slice(at);

  if (fs.existsSync(outDir)) {
    const foreign = fs.readdirSync(outDir).filter((f) => !OUTPUTS.includes(f));
    if (foreign.length) throw new Error(`Refusing to write into ${outDir}: it holds other files (${foreign.join(', ')}).`);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const write = (name, data) => fs.writeFileSync(path.join(outDir, name), data);

  write('index.html', html);
  write('sw.js', serviceWorker(crypto.createHash('sha256').update(html).digest('hex').slice(0, 12)));
  write('manifest.webmanifest', `${JSON.stringify(manifest, null, 2)}\n`);
  write('.nojekyll', '');

  const browser = await chromium.launch();
  try {
    for (const { file, size, shape } of ICONS) {
      const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
      await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${iconSvg(size, shape)}`);
      write(file, await page.screenshot({ omitBackground: true }));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  for (const name of OUTPUTS) console.log(`${path.join(outDir, name)}  ${fs.statSync(path.join(outDir, name)).size} bytes`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
