/* Browser playtest of World 1, the Ice world. Usage: node scripts/playtest-ice.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const G = 420;
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, options) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?level=world:ice`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(600);
  return { context, page };
}

/** Real input (keys, or touches on the on-screen buttons) plus the development hooks for reading state. */
async function driver(page, context, touch) {
  const state = () => page.evaluate(() => window.__coinChase.getState());
  const info = () => page.evaluate(() => window.__coinChase.levelInfo());
  const elements = () => page.evaluate(() => window.__coinChase.elements());
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `ice-${name}.png`) });
  const keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'Space', action: 'KeyE' };
  const held = new Set();
  const points = new Map();
  const cdp = touch ? await context.newCDPSession(page) : null;

  // The movement buttons are always there, so their places are looked up once.
  const places = new Map();
  const buttonPoint = async (name) => {
    if (places.has(name)) return places.get(name);
    for (let i = 0; i < 40; i++) {
      const data = await info();
      const box = await page.locator('canvas').boundingBox();
      const k = box.width / data.view.width;
      const b = data.buttons.find((q) => q.name === name);
      if (b && b.visible) {
        const at = { x: box.x + b.x * k, y: box.y + b.y * k };
        if (['left', 'right', 'jump'].includes(name)) places.set(name, at);
        return at;
      }
      await wait(50);
    }
    throw new Error(`touch button "${name}" never showed`);
  };
  const press = async (name) => {
    if (held.has(name)) return;
    const p = touch ? await buttonPoint(name) : null;
    held.add(name);
    if (!touch) return page.keyboard.down(keys[name]);
    const id = { left: 1, right: 2, up: 3, down: 4, jump: 5, action: 6 }[name];
    points.set(name, { ...p, id });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...points.values()] });
  };
  const release = async (name) => {
    if (!held.has(name)) return;
    held.delete(name);
    if (!touch) return page.keyboard.up(keys[name]);
    const lifted = points.get(name);
    points.delete(name);
    // A touchEnd lifts the fingers it lists and leaves the others down.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [lifted] });
  };
  const releaseAll = async () => {
    for (const name of [...held]) await release(name);
  };
  const tap = async (name) => {
    await press(name);
    await wait(80);
    await release(name);
  };
  const steer = async (dir) => {
    if (dir !== 1) await release('right');
    if (dir !== -1) await release('left');
    if (dir === 1) await press('right');
    if (dir === -1) await press('left');
  };

  const until = async (test, ms = 4000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (test(await state())) return true;
      await wait(16);
    }
    return false;
  };
  const teleport = async (x, y = G, settle = 350) => {
    await releaseAll();
    await page.evaluate(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await wait(settle);
  };
  const fresh = async () => {
    await releaseAll();
    await page.evaluate(() => window.__coinChase.newGame('world:ice'));
    await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'world:ice');
    await wait(500);
  };
  const calm = () =>
    page.evaluate((full) => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(full);
    }, FULL);
  /** Sets the score and nothing else: unlike calm, the thief's wait for Maya is kept. */
  const startAt = (score) => page.evaluate((n) => window.__coinChase.setScore(n, { keepWait: true }), score);

  /** State and level elements in one round trip, to keep the reaction time short. */
  // "e" is null once the level has closed (the thief has been called and the scene has changed).
  const look = () =>
    page.evaluate(() => {
      const s = window.__coinChase.getState();
      try {
        return { s, e: window.__coinChase.elements() };
      } catch {
        return { s, e: null };
      }
    });
  // Time between reading the game and a key or touch taking effect, in seconds.
  const LAG = 0.1;

  /**
   * Walks to x with real input, like a careful player: waits for traps, jumps over helpers,
   * jumps at the listed places, and brakes in time to stop.
   */
  const walk = async (target, { jumps = [], ms = 30000, stop = true, tolerance = 22, leapFree = false, shortOfHelper = false } = {}) => {
    const first = await state();
    const dir = Math.sign(target - first.x) || 1;
    const todo = [...jumps];
    let jumpUntil = 0;
    let hopping = false; // in the air after jumping over a helper
    // Find the touch buttons before setting off: the first search is too slow to do in front of a helper.
    if (touch) for (const name of ['left', 'right', 'jump']) await buttonPoint(name);
    const end = Date.now() + ms;
    let ok = false;
    while (Date.now() < end) {
      const { s, e } = await look();
      if (!e || s.lives < first.lives || s.alerting) break;
      const gap = (target - s.x) * dir;
      if (!stop && gap <= 0) {
        ok = true;
        break;
      }
      const d = target - s.x;
      if (stop && Math.abs(d) < tolerance && Math.abs(s.vx) < 40 && s.onGround) {
        ok = true;
        break;
      }
      const trapAhead = e.traps.some((t) => {
        const a = (t.x - s.x) * dir;
        return t.phase !== 'idle' && a > 40 && a < (s.surface === 'ice' ? 170 : 120) && Math.abs(t.y - s.y) < 260;
      });
      const helperAhead = e.helpers.some((h) => {
        const a = (h.x - s.x) * dir;
        // A walk that stops short of a helper's beat must not leap at that helper, or it comes down on it.
        return a > 30 && a < 120 && Math.abs(h.y - s.y) < 10 && !(shortOfHelper && a > gap + 40);
      });
      let listed = todo.length && (s.x - todo[0]) * dir >= -20;
      // Look before leaping: a listed jump that would come down on a helper is left out (where the helper
      // stands at that moment depends on its speed), and the helper is hopped over when it is near.
      const landingTaken = leapFree && e.helpers.some((h) => (h.x - s.x) * dir >= 120 && (h.x - s.x) * dir < 260 && Math.abs(h.y - s.y) < 10);
      if (listed && landingTaken) {
        todo.shift();
        listed = false;
      }
      if (s.onGround && (listed || helperAhead) && Date.now() > jumpUntil) {
        if (listed) todo.shift();
        hopping = !listed;
        await release('jump');
        await press('jump');
        await steer(dir);
        jumpUntil = Date.now() + 450;
        continue;
      }
      // Jump stays held until landing: on a slow machine the game falls behind the clock, and letting go by
      // the clock would cut the jump short.
      if (Date.now() > jumpUntil && s.onGround) {
        await release('jump');
        hopping = false;
      }
      // A hop over a helper can carry on into a trap that has started to warn. Once the helper is behind,
      // a careful player pulls back and lands short.
      const landingInTrap =
        hopping &&
        !s.onGround &&
        e.traps.some((t) => t.phase !== 'idle' && (t.x - s.x) * dir > 0 && (t.x - s.x) * dir < 150 && Math.abs(t.y - s.y) < 260) &&
        !e.helpers.some((h) => (h.x - s.x) * dir > -40 && (h.x - s.x) * dir < 120 && Math.abs(h.y - s.y) < 120);
      if (landingInTrap) await steer(s.vx * dir > 40 ? -dir : 0);
      else if (trapAhead && s.onGround) await steer(0);
      else if (stop && s.onGround) {
        const coast = (s.vx * Math.abs(s.vx)) / (2 * (s.surface === 'ice' ? 330 : 2200)) + s.vx * LAG;
        if (Math.abs(d) < 70 && Math.abs(s.vx) < 50) {
          // Nearly there: nudge with a short tap.
          await steer(Math.sign(d));
          // Hold until the game shows the hero moving: a tap shorter than a frame is often missed.
          await until((q) => q.vx * Math.sign(d) > 60, 300);
          await steer(0);
          await wait(120);
        } else if (Math.sign(d - coast) === Math.sign(d) && Math.abs(d - coast) > 20) await steer(Math.sign(d));
        else await steer(0);
      } else await steer(stop && gap < 0 ? -dir : dir);
    }
    await releaseAll();
    await wait(250);
    if (process.env.DEBUG) {
      const s = await state();
      console.log(`        walk ${first.x.toFixed(0)}>${target} ok=${ok} at ${s.x.toFixed(0)},${s.y.toFixed(0)} lives ${s.lives}`);
    }
    return ok;
  };

  /** A full jump steered to land at targetX. */
  const hop = async (targetX, targetY) => {
    await releaseAll();
    await wait(150);
    const from = await state();
    await steer(Math.sign(targetX - from.x));
    await press('jump');
    let left = false;
    const end = Date.now() + 3000;
    while (Date.now() < end) {
      const s = await state();
      if (!s.onGround) left = true;
      else if (left) break;
      const ahead = targetX - (s.x + s.vx * LAG + (s.vx * Math.abs(s.vx)) / 2400);
      await steer(Math.abs(ahead) < 12 ? 0 : Math.sign(ahead));
    }
    await releaseAll();
    await wait(600);
    const s = await state();
    if (process.env.DEBUG) console.log(`        hop ${from.x.toFixed(0)},${from.y.toFixed(0)}>${targetX},${targetY} at ${s.x.toFixed(0)},${s.y.toFixed(0)}`);
    return Math.abs(s.y - targetY) < 3;
  };

  return { state, info, elements, wait, shot, press, release, releaseAll, tap, steer, until, teleport, fresh, calm, startAt, walk, hop };
}

/** Where a life lost is allowed to bring the player back. */
function safeProblem(level, s) {
  const near = (l, r, y, m) => s.x > l - m && s.x < r + m && Math.abs(y - s.y) < 80;
  if (level.helpers.some((h) => near(h.x1, h.x2, h.y, 80))) return 'beside a helper';
  if ((level.traps ?? []).some((t) => near(t.x - 20, t.x + 20, t.floorY ?? t.y, 70))) return 'beside a trap';
  if (![...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x && s.x <= p.x + p.w)) {
    return 'not on still ground';
  }
  return '';
}

async function dataChecks(d, page) {
  const level = await d.info();
  const problems = await page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const ice = await import('/src/levels/ice.ts');
    return v.validateLevel(ice.iceWorld);
  });
  check('the level passes validate', problems.length === 0, problems.join('; '));
  const main = level.coins.filter((c) => c.id.startsWith('m')).length;
  const total = level.coins.length;
  const before = level.coins.filter((c) => c.x < level.houses[0].x);
  const mainBefore = before.filter((c) => c.id.startsWith('m')).length;
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}; width ${level.width}`);
  check('at least 90 coins', total >= 90, `${total}`);
  check('coins and stash are worth at least 140', total + 50 >= 140, `${total + 50}`);
  // 18, not the 26 of before: coins were thinned so that Maya comes before 100 points.
  check('before the house: 18 to 30 main coins, at most 40 in all', mainBefore >= 18 && mainBefore <= 30 && before.length <= 40, `${mainBefore}, ${before.length}`);

  const h = level.houses[0];
  const solids = [
    ...level.platforms,
    ...level.oneWay,
    { x: h.x - 18, y: h.y - h.h - 26, w: h.w + 36, h: 26 },
    { x: h.x, y: h.y - h.h, w: 16, h: h.h - 70 },
    { x: h.x + h.w - 16, y: h.y - h.h, w: 16, h: h.h - 70 },
  ];
  const buried = level.coins.filter((c) =>
    solids.some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h),
  );
  check('no coin is inside a wall, roof or platform', buried.length === 0, buried.map((c) => c.id).join(' '));

  // Every coin has something to stand on close enough below it.
  const floors = [
    ...level.platforms,
    ...level.oneWay,
    ...level.crumbling.map((c) => ({ ...c })),
    ...level.movers.map((m) => ({ x: m.x, y: m.y, w: m.toX - m.x + m.w })),
    ...level.swings.map((s) => ({ x: s.pivotX - 170, y: s.pivotY + s.length, w: 340 })),
    { x: h.x - 18, y: h.y - h.h - 26, w: h.w + 36 },
  ];
  const far = level.coins.filter(
    (c) => !floors.some((p) => c.x > p.x - 110 && c.x < p.x + p.w + 110 && p.y - c.y >= -40 && p.y - c.y <= 170),
  );
  check('every coin is within a jump of somewhere to stand', far.length === 0, far.map((c) => c.id).join(' '));
  return level;
}

/** Slide on ice, the first bridge, falling into the dip, and passing a helper. Used at both sizes. */
async function basics(d, tag) {
  await d.fresh();
  const slide = async (x) => {
    await d.teleport(x);
    await d.press('right');
    await d.wait(700);
    await d.release('right');
    const from = (await d.state()).x;
    await d.until((s) => Math.abs(s.vx) < 1, 3000);
    return (await d.state()).x - from;
  };
  const normal = await slide(1720);
  const ice = await slide(1000);
  check(`${tag}: ice is slippery and slow to stop`, ice > 40 && ice > normal * 2.5, `ice ${ice.toFixed(0)} px, snow ${normal.toFixed(0)} px`);
  await d.shot(`${tag}-ice`);

  // Stop on ice before the drop by the swinging platform.
  await d.calm();
  await d.teleport(9520);
  await d.press('left');
  await d.until((s) => s.x < 9400, 3000);
  await d.release('left');
  await d.until((s) => Math.abs(s.vx) < 1, 3000);
  const stopped = await d.state();
  check(`${tag}: letting go early stops before an ice edge`, stopped.x > 9250 && stopped.lives === FULL, `x ${stopped.x.toFixed(0)}`);

  await d.calm();
  await d.teleport(2060);
  await d.press('right');
  let low = 0;
  await d.until((s) => {
    low = Math.max(low, s.y);
    return s.x > 2340;
  }, 4000);
  await d.release('right');
  await d.shot(`${tag}-bridge`);
  check(`${tag}: the first ice bridge can be crossed without falling`, low <= G + 2, `lowest ${low.toFixed(0)}`);

  await d.wait(3200);
  await d.teleport(2150, G, 100);
  const broke = await d.until((s) => s.y > 470 && s.onGround, 3000);
  await d.shot(`${tag}-bridge-broken`);
  check(`${tag}: standing still breaks the bridge and lands safely in the dip`, broke && (await d.state()).lives === FULL);
  await d.wait(400);
  // A jump taken too early can drop back in: like a player, walk up to the side and jump again.
  await d.press('right');
  let out = false;
  for (let tries = 0; tries < 3 && !out; tries++) {
    await d.press('jump');
    out = await d.until((s) => s.onGround && s.y === G && s.x > 2310, 1500);
    await d.release('jump');
  }
  await d.releaseAll();
  check(`${tag}: the dip is easy to jump out of`, out);

  await d.calm();
  await d.teleport(4380);
  const passed = await d.walk(4940, { stop: false });
  const after = await d.state();
  check(`${tag}: the first helper can be jumped over`, passed && after.lives === FULL && after.bumps === 0, `x ${after.x.toFixed(0)}, lives ${after.lives}`);
  await d.teleport(4560);
  await d.shot(`${tag}-helper`);
  await d.calm();
}

/** Walk in, take the stash, walk out the far side. */
async function forest(d, tag) {
  await d.fresh();
  await d.teleport(6480);
  await d.shot(`${tag}-forest-entrance`);
  const sneaked = await d.walk(7480);
  const inside = await d.state();
  check(`${tag}: the forest can be crossed into the house`, sneaked && inside.lives === FULL && inside.bumps === 0, `x ${inside.x.toFixed(0)}, lives ${inside.lives}`);
  await d.calm();
  await d.wait(100);
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(`${tag}-stash`);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  if (tag === 'desktop') {
    await d.tap('action');
    await d.wait(300);
    check(`${tag}: the stash pays only once`, (await d.state()).score === took.score);
  }
  await d.calm();
  // Walk on past 8120 without trying to stop there. It is the far end of a helper's beat, and a bot that
  // nudges to and fro to settle on the spot (seen on touch) is still there when the helper comes back.
  const left = await d.walk(8120, { stop: false });
  const after = await d.state();
  check(`${tag}: the player can leave the house and carry on`, left && after.lives === FULL && after.bumps === 0 && after.x > 8090, `x ${after.x.toFixed(0)}, lives ${after.lives}, bumps ${after.bumps}`);
  await d.calm();
  // All the way back out of the forest, past the snow burst and the lookout helper, to stop on clear ground.
  const back = await d.walk(6650, { ms: 30000 });
  const home = await d.state();
  check(`${tag}: the player can also walk back out the way they came`, back && home.lives === FULL && home.bumps === 0 && home.x < 6700, `x ${home.x.toFixed(0)}, lives ${home.lives}, bumps ${home.bumps}`);
}

async function mover(d) {
  await d.fresh();
  await d.teleport(3350);
  const ferry = async () => (await d.elements()).movers[0].x;
  const waitFerry = async (test) => {
    for (let i = 0; i < 600; i++) {
      if (test(await ferry())) return true;
      await d.wait(16);
    }
    return false;
  };
  await waitFerry((x) => x > 3480);
  await waitFerry((x) => x < 3402);
  const on = await d.walk(3455);
  const riding = (await d.state()).riding;
  await d.shot('desktop-mover');
  await waitFerry((x) => x > 3586);
  await d.wait(100);
  const off = await d.walk(3800, { stop: false });
  const s = await d.state();
  check('the moving platform carries the player across', on && riding === 'ferry' && off && s.lives === FULL && s.bumps === 0 && s.y === G, `x ${s.x.toFixed(0)}`);
}

async function icicle(d) {
  await d.fresh();
  await d.teleport(5540);
  const phase = async () => (await d.elements()).traps.find((t) => t.id === 'icicle1').phase;
  for (let i = 0; i < 600 && (await phase()) !== 'warn'; i++) await d.wait(16);
  await d.shot('desktop-icicle-warning');
  for (let i = 0; i < 600 && (await phase()) !== 'idle'; i++) await d.wait(16);
  await d.wait(350);
  const through = await d.walk(5750, { stop: false });
  check('an icicle can be waited out and passed', through && (await d.state()).lives === FULL);
  await d.calm();
  await d.teleport(5640, G, 0);
  const hit = await d.until((s) => s.lives === FULL - 1, 7000);
  await d.wait(900);
  check('standing under an icicle costs one life, then returns safely', hit && (await d.state()).lives === FULL - 1);
}

/** The last stretch: the chain of bridges, the swinging platform, then icicles and a helper. */
async function combinations(d) {
  await d.fresh();
  await d.teleport(8390);
  const chain = await d.walk(8850);
  let s = await d.state();
  check('the chain of ice bridges can be crossed', chain && s.lives === FULL && s.bumps === 0 && s.y === G, `x ${s.x.toFixed(0)}`);

  const swing = async () => (await d.elements()).movers.find((m) => m.id === 'swing1').x;
  const waitSwing = async (test) => {
    for (let i = 0; i < 700; i++) {
      if (test(await swing())) return true;
      await d.wait(16);
    }
    return false;
  };
  await d.walk(8900);
  // Hop on as it comes near, and step off once it has swung across.
  await waitSwing((x) => x > 9050);
  await waitSwing((x) => x < 8950);
  await d.press('right');
  await d.press('jump');
  await d.until((q) => q.x > 8940, 2000);
  await d.release('right');
  const on = await d.until((q) => q.riding === 'swing1', 2000);
  await d.release('jump');
  const riding = (await d.state()).riding;
  await d.shot('desktop-swing');
  await waitSwing((x) => x > 9130);
  await d.press('right');
  await d.press('jump');
  const off = await d.until((q) => q.onGround && q.y === G && q.x > 9250, 3000);
  await d.releaseAll();
  s = await d.state();
  check('the swinging platform carries the player onto the ice', riding === 'swing1' && off && s.lives === FULL && s.bumps === 0, `boarded ${on}, x ${s.x.toFixed(0)}`);

  const end = await d.walk(10400, { stop: false });
  s = await d.state();
  check('the icicles and helper on the last ice can be passed', end && s.lives === FULL && s.bumps === 0, `x ${s.x.toFixed(0)}, lives ${s.lives}`);
}

/** The optional places, climbed with real jumps. */
async function highPlaces(d) {
  await d.fresh();
  const collected = async () => (await d.state()).collected;

  await d.teleport(2900);
  await d.walk(2938);
  let ok = await d.hop(3010, 338);
  await d.walk(3055);
  ok = ok && (await d.hop(3165, 268));
  await d.walk(3218);
  ok = ok && (await d.hop(3330, 208));
  await d.walk(3405);
  ok = ok && (await d.hop(3525, 208));
  await d.walk(3598);
  ok = ok && (await d.hop(3710, 228));
  await d.shot('desktop-high-route');
  check('the high route past the moving platform can be climbed', ok && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `coins ${await collected()}`);

  await d.calm();
  await d.teleport(7110);
  await d.walk(7125);
  ok = await d.hop(7200, 338);
  await d.walk(7236);
  ok = ok && (await d.hop(7320, 254));
  await d.walk(7560);
  await d.shot('desktop-roof');
  ok = ok && (await d.hop(7690, 192));
  await d.walk(7755);
  check('the house roof and the lookout can be reached', ok && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `coins ${await collected()}`);

  await d.calm();
  await d.teleport(8395);
  await d.walk(8375);
  ok = await d.hop(8410, 342);
  await d.walk(8436);
  ok = ok && (await d.hop(8535, 288));
  await d.walk(8665);
  await d.shot('desktop-over-chain');
  check('the ledge above the bridge chain can be reached', ok && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
}

async function portalSpots(d, level) {
  await d.fresh();
  const [one, two, three] = level.portalSpots;
  let ok = await d.walk(one.x);
  await d.shot('desktop-portal-1');
  check('portal spot 1 (behind the grove) is reachable', ok && (await d.state()).y === one.y);

  await d.calm();
  await d.teleport(9370);
  await d.walk(9420, { tolerance: 16 });
  await d.press('up');
  const up = await d.until((s) => s.onLadder && s.y <= 172, 4000);
  await d.shot('desktop-rope');
  await d.release('up');
  await d.press('right');
  const landed = await d.until((s) => s.onGround && s.y === 200, 3000);
  await d.releaseAll();
  ok = await d.walk(two.x);
  await d.shot('desktop-portal-2');
  check('portal spot 2 (rope ledge) is reachable', up && landed && ok && (await d.state()).y === 200, `coins ${(await d.state()).collected}`);
  await d.walk(9720, { stop: false, ms: 6000 });
  check('the rope ledge can be left again', await d.until((s) => s.onGround && s.y === G, 3000));

  await d.calm();
  await d.teleport(8140);
  ok = await d.walk(three.x);
  await d.shot('desktop-portal-3');
  check('portal spot 3 (snowy hollow) is reachable', ok && (await d.state()).y === three.y);
  await d.press('left');
  await d.press('jump');
  const west = await d.until((s) => s.onGround && s.y === G && s.x < 8220, 3000);
  await d.releaseAll();
  await d.teleport(three.x, three.y);
  await d.press('right');
  await d.press('jump');
  const east = await d.until((s) => s.onGround && s.y === G && s.x > 8360, 3000);
  await d.releaseAll();
  check('the hollow can be left on both sides', west && east);
}

async function neverStuck(d, level) {
  await d.fresh();
  const drop = async (name, setup) => {
    await d.calm();
    await d.releaseAll();
    await d.wait(2300); // past any protection and broken bridges
    await setup();
    const fell = await d.until((s) => s.lives < FULL, 8000);
    await d.releaseAll();
    await d.wait(1200);
    const s = await d.state();
    const problem = safeProblem(level, s);
    check(`${name}: one life lost, back on safe ground`, fell && s.lives === FULL - 1 && s.onGround && !problem, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)} ${problem}`);
  };
  // Stand on still ground first, so the return point is the one a player would have.
  const waitOn = (safeX, x) => async () => {
    await d.teleport(safeX);
    await d.teleport(x, G, 50);
  };
  await drop('first real pit', waitOn(2640, 2745));
  await drop('moving platform pit', async () => {
    await d.teleport(3360);
    for (let i = 0; i < 600 && (await d.elements()).movers[0].x < 3540; i++) await d.wait(16);
    await d.press('right');
  });
  await drop('bridge chain pit', waitOn(8420, 8610));
  await drop('swing pit', async () => {
    await d.teleport(8900);
    // Wait until the swing is at the far side before walking off.
    for (let i = 0; i < 600 && (await d.elements()).movers.find((m) => m.id === 'swing1').x < 9100; i++) await d.wait(16);
    await d.press('right');
  });

  await d.calm();
  await d.teleport(10700);
  await d.press('right');
  await d.until((s) => s.x > level.width - 20, 3000);
  await d.release('right');
  await d.shot('desktop-far-end');
  const end = await d.state();
  const back = await d.walk(10200, { ms: 8000 });
  check('the far end can be reached and walked back from', end.x > level.width - 20 && back && end.lives === FULL && end.bumps === 0, `end x ${end.x.toFixed(0)}`);
}

/** Real input from the start through sections 1 to 4, then 5 to 6, collecting on the way. */
async function route(d) {
  await d.fresh();
  // A new game starts with its slide's score, 5 to 40 by chance, which left the last check below to luck. The walk
  // takes the smallest slide, the hardest case for "a good start" and the nearest there is to "from nothing".
  await d.startAt(5);
  let spotted = null;
  const step = async (name, ok) => {
    const s = await d.state();
    if (s.alerting || s.kind === 'thiefRace') {
      spotted ??= `${name}, x ${s.x.toFixed(0)}, score ${s.score}`;
      return;
    }
    check(`route: ${name}`, ok && s.lives === FULL && s.bumps === 0 && !s.alerting, `x ${s.x.toFixed(0)}, score ${s.score}, lives ${s.lives}`);
  };
  await d.wait(900);
  await step('arrival', await d.walk(880, { jumps: [480], stop: false }));
  await step('first ice and snowflake', await d.walk(1900, { jumps: [1590], stop: false }));
  await step('two ice bridges', await d.walk(2960, { stop: false }));
  await d.walk(3350);
  for (let i = 0; i < 600 && (await d.elements()).movers[0].x < 3480; i++) await d.wait(16);
  for (let i = 0; i < 600 && (await d.elements()).movers[0].x > 3402; i++) await d.wait(16);
  await d.walk(3455);
  for (let i = 0; i < 600 && (await d.elements()).movers[0].x < 3586; i++) await d.wait(16);
  await step('the moving platform', await d.walk(3900, { stop: false }));
  const four = (await d.state()).score;
  check('route: the first four sections give a good start', four >= 15, `${four} points`);
  await step('helpers on ice', await d.walk(5360, { jumps: [4420], stop: false, leapFree: true }));
  await step('icicles', await d.walk(6480, { stop: false }));
  console.log(`      real-input score at the forest: ${(await d.state()).score}`);

  if (spotted) {
    console.log(`      100 points reached on the way: ${spotted}`);
    return;
  }

  // The stash, with the score the run has earned. Maya is still further on, and from nothing there are not yet
  // 100 points to have (CONFIG.points.beforeCompanionMax), so the thief stays quiet.
  const sneaked = await d.walk(7480);
  await step('into the house', sneaked);
  await d.tap('action');
  await d.wait(600);
  const s = await d.state();
  check('route: from nothing, the stash still leaves the score under 100 before Maya', s.stashTaken && s.score < 100 && !s.alerting, `score ${s.score}`);
}

/**
 * The main path from the start to the far end, with real input, in resumable parts. Each part has a test
 * for "still to do", so a caller can repeat a part that a lost life cut short. The third value names it.
 * `stopped` says the level is over (the thief has seen the player), so nothing more should be waited for.
 */
function mainParts(d, stopped) {
  const waitFor = async (id, test) => {
    for (let i = 0; i < 600; i++) {
      if (await stopped()) return false;
      const m = (await d.elements().catch(() => null))?.movers.find((q) => q.id === id);
      if (m && test(m.x)) return true;
      await d.wait(16);
    }
    return false;
  };
  const to = (x, name, fn) => [name, (s) => s.x < x - 30, fn];
  return [
    to(880, 'arrival', () => d.walk(880, { jumps: [480], stop: false })),
    to(1900, 'first ice', () => d.walk(1900, { jumps: [1590], stop: false })),
    to(2960, 'ice bridges', () => d.walk(2960, { stop: false })),
    to(3900, 'moving platform', async () => {
      await d.walk(3350);
      await waitFor('ferry', (x) => x > 3480);
      if (!(await waitFor('ferry', (x) => x < 3402))) return;
      await d.walk(3455);
      if (!(await waitFor('ferry', (x) => x > 3586))) return;
      await d.walk(3900, { stop: false });
    }),
    to(5360, 'helpers', () => d.walk(5360, { jumps: [4420], stop: false, leapFree: true })),
    to(6480, 'icicles', () => d.walk(6480, { stop: false })),
    to(6600, 'forest edge', () => d.walk(6600, { stop: false })),
    ['house', (s) => !s.stashTaken && s.x < 7600, () => d.walk(7480)],
    to(8120, 'past the house', () => d.walk(8120)),
    to(8400, 'snowy hollow', () => d.walk(8400, { jumps: [8320], stop: false })),
    to(8850, 'bridge chain', () => d.walk(8850)),
    to(9260, 'swing', async () => {
      await d.walk(8900);
      await waitFor('swing1', (x) => x > 9050);
      if (!(await waitFor('swing1', (x) => x < 8950))) return;
      await d.press('right');
      await d.press('jump');
      await d.until((q) => q.x > 8940, 2000);
      await d.release('right');
      await d.until((q) => q.riding === 'swing1', 2000);
      await d.release('jump');
      await waitFor('swing1', (x) => x > 9130);
      await d.press('right');
      await d.press('jump');
      await d.until((q) => q.onGround && q.y === G && q.x > 9250, 3000);
      await d.releaseAll();
    }),
    to(10400, 'last ice', () => d.walk(10400, { stop: false })),
    to(10760, 'far end', () => d.walk(10760, { stop: false })),
  ];
}

/** The coin budget: the stash, not the walk up to the house, is what usually reaches 100. */
async function budget(d, page) {
  const hook = (fn, arg) => page.evaluate(fn, arg);
  /**
   * Start at a chosen score, with every optional coin already gone, so only main-path coins count. `wait` keeps
   * the thief's wait for Maya, which a score set by shortcut would otherwise end.
   */
  const enter = async (score, wait = false) => {
    await d.releaseAll();
    await page.goto(`${BASE}/?level=world:ice&score=${score}&lives=${FULL}${wait ? '&wait=1' : ''}`);
    await page.waitForFunction(() => window.__coinChase?.getState()?.levelId === 'world:ice');
    await d.wait(900);
    await hook(([n, keepWait]) => {
      const api = window.__coinChase;
      for (const c of api.elements().coins) if (c.id.startsWith('o')) api.collectCoin(c.id);
      api.setScore(n, { keepWait });
    }, [score, wait]);
  };
  const stopped = async () => {
    const s = await d.state();
    return !s || s.alerting || s.levelId !== 'world:ice';
  };
  /** Follow the main path until the named part is done, or the thief is called. */
  const follow = async (last, after = {}) => {
    const parts = mainParts(d, stopped);
    const end = parts.findIndex(([name]) => name === last);
    for (let tries = 0; tries < 30 && !(await stopped()); tries++) {
      const s = await d.state();
      const part = parts.slice(0, end + 1).find(([, todo]) => todo(s));
      if (!part) break;
      await part[2]();
      if (after.each) await after.each();
      if (after[part[0]]) await after[part[0]]();
    }
  };

  await enter(60);
  await follow('forest edge');
  await d.walk(7350, { stop: false });
  const walked = await d.state();
  // The worst case: also take any main coin the walk missed, up to the far wall of the house.
  await hook(() => {
    const api = window.__coinChase;
    for (const c of api.elements().coins) if (c.id.startsWith('m') && c.x < 7500) api.collectCoin(c.id);
  });
  await d.wait(200);
  const inside = await d.state();
  check(
    'entering with 60: inside the house, before the stash, the score is still under 100',
    inside.x > 7306 && inside.lives === FULL && inside.score < 100 && !inside.alerting && !inside.stashTaken,
    `walked to ${walked.score}, with every main coin ${inside.score}, x ${inside.x.toFixed(0)}`,
  );
  await d.walk(7480);
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await enter(0, true);
  const maya = (await d.info()).companion;
  // The level changes to the race a moment after the thief is called, which a slow machine can miss
  // between two readings. So the page itself notes the state in the frame the alert fires.
  await hook(() => {
    window.__alertAt = null;
    const watch = () => {
      const s = window.__coinChase.getState();
      if (s?.levelId === 'world:ice' && s.alerting) window.__alertAt = s;
      else requestAnimationFrame(watch);
    };
    watch();
  });
  // This check is about how many coins the main path holds, not about how well the walking bot plays. So
  // after each part it is given the main coins it walked under without jumping for, and the points that a
  // lost life or a bump from a helper took. The detail line says how much that was.
  let missed = 0;
  let refunded = 0;
  let lives = FULL;
  let bumps = 0;
  const tidy = async () => {
    const s = await d.state();
    if (s.alerting || s.levelId !== 'world:ice') return;
    const dropped = (Math.max(0, lives - s.lives) + Math.max(0, s.bumps - bumps)) * 10;
    const given = await hook((lost) => {
      const api = window.__coinChase;
      const at = api.getState();
      if (lost) api.setScore(at.score + lost, { keepWait: true });
      let coins;
      try {
        coins = api.elements().coins;
      } catch {
        return 0; // the level closed for the thief between the two reads
      }
      const ids = coins.filter((c) => c.id.startsWith('m') && c.x <= at.x).map((c) => c.id);
      for (const id of ids) api.collectCoin(id);
      return ids.length;
    }, dropped);
    missed += given;
    refunded += dropped;
    lives = s.lives;
    bumps = s.bumps;
    await d.wait(100);
  };
  await follow('far end', { each: tidy, house: () => d.tap('action') });
  await d.until((s) => s.alerting, 1500);
  const end = (await hook(() => window.__alertAt)) ?? (await d.state());
  check(
    'entering with 0: the main path with the stash reaches 100 after Maya and before the level ends',
    end.alerting && end.stashTaken && end.score >= 100 && end.x > maya.x && end.x < 10900,
    `score ${end.score} at x ${end.x.toFixed(0)}, lives ${end.lives}; given ${missed} missed coins and ${refunded} lost points`,
  );
}

async function restartAndAlert(d, page) {
  await d.fresh();
  await d.teleport(330);
  await d.walk(440, { stop: false });
  await d.teleport(7480);
  await d.tap('action');
  await d.wait(400);
  const before = await d.state();
  await page.evaluate(() => window.__coinChase.startLevel('world:ice'));
  await d.wait(900);
  const after = await d.state();
  check(
    'a scene restart keeps coins collected and the stash open',
    before.collected > 0 && after.collected === before.collected && after.coinsLeft === before.coinsLeft && after.stashTaken,
    `${after.collected} collected`,
  );
  await d.fresh();
  await d.wait(900);
  // One coin short, with one coin lying on the way (the other that lay here is now past Maya).
  await page.evaluate(() => window.__coinChase.setScore(99));
  await d.walk(420, { stop: false });
  const alerted = await d.until((s) => s.alerting, 2500);
  await d.wait(300);
  await d.shot('desktop-alert');
  check('at 100 points the alert fires', alerted);
}

async function strip(d, level, tag, step) {
  await d.fresh();
  for (let x = 450, i = 0; x < level.width + step / 2; x += step, i++) {
    const at = Math.min(x, level.width - 60);
    const floor = level.platforms.filter((p) => p.style === 'ground' && at >= p.x && at <= p.x + p.w)[0];
    await d.calm();
    // Over a gap, stand on whatever spans it so the picture shows the place.
    await d.teleport(at, floor ? floor.y : 200, 650);
    await d.shot(`${tag}-strip-${String(i).padStart(2, '0')}`);
  }
}

module.exports = { driver, mainParts, open, dataChecks, basics, route, budget, results, errors };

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
        check(`${name} ran to the end`, false, e.message);
      }
    };

    const desk = await open(browser, 'desktop', { viewport: { width: 1280, height: 720 } });
    const d = await driver(desk.page, desk.context, false);
    const level = await dataChecks(d, desk.page);
    await run('basics', () => basics(d, 'desktop'));
    await run('mover', () => mover(d));
    await run('icicle', () => icicle(d));
    await run('forest', () => forest(d, 'desktop'));
    await run('combinations', () => combinations(d));
    await run('high', () => highPlaces(d));
    await run('portals', () => portalSpots(d, level));
    await run('stuck', () => neverStuck(d, level));
    await run('route', () => route(d));
    await run('budget', () => budget(d, desk.page));
    await run('alert', () => restartAndAlert(d, desk.page));
    await run('strip', () => strip(d, level, 'desktop', 900));
    await desk.context.close();

    const phone = await open(browser, 'phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const p = await driver(phone.page, phone.context, true);
    await run('phone-basics', () => basics(p, 'phone'));
    await run('phone-forest', () => forest(p, 'phone'));
    await run('phone-strip', () => strip(p, level, 'phone', 3300));
    await phone.context.close();

    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
