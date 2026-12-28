/* Browser playtest of the two races. Usage: node scripts/playtest-race.cjs [base URL] [all|checks|runs] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const ONLY = process.argv[3] || 'all';
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};

async function open(browser, tag, query) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...SIZES[tag] });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.race.state());
  const cdp = tag === 'phone' ? await context.newCDPSession(page) : null;
  return { context, page, ...helpers(page, tag, cdp) };
}

function helpers(page, tag, cdp) {
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const race = () => hook(() => window.__coinChase.race.state());
  const info = () => hook(() => window.__coinChase.levelInfo());
  const session = () => hook(() => window.__coinChase.session());
  const scene = () => hook(() => window.__coinChaseMenus && window.__coinChaseMenus().scene);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `race-${tag}-${name}.png`) });
  const speed = (m) => hook((v) => window.__coinChase.race.setSpeedMultiplier(v), m);
  const skip = () => hook(() => window.__coinChase.race.skipCountdown());
  const teleport = async (x, y, settle = 300) => {
    await hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await page.waitForTimeout(settle);
  };
  const until = async (fn, ms = 4000, every = 16) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await fn()) return true;
      await page.waitForTimeout(every);
    }
    return false;
  };
  /** A point in game units as CSS pixels on the page. */
  const css = async (x, y) => {
    const data = await info();
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    return { x: box.x + x * k, y: box.y + y * k, k };
  };
  const down = new Map();
  let finger = 1;
  const keys = { left: 'ArrowLeft', right: 'ArrowRight' };
  const press = async (name) => {
    if (!cdp) return page.keyboard.down(keys[name]);
    const data = await info();
    const b = data.buttons.find((q) => q.name === name);
    const p = await css(b.x, b.y);
    down.set(name, { x: p.x, y: p.y, id: finger++ });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
  };
  const release = async (name) => {
    if (!cdp) return page.keyboard.up(keys[name]);
    down.delete(name);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...down.values()] });
  };
  const pressContinue = async () => {
    await page.waitForTimeout(900);
    if (!cdp) return page.keyboard.press('Enter');
    const box = (await hook(() => window.__coinChase.race.hud())).button;
    const p = await css(box.x, box.y);
    await page.touchscreen.tap(p.x, p.y);
  };
  return { hook, state, race, info, session, scene, shot, speed, skip, teleport, until, css, press, release, pressContinue };
}

// ----- A player that only uses the keyboard -----

function bot(page) {
  const P = { run: 230, accel: 1800, decel: 2200 };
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
  /** Runs one step per few milliseconds until it returns true. */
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
  /** Walk to x and stop there. Far away: run and brake. Close: one timed tap, so slow polling cannot overshoot. */
  const to = async (x, tol = 12) => {
    for (let tries = 0; tries < 40; tries++) {
      const v = await loop(`brake before ${x}`, async ({ s }) => {
        const dx = x - s.x;
        const slide = (s.vx * s.vx) / (2 * P.decel * (s.surface === 'ice' ? 0.15 : 1));
        const closing = Math.sign(s.vx) === Math.sign(dx);
        if (Math.abs(dx) > 70 && !(closing && Math.abs(dx) <= slide + 40)) {
          await steer(Math.sign(dx));
          return false;
        }
        await steer(0);
        return s.onGround && Math.abs(s.vx) < 5;
      });
      const dx = x - v.s.x;
      if (v.r === null || v.r.phase === 'over' || Math.abs(dx) <= tol) return v;
      // Distance covered by holding a key for t seconds from rest, then sliding to a stop.
      const k = v.s.surface === 'ice' ? 920 : 1600;
      const key = dx > 0 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(key);
      await page.waitForTimeout(Math.min(250, Math.sqrt(Math.min(Math.abs(dx), 80) / k) * 1000));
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
    const dir = Math.sign(landing - from);
    await run(from);
    await steer(dir);
    await hold('Space', true);
    await loop('take off', async ({ s }) => !s.onGround, 1500);
    await loop('land', async ({ s }) => s.onGround);
    await hold('Space', false);
  };
  const climb = async (x, top) => {
    await to(x, 12);
    await hold('ArrowUp', true);
    await loop(`climb to ${top}`, async ({ s }) => s.onGround && !s.onLadder && Math.abs(s.y - top) < 2);
    await hold('ArrowUp', false);
  };
  const platform = (v, id) => v.e.movers.find((m) => m.id === id);
  /** Waits for the platform to arrive at a place (not merely to be there already). */
  const arrival = (id, axis, value) => {
    let away = false;
    return loop(`wait for ${id}`, async (v) => {
      const d = Math.abs(platform(v, id)[axis] - value);
      if (d > 12) away = true;
      return away && d < 3;
    });
  };
  const at = (id, axis, value) => loop(`ride ${id}`, async (v) => Math.abs(platform(v, id)[axis] - value) < 3);
  /** Step onto a platform, following it if it has already set off. */
  const board = async (id) => {
    await loop(`board ${id}`, async (v) => {
      const p = platform(v, id);
      const gap = p.x + p.w / 2 - v.s.x;
      await steer(Math.abs(gap) < 18 ? 0 : Math.sign(gap));
      return v.s.riding === id && Math.abs(gap) < 30;
    });
    await steer(0);
  };
  /** A platform that slides between nearX and farX (its left edge). Wait at `wait`, leave for `off`. */
  const ferry = async (id, wait, nearX, farX, off) => {
    await to(wait, 10);
    await arrival(id, 'x', nearX);
    await board(id);
    await at(id, 'x', farX);
    await run(off);
  };
  const lift = async (id, wait, bottom, top, off) => {
    await to(wait, 10);
    await arrival(id, 'y', bottom);
    await board(id);
    await at(id, 'y', top);
    await run(off);
  };
  /** A swinging platform: step on when it reaches this side, step off at the other. */
  const swing = async (id, wait, near, far, off) => {
    await to(wait, 10);
    const centre = (v) => platform(v, id).x + platform(v, id).w / 2;
    let last = null;
    await loop(`wait for ${id}`, async (v) => {
      const c = centre(v);
      const coming = last !== null && Math.abs(c - near) <= Math.abs(last - near);
      last = c;
      return coming && Math.abs(c - near) < 24;
    });
    const dir = Math.sign(near - wait);
    // Well on to the middle: a rider still over the ledge's edge steps back on to it as the swing dips,
    // and would then walk off into the gap.
    await loop(`board ${id}`, async (v) => {
      const gap = centre(v) - v.s.x;
      await steer(Math.abs(gap) < 16 ? 0 : Math.sign(gap));
      return v.s.riding === id && (v.s.x - wait) * dir > 60 && Math.abs(gap) < 16;
    });
    await steer(0);
    await loop(`swing across on ${id}`, async (v) => Math.abs(centre(v) - far) < 8);
    await run(off);
  };
  /** Waits until a trap is resting. */
  const trap = async (stopAt, id) => {
    await to(stopAt, 10);
    await loop(`wait for ${id}`, async (v) => v.e.traps.find((t) => t.id === id).phase === 'idle');
  };
  return { to, run, jump, climb, ferry, lift, swing, trap, releaseAll };
}

const openingSteps = (b, y) => [
  async () => { await b.jump(462, 620); await b.jump(792, 990); await b.climb(1340, y(1)); },
  async () => { await b.jump(575, 400); await b.climb(170, y(2)); },
  async () => { await b.ferry('ledge1', 500, 520, 750, 900); await b.climb(1330, y(3)); },
  async () => { await b.swing('swing1', 845, 770, 610, 500); await b.climb(170, y(4)); },
  async () => { await b.jump(385, 570); await b.jump(1065, 1250); await b.climb(1340, y(5)); },
  async () => { await b.jump(848, 660); await b.lift('lift', 248, y(5), y(6), 280); },
  async () => { await b.swing('swing2', 535, 610, 770, 900); await b.climb(1340, y(7)); },
  async () => { await b.jump(910, 750); await b.run(185); },
];

const iceSteps = (b, y) => [
  async () => { await b.jump(1105, 1270); await b.climb(1350, y(1)); },
  async () => { await b.run(600); await b.jump(515, 330); await b.climb(170, y(2)); },
  async () => { await b.trap(455, 'ic1'); await b.trap(970, 'ic2'); await b.climb(1340, y(3)); },
  async () => { await b.ferry('sled1', 920, 790, 620, 560); await b.climb(170, y(4)); },
  async () => { await b.jump(885, 1070); await b.trap(1140, 'ic4'); await b.climb(1340, y(5)); },
  async () => { await b.trap(880, 'burst1'); await b.trap(560, 'ic5'); await b.lift('lift', 248, y(5), y(6), 290); },
  async () => { await b.swing('swing1', 535, 610, 770, 850); await b.trap(985, 'ic6'); await b.climb(1340, y(7)); },
  async () => { await b.jump(656, 470); await b.trap(410, 'ic7'); await b.climb(170, y(8)); },
  async () => { await b.jump(585, 750); await b.run(1300); },
];

async function fullRun(browser, label, query, steps, storeyOf, shots) {
  const { context, page, state, race, shot, session, until, info } = await open(browser, 'desktop', query);
  const b = bot(page);
  const data = await info();
  const startLives = (await state()).lives;
  await until(async () => (await race()).phase === 'running', 6000);
  const started = Date.now();
  const times = [];
  let failure = '';
  try {
    for (const [i, step] of steps(b, (n) => data.spawn.y - n * storeyOf).entries()) {
      await step();
      times.push(((Date.now() - started) / 1000).toFixed(1));
      if (shots.includes(i)) await shot(`${label}-run-storey-${i + 1}`);
    }
    await until(async () => (await race()).phase === 'over', 4000);
  } catch (e) {
    failure = e.message;
    await shot(`${label}-run-stuck`);
  }
  await b.releaseAll();
  const seconds = (Date.now() - started) / 1000;
  const r = await race();
  const sess = await session();
  await shot(`${label}-run-result`);
  console.log(`      ${label} section times (s): ${times.join(', ')}`);
  console.log(`      ${label} racers when done: ${r.racers.map((x) => `${x.character} ${(x.path * 100).toFixed(0)}%`).join(', ')}`);
  const finished = !failure && r.order.includes('player');
  // The opening race must beat at least the slowest rival; the thief race must beat the thief.
  const beaten = finished && (query.includes('openingRace') ? r.racers.some((x) => !x.finished) : r.order[0] === 'player');
  check(`${label}: a full climb with real key presses finishes in time`, beaten, failure || `${seconds.toFixed(1)} s, order ${r.order.join(' ')}`);
  check(`${label}: the full run lost no lives`, (await state()).lives === startLives, `lives ${(await state()).lives}, score ${sess.state.score}`);
  await context.close();
}

// ----- Checks -----

/** A race ends with a short story. Checks which one plays, then skips it. */
async function passStory(t, ok, id) {
  const now = () => t.hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const shown = await t.until(async () => (await now())?.storyId === id, 3000);
  ok(`the end story ${id} plays`, shown, (await now())?.storyId);
  await t.page.waitForTimeout(300);
  await t.page.keyboard.press('Enter');
}

async function opening(browser, tag) {
  const ok = (name, pass, detail) => check(`[${tag} opening] ${name}`, pass, detail);
  let t = await open(browser, tag, '?level=openingRace');
  const first = await t.state();
  const r0 = await t.race();
  ok('the race starts with a countdown', r0.phase === 'countdown' && r0.countdown === '3', `${r0.phase} ${r0.countdown}`);
  await t.shot('opening-01-countdown');
  await t.page.keyboard.down('ArrowRight');
  await t.page.waitForTimeout(700);
  await t.page.keyboard.up('ArrowRight');
  const held = await t.state();
  const r1 = await t.race();
  ok('control is locked during the countdown', Math.abs(held.x - first.x) < 1, `x ${held.x.toFixed(0)}`);
  ok('racers wait at the start', r1.racers.every((r, i) => r.x === r0.racers[i].x));

  // Pausing holds the countdown.
  await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(200);
  const before = (await t.race()).countdown;
  await t.page.waitForTimeout(1300);
  const paused = await t.state();
  ok('pausing holds the countdown', paused.paused && (await t.race()).countdown === before, before);
  await t.page.keyboard.press('Escape');

  ok('"Go" starts the race', await t.until(async () => (await t.race()).phase === 'running', 5000));
  await t.page.waitForTimeout(1500);
  const r2 = await t.race();
  ok('racers move after "Go"', r2.racers.every((r, i) => r.x > r0.racers[i].x + 40));
  await t.shot('opening-02-running');
  await t.press('right');
  await t.page.waitForTimeout(400);
  await t.release('right');
  ok('control is back after "Go"', (await t.state()).x > held.x + 30);

  const boxes = await t.hook(() => window.__coinChase.race.hud());
  const data = await t.info();
  const bar = boxes.bar;
  const inView = bar.x >= 0 && bar.x + bar.w <= data.view.picture.width && bar.y >= 0 && bar.y + bar.h <= data.view.height;
  const clear = data.buttons.every((b) => {
    if (tag === 'desktop' && b.name !== 'pause') return true;
    const half = b.size / 2;
    const x = b.x - data.view.picture.x; // the bar is measured from the picture's corner
    return x + half <= bar.x || x - half >= bar.x + bar.w || b.y + half <= bar.y || b.y - half >= bar.y + bar.h;
  });
  ok('the progress bar is on screen and clear of the buttons', inView && clear);
  if (tag === 'phone') {
    const k = (await t.css(0, 0)).k;
    const sizes = data.buttons.filter((b) => b.visible).map((b) => b.size * k);
    ok('touch buttons are at least 48 CSS px', Math.min(...sizes) >= 48, Math.min(...sizes).toFixed(1));
  }

  // A fall costs only time.
  await t.teleport(400, data.spawn.y, 500);
  const safe = await t.state();
  await t.teleport(700, data.height + 200, 100);
  await t.shot('opening-03-tumble');
  await t.page.waitForTimeout(1200);
  const fallen = await t.state();
  ok(
    'a fall costs no life and no points',
    fallen.lives === safe.lives && fallen.score >= safe.score && fallen.onGround && fallen.y === data.spawn.y,
    `lives ${fallen.lives}, score ${safe.score} to ${fallen.score}`,
  );

  // Winning.
  await t.speed(0.02);
  const roof = data.race.finish.y + data.race.finish.h;
  await t.teleport(330, roof, 900);
  await t.shot('opening-04-near-finish');
  const scoreBefore = (await t.state()).score;
  await t.press('left');
  const finished = await t.until(async () => (await t.race()).phase === 'over', 4000);
  await t.release('left');
  await t.page.waitForTimeout(500);
  const won = await t.race();
  ok('finishing first wins', finished && won.order[0] === 'player' && won.banner.title === 'You won! +20 points', won.banner?.title);
  ok('winning gives exactly 20 points', (await t.state()).score - scoreBefore === 20, `${scoreBefore} to ${(await t.state()).score}`);
  const hud = await t.hook(() => window.__coinChase.race.hud());
  const k = (await t.css(0, 0)).k;
  ok('the Continue button is at least 48 CSS px', !!hud.button && Math.min(hud.button.w, hud.button.h) * k >= 48, `${(hud.button.h * k).toFixed(1)}`);
  await t.shot('opening-05-won');
  await t.pressContinue();
  await passStory(t, ok, 'openingRace:won');
  ok('Continue moves on to the slides', await t.until(async () => (await t.scene()) === 'Slides', 3000), await t.scene());
  await t.context.close();

  // Losing.
  t = await open(browser, tag, '?level=openingRace');
  await t.speed(40);
  await t.skip();
  const lost = await t.until(async () => (await t.race())?.phase === 'over', 15000);
  await t.page.waitForTimeout(500);
  const r3 = await t.race();
  ok('when every rival has finished the race ends, kindly', lost && r3.banner.title === 'So close! The chase goes on.', `${r3.banner?.title} ${r3.banner?.subtitle}`);
  ok('losing gives no points', (await t.state()).score === 0);
  await t.shot('opening-06-lost');
  await t.pressContinue();
  await passStory(t, ok, 'openingRace:lost');
  ok('the result moves on by itself or by Continue', (await t.until(async () => (await t.scene()) === 'Slides', 3000)), await t.scene());
  ok('the race is recorded as done', (await t.session()).state.openingRaceDone);
  await t.context.close();
}

async function thief(browser, tag) {
  const ok = (name, pass, detail) => check(`[${tag} ice] ${name}`, pass, detail);
  let t = await open(browser, tag, '?level=race:ice&score=100');
  ok('the thief race starts with a countdown', (await t.race()).phase === 'countdown');
  await t.shot('ice-01-countdown');
  await t.skip();
  const data = await t.info();
  const roof = data.race.finish.y + data.race.finish.h;

  // A hazard costs a life and the race carries on.
  await t.page.waitForTimeout(300);
  await t.speed(0.05);
  const icicle = data.traps.find((q) => q.id === 'ic1');
  const before = await t.state();
  await t.teleport(icicle.x - 120, icicle.floorY, 400);
  const safe = (await t.state()).safe;
  await t.teleport(icicle.x, icicle.floorY, 0);
  await t.until(async () => (await t.hook(() => window.__coinChase.elements())).traps[0].phase === 'warn', 6000);
  await t.shot('ice-02-icicle-warning');
  const hit = await t.until(async () => (await t.state()).lives < before.lives, 6000);
  await t.page.waitForTimeout(900);
  const after = await t.state();
  ok(
    'a hazard costs a life and the race continues',
    hit && after.lives === before.lives - 1 && (await t.race()).phase === 'running' && Math.abs(after.x - safe.x) < 3,
    `lives ${after.lives}, x ${after.x.toFixed(0)}`,
  );

  // Winning, with the score back at 100.
  await t.hook(() => window.__coinChase.setScore(100));
  await t.teleport(1180, roof, 600);
  await t.shot('ice-03-near-finish');
  const scoreBefore = (await t.state()).score;
  const coinsBefore = (await t.state()).coinsLeft;
  await t.press('right');
  const over = await t.until(async () => (await t.race())?.phase === 'over', 4000);
  await t.release('right');
  await t.page.waitForTimeout(500);
  const won = await t.race();
  const s = (await t.session()).state;
  const picked = coinsBefore - (await t.state()).coinsLeft;
  ok('reaching the top first wins', over && /^You beat/.test(won.banner.title) && won.banner.subtitle === 'World complete!', won.banner?.title);
  ok('the world is completed: 100 comes off the score', s.score === Math.max(0, scoreBefore + picked - 100), `${scoreBefore} + ${picked} to ${s.score}`);
  ok('the world index moves to 1', s.worldIndex === 1, `${s.worldIndex}`);
  await t.shot('ice-04-won');
  await t.pressContinue();
  await passStory(t, ok, 'world:ice:end');
  const story = () => t.hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus().storyId : null));
  ok('the game moves on to the Desert', await t.until(async () => (await story()) === 'world:desert:start', 3000), `${await t.scene()} ${await story()}`);
  await t.context.close();

  // Losing.
  t = await open(browser, tag, '?level=race:ice&score=100');
  const start = await t.state();
  const counts = await t.hook(() => window.__coinChase.listenerCounts());
  await t.speed(40);
  await t.skip();
  const beaten = await t.until(async () => (await t.race())?.phase === 'beat', 8000);
  await t.page.waitForTimeout(500);
  await t.shot('ice-05-thief-first');
  const lost = await t.state();
  ok('the thief getting there first costs 1 life and 10 points', beaten && lost.lives === start.lives - 1 && lost.score === 90, `lives ${lost.lives}, score ${lost.score}`);
  await t.speed(1);
  const again = await t.until(async () => (await t.race())?.phase === 'countdown', 6000);
  const fresh = await t.state();
  ok('the race restarts from the countdown', again && fresh.lives === start.lives - 1 && fresh.score === 90 && fresh.raceActive);
  for (let i = 0; i < 3; i++) {
    await t.hook(() => window.__coinChase.startLevel('race:ice'));
    await t.page.waitForTimeout(500);
  }
  const later = await t.hook(() => window.__coinChase.listenerCounts());
  ok('restarts add no extra notices or listeners', later.notices === 1 && JSON.stringify(later) === JSON.stringify(counts), JSON.stringify(later));
  await t.context.close();

  // Losing the last life.
  t = await open(browser, tag, '?level=race:ice&score=100&lives=1');
  await t.speed(40);
  await t.skip();
  await t.until(async () => (await t.race())?.phase === 'beat', 8000);
  const flagged = await t.until(async () => (await t.hook(() => window.__coinChase.getState()))?.levelId === 'world:ice', 9000, 100);
  await t.page.waitForTimeout(800);
  const end = (await t.session()).state;
  const where = (await t.state())?.levelId;
  ok(
    'the last life gives the out-of-lives flow and leaves the race',
    flagged && end.lives === FULL && !end.progress.raceActive && where === 'world:ice',
    `${where}, lives ${end.lives}`,
  );
  await t.context.close();
}

/** Pictures up the height of each course, with the racers slowed to near the start. */
async function pictures(browser, tag, query, name, storeys) {
  const t = await open(browser, tag, query);
  const data = await t.info();
  await t.speed(0.02);
  await t.skip();
  await t.page.waitForTimeout(1200);
  for (const [n, x] of storeys) {
    await t.teleport(x, data.spawn.y - n * 170, 1100);
    await t.shot(`${name}-height-${n}`);
  }
  await t.context.close();
}

module.exports = { helpers, bot, openingSteps, iceSteps, fullRun, thief, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (e) {
        check(`${label} ran to the end`, false, e.message);
      }
    };
    if (ONLY !== 'runs') {
      for (const tag of Object.keys(SIZES)) {
        await step(`${tag} opening`, () => opening(browser, tag));
        await step(`${tag} ice`, () => thief(browser, tag));
        await step(`${tag} opening pictures`, () => pictures(browser, tag, '?level=openingRace', 'opening', [[0, 800], [1, 700], [2, 640], [3, 760], [4, 700], [5, 300], [6, 700], [7, 500]]));
        await step(`${tag} ice pictures`, () => pictures(browser, tag, '?level=race:ice&score=100', 'ice', [[0, 1050], [1, 850], [2, 700], [3, 700], [4, 560], [5, 400], [6, 650], [7, 750], [8, 800]]));
      }
    }
    if (ONLY !== 'checks') {
      await Promise.resolve();
      if (ONLY !== 'ice') await step('opening run', () => fullRun(browser, 'opening', '?level=openingRace', openingSteps, 170, [0, 2, 5]));
      await step('ice run', () => fullRun(browser, 'ice', '?level=race:ice&score=100', iceSteps, 170, [1, 5, 7]));
    }
    await browser.close();
    check('no console or page errors', errors.length === 0, errors.join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
