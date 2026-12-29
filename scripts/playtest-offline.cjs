/* Browser test of the installable offline package. Usage: node scripts/playtest-offline.cjs [dir, default docs] */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const DIR = path.resolve(process.argv[2] || 'docs');
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const PORT = 5290;
const ORIGIN = `http://localhost:${PORT}`;
const URL_ = `${ORIGIN}/BC1/`;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

function serve() {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, ORIGIN);
    const name = pathname.startsWith('/BC1/') ? pathname.slice(5) || 'index.html' : null;
    const file = name && path.join(DIR, name);
    if (!file || !file.startsWith(DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, () => resolve(server));
  });
}
const stop = (server) => new Promise((resolve) => {
  server.close(resolve);
  server.closeAllConnections();
});

/** Fraction of clearly different pixels in the top 30% (the title's logo, which holds still) of two screenshots. */
const difference = (page, a, b) => page.evaluate(async (shots) => {
  const [one, two] = await Promise.all(shots.map(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, Math.round(image.height * 0.3));
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  }));
  let changed = 0;
  for (let i = 0; i < one.length; i += 4) {
    if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 45) changed += 1;
  }
  return changed / (one.length / 4);
}, [a.toString('base64'), b.toString('base64')]);

async function run(browser, label, options) {
  let server = await serve();
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options });
  try {
    const errors = [];
    const outside = [];
    context.on('request', (r) => /^https?:|^wss?:/.test(r.url()) && !r.url().startsWith(`${ORIGIN}/`) && outside.push(r.url()));
    const page = await context.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const ready = () => page.waitForSelector('canvas', { timeout: 15000 });
    const controlled = () => page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 })
      .then(() => true, () => false);

    await page.goto(URL_);
    if (!(await controlled())) await page.reload();
    check(`${label}: a service worker controls the page`, await controlled());
    await ready();
    check(`${label}: game canvas exists online`, true);

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const response = await fetch(link.href);
      return { url: link.href, type: response.headers.get('content-type'), body: await response.json() };
    }).catch((e) => ({ error: e.message }));
    check(`${label}: manifest loads and parses`, manifest.body?.name === 'Coin Chase' && manifest.body.icons.length === 3, manifest.error || manifest.type);
    for (const icon of manifest.body?.icons ?? []) {
      const response = await context.request.get(new URL(icon.src, manifest.url).href);
      const png = await response.body();
      const isPng = png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
      const size = isPng ? `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}` : 'not a PNG';
      check(`${label}: ${icon.src} (${icon.purpose}) is a ${icon.sizes} PNG`, response.status() === 200 && size === icon.sizes, `${response.status()}, ${size}`);
    }

    const marker = `kept-${label}-${Date.now()}`;
    await page.evaluate((v) => localStorage.setItem('offline-test-marker', v), marker);

    // Offline for real: the browser is told so, and the server is gone too.
    await context.setOffline(true);
    await stop(server);
    server = null;
    errors.length = 0;
    const response = await page.reload();
    await ready();
    check(`${label}: reloads offline from the service worker`, response.ok() && response.fromServiceWorker());
    check(`${label}: game canvas exists offline`, (await page.locator('canvas').count()) === 1);
    check(`${label}: saved data survives an offline reload`, (await page.evaluate(() => localStorage.getItem('offline-test-marker'))) === marker);

    await page.waitForTimeout(2500);
    const title = await page.screenshot({ path: path.join(SHOTS, `offline-${label}.png`) });
    await page.waitForTimeout(700);
    const still = await difference(page, title, await page.screenshot());
    if (options.hasTouch) {
      // The title has no tap-anywhere: the middle of the screen must be harmless, then Play is tapped.
      const box = await page.locator('canvas').boundingBox();
      await page.touchscreen.tap(options.viewport.width / 2, options.viewport.height / 2);
      await page.waitForTimeout(700);
      const middle = await difference(page, title, await page.screenshot());
      console.log(`NOTE  ${label}: tap in the middle of the screen ${middle > 0.2 ? 'left' : 'did not leave'} the title`);
      if (middle <= 0.2) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * (486 / 540));
    } else {
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(1200);
    const after = await page.screenshot({ path: path.join(SHOTS, `offline-${label}-next.png`) });
    const moved = await difference(page, title, after);
    check(`${label}: gets past the title offline (${options.hasTouch ? 'tap Play' : 'Enter'})`, still < 0.05 && moved > 0.2,
      `${(still * 100).toFixed(1)}% changed while waiting, ${(moved * 100).toFixed(1)}% after input`);
    check(`${label}: no page or console errors offline`, errors.length === 0, errors.join(' | '));
    check(`${label}: no requests left the origin`, outside.length === 0, `${outside.length} ${outside.join(' ')}`.trim());
  } catch (error) {
    check(`${label}: run completed`, false, error.message);
  } finally {
    await context.close();
    if (server) await stop(server);
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    await run(browser, 'desktop', { viewport: { width: 1280, height: 720 } });
    await run(browser, 'phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  } finally {
    await browser.close();
  }
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
