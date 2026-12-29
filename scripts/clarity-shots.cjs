/*
 * Pictures of every level at the same spots, for comparing how clearly the play area stands out.
 * Usage: node scripts/clarity-shots.cjs [base URL] [tag] [level ids, separated by commas]
 * Phone pictures (844 by 390, touch, scale 2) at three spots along the route, and one at 1280 by 720.
 * Writes playtest-shots/clarity-<tag>-<level>-<spot>.png.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
const TAG = process.argv[3] || 'after';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const WORLDS = ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary', 'mansion'];
const FLOORS = ['clockTower', 'attic', 'basement', 'kitchen', 'ballroom'];
const LEVELS = process.argv[4]
  ? process.argv[4].split(',')
  : ['practice', 'openingRace', ...WORLDS.map((w) => `world:${w}`), ...FLOORS.map((f) => `floor:${f}`), ...WORLDS.map((w) => `race:${w}`), 'slides'];
const SETTLE_MS = 1500;

/** The start, and two places further on, standing on something. The same for every run of the script. */
function spots(level) {
  const tops = [...level.platforms, ...level.oneWay];
  const under = (x, y) => tops.filter((p) => x > p.x + 14 && x < p.x + p.w - 14 && p.y >= y - 4).sort((a, b) => a.y - b.y)[0];
  const list = [{ name: 'a', x: level.spawn.x, y: level.spawn.y }];
  const route = level.race ? level.race.racers[0].path : level.coins;
  for (const [name, at] of [['b', 0.38], ['c', 0.72]]) {
    for (let i = Math.floor(route.length * at); i < route.length; i++) {
      const floor = under(route[i].x, route[i].y);
      if (!floor || floor.y - route[i].y > 130) continue;
      list.push({ name, x: route[i].x, y: floor.y });
      break;
    }
  }
  return list;
}

const errors = [];
async function open(browser, url, touch) {
  const context = await browser.newContext({
    viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch,
  });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}${url}`);
  await page.waitForFunction(() => window.__coinChase);
  return { context, page };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const id of LEVELS) {
    const file = (spot) => path.join(SHOTS, `clarity-${TAG}-${id.replace(':', '-')}-${spot}.png`);
    if (id === 'slides') {
      const { context, page } = await open(browser, '/?scene=Slides', true);
      await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Slides');
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({ path: file('a') });
      await context.close();
      continue;
    }
    for (const touch of [true, false]) {
      const { context, page } = await open(browser, `/?level=${id}`, touch);
      await page.waitForFunction((want) => window.__coinChase.getState()?.levelId === want, id, { timeout: 30000 });
      if (id.startsWith('race:') || id === 'openingRace') {
        await page.evaluate(() => (window.__coinChase.race.setSpeedMultiplier(0.02), window.__coinChase.race.skipCountdown()));
      }
      const all = spots(await page.evaluate(() => window.__coinChase.levelInfo()));
      for (const spot of touch ? all : all.slice(1, 2)) {
        await page.evaluate((s) => window.__coinChase.teleport(s.x, s.y), spot);
        await page.waitForTimeout(spot.name === 'a' ? SETTLE_MS * 2.2 : SETTLE_MS);
        await page.screenshot({ path: file(touch ? spot.name : 'wide') });
      }
      await context.close();
    }
    console.log(`${id} done`);
  }
  await browser.close();
  console.log(errors.length ? `errors: ${[...new Set(errors)].join(' | ')}` : 'no page errors');
})();
