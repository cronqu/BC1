/* Browser playtest of World 4, the Falling world. Usage: node scripts/playtest-falling.cjs [base URL]
   ONLY=data,effects,route,... runs some parts. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const Y = [420, 940, 1600, 2360, 3220, 4160, 5200]; // island heights
const EDGE = [1100, 2650, 4150, 5650, 8500, 9750]; // the cliff each drop starts from
const at = (storey) => 1730 - storey * 170; // race ledges
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const WORLD = '?level=world:falling';

/** How to glide down each drop: [x to head for, while the feet are above this height]. */
const DROPS = [
  [[1250, 520], [1590, 700], [1350, 880], [1400, 940]],
  [[3050, 1130], [2800, 1310], [3110, 1460], [3235, 1600]],
  [[4325, 1780], [4665, 1890], [4395, 2030], [4640, 2160], [4520, 2360]],
  [[6245, 2840], [6080, 3220]],
  [[8645, 3420], [8960, 3560], ['skyFerry', 3720], [8665, 3950], [8790, 4160]],
  [[9930, 4360], [10420, 4650], [10315, 4830], [10456, 5040], [10240, 5200]],
];

/** A page on the Falling world (or another address), with the Ice driver's real input and a few extras. */
async function open(browser, label, options, query = WORLD, touch = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase?.getState());
  await page.waitForTimeout(700);
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const session = () => hook(() => window.__coinChase.session().state);
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const falling = () => hook(() => window.__coinChase.falling());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `fallingworld-${name}.png`) });
  const go = async (q = WORLD) => {
    await d.releaseAll();
    await page.goto(`${BASE}/${q}`);
    await page.waitForFunction(() => window.__coinChase?.getState());
    await d.wait(800);
  };
  const poll = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await d.wait(16);
    }
    return false;
  };

  /**
   * Runs towards x with real input: jumps at the listed places, over helpers, and again whenever
   * something solid has stopped them. Returns false if a life was lost or time ran out.
   */
  const travel = async (target, { jumps = [], ms = 40000 } = {}) => {
    const first = await d.state();
    const dir = Math.sign(target - first.x) || 1;
    const todo = [...jumps];
    const end = Date.now() + ms;
    let jumpUntil = 0;
    let still = 0;
    let ok = false;
    while (Date.now() < end) {
      const { s, e } = await hook(() => ({ s: window.__coinChase.getState(), e: window.__coinChase.elements() }));
      if (s.lives < first.lives || s.alerting || s.levelId !== first.levelId) break;
      if ((target - s.x) * dir <= 0) {
        ok = true;
        break;
      }
      const helper = e.helpers.some((h) => {
        const a = (h.x - s.x) * dir;
        return a > 30 && a < 95 && Math.abs(h.y - s.y) < 10;
      });
      const listed = todo.length && (s.x - todo[0]) * dir >= -20;
      still = s.onGround && Math.abs(s.vx) < 35 ? still + 1 : 0;
      await d.steer(dir);
      if (s.onGround && (listed || helper || still > 4) && Date.now() > jumpUntil) {
        if (listed) todo.shift();
        still = 0;
        await d.release('jump');
        await d.press('jump');
        jumpUntil = Date.now() + 450;
      } else if (Date.now() > jumpUntil && s.onGround) await d.release('jump');
    }
    await d.releaseAll();
    await d.wait(200);
    return ok;
  };

  /** Jumps off and glides down a drop, holding jump in the air and walking off any ledge landed on. */
  const glide = async (steps, floor, { ms = 40000 } = {}) => {
    const first = await d.state();
    await d.releaseAll();
    await d.press('jump');
    await d.steer(1);
    await d.wait(90);
    const end = Date.now() + ms;
    let ok = false;
    let leg = 0; // only ever moves on: a hop off a ledge does not turn the glide back
    const trail = [];
    while (Date.now() < end) {
      const { s, movers } = await hook(() => ({ s: window.__coinChase.getState(), movers: window.__coinChase.elements().movers }));
      trail.push(`${s.x.toFixed(0)},${s.y.toFixed(0)}${s.onGround ? 'g' : ''}`);
      if (s.lives < first.lives || s.alerting) {
        if (process.env.DEBUG) console.log(`        glide lost from ${first.x.toFixed(0)},${first.y.toFixed(0)}: ${trail.slice(-30).join(' ')}`);
        break;
      }
      if (s.onGround && Math.abs(s.y - floor) < 3) {
        ok = true;
        break;
      }
      while (leg < steps.length - 1 && s.y >= steps[leg][1] - 3) leg++;
      const [want] = steps[leg];
      const tx = typeof want === 'string' ? movers.find((m) => m.id === want).x + 70 : want;
      await d.steer(Math.abs(tx - s.x) < 12 ? 0 : Math.sign(tx - s.x));
      if (s.onGround) await d.release('jump');
      else await d.press('jump');
    }
    await d.releaseAll();
    await d.wait(300);
    return ok;
  };
  return { ...d, context, page, hook, session, menu, falling, shot, go, poll, travel, glide };
}

/** Where a life lost is allowed to bring the player back. */
function safeProblem(level, s) {
  const near = (l, r, y, m) => s.x > l - m && s.x < r + m && Math.abs(y - s.y) < 80;
  if (level.helpers.some((h) => near(h.x1, h.x2, h.y, 70))) return 'beside a helper';
  if (level.hazards.some((h) => near(h.x, h.x + h.w, h.y + h.h, 50))) return 'beside prickles';
  if (![...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x - 14 && s.x <= p.x + p.w + 14)) {
    return 'not on still ground';
  }
  return '';
}

async function data(d) {
  const level = await d.info();
  const problems = await d.page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const a = await import('/src/levels/falling.ts');
    const b = await import('/src/levels/fallingRace.ts');
    return [...v.validateLevel(a.fallingWorld), ...v.validateLevel(b.fallingRace)];
  });
  check('the world and the race pass validate', problems.length === 0, problems.join('; '));
  const h = level.houses[0];
  const main = level.coins.filter((c) => c.id.startsWith('m')).length;
  const total = level.coins.length;
  const before = level.coins.filter((c) => c.x < h.x);
  const mainBefore = before.filter((c) => c.id.startsWith('m')).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : (s.coins ?? 5)), 0);
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}; secrets ${bonus}; size ${level.width} x ${level.height}`);
  check('at most 30 main coins and 40 in all before the house, secrets counted', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('coins and stash are worth at least 140', total + 50 >= 140, `${total + 50}`);
  check('3 portal spots and 2 secrets of different kinds', level.portalSpots.length === 3 && level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind, level.secrets.map((s) => s.kind).join());
  const share = h.x / level.width;
  check('the house is 60 to 70% of the way, with the stash inside, and both secrets to its left', share > 0.6 && share < 0.7 && level.stash.x > h.x && level.stash.x < h.x + h.w && level.secrets.every((s) => s.x < h.x), `${(share * 100).toFixed(0)}%`);
  const drops = level.drops;
  check('six drops, each longer than the one before', drops.length === 6 && drops.every((q, i) => !i || q.h > drops[i - 1].h), drops.map((q) => q.h).join());
  const inside = (p) => drops.some((q) => p.x >= q.x && p.x <= q.x + q.w && p.y > q.y && p.y < q.y + q.h);
  const fixed = [h, level.stash, level.spawn, ...level.portalSpots, ...level.secrets];
  check('the house, stash, portal spots and secrets are all on islands', !fixed.some(inside));
  // Something a hero could be pushed off must have nothing that hurts close below it.
  const prickled = (p) => level.hazards.some((z) => Math.abs(z.y + z.h - p.y) < 2 && Math.abs(z.x - p.x) < 2);
  const rests = [...level.oneWay, ...level.crumbling, ...level.movers.map((m) => ({ x: m.x, y: m.y, w: m.toX - m.x + m.w }))].filter((p) => inside({ x: p.x + p.w / 2, y: p.y }) && !prickled(p));
  const harm = [...level.hazards, ...level.helpers.map((q) => ({ x: q.x1 - 16, w: q.x2 - q.x1 + 32, y: q.y - 40 }))];
  const unfair = rests.filter((p) => harm.some((z) => z.y > p.y + 30 && z.y < p.y + 360 && z.x < p.x + p.w && z.x + z.w > p.x));
  check('nothing that hurts sits close under a ledge the top edge could push the hero off', unfair.length === 0, unfair.map((p) => `${p.x},${p.y}`).join(' '));
  const floors = [...level.platforms, ...level.oneWay, ...level.crumbling,
    ...level.movers.map((m) => ({ x: m.x, y: m.y, w: m.toX - m.x + m.w })), { x: h.x - 18, y: h.y - h.h - 26, w: h.w + 36 }];
  const buried = level.coins.filter((c) => floors.some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + (p.h ?? 20)));
  check('no coin is inside a ledge', buried.length === 0, buried.map((c) => `${c.id}@${c.x},${c.y}`).join(' '));
  return level;
}

async function effects(d, level) {
  await d.go();
  await d.shot('01-start');
  await d.teleport(1000, Y[0]);
  await d.wait(400);
  const hint = (await d.hook(() => window.__coinChase.messages())).hint;
  check('at the first edge a hint says to hold jump', /glide/i.test(hint), hint);
  await d.walk(1076, { tolerance: 16 });
  await d.press('jump');
  await d.press('right');
  await d.until((s) => s.gliding && s.y > 440, 4000);
  const start = (await d.falling()).camera.y;
  await d.wait(500);
  const slow = await d.state();
  const f = await d.falling();
  await d.release('right');
  await d.shot('02-first-glide');
  check('holding jump glides slowly and the view follows down', slow.gliding && slow.vy <= 110.5 && f.drop === 'first' && f.camera.y > start, `${slow.vy.toFixed(0)} px/s, gliding ${slow.gliding}, drop ${f.drop}, at ${slow.x.toFixed(0)},${slow.y.toFixed(0)}, view ${start.toFixed(0)} to ${f.camera.y.toFixed(0)}`);
  await d.release('jump');
  const fast = await d.until((s) => s.vy > 300, 2000);
  check('letting go drops faster again', fast);
  await d.releaseAll();
  await d.until((s) => s.onGround, 6000);

  // A cloud shelf: waiting on it, the top of the view pushes the hero on down, for free.
  await d.calm();
  await d.teleport(2990, 1130);
  await d.wait(500);
  await d.shot('03-cloud-shelves');
  const pushed = await d.until((s) => s.y > 1200, 12000);
  await d.until((s) => s.onGround, 8000);
  await d.wait(300);
  let s = await d.state();
  check('waiting too long is a push down, not a lost life, onto safe ground', pushed && s.lives === FULL && s.onGround && !safeProblem(level, s), `at ${s.x.toFixed(0)},${s.y.toFixed(0)} ${safeProblem(level, s)}`);

  await d.calm();
  await d.teleport(4300, 1780, 250);
  await d.shot('04-crumbling');
  const broke = await d.until((t) => t.y > 1830, 6000);
  check('an old cloud piece breaks and drops the hero, for free', broke && (await d.state()).lives === FULL);

  await d.calm();
  await d.teleport(6240, 2840, 500);
  await d.shot('05-prickly-ledges');

  // The moving cloud carries its rider inside a drop.
  await d.calm();
  const ferry = () => d.hook(() => window.__coinChase.elements().movers.find((m) => m.id === 'skyFerry'));
  await d.teleport(8700, 3420, 100);
  await d.poll(async () => (await ferry()).x < 8700 || (await ferry()).x > 8950, 14000);
  const fx = (await ferry()).x;
  await d.teleport(fx + 70, 3720, 150);
  const x0 = (await d.state()).x;
  await d.wait(1800);
  s = await d.state();
  const moved = (await ferry()).x - fx;
  await d.shot('06-cloud-ferry');
  check('the moving cloud carries its rider inside a drop', s.onGround && Math.abs(s.y - 3720) < 3 && Math.abs(s.x - x0 - moved) < 30 && Math.abs(moved) > 20, `ferry ${moved.toFixed(0)}, hero ${(s.x - x0).toFixed(0)}`);

  await d.calm();
  await d.teleport(9860, 4360, 500);
  await d.shot('07-deep-drop');

  // The lookout on the shelf in the last drop, and a fall onto prickles: a life, then safe ground.
  const hurt = async (name, x, y) => {
    await d.calm();
    await d.releaseAll();
    await d.wait(2300);
    await d.teleport(x, y, 50);
    const lost = await d.until((t) => t.lives < FULL, 9000);
    await d.wait(1500);
    const t = await d.state();
    const problem = safeProblem(level, t);
    check(`${name}: one life lost, back on safe ground`, lost && t.lives === FULL - 1 && t.onGround && !problem, `at ${t.x.toFixed(0)},${t.y.toFixed(0)} ${problem}`);
  };
  // The shelf in the last drop has a helper: it takes coins, never a life, and does not knock anyone off.
  await d.calm();
  await d.releaseAll();
  await d.wait(2300);
  const bumps = (await d.state()).bumps;
  await d.teleport(10135, 4920, 50);
  const bumped = await d.until((t) => t.bumps > bumps, 9000);
  await d.wait(900);
  const shelf = await d.state();
  check(
    'the lookout inside the last drop: a bump costs no life and leaves the hero on the shelf',
    bumped && shelf.lives === FULL && shelf.onGround && Math.abs(shelf.y - 4920) < 3 && shelf.x > 9806 && shelf.x < 10174,
    `at ${shelf.x.toFixed(0)},${shelf.y.toFixed(0)}, lives ${shelf.lives}`,
  );
  await hurt('prickles inside a drop', 6010, 2450);

  // On the island: walk into the prickles, and come back close by.
  await d.calm();
  await d.teleport(9300, Y[5]);
  await d.wait(2300);
  await d.press('right');
  const lost = await d.until((t) => t.lives < FULL, 5000);
  await d.releaseAll();
  await d.wait(1500);
  s = await d.state();
  check('walking into the prickles on an island: one life, back just before them', lost && s.lives === FULL - 1 && s.x > 9100 && s.x < 9390 && s.y === Y[5] && !safeProblem(level, s), `at ${s.x.toFixed(0)},${s.y.toFixed(0)} ${safeProblem(level, s)}`);
}

async function extras(d) {
  await d.go();
  const birds = () => d.page.evaluate(async () => (await import('/src/game/level/skyBirds.ts')).skyBirds);
  await d.teleport(1076, Y[0]);
  await d.press('jump');
  await d.press('right');
  await d.until((s) => s.gliding, 3000);
  const came = await d.poll(async () => (await birds()).visible === 3, 3000);
  await d.wait(350);
  await d.release('right');
  await d.shot('08-birds');
  await d.releaseAll();
  await d.until((s) => s.onGround, 8000);
  const left = await d.poll(async () => (await birds()).visible === 0, 3000);
  check('birds fly along with a glide and leave when it ends', came && left && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
}

/** The main path, in parts that can be tried again. Each is [name, end x, end y, how]. */
function parts(d) {
  const down = (i) => async () => {
    const s = await d.state();
    if (s.y <= Y[i] + 2 && s.x < EDGE[i]) await d.travel(EDGE[i] - 24);
    await d.glide(DROPS[i], Y[i + 1]);
  };
  const east = [1076, 2626, 4126, 5626, 8476, 9726];
  return [
    ['the start island', east[0], Y[0], () => d.travel(east[0])],
    ['drop 1, coins', 1110, Y[1], down(0)],
    ['the first landing', east[1], Y[1], () => d.travel(east[1])],
    ['drop 2, cloud shelves', 2660, Y[2], down(1)],
    ['the old planks', east[2], Y[2], () => d.travel(east[2])],
    ['drop 3, crumbling pieces', 4160, Y[3], down(2)],
    ['the cloud ferry island', east[3], Y[3], () => d.travel(east[3])],
    ['drop 4, prickly ledges', 5660, Y[4], down(3)],
    ['into the house', 7700, Y[4], () => d.travel(7700)],
    ['past the house', east[4], Y[4], () => d.travel(east[4])],
    ['drop 5, the moving cloud', 8510, Y[5], down(4)],
    ['the breather island', east[5], Y[5], () => d.travel(east[5], { jumps: [9355] })],
    ['drop 6, everything', 9760, Y[6], down(5)],
    ['the wind tower', 11300, Y[6], () => d.travel(11300)],
  ];
}

/** Runs parts in order, each up to three tries. The score is kept low so the thief is not called on the way. */
async function walkParts(d, list, label) {
  let points = 0;
  for (const [name, x, y, run] of list) {
    await d.calm();
    let tries = 0;
    let done = false;
    const there = (s) => s.x >= x - 30 && Math.abs(s.y - y) < 3;
    let s = await d.state();
    while (tries < 3 && !done) {
      tries++;
      await run();
      s = await d.state();
      done = there(s);
      if (!done) {
        console.log(`      retry ${name}: at ${s.x.toFixed(0)},${s.y.toFixed(0)} lives ${s.lives}`);
        await d.wait(1500);
      }
    }
    points += s.score;
    check(`${label}: ${name}`, done, `at ${s.x.toFixed(0)},${s.y.toFixed(0)}${tries > 1 || s.lives < FULL ? `, ${tries} tries, ${FULL - s.lives} lives lost` : ''}`);
    if (name === 'into the house') {
      await d.tap('action');
      await d.wait(500);
      const t = await d.state();
      points += t.score - s.score;
      check(`${label}: the stash is taken on the way`, t.stashTaken);
    }
  }
  return points;
}

async function route(d) {
  await d.go();
  const points = await walkParts(d, parts(d), 'route');
  console.log(`      points picked up by the bot on one run, stash included: ${points}`);
}

/** The coin budget: the stash is what usually reaches 100. */
async function budget(d) {
  const run = async (score) => {
    await d.go(`${WORLD}&score=${score}&lives=${FULL}`);
    await d.hook(() => {
      const api = window.__coinChase;
      for (const c of api.elements().coins) if (c.id.startsWith('o')) api.collectCoin(c.id);
    });
    await d.hook((n) => window.__coinChase.setScore(n), score);
  };
  /** Gives the player the main coins behind x, as if none had been glided past. */
  const sweep = (x) => d.hook((to) => {
    const api = window.__coinChase;
    for (const c of api.elements().coins) if (c.id.startsWith('m') && c.x <= to) api.collectCoin(c.id);
  }, x);

  await run(60);
  await d.teleport(7300, Y[4]);
  await sweep(7500);
  await d.walk(7700, { tolerance: 20 });
  await d.wait(200);
  const inside = await d.state();
  check('entering with 60 and every main coin so far, the score is under 100 before the stash', inside.score < 100 && !inside.alerting, `score ${inside.score}`);
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await run(0);
  await sweep(7500);
  await d.teleport(7680, Y[4]);
  await d.tap('action');
  await d.wait(400);
  const half = (await d.state()).score;
  await sweep(11300);
  const called = await d.until((s) => s.alerting, 2000);
  check('entering with 0: main coins and the stash reach 100', called, `${half} at the house, ${(await d.state()).score} in all`);
}

async function forest(d, tag, name) {
  await d.go();
  await d.teleport(7300, Y[4]);
  await d.shot(name.grove);
  const entered = await d.walk(7690, { tolerance: 20 });
  check(`${tag}: the house can be entered`, entered && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
  await d.calm();
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(name.stash);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  const boxes = (await d.hook(() => window.__coinChase.layout())).boxes;
  const clash = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).map((b) => `${a.name}/${b.name}`));
  check(`${tag}: the stash message shows, with no panels overlapping`, boxes.length > 0 && clash.length === 0, `${boxes.map((b) => b.name).join()} ${clash.join()}`);
  await d.calm();
  // Walk on past the spot without trying to stop on it: nudging to and fro by touch to settle there can run
  // past the walk's 30 seconds on a busy machine.
  const on = await d.walk(7860, { stop: false });
  const gone = await d.state();
  check(`${tag}: the player can leave the house and carry on`, on && gone.x > 7820, `x ${gone.x.toFixed(0)}`);
  const back = await d.walk(7300);
  check(`${tag}: and walk back out the way they came`, back && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
}

async function portals(d) {
  for (const n of [0, 1, 2]) {
    await d.go(`${WORLD}&portalSpot=${n}&score=70`);
    const p = await d.hook(() => window.__coinChase.portal());
    let ok = true;
    if (n === 1) {
      await d.teleport(5200, Y[3]);
      await d.walk(5255, { tolerance: 14 });
      await d.press('up');
      ok = await d.until((s) => s.onGround && !s.onLadder && s.y <= Y[3] - 158, 6000);
      await d.releaseAll();
      ok = (await d.walk(p.x, { tolerance: 16 })) && ok;
    } else {
      if (n === 2) await d.teleport(8760, Y[5]);
      ok = await d.walk(p.x, { tolerance: 16 });
    }
    await d.wait(900);
    await d.shot(`${11 + n}-portal-${n + 1}`);
    const s = await d.state();
    ok = ok && Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 3;
    await d.tap('action');
    await d.wait(500);
    const open = (await d.hook(() => window.__coinChase.portal())).panelOpen;
    check(`portal spot ${n + 1} (${p.x}, ${p.y}) is reached on foot and the portal opens there`, p.present && ok && open, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}, lives ${s.lives}`);
  }
}

async function secrets(d) {
  await d.go();
  const secret = async (id) => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === id);
  // The star trail: step on the pad, then run and jump along it.
  await d.teleport(1710, Y[1]);
  const score = (await d.state()).score;
  await d.press('right');
  const started = await d.poll(async () => (await secret('falling-trail')).playing, 3000);
  await d.shot('14-secret-trail');
  const end = Date.now() + 12000;
  let jumping = 0;
  while (Date.now() < end) {
    const q = await secret('falling-trail');
    if (!q.playing || !q.game.coins.length) break;
    const me = await d.state();
    const next = [...q.game.coins].sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
    const dx = next.x - me.x;
    await d.steer(Math.abs(dx) < 8 ? 0 : Math.sign(dx));
    if (next.y < 890 && Math.abs(dx) < 45 && me.onGround) {
      await d.press('jump');
      jumping = Date.now() + 350;
    } else if (Date.now() > jumping) await d.release('jump');
    await d.wait(16);
  }
  await d.releaseAll();
  await d.wait(300);
  let q = await secret('falling-trail');
  check('the star trail starts from its pad and pays out', started && q.finished && q.paid === 4, `paid ${q.paid}, score ${score} to ${(await d.state()).score}`);

  // The wind chimes, on their ledge.
  await d.teleport(3710, Y[2]);
  const up = await d.hop(3790, Y[2] - 92);
  await d.walk(3850, { tolerance: 14 });
  await d.press('jump');
  await d.poll(async () => (await secret('falling-chimes')).playing, 2000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.wait(300);
  await d.shot('15-secret-chimes');
  const answering = await d.poll(async () => (await secret('falling-chimes')).game.stage === 'answer', 9000);
  for (let guard = 0; guard < 8; guard++) {
    q = await secret('falling-chimes');
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 14 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret('falling-chimes');
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  q = await secret('falling-chimes');
  check('the wind chimes can be reached and played to the end', up && answering && q.finished && q.paid === 3, `paid ${q.paid}`);
}

async function stuck(d, level) {
  await d.go();
  // The floor under every drop: the rope ladder climbs back to the island above.
  for (let i = 0; i < EDGE.length; i++) {
    await d.calm();
    await d.teleport(EDGE[i] + 120, Y[i + 1]);
    await d.walk(EDGE[i] + 18, { tolerance: 12 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && s.y <= Y[i] + 1, 12000);
    await d.releaseAll();
    const off = await d.walk(EDGE[i] - 90);
    const s = await d.state();
    check(`ladder ${i + 1} climbs back up from the bottom of its drop`, up && off && s.lives === FULL && s.bumps === 0 && Math.abs(s.y - Y[i]) < 3, `at ${s.x.toFixed(0)},${s.y.toFixed(0)}`);
  }
  // The two shallow dips are floors to jump out of.
  for (const [name, x, left, right, i] of [['the dip under the planks', 3585, 3480, 3690, 2], ['the dip under the ferry', 5035, 4900, 5170, 3]]) {
    for (const dir of [1, -1]) {
      await d.calm();
      await d.teleport(x, Y[i] + 58);
      const out = await d.travel(dir > 0 ? right + 60 : left - 60, { ms: 9000 });
      const s = await d.state();
      check(`out of ${name}, ${dir > 0 ? 'forward' : 'back'}`, out && s.lives === FULL && s.bumps === 0 && s.y === Y[i], `at ${s.x.toFixed(0)},${s.y.toFixed(0)}`);
    }
  }
  await d.calm();
  await d.teleport(11200, Y[6]);
  await d.press('right');
  await d.until((s) => s.x > level.width - 20, 4000);
  await d.releaseAll();
  check('the far end can be reached and walked back from', (await d.travel(10650)) && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
}

/** Climbs the wind tower with real keys. */
async function climb(d) {
  const rope = async (x, storey) => {
    await d.walk(x, { tolerance: 16 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && s.y === at(storey), 4000);
    await d.releaseAll();
    return up;
  };
  const mover = async (id) => (await d.elements()).movers.find((m) => m.id === id) ?? (await d.elements()).swings?.find((m) => m.id === id);
  const wait = (id, test) => d.poll(async () => test((await mover(id)).x), 12000);
  /** Runs to the edge and glides over a wide gap. */
  const soar = async (edge, dir, landed) => {
    await d.press(dir > 0 ? 'right' : 'left');
    await d.until((s) => (s.x - edge) * dir >= 0, 9000);
    await d.press('jump');
    if (dir > 0) {
      await d.wait(700);
      await d.shot('17-race-glide');
    }
    const over = await d.until((s) => s.onGround && (s.x - landed) * dir >= 0, 6000);
    await d.releaseAll();
    return over;
  };
  const floors = [
    async () => (await d.travel(1320)) && rope(1340, 1),
    async () => (await d.travel(190, { jumps: [440] })) && rope(170, 2),
    async () => {
      await d.walk(665);
      await wait('puff', (x) => x < 705);
      await d.walk(768);
      await wait('puff', (x) => x > 862);
      return (await d.travel(1320)) && rope(1340, 3);
    },
    async () => (await d.travel(190, { jumps: [790, 570] })) && rope(170, 4),
    async () => (await soar(428, 1, 800)) && (await d.travel(1320)) && rope(1340, 5),
    async () => {
      await d.travel(190);
      await d.walk(170, { tolerance: 20 });
      return d.until((s) => s.y === at(6) && s.onGround, 12000);
    },
    async () => {
      await d.walk(540);
      await wait('swing1', (x) => x > 640);
      await wait('swing1', (x) => x < 562);
      await d.press('right');
      await d.until((s) => s.x > 600, 2000);
      await d.releaseAll();
      await wait('swing1', (x) => x > 708);
      await d.press('right');
      await d.until((s) => s.x > 860 && s.onGround, 3000);
      await d.releaseAll();
      return (await d.travel(1320)) && rope(1340, 7);
    },
    async () => (await soar(1232, -1, 860)) && (await d.travel(190)) && rope(170, 8),
    async () => d.travel(1215, { jumps: [590] }), // the flag stops the player here
  ];
  let slips = 0;
  for (let storey = 0; storey < floors.length; storey++) {
    for (let tries = 0; tries < 3; tries++) {
      const phase = (await d.hook(() => window.__coinChase.race.state()))?.phase;
      if (phase !== 'running') return { storey, slips };
      const from = await d.hook(() => window.__coinChase.desert().clockMs);
      const done = await floors[storey]();
      if (process.env.DEBUG) console.log(`      storey ${storey}: ${(((await d.hook(() => window.__coinChase.desert().clockMs)) - from) / 1000).toFixed(1)} s`);
      if (done) break;
      slips++;
      const now = (await d.state()).y;
      console.log(`      storey ${storey} again: at y ${now.toFixed(0)}`);
      storey = Math.max(0, Math.floor((1730 - now + 60) / 170));
    }
  }
  return { storey: floors.length, slips };
}

async function race(d) {
  const state = () => d.hook(() => window.__coinChase.race.state());
  const clock = () => d.hook(() => window.__coinChase.desert().clockMs);
  const start = async () => {
    await d.go('?level=race:falling&score=100');
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.poll(async () => (await state()).phase === 'running', 4000);
  };
  await start();
  await d.shot('16-race-bottom');
  const place = (await d.session()).worldIndex;
  const thief = await d.page.evaluate(async (index) => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { fallingRace } = await import('/src/levels/fallingRace.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.race;
    const times = [];
    let length = 0;
    for (let i = 0; i < 200; i++) {
      const r = new Runner(fallingRace.race.racers[0].path, thiefSpeed(fallingRace.race, index), R.thief);
      let ms = 0;
      while (!r.finished && ms < 300000) {
        r.update(1000 / 60);
        ms += 1000 / 60;
      }
      length = r.length;
      times.push(ms / 1000);
    }
    return { fastest: Math.min(...times), mean: times.reduce((a, b) => a + b) / times.length, length };
  }, place);
  const began = await clock();
  const { storey, slips } = await climb(d);
  await d.press('right'); // on to the flag
  await d.poll(async () => (await state())?.phase === 'over', 3000);
  const seconds = ((await clock()) - began) / 1000;
  await d.releaseAll();
  await d.wait(600);
  await d.shot('18-race-top');
  const over = await state();
  const lives = (await d.state()).lives;
  check('the thief race can be won with real keys at the thief\'s true speed', over.phase === 'over' && over.banner?.good !== false && lives === FULL, `reached part ${storey}, ${slips} slips, lives ${lives}`);
  console.log(`      bot ${seconds.toFixed(1)} s; thief at world position ${place}: fastest ${thief.fastest.toFixed(1)} s, mean ${thief.mean.toFixed(1)} s, path ${thief.length.toFixed(0)} px`);
  check('the thief needs at least 50% longer than the clean climb', place === 3 && slips === 0 && thief.fastest >= seconds * 1.5, `${((thief.fastest / seconds - 1) * 100).toFixed(0)}% longer at the thief's fastest`);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const story = await d.poll(async () => (await d.menu())?.storyId === 'world:falling:end', 4000);
  await d.wait(3200);
  await d.shot('21-story-end');
  await d.page.keyboard.press('Enter');
  const next = await d.poll(async () => {
    const m = await d.menu();
    return m?.storyId === 'world:cube:start';
  }, 5000);
  const m = await d.menu();
  const registered = await d.page.evaluate(async () => !!(await import('/src/levels/index.ts')).getLevel('world:cube'));
  check('winning plays the end story and hands over to what comes next', story && next && registered && m?.storyId === 'world:cube:start', `${m?.storyId ?? m?.scene}, cube world ${registered ? 'registered' : 'not registered'}`);

  await start();
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(8));
  const lost = await d.poll(async () => (await state())?.phase === 'beat', 30000);
  const after = await d.state();
  check('standing still loses the race: a life and 10 points, then again', lost && after.lives === FULL - 1 && after.score === 90 && (await d.poll(async () => (await state())?.phase === 'countdown', 8000)), `lives ${after.lives}, score ${after.score}`);
}

/** The real way in: win the Normal race, then this world's story and fly-over, watched and skipped. */
async function arrival(d) {
  const enter = async () => {
    await d.go('?level=race:normal&score=100');
    await d.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.wait(300);
    await d.hook(() => {
      const { finish: f } = window.__coinChase.levelInfo().race;
      window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
    });
    await d.poll(async () => (await d.hook(() => window.__coinChase.race.state())).phase === 'over', 6000);
    await d.wait(900);
    await d.page.keyboard.press('Enter');
    await d.poll(async () => (await d.menu())?.storyId === 'world:normal:end', 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:falling:start', 4000);
  };
  const peek = () => d.hook(() => window.__coinChase.peek());
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:falling' && !(await d.state()).peeking && (await d.menu()) === null, 4000);
  let story = await enter();
  const from = Date.now();
  await d.wait(4600);
  await d.shot('19-story-start');
  const flew = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(1500);
  await d.shot('20-flyover');
  const done = await d.poll(async () => (await peek()) === null && (await d.state())?.levelId === 'world:falling', 16000);
  const seconds = (Date.now() - from) / 1000;
  check('the story and fly-over play, in under 20 seconds together', story && flew && done && seconds < 20.5, `${seconds.toFixed(1)} s`);
  story = await enter();
  await d.wait(600);
  await d.page.keyboard.press('Enter');
  check('skipping the story goes straight to the level', story && (await inLevel()));
  story = await enter();
  const peeking = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(700);
  await d.page.keyboard.press('Enter');
  check('the fly-over can be skipped', story && peeking && (await inLevel()));
}

async function phone(d) {
  await d.go();
  await d.shot('22-phone-start');
  const boxes = await d.hook(() => window.__coinChase.layout());
  const size = (await d.info()).view;
  const scale = await d.page.locator('canvas').boundingBox().then((b) => b.width / size.width);
  const buttons = (boxes.buttons ?? []).filter((b) => b.visible);
  const overlap = buttons.flatMap((a, i) => buttons.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1).map((b) => `${a.name}/${b.name}`));
  check('phone: no buttons overlap, each at least 48 CSS px', overlap.length === 0 && buttons.every((b) => b.r * 2 * scale >= 47.9), `${buttons.map((b) => `${b.name} ${(b.r * 2 * scale).toFixed(0)}`).join(', ')} ${overlap.join(' ')}`);
  // The first third of the level: two drops and the islands round them.
  await walkParts(d, parts(d).slice(0, 5), 'phone by touch');
  await d.calm();
  await d.teleport(2990, 1130, 500);
  await d.shot('23-phone-glide');
  await forest(d, 'phone', { grove: '24-phone-grove', stash: '25-phone-stash' });
  const tapAt = async (x, y) => {
    const box = await d.page.locator('canvas').boundingBox();
    const k = box.width / size.width;
    await d.page.touchscreen.tap(box.x + x * k, box.y + y * k);
    await d.wait(400);
  };
  const pause = (await d.hook(() => window.__coinChase.layout())).buttons.find((b) => b.name === 'pause');
  await tapAt(pause.x, pause.y);
  const paused = (await d.state()).paused;
  await d.shot('26-phone-pause');
  await tapAt(size.width / 2, size.height / 2 - 6);
  check('phone: the pause menu opens and closes by touch', paused && !(await d.state()).paused);
}

module.exports = { open, route, budget, race, phone, results, errors };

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
        if (process.env.DEBUG) console.log(e.stack);
      }
    };

    const desk = await open(browser, 'desktop', DESKTOP);
    const level = await desk.info();
    await run('data', () => data(desk));
    await run('effects', () => effects(desk, level));
    await run('extras', () => extras(desk));
    await run('forest', () => forest(desk, 'desktop', { grove: '09-grove-house', stash: '10-stash' }));
    await run('portals', () => portals(desk));
    await run('secrets', () => secrets(desk));
    await run('stuck', () => stuck(desk, level));
    await run('route', () => route(desk));
    await run('budget', () => budget(desk));
    await run('race', () => race(desk));
    await run('arrival', () => arrival(desk));
    await desk.context.close();

    const small = await open(browser, 'phone', PHONE, WORLD, true);
    await run('phone', () => phone(small));
    await small.context.close();

    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
