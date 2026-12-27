#!/usr/bin/env node
// Opens a browser game at desktop and phone sizes, plays with a few key presses and taps,
// saves screenshots and reports problems.
// Usage: node smoke-test.cjs <file.html | URL> [--out folder] [--portrait]
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

function loadPlaywright() {
  for (const base of [process.cwd(), __dirname]) {
    try {
      return require(require.resolve('playwright', { paths: [base] }));
    } catch {}
  }
  try {
    const { execSync } = require('child_process');
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  } catch {
    console.error('Playwright not found. Install it with: npm i -D playwright && npx playwright install chromium');
    process.exit(2);
  }
}

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt >= 0 ? args[outAt + 1] : 'smoke-shots';
const target = args.find((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1));
if (!target || !out) {
  console.error('Usage: node smoke-test.cjs <file.html | URL> [--out folder] [--portrait]');
  process.exit(2);
}
const url = /^https?:/.test(target) ? target : pathToFileURL(path.resolve(target)).href;
const phone = args.includes('--portrait') ? { width: 390, height: 844 } : { width: 844, height: 390 };
const sizes = [
  { name: 'desktop', viewport: { width: 1280, height: 720 } },
  { name: 'phone', viewport: phone, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
];

// Share of the picture that differs from its most common colour.
async function detail(page, png) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 90;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 160, 90);
    const d = x.getImageData(0, 0, 160, 90).data;
    const seen = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4);
      seen.set(k, (seen.get(k) || 0) + 1);
    }
    return 1 - Math.max(...seen.values()) / (160 * 90);
  }, png.toString('base64'));
}

(async () => {
  const { chromium } = loadPlaywright();
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  let problems = 0;
  for (const { name, ...options } of sizes) {
    const found = new Set();
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.on('pageerror', (e) => found.add('page error: ' + e.message));
    page.on('console', (m) => m.type() === 'error' && found.add('console error: ' + m.text()));
    page.on('requestfailed', (r) => found.add('request failed: ' + r.url()));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(url).host) found.add('outside request: ' + r.url());
    });
    const shot = async (label) => {
      const png = await page.screenshot({ path: path.join(out, `${name}-${label}.png`) });
      if ((await detail(page, png)) < 0.005) found.add(`screen looks blank (${label})`);
    };
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(1000);
      await shot('1-start');
      const { width, height } = options.viewport;
      const press = (x, y) => (options.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
      const start = page.getByRole('button', { name: /start|play|begin|go/i }).first();
      if (await start.isVisible().catch(() => false)) await start.click({ timeout: 2000 }).catch(() => found.add('start button could not be pressed'));
      else await press(width / 2, height / 2);
      await page.waitForTimeout(800);
      await shot('2-after-start');
      if (options.hasTouch) {
        for (const [x, y] of [[0.15, 0.8], [0.85, 0.8], [0.5, 0.5], [0.3, 0.6], [0.7, 0.4]]) {
          await press(width * x, height * y);
          await page.waitForTimeout(300);
        }
      } else {
        for (const key of ['ArrowRight', 'Space', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) {
          await page.keyboard.down(key);
          await page.waitForTimeout(400);
          await page.keyboard.up(key);
        }
      }
      await shot('3-playing');
      const over = await page.evaluate((w) => document.documentElement.scrollWidth - w, width);
      if (over > 1) found.add(`page scrolls sideways by ${over} px`);
      const fps = await page.evaluate(() => new Promise((done) => {
        let n = 0;
        const t0 = performance.now();
        const tick = (t) => (n++, t - t0 < 1000 ? requestAnimationFrame(tick) : done(Math.round((n * 1000) / (t - t0))));
        requestAnimationFrame(tick);
      }));
      console.log(`${name}: ${found.size ? found.size + ' problem(s)' : 'ok'}, about ${fps} frames per second in this test browser`);
    } catch (e) {
      found.add('could not finish: ' + e.message.split('\n')[0]);
      console.log(`${name}: did not finish`);
    }
    for (const f of found) console.log('  - ' + f);
    problems += found.size;
    await context.close();
  }
  await browser.close();
  console.log(`Screenshots: ${path.resolve(out)} (look at them; this script cannot judge how the game looks or plays)`);
  process.exit(problems ? 1 : 0);
})();
