/*
 * Browser playtest of World 3, Meadowmere. Usage: node scripts/playtest-normal.cjs [base URL]
 * ONLY=main,portals runs just those parts.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const G = 420;
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
};

/** A page with the Ice driver, pointed at this world. */
async function open(browser, size, query = 'level=world:normal', touch = size === 'phone') {
  const context = await browser.newContext(SIZES[size]);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?${query}`);
  await page.waitForFunction(() => window.__coinChase);
  await page.waitForTimeout(700);
  const d = await driver(page, context, touch);
  d.page = page;
  d.hook = (fn, arg) => page.evaluate(fn, arg);
  d.shot = (name) => page.screenshot({ path: path.join(SHOTS, `normal-${name}.png`) });
  d.fresh = async () => {
    await d.releaseAll();
    await d.hook(() => window.__coinChase.newGame('world:normal'));
    await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'world:normal');
    await d.wait(500);
  };
  d.load = async (q) => {
    await d.releaseAll();
    await page.goto(`${BASE}/?${q}`);
    await page.waitForFunction(() => window.__coinChase);
    await d.wait(900);
  };
  d.close = () => context.close();
  return d;
}

// ----- Moves shared by the runs -----

/** Waits for a moving or swinging platform to be somewhere. */
async function platform(d, id, test, ms = 9000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await d.state();
    if (!s || s.alerting || s.levelId !== 'world:normal') return false;
    const m = (await d.elements()).movers.find((q) => q.id === id);
    if (m && test(m.x)) return true;
    await d.wait(16);
  }
  return false;
}

/** Up (or down) a ladder or rope. */
async function climb(d, x, toY, key = 'up') {
  await d.walk(x, { tolerance: 14 });
  await d.press(key);
  const ok = await d.until((s) => (key === 'up' ? s.y <= toY + 1 : s.y >= toY - 1 && !s.onLadder), 4000);
  await d.releaseAll();
  await d.wait(150);
  return ok;
}

async function raft(d, id, from, onAt, offAt, landing) {
  await d.walk(from);
  await platform(d, id, (x) => x > onAt.far);
  if (!(await platform(d, id, (x) => x < onAt.near))) return;
  await d.walk(offAt.stand);
  if (!(await platform(d, id, (x) => x > offAt.far))) return;
  await d.walk(landing, { stop: false });
}

/** Stepping stones: each step is [where to jump from, its height, where to land]. */
async function stones(d, list) {
  for (const [from, to] of list) {
    const s = await d.state();
    if (s.x > to - 30 || s.alerting) continue;
    await d.walk(from, { tolerance: 16 });
    await d.hop(to, G);
  }
}

/** From the bank, board a swing as it comes near and step off once it has swung across. */
async function swingAcross(d, { id, stand, near, take, far, landY, landX }) {
  await d.walk(stand);
  await platform(d, id, (x) => x > near + 100);
  if (!(await platform(d, id, (x) => x < near))) return false;
  await d.press('right');
  await d.press('jump');
  await d.until((q) => q.x > take, 2000);
  await d.release('right');
  await d.until((q) => q.riding === id, 2000);
  await d.release('jump');
  const riding = (await d.state()).riding === id;
  await platform(d, id, (x) => x > far);
  await d.press('right');
  await d.press('jump');
  const off = await d.until((q) => q.onGround && Math.abs(q.y - landY) < 3 && q.x > landX, 3000);
  await d.releaseAll();
  return riding && off;
}

const TREE_SWING = { id: 'treeSwing', stand: 8035, near: 8062, take: 8070, far: 8245, landY: G, landX: 8360 };

async function lever(d) {
  await d.walk(4610, { tolerance: 20 });
  await d.tap('action');
  await d.wait(600);
}

/** The main path, start to far end, as [name, where it ends, how]. Every part can be tried again. */
function mainParts(d) {
  return [
    ['orchard', 1090, () => d.walk(1090, { jumps: [580, 662], stop: false })],
    ['ford stones', 1520, () => stones(d, [[1132, 1250], [1272, 1390], [1412, 1540]])],
    ['deep stepping stones', 2180, () => stones(d, [[1735, 1872], [1896, 2032], [2056, 2190]])],
    ['first raft', 2660, () => raft(d, 'raft1', 2340, { far: 2470, near: 2384 }, { stand: 2440, far: 2505 }, 2670)],
    ['farm ladder', 3290, async () => {
      if ((await d.state()).x < 2900) await climb(d, 2882, 270);
      await d.walk(3290, { stop: false });
    }],
    ['helpers', 4520, () => d.walk(4520, { stop: false })],
    ['lever bridge', 5230, async () => {
      if ((await d.state()).x < 4700) await lever(d);
      await d.walk(5230, { jumps: [4640], stop: false });
    }],
    ['past the star ledge', 5720, () => d.walk(5720, { stop: false })],
    ['second raft', 6090, () => raft(d, 'raft2', 5745, { far: 5890, near: 5784 }, { stand: 5850, far: 5915 }, 6095)],
    ['ladder after the raft', 6400, async () => {
      if ((await d.state()).x < 6160) await climb(d, 6142, 280);
      await d.walk(6400, { stop: false });
    }],
    ['oak wood', 7110, () => d.walk(7110, { stop: false })],
    ['the house', 7425, async () => {
      await d.walk(7430);
      await d.tap('action');
      await d.wait(400);
    }],
    ['out of the wood', 8000, () => d.walk(8000, { stop: false })],
    ['swing into town', 8370, () => swingAcross(d, TREE_SWING)],
    ['rooftops', 9130, async () => {
      if ((await d.state()).x < 8500) await climb(d, 8482, 270);
      let s = await d.state();
      if (s.y < 280) {
        await d.walk(8645);
        await d.hop(8790, 270);
        await d.walk(8855);
        await d.hop(9000, 270);
      }
      await d.walk(9140, { stop: false });
    }],
    ['washing-line rope', 9500, async () => {
      if ((await d.state()).x < 9240) await climb(d, 9222, 280);
      await d.walk(9520, { stop: false });
    }],
    ['under the line swing', 9860, () => d.walk(9860, { stop: false })],
    // A bot that paused on a plank is down in the cellar, and jumps out at its far side.
    ['old planks', 10240, async () => d.walk(10240, { stop: false, jumps: (await d.state()).y > 440 ? [10150] : [] })],
    ['market', 10800, () => d.walk(10800, { stop: false })],
  ];
}

// ----- Checks -----

async function dataChecks(d) {
  const level = await d.info();
  const problems = await d.hook(async () => {
    const v = await import('/src/levels/validate.ts');
    const n = await import('/src/levels/normal.ts');
    const r = await import('/src/levels/normalRace.ts');
    return [...v.validateLevel(n.normalWorld), ...v.validateLevel(r.normalRace)];
  });
  check('the world and its race pass validate', problems.length === 0, problems.join('; '));
  const house = level.houses[0];
  const main = level.coins.filter((c) => c.id.startsWith('m')).length;
  const total = level.coins.length;
  const before = level.coins.filter((c) => c.x < house.x);
  const mainBefore = before.filter((c) => c.id.startsWith('m')).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : s.coins), 0);
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}, secrets ${bonus}; width ${level.width}`);
  check('coins and stash are worth at least 150', total + 50 >= 150, `${total + 50}`);
  check('before the house: at most 30 main coins and 40 in all with secrets', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('exactly 3 portal spots', level.portalSpots.length === 3);
  check('2 secrets of different kinds, left of the house', level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind && level.secrets.every((s) => s.x < house.x));
  const at = house.x / level.width;
  check('the house stands about two thirds of the way, with the stash inside', at > 0.62 && at < 0.72 && level.stash.x > house.x && level.stash.x < house.x + house.w, `${(at * 100).toFixed(0)}%`);
  check('no ice, quicksand, storms or traps', ![...level.platforms, ...level.oneWay].some((p) => p.surface === 'ice') && !level.quicksand && !level.storms && !level.traps);
  const groves = level.decor.filter((q) => q.kind === 'grove').map((q) => q.x);
  check('forest pieces stand at least 230 apart', groves.every((x, i) => !i || x - groves[i - 1] >= 230));

  const solids = [
    ...level.platforms,
    ...level.oneWay,
    { x: house.x - 18, y: house.y - house.h - 26, w: house.w + 36, h: 26 },
    { x: house.x, y: house.y - house.h, w: 16, h: house.h - 70 },
    { x: house.x + house.w - 16, y: house.y - house.h, w: 16, h: house.h - 70 },
  ];
  const buried = level.coins.filter((c) => solids.some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h));
  check('no coin is inside a wall, roof or platform', buried.length === 0, buried.map((c) => `${c.id}@${c.x},${c.y}`).join(' '));
  const floors = [
    ...level.platforms,
    ...level.oneWay,
    ...level.crumbling,
    ...level.bridges,
    ...level.movers.map((m) => ({ x: m.x, y: m.y, w: m.toX - m.x + m.w })),
    ...level.swings.map((s) => ({ x: s.pivotX - 170, y: s.pivotY + s.length, w: 340 })),
    { x: house.x - 18, y: house.y - house.h - 26, w: house.w + 36 },
  ];
  const far = level.coins.filter((c) => !floors.some((p) => c.x > p.x - 110 && c.x < p.x + p.w + 110 && p.y - c.y >= -40 && p.y - c.y <= 170));
  check('every coin is within a jump of somewhere to stand', far.length === 0, far.map((c) => c.id).join(' '));
  return level;
}

/** The main path from the start to the far end with real keys. */
async function mainRun(d) {
  await d.fresh();
  await d.shot('01-start');
  const shots = { orchard: '02-orchard', 'ford stones': '03-ford', 'deep stepping stones': '04-stones' };
  const parts = mainParts(d);
  // Keep the thief away: this run is about the path. The score is checked separately.
  const quiet = () => d.hook(() => window.__coinChase.setScore(0));
  let lost = 0;
  for (const [name, goal, run] of parts) {
    let tries = 0;
    let here = false;
    let s;
    while (tries < 4 && !here) {
      tries += 1;
      await quiet();
      const before = (await d.state()).lives;
      await run();
      await d.releaseAll();
      await d.wait(200);
      s = await d.state();
      const hurt = before - s.lives;
      lost += hurt;
      here = s.x >= goal - 45;
      if (hurt) await d.wait(1200);
    }
    check(`main path: ${name}`, here, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}, ${tries} tr${tries === 1 ? 'y' : 'ies'}`);
    if (shots[name]) await d.shot(shots[name]);
    if (!here) {
      // Carry on from the start of the next part, so later sections are still tried.
      await d.teleport(goal, 200, 1200);
    }
    await d.hook((full) => window.__coinChase.setLives(full), FULL);
  }
  console.log(`      lives lost on the way: ${lost}; coins collected: ${(await d.state()).collected}`);
}

/** What each thing does, shown one at a time, with pictures. */
async function elements(d) {
  await d.fresh();
  // Haystack steps and the hens.
  await d.teleport(410);
  await d.shot('05-hens-calm');
  const before = await d.state();
  await d.walk(530);
  await d.wait(350);
  await d.shot('06-hens-scatter');
  check('hens scatter without hurting anyone', (await d.state()).lives === before.lives);

  await d.teleport(2350);
  await platform(d, 'raft1', (x) => x > 2440 && x < 2480);
  await d.shot('07-first-raft');
  await d.teleport(2350);
  await platform(d, 'raft1', (x) => x > 2500);
  await platform(d, 'raft1', (x) => x < 2384);
  await d.walk(2440);
  const riding = (await d.state()).riding;
  check('the raft carries the hero', riding === 'raft1' && (await platform(d, 'raft1', (x) => x > 2505)) && (await d.state()).riding === 'raft1');

  await d.teleport(2760);
  await d.shot('08-farm');
  await climb(d, 2882, 270);
  await d.shot('09-ladder-top');
  check('the ladder reaches the top of the farm bank', (await d.state()).y === 270);
  check('the other ladder lets the hero go back', await (async () => {
    await d.teleport(3320);
    return (await climb(d, 3218, 270)) && (await climb(d, 3218, G, 'down'));
  })());

  await d.teleport(3700);
  await d.shot('10-helpers');
  await d.fresh();
  await d.teleport(3700);
  await d.hook(() => window.__coinChase.setScore(25));
  await d.press('right');
  const hit = await d.until((s) => s.bumps >= 1, 6000);
  await d.releaseAll();
  await d.wait(900);
  const s = await d.state();
  check('walking into a helper costs coins, not a life, and the hero stays nearby', hit && s.lives === FULL && s.score < 25 && s.x > 3700 && s.x < 3940, `x ${s.x.toFixed(0)}, score ${s.score}`);
  await d.calm();
  await d.teleport(3700);
  const bumped = (await d.state()).bumps; // the one just shown
  await d.walk(4520, { stop: false });
  check('both helpers can be jumped over', (await d.state()).lives === FULL && (await d.state()).bumps === bumped);

  // The lever: without it the high bank cannot be reached, with it the bridge slides out.
  await d.fresh();
  await d.teleport(4640);
  await d.press('right');
  await d.until((q) => q.x > 4670, 1500);
  await d.press('jump');
  await d.wait(350);
  await d.release('jump');
  await d.until((q) => q.x > 4730 && q.onGround, 1500);
  await d.press('jump');
  await d.wait(3000);
  await d.releaseAll();
  let q = await d.state();
  check('without the lever the bank cannot be reached, and nothing is lost', q.x < 5040 && q.lives === FULL && q.bumps === 0, `x ${q.x.toFixed(0)} y ${q.y.toFixed(0)}`);
  await d.shot('11-ditch-before');
  await d.teleport(4560);
  await lever(d);
  check('the lever slides the bridge out', (await d.info()).bridgesOpen.includes('plankBridge'));
  await d.shot('12-bridge');
  await d.walk(5100, { jumps: [4640], stop: false });
  q = await d.state();
  check('the bridge leads to the high bank', q.x >= 5060 && q.lives === FULL && q.bumps === 0, `x ${q.x.toFixed(0)}`);

  await d.fresh();
  await d.teleport(8000);
  await d.shot('13-tree-swing');
  check('the first swing carries the hero over the dip', await swingAcross(d, TREE_SWING));

  await d.teleport(8420);
  await d.shot('14-town');
  await climb(d, 8482, 270);
  await d.walk(8645);
  await d.shot('15-rooftops');

  await d.teleport(9160);
  await d.shot('16-washing-lines');
  check('a rope climbs the town wall', (await climb(d, 9222, 280)) && (await d.state()).y === 280);

  // The second swing, over a helper, from its landing ledge.
  await d.calm();
  await d.teleport(9525, 326);
  await d.walk(9550, { tolerance: 16 });
  await platform(d, 'lineSwing', (x) => x > 9640);
  await platform(d, 'lineSwing', (x) => x < 9532);
  await d.press('jump');
  await d.press('right');
  await d.until((s2) => s2.x > 9570, 1500);
  await d.release('right');
  const boarded = await d.until((s2) => s2.riding === 'lineSwing', 1500);
  await d.release('jump');
  await d.shot('17-line-swing');
  await platform(d, 'lineSwing', (x) => x > 9742);
  await d.press('right');
  await d.press('jump');
  await d.until((s2) => s2.x > 9815, 2000);
  await d.release('right');
  const landed = await d.until((s2) => s2.onGround && s2.x > 9790 && s2.y >= 316 && s2.y <= 328, 3000);
  await d.releaseAll();
  check('the second swing carries the hero from one ledge to the other', boarded && landed && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `boarded ${boarded}, x ${(await d.state()).x.toFixed(0)}`);

  // Walking off either side of either ledge, or letting go of the swing part way, lands on clear grass.
  for (const [name, x, dir] of [['left ledge, towards the swing', 9540, 'right'], ['left ledge, backwards', 9540, 'left'], ['right ledge, towards the swing', 9840, 'left']]) {
    await d.fresh();
    await d.teleport(x, 326);
    await d.press(dir);
    const down = await d.until((q) => q.onGround && q.y === G, 2000);
    await d.releaseAll();
    await d.wait(3000);
    const q = await d.state();
    check(`stepping off the ${name} is safe`, down && q.lives === FULL && q.bumps === 0 && q.y === G, `x ${q.x.toFixed(0)} y ${q.y.toFixed(0)}, lives ${q.lives}`);
  }
  await d.fresh();
  const near = (await d.elements()).helpers.filter((h) => h.x > 9300 && h.x < 10100);
  check('no helper patrols anywhere near the second swing', near.length === 0, near.map((h) => h.x.toFixed(0)).join(', '));

  await d.calm();
  await d.teleport(9950, G, 100);
  const broke = await d.until((s2) => s2.y > 470 && s2.onGround, 3000);
  await d.shot('18-planks-broken');
  check('old planks break under a still hero, onto a safe floor', broke && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
  // Out of the cellar and well away, then they mend.
  await d.teleport(9600);
  await d.wait(3600);
  const planks = (await d.elements()).crumbling.map((c) => c.state);
  check('the planks come back', planks.every((c) => c === 'whole'), planks.join(' '));
}

async function forest(d, tag) {
  await d.fresh();
  await d.teleport(6480);
  await d.shot(`${tag}-19-forest`);
  const sneaked = await d.walk(7430);
  const inside = await d.state();
  check(`${tag}: the wood can be crossed into the house`, sneaked && inside.lives === FULL && inside.bumps === 0, `x ${inside.x.toFixed(0)}, lives ${inside.lives}`);
  await d.calm();
  await d.wait(150);
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(`${tag}-20-stash`);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  await d.calm();
  // There is a helper just past the house: the bot may mistime it, so it has a second and third go.
  let left = false;
  let tries = 0;
  while (!left && tries < 3) {
    tries += 1;
    await d.calm();
    left = await d.walk(7990, { stop: false });
    await d.wait(1200);
  }
  check(`${tag}: the hero can leave the house and carry on`, left, `x ${(await d.state()).x.toFixed(0)}, ${tries} tries`);
  await d.calm();
  // Set off as that helper starts towards the hero, so they meet head on. Caught up from behind, or met at the
  // turn of its patrol, the bot's jump can come down on it, which says nothing about whether the way is open.
  const helperX = async () => (await d.elements()).helpers.find((h) => h.x > 7630 && h.x < 7790).x;
  let was = await helperX();
  for (const end = Date.now() + 15000; Date.now() < end; ) {
    await d.wait(16);
    const x = await helperX();
    if (x > was && x < 7705) break;
    was = x;
  }
  const back = await d.walk(7110);
  check(`${tag}: and can walk back out the way they came`, back && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
}

async function portals(d, level) {
  const near = [
    async () => {
      await d.walk(level.portalSpots[0].x, { tolerance: 16 });
    },
    async () => {
      await d.teleport(8720);
      await d.walk(level.portalSpots[1].x, { tolerance: 16 });
    },
    async () => {
      await d.teleport(8800, 270);
      await d.walk(8780, { tolerance: 16 });
      await d.hop(8805, 176);
    },
  ];
  // A spot a little way off, from where only the motes and the scenery should give it away.
  const clue = [[310, G], [8860, G], [8575, 270]];
  const inTheWay = level.portalSpots.flatMap((p, i) =>
    level.coins.filter((c) => Math.abs(c.x - p.x) < 80 && c.y > p.y - 115 && c.y < p.y + 10).map((c) => `${c.id} at spot ${i + 1}`));
  check('no coin lies over or beside a portal spot', inTheWay.length === 0, inTheWay.join(', '));
  for (let i = 0; i < 3; i++) {
    const spot = level.portalSpots[i];
    await d.load(`level=world:normal&portalSpot=${i}`);
    await d.teleport(...clue[i]);
    await d.wait(1600);
    const far = await d.hook(() => window.__coinChase.portal());
    check(`portal spot ${i + 1}: its motes show from a little way off`, far.present && far.motes > 0, `motes ${far.motes}`);
    await d.shot(`21-portal-${i + 1}-clue`);
    await d.load(`level=world:normal&portalSpot=${i}`);
    await near[i]();
    await d.wait(900);
    const s = await d.state();
    await d.shot(`21-portal-${i + 1}`);
    const there = Math.abs(s.x - spot.x) < 40 && Math.abs(s.y - spot.y) < 3;
    check(`portal spot ${i + 1} is reached by real keys`, there && s.lives === FULL && s.bumps === 0, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    await d.tap('action');
    await d.wait(600);
    const p = await d.hook(() => window.__coinChase.portal());
    check(`portal spot ${i + 1}: the portal is there and opens`, p.present && p.spot === i && p.panelOpen, `motes ${p.motes}`);
  }
}

async function secrets(d) {
  const secret = async (id) => (await d.hook(() => window.__coinChase.secrets())).find((s) => s.id === id);
  const poll = async (id, test, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (test(await secret(id))) return true;
      await d.wait(30);
    }
    return false;
  };

  await d.fresh();
  await d.teleport(3300);
  await d.walk(3345, { tolerance: 16 });
  await d.hop(3380, 330);
  await d.walk(3430, { tolerance: 16 });
  check('cow bells: stepping up to them starts the game', (await secret('normal-cowbells')).playing);
  await poll('normal-cowbells', (s) => s.game.lit !== null, 4000);
  await d.shot('22-secret-bells');
  await poll('normal-cowbells', (s) => s.game.stage === 'answer', 9000);
  const start = (await d.state()).score;
  for (let guard = 0; guard < 8; guard++) {
    const g = (await secret('normal-cowbells')).game;
    if (g.stage !== 'answer') break;
    // Straight under the bell: the careful walk is too slow for the twelve seconds the bells wait.
    const bell = g.chimes[g.order[g.step]].x;
    const until = Date.now() + 2500;
    while (Date.now() < until) {
      const me = await d.state();
      const ahead = bell - me.x - me.vx * 0.1;
      if (Math.abs(bell - me.x) < 14 && Math.abs(me.vx) < 40) break;
      await d.steer(Math.abs(ahead) < 10 ? 0 : Math.sign(ahead));
    }
    await d.releaseAll();
    const was = `${g.step}/${g.misses}/${g.stage}`;
    await d.press('jump');
    await poll('normal-cowbells', (q) => `${q.game.step}/${q.game.misses}/${q.game.stage}` !== was, 1500);
    await d.release('jump');
    await d.until((q) => q.onGround, 2500);
    await d.wait(120);
  }
  await d.wait(500);
  let now = await secret('normal-cowbells');
  if (!now.finished) console.log(`      bells: ${JSON.stringify(now.game)} hero ${JSON.stringify(await d.state())}`);
  check('cow bells: the right order pays 3', now.finished && now.paid === 3 && (await d.state()).score === start + 3, `paid ${now.paid}`);

  await d.teleport(5250);
  await d.shot('23-star-ledge');
  await d.walk(5290, { tolerance: 16 });
  await d.hop(5345, 326);
  check('meadow dash: the star pad starts it', (await secret('normal-dash')).playing);
  await d.shot('24-secret-dash');
  const base = (await d.state()).score;
  // Run to each coin in turn, jumping for the high ones.
  const end = Date.now() + 9000;
  let jumping = 0;
  while (Date.now() < end) {
    now = await secret('normal-dash');
    if (!now.playing || !now.game.coins.length) break;
    const me = await d.state();
    const next = [...now.game.coins].sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
    const dx = next.x - me.x;
    await d.steer(Math.abs(dx) < 8 ? 0 : Math.sign(dx));
    if (next.y < 370 && Math.abs(dx) < 45 && me.onGround) {
      await d.press('jump');
      jumping = Date.now() + 350;
    } else if (Date.now() > jumping) await d.release('jump');
    await d.wait(16);
  }
  await d.releaseAll();
  await d.wait(150);
  now = await secret('normal-dash');
  check('meadow dash: catching the trail pays 4', now.finished && now.paid === 4 && (await d.state()).score === base + 4 && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `paid ${now.paid}`);
}

async function neverStuck(d, level) {
  const near = (l, r, y, m, s) => s.x > l - m && s.x < r + m && Math.abs(y - s.y) < 80;
  const safe = (s) =>
    s.onGround &&
    !level.helpers.some((h) => near(h.x1, h.x2, h.y, 80, s)) &&
    [...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x && s.x <= p.x + p.w);
  for (const [name, stand, x] of [
    ['first deep stone gap', 1735, 1795],
    ['second stone gap', 1875, 1955],
    ['third stone gap', 2035, 2115],
    ['raft pit', 5740, 5830],
  ]) {
    await d.fresh();
    await d.teleport(stand);
    // Over the raft's water: wait until the raft is at the far end, then drop in behind it.
    if (name === 'raft pit') await platform(d, 'raft2', (at) => at > 5915);
    await d.teleport(x, G, 50);
    const fell = await d.until((s) => s.lives < FULL, 8000);
    await d.wait(1300);
    const s = await d.state();
    check(`${name}: one life, back on safe ground just before it`, fell && s.lives === FULL - 1 && safe(s) && s.x < x && s.x > x - 260, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
  }
  // Safe dips: hop out again, both ways.
  await d.fresh();
  for (const [name, x, left, right] of [
    ['ford, between the stones', 1320, null, null],
    ['under the first raft', 2500, 2380, 2620],
    ['lever ditch', 4900, 4800, null],
    ['under the tree swing', 8210, 8060, 8360],
    ['cellar under the planks', 10050, 9900, 10200],
  ]) {
    let ok = true;
    for (const [dir, goal] of [['left', left], ['right', right]]) {
      // The lever ditch is left only the way it was entered, until the bridge is out.
      if (goal === null && name === 'lever ditch') continue;
      await d.calm();
      await d.teleport(x, 478, 300);
      await d.press(dir);
      let out = false;
      const end = Date.now() + 9000;
      while (Date.now() < end && !out) {
        await d.press('jump');
        await d.wait(300);
        await d.release('jump');
        // Look again only once landed, so a held direction cannot carry the bot on past the next pit.
        await d.until((q) => q.onGround, 1500);
        const s = await d.state();
        // Wait out the planks: they come back once the hero has moved away.
        out = s.y <= G + 2 && s.onGround && (goal === null ? Math.abs(s.x - x) > 130 : dir === 'left' ? s.x < goal : s.x > goal);
      }
      await d.releaseAll();
      ok = ok && out;
      if (!out) console.log(`      ${name} ${dir}: at ${JSON.stringify(await d.state())}`);
    }
    check(`${name}: the hero can get out`, ok && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
  }
  await d.fresh();
  await d.teleport(10600);
  await d.press('right');
  await d.until((s) => s.x > level.width - 20, 4000);
  await d.releaseAll();
  await d.shot('25-far-end');
  check('the far end can be reached and walked back from', (await d.walk(10250, { ms: 8000 })) && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
}

async function hundred(d) {
  await d.load(`level=world:normal&score=60&lives=${FULL}`);
  await d.teleport(7110);
  await d.walk(7430);
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2500);
  await d.wait(300);
  await d.shot('26-alert');
  const s = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && s.score >= 100, `score ${s.score}`);

  // From nothing: the stash and the main coins after it are enough.
  await d.load(`level=world:normal&score=0&lives=${FULL}`);
  const level = await d.info();
  const score = await d.hook((house) => {
    const api = window.__coinChase;
    for (const c of api.elements().coins) if (c.id.startsWith('m') && c.x < house) api.collectCoin(c.id);
    return api.getState().score;
  }, level.houses[0].x);
  const after = level.coins.filter((c) => c.id.startsWith('m') && c.x > level.houses[0].x).length;
  check('from nothing, main coins and the stash pass 100', score + 50 + after >= 110 && score + 50 < 100, `${score} + 50 + ${after}`);
}

async function race(d) {
  const state = () => d.hook(() => window.__coinChase.race.state());
  const raceShot = (name) => d.shot(`27-race-${name}`);
  await d.load('level=race:normal&position=2');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.wait(1200);
  await raceShot('bottom');
  await d.teleport(1000, 1390 - 6 * 170, 700);
  await raceShot('top');
  await d.teleport(690, 1390 - 3 * 170, 700);
  await raceShot('middle');
  await d.teleport(690, 1390 - 1 * 170, 700);
  await raceShot('low');

  // Losing: stand still while a very fast thief climbs.
  await d.load('level=race:normal&position=2');
  await d.hook(() => {
    window.__coinChase.race.setSpeedMultiplier(12);
    window.__coinChase.race.skipCountdown();
  });
  const lives = (await d.state()).lives;
  const lost = await d.until((s) => s.lives === lives - 1, 30000);
  check('the race can be lost by dawdling', lost);

  // Winning: stand on the roof beside the flag and walk in.
  await d.load('level=race:normal&position=2');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.wait(500);
  await d.teleport(1200, 1390 - 6 * 170, 300);
  await d.press('right');
  await d.wait(1200);
  await d.releaseAll();
  const over = await state();
  await d.wait(1500);
  await d.page.keyboard.press('Enter');
  const scene = () => d.hook(() => window.__coinChaseMenus?.());
  let menu = null;
  for (let i = 0; i < 100 && menu?.storyId !== 'world:normal:end'; i++) {
    await d.wait(100);
    menu = await scene();
  }
  check('reaching the flag wins and tells the end story', menu?.storyId === 'world:normal:end', `${over?.phase}`);
  await d.wait(3200);
  await d.shot('28-story-end');
  await d.page.keyboard.press('Enter');
  for (let i = 0; i < 60 && (menu?.storyId === 'world:normal:end' || menu === null); i++) {
    await d.wait(100);
    menu = await scene();
  }
  await d.shot('28b-after-win');
  const world = await d.hook(() => window.__coinChase.world());
  const next = world.worldOrder[world.worldIndex];
  check('and hands over to the next world in the order', world.worldIndex === 3 && menu?.storyId === `world:${next}:start`, `${next}: ${menu?.scene} ${menu?.storyId ?? ''}`);
}

/** A quick keyboard-only climber, the same way of playing as the other races' bots: run, jump, climb, ride. */
function climber(page) {
  const DECEL = 2200;
  const held = new Set();
  const hold = async (key, on) => {
    if (on === held.has(key)) return;
    if (on) held.add(key);
    else held.delete(key);
    await page.keyboard[on ? 'down' : 'up'](key);
  };
  const look = () => page.evaluate(() => ({ s: window.__coinChase.getState(), e: window.__coinChase.elements(), r: window.__coinChase.race.state() }));
  const steer = async (dir) => {
    await hold('ArrowLeft', dir < 0);
    await hold('ArrowRight', dir > 0);
  };
  const releaseAll = async () => {
    for (const key of [...held]) await hold(key, false);
  };
  /** Runs one step every few milliseconds until it returns true. */
  const loop = async (label, fn, ms = 15000) => {
    const end = Date.now() + ms;
    let v;
    while (Date.now() < end) {
      v = await look();
      if (v.r === null || v.r.phase === 'over') return v;
      if (await fn(v)) return v;
      await page.waitForTimeout(8);
    }
    throw new Error(`stuck at "${label}" (x ${v.s.x.toFixed(0)}, y ${v.s.y.toFixed(0)})`);
  };
  /** Walk to x and stop there. */
  const to = async (x, tol = 12) => {
    for (let tries = 0; tries < 40; tries++) {
      const v = await loop(`brake before ${x}`, async ({ s }) => {
        const dx = x - s.x;
        const closing = Math.sign(s.vx) === Math.sign(dx);
        if (Math.abs(dx) > 70 && !(closing && Math.abs(dx) <= (s.vx * s.vx) / (2 * DECEL) + 40)) {
          await steer(Math.sign(dx));
          return false;
        }
        await steer(0);
        return s.onGround && Math.abs(s.vx) < 5;
      });
      const dx = x - v.s.x;
      if (v.r === null || v.r.phase === 'over' || Math.abs(dx) <= tol) return;
      const key = dx > 0 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(key);
      await page.waitForTimeout(Math.min(250, Math.sqrt(Math.min(Math.abs(dx), 80) / 1600) * 1000));
      await page.keyboard.up(key);
      await page.waitForTimeout(40);
    }
    throw new Error(`could not stop at ${x}`);
  };
  /** Run past x without stopping. */
  const run = (x) => {
    let dir = 0;
    return loop(`run ${x}`, async ({ s }) => {
      dir ||= Math.sign(x - s.x) || 1;
      await steer(dir);
      return (s.x - x) * dir >= 0;
    });
  };
  /** A running jump taken at `from`, holding the direction until landing. */
  const jump = async (from, landing) => {
    await run(from);
    await steer(Math.sign(landing - from));
    await hold('Space', true);
    await loop('take off', async ({ s }) => !s.onGround, 1500);
    await loop('land', async ({ s }) => s.onGround);
    await hold('Space', false);
  };
  const climb = async (x, top) => {
    await to(x);
    await hold('ArrowUp', true);
    await loop(`climb to ${top}`, async ({ s }) => s.onGround && !s.onLadder && Math.abs(s.y - top) < 2);
    await hold('ArrowUp', false);
  };
  const mover = (v, id) => v.e.movers.find((m) => m.id === id);
  const board = async (id) => {
    await loop(`board ${id}`, async (v) => {
      const m = mover(v, id);
      const gap = m.x + m.w / 2 - v.s.x;
      await steer(Math.abs(gap) < 18 ? 0 : Math.sign(gap));
      return v.s.riding === id && Math.abs(gap) < 30;
    });
    await steer(0);
  };
  /** A hoist: wait beside it, ride from the bottom to the top, step off towards `off`. */
  const lift = async (id, wait, bottom, top, off) => {
    await to(wait, 10);
    let away = false;
    await loop(`wait for ${id}`, async (v) => {
      const d = Math.abs(mover(v, id).y - bottom);
      if (d > 12) away = true;
      return away && d < 3;
    });
    await board(id);
    await loop(`ride ${id}`, async (v) => Math.abs(mover(v, id).y - top) < 3);
    await run(off);
  };
  /** A swinging platform: step on when it reaches this side, step off at the other. */
  const swing = async (id, wait, near, far, off) => {
    await to(wait, 10);
    const centre = (v) => mover(v, id).x + mover(v, id).w / 2;
    let last = null;
    await loop(`wait for ${id}`, async (v) => {
      const c = centre(v);
      const coming = last !== null && Math.abs(c - near) <= Math.abs(last - near);
      last = c;
      return coming && Math.abs(c - near) < 24;
    });
    // Well on to the middle: a rider still over the ledge's edge steps back on to it as the swing dips,
    // and would then walk off into the gap.
    await loop(`board ${id}`, async (v) => {
      const gap = centre(v) - v.s.x;
      await steer(Math.abs(gap) < 16 ? 0 : Math.sign(gap));
      return v.s.riding === id && v.s.x > wait + 60 && Math.abs(gap) < 16;
    });
    await steer(0);
    await loop(`swing across on ${id}`, async (v) => Math.abs(centre(v) - far) < 8);
    await run(off);
  };
  return { to, run, jump, climb, lift, swing, releaseAll };
}

/** The whole tower with real keys at the thief's true speed, timed, with the margin over the thief. */
async function climbRace(d) {
  await d.load('level=race:normal&position=2');
  const race = () => d.hook(() => window.__coinChase.race.state());
  await d.hook(() => window.__coinChase.race.skipCountdown());
  for (let i = 0; i < 100 && (await race())?.phase !== 'running'; i++) await d.wait(20);
  const storey = (n) => 1390 - n * 170;
  const b = climber(d.page);
  const steps = [
    async () => { await b.jump(1095, 1270); await b.climb(1350, storey(1)); },
    async () => { await b.jump(578, 420); await b.climb(170, storey(2)); },
    async () => { await b.jump(505, 650); await b.jump(885, 1055); await b.climb(1340, storey(3)); },
    async () => { await b.jump(515, 370); await b.lift('hoist', 260, storey(3), storey(4), 300); },
    async () => { await b.swing('bellSwing', 545, 610, 770, 850); await b.climb(1340, storey(5)); },
    async () => { await b.jump(595, 440); await b.climb(170, storey(6)); },
    async () => { await b.jump(585, 750); await b.run(1300); },
  ];
  const began = Date.now();
  const times = [];
  let failure = '';
  try {
    for (const step of steps) {
      await step();
      times.push(((Date.now() - began) / 1000).toFixed(1));
    }
    for (let i = 0; i < 150 && (await race())?.phase === 'running'; i++) await d.wait(20);
  } catch (e) {
    failure = e.message;
  }
  const seconds = (Date.now() - began) / 1000;
  await b.releaseAll();
  const r = await race();
  const lives = (await d.state()).lives;
  const thief = r?.racers?.[0]?.path ?? 1;
  console.log(`      climb part times (s): ${times.join(', ')}`);
  check('the race is won with real keys, climbing the whole clock tower', !failure && r?.order?.[0] === 'player' && lives === FULL, failure || `${seconds.toFixed(1)} s, lives ${lives}`);
  // The thief's share of the way when the player arrives gives the thief's full time.
  check('a clean climb beats the thief by a wide margin: the thief needs at least 50% longer', !failure && thief > 0 && thief <= 1 / 1.5,
    `climb ${seconds.toFixed(1)} s, thief ${(thief * 100).toFixed(0)}% of the way, so about ${(seconds / thief).toFixed(0)} s (${((1 / thief - 1) * 100).toFixed(0)}% longer)`);
}

async function story(d) {
  await d.load('scene=Story&story=world:normal:start');
  await d.wait(5200);
  await d.shot('29-story-start');
  const menu = () => d.hook(() => window.__coinChaseMenus?.());
  const m = await menu();
  check('the start story plays', m?.storyId === 'world:normal:start' && m.length <= 11000, m?.caption);
  await d.load('scene=Story&story=race:normal:start');
  await d.wait(2400);
  await d.shot('30-story-race');
  await d.load('level=world:normal&peek=1');
  const peek = await d.hook(() => window.__coinChase.peek());
  await d.wait(2500);
  await d.shot('31-peek');
  check('the fly-over plays', !!peek);
  await d.page.keyboard.press('Enter');
  await d.wait(600);
  check('and can be skipped', (await d.hook(() => window.__coinChase.peek())) === null);
}

/** The stash message and the pause menu at phone size, against the touch controls and the score pill. */
async function phonePanels(d) {
  const SCORE = { x: 14, y: 12, w: 286, h: 46 }; // the score pill, as HudScene draws it
  const boxHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const circleHit = (c, b) => Math.hypot(c.x - Math.max(b.x, Math.min(c.x, b.x + b.w)), c.y - Math.max(b.y, Math.min(c.y, b.y + b.h))) < c.r;
  const layout = () => d.hook(() => window.__coinChase.layout());
  // Measured from the picture's corner, like the HUD's own boxes.
  const controls = (l) => [{ name: 'pad', ...l.pad }, ...l.buttons].filter((c) => c.visible).map((c) => ({ ...c, x: c.x - l.picture.x }));
  // Lets the test read where the pause menu's pieces really are.
  await d.page.route('**/src/main.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\n;window.__normalGame = game;` });
  });
  await d.load('level=world:normal');
  const stash = (await d.info()).stash;
  await d.teleport(stash.x, stash.y, 700);
  await d.tap('action');
  await d.wait(500);
  const l = await layout();
  const toast = l.boxes.find((b) => b.name === 'toast');
  const shown = controls(l);
  const things = [{ name: 'score pill', ...SCORE }, ...l.boxes];
  const clash = shown.flatMap((c) => things.filter((b) => circleHit(c, b)).map((b) => `${c.name} over ${b.name}`));
  things.forEach((a, i) => things.slice(i + 1).forEach((b) => boxHit(a, b) && clash.push(`${a.name} over ${b.name}`)));
  check('phone: with the stash message up, nothing overlaps the pad, buttons or score pill', !!toast && shown.length >= 3 && clash.length === 0,
    clash.join(', ') || `${shown.map((c) => c.name).join(' ')}; ${things.map((t) => t.name).join(' ')}`);
  await d.shot('phone-stash');

  await d.tap('pause');
  await d.wait(500);
  const paused = await layout();
  const left = controls(paused);
  const menu = await d.hook(() => {
    const hud = window.__normalGame.scene.getScene('Hud');
    const overlay = hud.children.list.find((o) => o.type === 'Container' && o.depth === 30);
    // The first piece is the shade over the whole screen; zones are the touch areas.
    const parts = overlay ? overlay.list.slice(1).filter((o) => o.type !== 'Zone' && o.visible && o.width > 0) : [];
    return { view: { w: hud.cameras.main.width, h: hud.cameras.main.height }, parts: parts.map((o) => { const r = o.getBounds(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }) };
  });
  const over = menu.parts.filter((p) => boxHit(p, SCORE) || left.some((c) => circleHit(c, p)));
  const off = menu.parts.filter((p) => p.x < 0 || p.y < 0 || p.x + p.w > menu.view.w || p.y + p.h > menu.view.h);
  check('phone: the pause menu is on screen, clear of the score pill, and the pad and buttons are put away',
    menu.parts.length > 8 && over.length === 0 && off.length === 0 && !left.some((c) => c.name !== 'pause'),
    `${menu.parts.length} pieces, ${over.length} overlapping, ${off.length} off screen, still shown: ${left.map((c) => c.name).join(' ') || 'none'}`);
  await d.shot('phone-pause');
  await d.page.unroute('**/src/main.ts*');
}

/** The first third by touch, at phone size, then the panels. */
async function phone(d) {
  await d.fresh();
  await d.shot('phone-start');
  const parts = mainParts(d);
  const last = parts.findIndex(([name]) => name === 'lever bridge');
  for (const [name, goal, run] of parts.slice(0, last + 1)) {
    let here = false;
    let tries = 0;
    while (!here && tries < 4) {
      tries += 1;
      await d.calm();
      await run();
      await d.releaseAll();
      await d.wait(300);
      here = (await d.state()).x >= goal - 45;
    }
    check(`phone, by touch: ${name}`, here, `x ${(await d.state()).x.toFixed(0)}, ${tries} tries`);
    if (!here) await d.teleport(goal, 200, 1200);
  }
  await d.shot('phone-ditch');
  await forest(d, 'phone');
  await phonePanels(d);
}

module.exports = { open, mainRun, hundred, race, climbRace, phone, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
    const run = async (name, fn) => {
      if (only && !only.includes(name)) return;
      console.log(`--- ${name}`);
      try {
        await fn();
      } catch (e) {
        check(`${name} ran to the end`, false, e.message.split('\n')[0]);
      }
    };

    const d = await open(browser, 'desktop');
    const level = await dataChecks(d);
    await run('main', () => mainRun(d));
    await run('elements', () => elements(d));
    await run('forest', () => forest(d, 'desktop'));
    await run('secrets', () => secrets(d));
    await run('portals', () => portals(d, level));
    await run('stuck', () => neverStuck(d, level));
    await run('hundred', () => hundred(d));
    await run('race', () => race(d));
    await run('climb', () => climbRace(d));
    await run('story', () => story(d));
    await d.close();

    await run('phone', async () => {
      const p = await open(browser, 'phone');
      await phone(p);
      await p.close();
    });

    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
