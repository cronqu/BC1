/*
 * Measures how clearly the tops of what can be stood on show against the picture just above them.
 * Usage: node scripts/clarity-measure.cjs [base URL] [tag] [level ids, separated by commas]
 * In each level it stops at places spread along the route, and at every ledge in view compares the top edge with
 * the pixels just above it (WCAG luminance contrast, src/rules/contrast.ts). One number for a ledge: the middle
 * of its samples, so a coin or the hero in the way does not count.
 * Prints the number of ledges, the lowest, the median and how many are under 3, for each level, and writes
 * playtest-shots/clarity-contrast-<tag>.json. Needs the dev server.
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
  : ['practice', 'openingRace', ...WORLDS.map((w) => `world:${w}`), ...FLOORS.map((f) => `floor:${f}`), ...WORLDS.map((w) => `race:${w}`)];
const STOPS = 9;
const SAMPLES = 11; // places along each ledge
const LIP = [0, 4]; // game pixels below the top of the ledge,
const ABOVE = [-11, -5]; // and above it: clear of tufts of grass and rims of snow
const TOPS = 118; // the points and the hints cover the picture down to here
const NEAR = 70; // the hero, or Maya with the hero on her back, reaches this far to each side
const WANTED = 3;
const FEWEST = 10; // ledges for a number to mean something

/** Runs in the page: the contrast of every ledge in this picture. Null for a ledge with too few clear samples. */
async function sample({ png, ledges, view, samples, lip, above, tops: TOPS, near }) {
  const { contrastRatio, median } = await import('/src/rules/contrast.ts');
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const canvas = new OffscreenCanvas(image.width, image.height);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0);
  const k = view.scale;
  const mean = (x, y, [from, to]) => {
    const top = Math.round((y + from) * k);
    const { data } = c.getImageData(Math.round(x * k) - 1, top, 3, Math.max(1, Math.round((y + to) * k) - top));
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) sum[j] += data[i + j];
    return sum.map((v) => v / (data.length / 4));
  };
  return ledges.map((p) => {
    const found = [];
    for (let i = 0; i < samples; i++) {
      const wx = p.x + 6 + ((p.w - 12) * i) / (samples - 1);
      const x = wx - view.scrollX;
      const y = p.y - view.scrollY;
      if (x < 4 || x > view.width - 4 || y < TOPS || y > view.height - 8) continue;
      // The hero, or Maya under them, covers the edge here.
      if (Math.abs(wx - view.hero.x) < near && Math.abs(p.y - view.hero.y) < near) continue;
      // Another block right above: there is no picture to stand out from.
      if (ledges.some((o) => o !== p && o.h && wx > o.x - 3 && wx < o.x + o.w + 3 && p.y - 12 < o.y + o.h && p.y - 2 > o.y)) continue;
      const at = [x + view.x, y + view.y];
      found.push(contrastRatio(mean(...at, lip), mean(...at, above)));
    }
    return found.length >= 4 ? median(found) : null;
  });
}

/** Runs in the page: where the picture is, and the hero in it. */
const where = () => {
  const { view } = window.__coinChase.levelInfo();
  const { camera } = window.__coinChase.falling();
  const { x, y } = window.__coinChase.getState();
  return { ...view.picture, scrollX: camera.x, scrollY: camera.y, scale: window.innerHeight / view.height, hero: { x, y } };
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const all = {};
  for (const id of LEVELS) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`${BASE}/?level=${id}`);
    await page.waitForFunction((want) => window.__coinChase?.getState()?.levelId === want, id, { timeout: 30000 });
    if (id.startsWith('race:') || id === 'openingRace') {
      await page.evaluate(() => (window.__coinChase.race.setSpeedMultiplier(0.02), window.__coinChase.race.skipCountdown()));
    }
    await page.waitForTimeout(2500);
    const level = await page.evaluate(() => window.__coinChase.levelInfo());
    const ledges = [...level.platforms, ...level.oneWay.map((p) => ({ ...p, h: 0 }))];
    const route = level.race ? level.race.racers[0].path : level.coins;
    const stops = [level.spawn];
    for (let i = 1; i < STOPS; i++) {
      const near = route[Math.floor(((route.length - 1) * i) / (STOPS - 1))];
      const under = ledges.filter((p) => near.x > p.x + 14 && near.x < p.x + p.w - 14 && p.y >= near.y - 4).sort((a, b) => a.y - b.y)[0];
      if (under) stops.push({ x: near.x, y: under.y });
    }
    const seen = new Map();
    for (const stop of stops) {
      await page.evaluate((s) => window.__coinChase.teleport(s.x, s.y), stop);
      await page.waitForTimeout(700);
      // The picture and the place of the camera must belong together: try again while the camera is on its way.
      let [png, view] = [null, null];
      for (let tries = 0; tries < 12; tries++) {
        const before = await page.evaluate(where);
        png = (await page.screenshot()).toString('base64');
        view = await page.evaluate(where);
        if (Math.abs(before.scrollX - view.scrollX) + Math.abs(before.scrollY - view.scrollY) < 0.6) break;
        await page.waitForTimeout(400);
      }
      const ratios = await page.evaluate(sample, { png, ledges, view, samples: SAMPLES, lip: LIP, above: ABOVE, tops: TOPS, near: NEAR }).catch((e) => (console.error(id, e.message), []));
      ratios.forEach((r, i) => r !== null && !seen.has(i) && seen.set(i, r));
    }
    const values = [...seen.values()].sort((a, b) => a - b);
    const mid = values.length % 2 ? values[values.length >> 1] : (values[values.length / 2 - 1] + values[values.length / 2]) / 2;
    all[id] = { ledges: values.length, lowest: values[0], median: mid, under: values.filter((v) => v < WANTED).length, each: Object.fromEntries([...seen].map(([i, r]) => [`${ledges[i].x},${ledges[i].y},${ledges[i].w}`, +r.toFixed(2)])) };
    console.log(`${id.padEnd(18)} ledges ${String(values.length).padStart(3)}  lowest ${values[0]?.toFixed(2)}  median ${mid?.toFixed(2)}  under ${WANTED}: ${all[id].under}`);
    await context.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(SHOTS, `clarity-contrast-${TAG}.json`), JSON.stringify(all, null, 1));
  // The Mansion is one world of a lobby and five kinds of floor, each with only a few ledges: they count together.
  const counts = {};
  for (const [id, { ledges }] of Object.entries(all)) {
    const world = id.startsWith('floor:') ? 'world:mansion' : id;
    counts[world] = (counts[world] ?? 0) + ledges;
  }
  const few = Object.entries(counts).filter(([, n]) => n < FEWEST).map(([id]) => id);
  if (few.length) console.log(`fewer than ${FEWEST} ledges: ${few.join(', ')}`);
  process.exit(few.length ? 1 : 0);
})();
