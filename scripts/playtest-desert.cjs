/* Browser playtest of World 2, the Desert. Usage: node scripts/playtest-desert.cjs [base URL]
   ONLY=data,effects,route,... runs some parts. */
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
const at = (storey) => 1730 - storey * 170; // race ledges

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

/** A page on the desert world (or another address), with the Ice driver's real input and a few extras. */
async function open(browser, label, options, query = '?level=world:desert', touch = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase);
  await page.waitForTimeout(700);
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const desert = () => hook(() => window.__coinChase.desert());
  const session = () => hook(() => window.__coinChase.session().state);
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `desert-${name}.png`) });
  const go = async (q = '?level=world:desert') => {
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
  const travel = async (target, { jumps = [], ms = 30000 } = {}) => {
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
      } else if (Date.now() > jumpUntil) await d.release('jump');
    }
    await d.releaseAll();
    await d.wait(200);
    return ok;
  };
  const mover = async (id) => (await d.elements()).movers.find((m) => m.id === id);
  const waitMover = (id, test) => poll(async () => test((await mover(id)).x), 20000);
  return { ...d, context, page, hook, desert, session, menu, shot, go, poll, travel, mover, waitMover };
}

/** Where a life lost is allowed to bring the player back. */
function safeProblem(level, s) {
  const near = (l, r, y, m) => s.x > l - m && s.x < r + m && Math.abs(y - s.y) < 80;
  if (level.helpers.some((h) => near(h.x1, h.x2, h.y, 70))) return 'beside a helper';
  if (level.quicksand.some((q) => near(q.x, q.x + q.w, q.y, 10))) return 'in or beside quicksand';
  if (level.hazards.some((h) => near(h.x, h.x + h.w, h.y + h.h, 50))) return 'beside spikes';
  if (![...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x && s.x <= p.x + p.w)) {
    return 'not on still ground';
  }
  return '';
}

const calm = (d) => d.calm();

async function data(d) {
  const level = await d.info();
  const problems = await d.page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const l = await import('/src/levels/desert.ts');
    return v.validateLevel(l.desertWorld);
  });
  check('the level passes validate', problems.length === 0, problems.join('; '));
  const h = level.houses[0];
  const main = level.coins.filter((c) => c.id.startsWith('m')).length;
  const total = level.coins.length;
  const before = level.coins.filter((c) => c.x < h.x);
  const mainBefore = before.filter((c) => c.id.startsWith('m')).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : (s.coins ?? 5)), 0);
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}; secrets ${bonus}; width ${level.width}`);
  check('at most 30 main coins and 40 in all before the house, secrets counted', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('coins and stash are worth at least 140', total + 50 >= 140, `${total + 50}`);
  check('3 portal spots and 2 secrets of different kinds', level.portalSpots.length === 3 && level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind, level.secrets.map((s) => s.kind).join());
  const share = h.x / level.width;
  check('the house is 60 to 70% of the way, with the stash inside, and both secrets to its left', share > 0.6 && share < 0.7 && level.stash.x > h.x && level.stash.x < h.x + h.w && level.secrets.every((s) => s.x < h.x), `${(share * 100).toFixed(0)}%`);
  const groves = level.decor.filter((q) => q.kind === 'grove').map((q) => q.x);
  check('palm groves stand at least 265 px apart, and no snow trees are used', groves.every((x, i) => !i || x - groves[i - 1] >= 265) && !level.decor.some((q) => ['pine', 'birch', 'tree'].includes(q.kind)));

  const floors = [...level.platforms, ...level.oneWay, ...level.crumbling, ...level.quicksand,
    ...level.movers.map((m) => ({ x: m.x, y: m.y, w: m.toX - m.x + m.w })), { x: h.x - 18, y: h.y - h.h - 26, w: h.w + 36 }];
  const far = level.coins.filter((c) => !floors.some((p) => c.x > p.x - 110 && c.x < p.x + p.w + 110 && p.y - c.y >= -40 && p.y - c.y <= 210));
  check('every coin is near somewhere to stand', far.length === 0, far.map((c) => c.id).join(' '));
  const buried = level.coins.filter((c) => [...level.platforms, ...level.oneWay].some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h));
  check('no coin is inside a platform', buried.length === 0, buried.map((c) => c.id).join(' '));
  return level;
}

async function effects(d, level) {
  await d.go();
  await d.shot('start');
  const speed = async (x) => {
    await d.teleport(x);
    await d.press('right');
    await d.wait(300);
    const { vx } = await d.state();
    await d.releaseAll();
    return vx;
  };
  const jump = async (x) => {
    await d.teleport(x);
    const from = (await d.state()).y;
    let top = from;
    await d.press('jump');
    for (let i = 0; i < 30; i++) {
      top = Math.min(top, (await d.state()).y);
      await d.wait(16);
    }
    await d.releaseAll();
    await d.wait(500);
    return from - top;
  };
  const firm = await speed(940);
  const soft = await speed(1120);
  check('quicksand slows walking', soft > 60 && soft < firm * 0.6, `${soft.toFixed(0)} px/s against ${firm.toFixed(0)}`);
  const high = await jump(960);
  const low = await jump(1160);
  check('quicksand lowers the jump', low > 25 && low < high * 0.6, `${low.toFixed(0)} px against ${high.toFixed(0)}`);
  await d.go();
  await d.travel(1080);
  await d.press('right');
  await d.until((s) => s.x > 1140);
  await d.shot('first-quicksand');
  await d.releaseAll();
  check('walking straight through the first pool works', await d.travel(1300));

  await calm(d);
  await d.teleport(1760);
  await d.teleport(1900, G, 100);
  await d.wait(1200);
  await d.shot('sinking');
  const sank = (await d.desert()).quicksand;
  const lost = await d.until((s) => s.lives === FULL - 1, 6000);
  await d.wait(1200);
  let s = await d.state();
  check('standing still sinks, then costs a life and returns to firm ground', sank.depth > 5 && lost && !safeProblem(level, s), `depth ${sank.depth.toFixed(0)}, back at ${s.x.toFixed(0)} ${safeProblem(level, s)}`);

  // The dry way over the second pool.
  await calm(d);
  await d.teleport(1780);
  const up = await d.hop(1880, 352);
  await d.shot('plank');
  const across = await d.travel(2060);
  s = await d.state();
  check('the plank is a dry way over a pool', up && across && s.lives === FULL && s.bumps === 0);

  // The first storm: a warning, then a push; the rock shelters.
  await calm(d);
  await d.teleport(3300);
  const storm = async () => (await d.desert()).storms.find((q) => q.id === 'first');
  const phase = async (p) => {
    await d.poll(async () => (await storm()).phase !== p, 12000);
    return d.poll(async () => (await storm()).phase === p, 12000);
  };
  await phase('warn');
  const warnAt = Date.now();
  await d.teleport(3300, G, 0); // an earlier blow may have carried them out of the stretch
  await d.wait(700);
  await d.shot('storm-warning');
  const before = (await d.state()).x;
  await d.wait(500);
  const calmStill = Math.abs((await d.state()).x - before) < 2;
  await d.poll(async () => (await storm()).phase === 'on');
  const warned = (Date.now() - warnAt) / 1000;
  await d.wait(900);
  await d.shot('storm-blowing');
  const blown = before - (await d.state()).x;
  check('a storm warns first, then pushes back', calmStill && warned > 1.7 && blown > 40, `warning ${warned.toFixed(1)} s, pushed ${blown.toFixed(0)} px`);
  await d.teleport(3400);
  await phase('on');
  await d.wait(600);
  const sheltered = (await d.desert()).sheltered;
  const x0 = (await d.state()).x;
  await d.wait(800);
  await d.shot('shelter');
  check('standing behind the rock is shelter', sheltered && Math.abs((await d.state()).x - x0) < 2, `x ${x0.toFixed(0)}`);
  await d.press('right');
  const g0 = (await d.state()).x;
  await d.teleport(3550);
  await phase('on');
  await d.wait(400);
  await d.press('right');
  const a = (await d.state()).x;
  await d.wait(700);
  const gained = (await d.state()).x - a;
  await d.releaseAll();
  check('holding forward still gains ground against the wind', gained > 30, `${gained.toFixed(0)} px in 0.7 s (from ${g0.toFixed(0)})`);

  // The wind at your back: the long pool becomes one jump.
  const leap = async (withWind) => {
    await calm(d);
    const q = async () => (await d.desert()).storms.find((t) => t.id === 'leap');
    // Wait well clear of the wind, then step up to the edge, so that nothing has carried them off.
    await d.teleport(8210);
    if (withWind) {
      await d.poll(async () => (await q()).phase === 'on' && (await q()).msLeft > 2500, 14000);
      await d.teleport(8330, G, 100);
    } else {
      await d.poll(async () => (await q()).phase === 'idle' && (await q()).msLeft > 1800, 14000);
      await d.teleport(8440, G, 100);
    }
    // Where the jump comes down, noted frame by frame inside the page: read from outside, the hero may have walked on.
    await d.hook(() => {
      window.__landed = null;
      let air = false;
      const tick = () => {
        const s = window.__coinChase.getState();
        if (!s.onGround) air = true;
        else if (air) return void (window.__landed = s.x);
        requestAnimationFrame(tick);
      };
      tick();
    });
    await d.press('right');
    // The sand starts at 8500 and a jump from in it is weak, so leave room for the key to arrive late.
    await d.until((t) => t.x > 8462, 3000);
    await d.press('jump');
    await d.wait(250);
    if (withWind) await d.shot('long-leap');
    await d.poll(async () => (await d.hook(() => window.__landed)) !== null, 3000);
    const landed = await d.hook(() => window.__landed);
    await d.release('jump');
    const out = await d.travel(8800);
    return { landed, out, lives: (await d.state()).lives };
  };
  const windy = await leap(true);
  check('with the wind behind, one jump clears the long pool', windy.landed >= 8760 && windy.lives === FULL, `landed at ${windy.landed.toFixed(0)}`);
  const still = await leap(false);
  check('without it the jump lands in soft sand, and wading out is safe', still.landed < 8750 && still.out && still.lives === FULL, `landed at ${still.landed.toFixed(0)}`);

  // Across the last pool, against the wind, by wading.
  await calm(d);
  await d.teleport(9720);
  const lastStorm = async () => (await d.desert()).storms.find((t) => t.id === 'windy');
  await d.poll(async () => (await lastStorm()).phase === 'on', 14000);
  await d.press('right');
  await d.wait(500);
  await d.shot('storm-over-sand');
  await d.releaseAll();
  const waded = await d.travel(9920, { ms: 9000 });
  check('the last pool can be waded in a storm', waded && (await d.state()).lives === FULL, `x ${(await d.state()).x.toFixed(0)}`);
}

/** The main path, in parts that can be tried again. Each is [name, end x, how]. */
function parts(d) {
  return [
    ['the camp', 1000, () => d.travel(1000, { jumps: [490] })],
    ['first quicksand', 1400, () => d.travel(1400)],
    ['plank pool', 2150, () => d.travel(2150)],
    ['stepping stone pool', 2650, () => d.travel(2650)],
    ['coin pool', 3050, () => d.travel(3050)],
    ['first sandstorm', 3950, () => d.travel(3950, { jumps: [3405, 3705] })],
    ['the dry gully', 5200, () => d.travel(5200)],
    // Stops short of the lookout's patrol, so that one run of the next part meets it from the front.
    ['windy ledges', 6560, () => d.travel(6560)],
    ['into the house', 7280, () => d.travel(7280)],
    ['past the house and hollow', 8350, () => d.travel(8350, { jumps: [7860, 8170] })],
    ['the long pool', 9000, () => d.travel(9000)],
    ['the rug ferry', 9500, async () => {
      if ((await d.state()).x < 9100) await d.travel(9150);
      if (!(await d.waitMover('ferry', (x) => x > 9300))) return;
      if (!(await d.waitMover('ferry', (x) => x < 9202))) return;
      await d.walk(9255);
      if (!(await d.waitMover('ferry', (x) => x > 9388))) return;
      await d.travel(9540);
    }],
    ['storm over soft sand', 10000, () => d.travel(10000, { jumps: [9620] })],
    ['the far end', 10560, () => d.travel(10560)],
  ];
}

async function route(d) {
  await d.go();
  await d.wait(800);
  let spotted = null;
  for (const [name, end, run] of parts(d)) {
    let tries = 0;
    let lives = (await d.state()).lives;
    const started = lives;
    while (tries < 3 && !spotted) {
      tries++;
      await run();
      const s = await d.state();
      if (s.alerting || s.levelId !== 'world:desert') spotted = `${name}, score ${s.score}`;
      else if (s.x >= end - 30) break;
      else {
        console.log(`      retry ${name}: at ${s.x.toFixed(0)},${s.y.toFixed(0)} lives ${s.lives}`);
        await d.wait(1500);
      }
    }
    if (spotted) break;
    const s = await d.state();
    lives = s.lives;
    check(`route: ${name}`, s.x >= end - 30, `x ${s.x.toFixed(0)}, score ${s.score}, lives ${lives}${tries > 1 || lives < started ? `, ${tries} tries, ${started - lives} lives lost` : ''}`);
    if (name === 'into the house') {
      await d.tap('action');
      await d.wait(500);
      const t = await d.state();
      console.log(`      score with the stash on a plain run: ${t.score}`);
      if (t.alerting) spotted = `the stash, score ${t.score}`;
      if (spotted) break;
    }
  }
  if (spotted) console.log(`      100 points reached on the way: ${spotted}`);
}

/** The coin budget: the stash is what usually reaches 100. */
async function budget(d) {
  const run = async (score) => {
    await d.go(`?level=world:desert&score=${score}&lives=${FULL}`);
    await d.hook(() => {
      const api = window.__coinChase;
      for (const c of api.elements().coins) if (c.id.startsWith('o')) api.collectCoin(c.id);
    });
    await d.hook((n) => window.__coinChase.setScore(n), score);
  };
  /** Gives the player the main coins behind x, as if none had been jumped past. */
  const sweep = (x) => d.hook((to) => {
    const api = window.__coinChase;
    for (const c of api.elements().coins) if (c.id.startsWith('m') && c.x <= to) api.collectCoin(c.id);
  }, x);

  await run(60);
  await d.teleport(6900);
  await sweep(7070);
  await d.travel(7280);
  await sweep(7360);
  await d.wait(200);
  const inside = await d.state();
  check('entering with 60 and every main coin so far, the score is under 100 before the stash', inside.score < 100 && !inside.alerting, `score ${inside.score}`);
  await d.walk(7280);
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await run(0);
  await sweep(7360);
  await d.teleport(7280);
  await d.tap('action');
  await d.wait(400);
  const half = (await d.state()).score;
  await sweep(10650);
  const called = await d.until((s) => s.alerting, 2000);
  check('entering with 0: main coins and the stash reach 100', called, `${half} at the house, ${(await d.state()).score} in all`);
}

async function forest(d, tag) {
  await d.go();
  await d.teleport(6920);
  await d.shot(`${tag}-grove-house`);
  const sneaked = await d.walk(7280);
  check(`${tag}: the house can be entered`, sneaked && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
  await d.calm();
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(`${tag}-stash`);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  await d.calm();
  // Both stops are 100 px short of a helper's beat, so neither walk may leap at the helper beyond its stop.
  const left = await d.walk(7460, { shortOfHelper: true });
  const after = await d.state();
  check(`${tag}: the player can leave the house and carry on`, left && after.x > 7430, `x ${after.x.toFixed(0)}, lives ${after.lives}, bumps ${after.bumps}`);
  const back = await d.walk(6980, { shortOfHelper: true });
  check(`${tag}: and walk back out the way they came`, back && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
}

async function portals(d) {
  for (const n of [0, 1, 2]) {
    await d.go(`?level=world:desert&portalSpot=${n}&score=70`);
    const p = await d.hook(() => window.__coinChase.portal());
    let ok = true;
    if (n === 0) {
      await d.teleport(5440);
      await d.walk(5500, { tolerance: 16 });
      await d.press('up');
      ok = await d.until((s) => s.onLadder && s.y <= 172, 5000);
      await d.release('up');
      await d.press('right');
      ok = ok && (await d.until((s) => s.onGround && s.y === 200, 3000));
      await d.releaseAll();
      ok = ok && (await d.walk(p.x));
    } else if (n === 1) {
      await d.teleport(7990);
      ok = await d.walk(p.x);
    } else {
      await d.teleport(8800);
      ok = await d.travel(p.x - 5);
    }
    await d.wait(600);
    await d.shot(`portal-${n + 1}`);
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
  await d.teleport(1270);
  const score = (await d.state()).score;
  await d.press('right');
  const started = await d.poll(async () => (await secret('desert-trail')).playing, 3000);
  await d.shot('secret-trail');
  const end = Date.now() + 12000;
  let jumping = 0;
  while (Date.now() < end) {
    const q = await secret('desert-trail');
    if (!q.playing || !q.game.coins.length) break;
    const me = await d.state();
    const next = [...q.game.coins].sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
    const dx = next.x - me.x;
    await d.steer(Math.abs(dx) < 8 ? 0 : Math.sign(dx));
    if (next.y < 370 && Math.abs(dx) < 45 && me.onGround) {
      await d.press('jump');
      jumping = Date.now() + 350;
    } else if (Date.now() > jumping) await d.release('jump');
    await d.wait(16);
  }
  await d.releaseAll();
  await d.wait(300);
  let q = await secret('desert-trail');
  check('the star trail starts from its pad and pays out', started && q.finished && q.paid === 4, `paid ${q.paid}, score ${score} to ${(await d.state()).score}`);

  // The camel bells, on their ledge.
  await d.teleport(3960);
  const up = await d.hop(4040, 328);
  await d.walk(4095, { tolerance: 14 });
  await d.press('jump');
  await d.poll(async () => (await secret('desert-chimes')).playing, 2000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.wait(300);
  await d.shot('secret-chimes');
  const answering = await d.poll(async () => (await secret('desert-chimes')).game.stage === 'answer', 9000);
  for (let guard = 0; guard < 8; guard++) {
    q = await secret('desert-chimes');
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 14 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret('desert-chimes');
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  q = await secret('desert-chimes');
  check('the camel bells can be reached and played to the end', up && answering && q.finished && q.paid === 3, `paid ${q.paid}`);
}

async function stuck(d, level) {
  await d.go();
  for (const q of level.quicksand) {
    for (const dir of [1, -1]) {
      await d.calm();
      await d.releaseAll();
      await d.teleport(q.x + q.w / 2, G, 2600);
      const depth = (await d.desert()).quicksand.depth;
      const goal = dir > 0 ? q.x + q.w + 20 : q.x - 20;
      await d.press(dir > 0 ? 'right' : 'left');
      let out = false;
      for (let i = 0; i < 24 && !out; i++) {
        await d.press('jump');
        out = await d.until((s) => (s.x - goal) * dir > 0, 250);
        await d.release('jump');
        if ((await d.state()).lives < FULL) break;
      }
      // Stop as soon as the far side is reached, and come down on it.
      await d.releaseAll();
      out = out && (await d.until((s) => s.onGround && s.y <= G, 2000));
      check(`out of the "${q.id}" pool from the middle, ${dir > 0 ? 'forward' : 'back'}`, out && (await d.state()).lives === FULL, `after sinking ${depth.toFixed(0)} px`);
    }
  }
  // The shallow dip and the hollow are floors to jump out of.
  for (const [name, x, left, right] of [['gully dip', 4665, 4560, 4770], ['shady hollow', 8130, 8060, 8200]]) {
    for (const dir of [1, -1]) {
      await d.calm();
      await d.teleport(x, 478);
      // Past the edge the hero may still be coming down: look once they have landed.
      const out = (await d.travel(dir > 0 ? right + 30 : left - 30, { ms: 8000 })) && (await d.until((q) => q.onGround && q.y === G, 2000));
      const s = await d.state();
      check(`out of the ${name}, ${dir > 0 ? 'forward' : 'back'}`, out && s.lives === FULL && s.y === G, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    }
  }
  const drop = async (name, setup) => {
    await d.calm();
    await d.releaseAll();
    await d.wait(2300);
    await setup();
    const fell = await d.until((s) => s.lives < FULL, 9000);
    await d.releaseAll();
    await d.wait(1200);
    const s = await d.state();
    const problem = safeProblem(level, s);
    check(`${name}: one life lost, back on safe ground`, fell && s.lives === FULL - 1 && s.onGround && !problem, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)} ${problem}`);
  };
  await drop('gully pit', async () => {
    await d.teleport(4880);
    await d.teleport(5030, G, 50);
  });
  await drop('ferry pit', async () => {
    await d.teleport(9100);
    await d.waitMover('ferry', (x) => x > 9350);
    await d.press('right');
  });
  await drop('spikes', async () => {
    await d.teleport(7800);
    await d.press('right');
  });
  await d.calm();
  await d.teleport(10500);
  await d.press('right');
  await d.until((s) => s.x > level.width - 20, 4000);
  await d.releaseAll();
  await d.shot('far-end');
  check('the far end can be reached and walked back from', (await d.travel(10100)) && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
}

async function extras(d) {
  await d.go();
  await d.teleport(640);
  await d.walk(700);
  await d.wait(900);
  await d.shot('lizard');
}

/** Climbs the sandstone tower with real keys. */
async function climb(d) {
  const rope = async (x, storey) => {
    await d.walk(x, { tolerance: 16 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && s.y === at(storey), 4000);
    await d.releaseAll();
    return up;
  };
  const y = async () => (await d.state()).y;
  const floors = [
    async () => (await d.travel(1320)) && rope(1340, 1),
    async () => (await d.travel(190, { jumps: [440] })) && rope(170, 2),
    async () => (await d.travel(1320, { jumps: [600] })) && rope(1340, 3),
    async () => {
      await d.walk(930);
      await d.waitMover('rug', (x) => x < 700);
      await d.waitMover('rug', (x) => x > 786);
      await d.walk(845);
      await d.waitMover('rug', (x) => x < 455);
      return (await d.travel(190)) && rope(170, 4);
    },
    async () => (await d.travel(1320, { jumps: [440, 860] })) && rope(1340, 5),
    async () => {
      await d.travel(190);
      await d.waitMover('lift', () => true);
      await d.walk(170, { tolerance: 20 });
      return d.until((s) => s.y === at(6) && s.onGround, 12000);
    },
    async () => {
      await d.walk(540);
      await d.waitMover('swing1', (x) => x > 640);
      await d.waitMover('swing1', (x) => x < 565);
      await d.press('right');
      await d.until((s) => s.x > 592, 2000);
      await d.releaseAll();
      await d.waitMover('swing1', (x) => x > 708);
      await d.press('right');
      await d.until((s) => s.x > 860 && s.onGround, 3000);
      await d.releaseAll();
      return (await d.travel(1320)) && rope(1340, 7);
    },
    async () => (await d.travel(190, { jumps: [1010, 650] })) && rope(170, 8),
    async () => d.travel(1215, { jumps: [590] }), // the flag stops the player here
  ];
  let slips = 0;
  for (let storey = 0; storey < floors.length; storey++) {
    for (let tries = 0; tries < 3; tries++) {
      const phase = (await d.hook(() => window.__coinChase.race.state()))?.phase;
      if (phase !== 'running') return { storey, slips };
      if (storey === 4 && tries === 0) await d.shot('race-windy-storey');
      if (await floors[storey]()) break;
      slips++;
      const now = await y();
      console.log(`      storey ${storey} again: at y ${now.toFixed(0)}`);
      storey = Math.max(0, Math.round((1730 - now) / 170));
    }
  }
  return { storey: floors.length, slips };
}

async function race(d) {
  const state = () => d.hook(() => window.__coinChase.race.state());
  const start = async () => {
    await d.go('?level=race:desert&score=100');
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.poll(async () => (await state()).phase === 'running', 4000);
  };
  await start();
  await d.shot('race-bottom');
  const began = Date.now();
  const { storey, slips } = await climb(d);
  await d.press('right'); // on to the flag
  await d.poll(async () => (await state())?.phase === 'over', 3000);
  await d.releaseAll();
  await d.wait(600);
  await d.shot('race-top');
  const over = await state();
  const won = await d.poll(async () => (await state())?.phase === 'over', 3000);
  const lives = (await d.state()).lives;
  check('the thief race can be won with real keys at the thief\'s true speed', won && lives >= FULL - 1, `${((Date.now() - began) / 1000).toFixed(0)} s, reached part ${storey}, ${slips} slips, lives ${lives}, phase ${over.phase}`);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const story = await d.poll(async () => (await d.menu())?.storyId === 'world:desert:end', 4000);
  await d.wait(3000);
  await d.shot('story-end');
  await d.page.keyboard.press('Enter');
  const next = await d.poll(async () => {
    const m = await d.menu();
    return m?.storyId === 'world:normal:start';
  }, 5000);
  const m = await d.menu();
  check('winning plays the end story and hands over to the next world', story && next, m?.storyId ?? m?.scene);

  await start();
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(8));
  const lost = await d.poll(async () => (await state())?.phase === 'beat', 30000);
  const after = await d.state();
  check('standing still loses the race: a life and 10 points, then again', lost && after.lives === FULL - 1 && after.score === 90 && (await d.poll(async () => (await state())?.phase === 'countdown', 8000)), `lives ${after.lives}, score ${after.score}`);

  await d.go('?level=race:desert&score=100');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.teleport(700, at(4));
  const gust = async () => (await d.desert()).storms[0];
  await d.poll(async () => (await gust()).phase === 'on', 14000);
  await d.wait(3000);
  const s = await d.state();
  check('the storm on the tower cannot blow anyone off its storey', s.y === at(4) && s.lives === FULL && s.x > 200, `x ${s.x.toFixed(0)}`);
}

/** The real way in: win the Ice race, then the Desert's story and fly-over, watched and skipped. */
async function arrival(d) {
  const enter = async () => {
    await d.go('?level=race:ice&score=100');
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
    await d.poll(async () => (await d.menu())?.storyId === 'world:ice:end', 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:desert:start', 4000);
  };
  const peek = () => d.hook(() => window.__coinChase.peek());
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:desert' && !(await d.state()).peeking && (await d.menu()) === null, 4000);
  let story = await enter();
  const from = Date.now();
  await d.wait(5400);
  await d.shot('story-start');
  const flew = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(1500);
  await d.shot('flyover');
  const done = await d.poll(async () => (await peek()) === null && (await d.state())?.levelId === 'world:desert', 16000);
  const seconds = (Date.now() - from) / 1000;
  check('the Desert story and fly-over play, in under 20 seconds together', story && flew && done && seconds < 20.5, `${seconds.toFixed(1)} s`);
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
  await d.shot('phone-start');
  const boxes = await d.hook(() => window.__coinChase.layout());
  const size = (await d.info()).view;
  const scale = await d.page.locator('canvas').boundingBox().then((b) => b.width / size.width);
  const buttons = (boxes.buttons ?? []).filter((b) => b.visible);
  const overlap = buttons.flatMap((a, i) => buttons.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1).map((b) => `${a.name}/${b.name}`));
  check('phone: no buttons overlap, each at least 48 CSS px', overlap.length === 0 && buttons.every((b) => b.r * 2 * scale >= 47.9), `${buttons.map((b) => `${b.name} ${(b.r * 2 * scale).toFixed(0)}`).join(', ')} ${overlap.join(' ')}`);
  let lives = FULL;
  for (const [name, end, run] of parts(d).slice(0, 6)) {
    for (let tries = 0; tries < 3; tries++) {
      await run();
      if ((await d.state()).x >= end - 30) break;
      await d.wait(1500);
    }
    const s = await d.state();
    lives = s.lives;
    check(`phone by touch: ${name}`, s.x >= end - 30, `x ${s.x.toFixed(0)}, lives ${lives}`);
    if (name === 'plank pool') await d.shot('phone-quicksand');
  }
  await forest(d, 'phone');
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
    await run('forest', () => forest(desk, 'desktop'));
    await run('portals', () => portals(desk));
    await run('secrets', () => secrets(desk));
    await run('stuck', () => stuck(desk, level));
    await run('route', () => route(desk));
    await run('budget', () => budget(desk));
    await run('race', () => race(desk));
    await run('arrival', () => arrival(desk));
    await desk.context.close();

    const small = await open(browser, 'phone', PHONE, '?level=world:desert', true);
    await run('phone', () => phone(small));
    await small.context.close();

    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
