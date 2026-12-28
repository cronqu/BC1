/* Browser playtest of the practice yard and the test world. Usage: npm run playtest -- [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, options, query = '?level=practice') {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(600);
  return { context, page };
}

const helpers = (page) => {
  const state = () => page.evaluate(() => window.__coinChase.getState());
  const info = () => page.evaluate(() => window.__coinChase.levelInfo());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const teleport = async (x, y, settle = 500) => {
    await page.evaluate(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await page.waitForTimeout(settle);
  };
  /** Waits for a condition on the state; returns true if it happened in time. */
  const until = async (test, ms = 4000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (test(await state())) return true;
      await page.waitForTimeout(16);
    }
    return false;
  };
  const hold = async (key, ms) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  };
  return { state, info, shot, teleport, until, hold };
};

async function desktop(browser) {
  const { context, page } = await open(browser, 'desktop', { viewport: { width: 1280, height: 720 } });
  const { state, info, shot, teleport, until, hold } = helpers(page);
  const level = await info();
  const ground = level.spawn.y;
  check('level has at least 120 coins', level.coins.length >= 120, `${level.coins.length}`);
  check(
    'no touch buttons on desktop',
    level.buttons.every((b) => !b.visible || b.name === 'pause'),
  );
  await shot('desktop-01-start');

  const start = await state();
  await hold('ArrowRight', 800);
  const moved = await state();
  check('ArrowRight moves right', moved.x > start.x + 60, `${start.x.toFixed(0)} to ${moved.x.toFixed(0)}`);
  check('a coin raises the score', moved.score > start.score, `score ${moved.score}`);

  await page.waitForTimeout(300);
  await page.keyboard.down('Space');
  const left = await until((s) => !s.onGround && s.y < ground - 60, 2000);
  await shot('desktop-02-jump');
  await page.keyboard.up('Space');
  const landed = await until((s) => s.onGround, 3000);
  check('Space jumps and lands', left && landed);

  const peak = async (ms) => {
    await teleport(330, ground);
    await page.keyboard.down('Space');
    await page.waitForTimeout(ms);
    await page.keyboard.up('Space');
    let top = ground;
    for (let i = 0; i < 40; i++) {
      top = Math.min(top, (await state()).y);
      await page.waitForTimeout(16);
    }
    return ground - top;
  };
  const tap = await peak(40);
  const full = await peak(450);
  check('holding jump goes higher than a tap', full > tap + 20, `tap ${tap.toFixed(0)}, held ${full.toFixed(0)}`);

  await teleport(590, 340);
  await shot('desktop-03-steps');

  await teleport(955, 478);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  const climbedOut = await until((s) => s.onGround && s.x > 1012 && s.y === ground, 3000);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  check('the low gap can be jumped out of', climbedOut);

  // Real jumps along the route, with no help from the teleport hook beyond the start position.
  const runningJump = async (fromX, fromY, landed) => {
    await teleport(fromX, fromY);
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('Space');
    const ok = await until(landed, 3000);
    await page.keyboard.up('Space');
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(200);
    return ok;
  };
  const slab = level.oneWay[0];
  check('a jump reaches the first floating platform', await runningJump(slab.x - 70, ground, (s) => s.onGround && s.y === slab.y));
  await shot('desktop-04-platforms');
  const gap = level.pits[0];
  check('a running jump clears the pit', await runningJump(gap.x - 20, ground, (s) => s.onGround && s.y === ground && s.x > gap.x + gap.w));
  const thorns = level.hazards[0];
  check('a running jump clears the spikes', await runningJump(thorns.x - 40, ground, (s) => s.onGround && s.x > thorns.x + thorns.w + 10));

  // Pit: walk in from the last solid ground.
  await teleport(1300, ground, 700);
  await page.evaluate(() => window.__coinChase.setScore(30));
  const before = await state();
  await page.keyboard.down('ArrowRight');
  const fell = await until((s) => s.lives < before.lives, 4000);
  await page.keyboard.up('ArrowRight');
  const after = await state();
  check('falling in the pit costs a life', fell && after.lives === before.lives - 1, `lives ${after.lives}`);
  // Coins picked up on the way in count before the penalty, so read the score just before falling.
  check('falling costs 10 points', after.score >= 20 && after.score <= 30 + 6 - 10, `score ${after.score}`);
  await page.waitForTimeout(800);
  const back = await state();
  const pit = level.pits[0];
  check(
    'player returns to safe ground with protection',
    back.onGround && back.y === ground && back.x < pit.x - 10 && back.invulnerable,
    `x ${back.x.toFixed(0)}`,
  );
  await shot('desktop-05-after-pit');

  await page.evaluate(() => window.__coinChase.setScore(4));
  await teleport(pit.x + pit.w / 2, ground + 60, 1200);
  check('score never drops below zero', (await state()).score === 0);

  const spikes = level.hazards[0];
  await teleport(spikes.x - 90, ground, 2600);
  await shot('desktop-06-spikes');
  const beforeSpikes = await state();
  await page.keyboard.down('ArrowRight');
  const stung = await until((s) => s.lives < beforeSpikes.lives, 2500);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(900);
  const afterSpikes = await state();
  check('spikes cost a life and return the player', stung && afterSpikes.x < spikes.x - 30, `x ${afterSpikes.x.toFixed(0)}`);

  await page.evaluate(() => window.__coinChase.setLives(8));
  const ladder = level.ladders[0];
  await teleport(ladder.x, ground, 2600);
  await shot('desktop-07-ladder');
  await page.keyboard.down('ArrowUp');
  const climbing = await until((s) => s.onLadder && s.y < ground - 60, 3000);
  await shot('desktop-08-climbing');
  const topped = await until((s) => s.onGround && Math.abs(s.y - ladder.topY) < 2, 3000);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(300);
  check('the ladder raises the player to the top', climbing && topped && (await state()).y === ladder.topY);
  await page.keyboard.down('ArrowDown');
  const down = await until((s) => s.onGround && s.y === ground, 3000);
  await page.keyboard.up('ArrowDown');
  check('Down climbs back to the ground', down);
  await teleport(2300, ladder.topY);
  await shot('desktop-09-terrace');

  const route = level.helpers[0];
  await teleport(route.x1 - 160, ground, 600);
  await shot('desktop-10-helper');
  await page.evaluate(() => window.__coinChase.setScore(25));
  const beforeHelper = await state();
  const middle = (route.x1 + route.x2) / 2;
  await teleport(middle, ground, 0);
  const hit = await until((s) => s.bumps > beforeHelper.bumps, 6000);
  await page.waitForTimeout(900);
  const afterHelper = await state();
  check(
    'touching the helper costs coins, not a life, and leaves the player where they are',
    hit && afterHelper.lives === beforeHelper.lives && afterHelper.score === beforeHelper.score - 10 && Math.abs(afterHelper.x - middle) < 120,
    `x ${afterHelper.x.toFixed(0)}, lives ${afterHelper.lives}, score ${beforeHelper.score} to ${afterHelper.score}`,
  );

  const lever = level.levers[0];
  await teleport(lever.x, lever.y, 2600);
  await shot('desktop-11-lever');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(700);
  check('E pulls the lever and extends the bridge', (await info()).bridgesOpen.includes(lever.opens));
  const bridge = level.bridges[0];
  await teleport(bridge.x + bridge.w / 2, bridge.y - 40, 600);
  const onBridge = await state();
  check('the bridge can be stood on', onBridge.onGround && onBridge.y === bridge.y);
  await shot('desktop-12-bridge');

  await page.evaluate(() => window.__coinChase.setScore(99));
  await teleport(level.flag.x - 80, ground);
  await hold('ArrowRight', 350);
  await page.waitForTimeout(300);
  await shot('desktop-13-flag');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const paused = await state();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  const still = await state();
  await page.keyboard.up('ArrowLeft');
  await shot('desktop-14-paused');
  check('Esc pauses the game', paused.paused && still.x === paused.x);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await hold('ArrowLeft', 300);
  const resumed = await state();
  check('Esc resumes the game', !resumed.paused && resumed.x < still.x);

  await page.evaluate(() => window.__coinChase.setLives(1));
  await teleport(pit.x + pit.w / 2, ground + 80, 900);
  await shot('desktop-15-out-of-lives');
  await page.waitForTimeout(2800);
  const restarted = await state();
  check(
    'zero lives restarts the yard',
    restarted.lives === 8 && Math.abs(restarted.x - level.spawn.x) < 5 && restarted.score === 0,
    `lives ${restarted.lives}, score ${restarted.score}`,
  );
  await context.close();
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', {
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const { state, info, shot, teleport, until } = helpers(page);
  const cdp = await context.newCDPSession(page);

  // Convert a button's position in game units to CSS pixels on the page.
  const button = async (name) => {
    const data = await info();
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    const b = data.buttons.find((q) => q.name === name);
    return { x: box.x + b.x * k, y: box.y + b.y * k, css: b.size * k, visible: b.visible, enabled: b.enabled };
  };
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([p, id]) => ({ x: p.x, y: p.y, id })),
    });

  await shot('phone-01-start');
  const [left, right, jump, pause] = [await button('left'), await button('right'), await button('jump'), await button('pause')];
  check('touch buttons are visible on a phone', [left, right, jump, pause].every((b) => b.visible));

  const start = await state();
  await touch('touchStart', [[right, 1]]);
  await page.waitForTimeout(600);
  const moved = await state();
  await shot('phone-02-holding-right');
  check('holding the right button moves right', moved.x > start.x + 80, `${start.x.toFixed(0)} to ${moved.x.toFixed(0)}`);

  // Slide the same finger across to the left button.
  await touch('touchMove', [[left, 1]]);
  await page.waitForTimeout(600);
  const slid = await state();
  check('sliding to the left button changes direction', slid.vx < -100, `vx ${slid.vx.toFixed(0)}`);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);

  await teleport(200, start.y);
  await touch('touchStart', [[jump, 2]]);
  const up = await until((s) => !s.onGround && s.y < start.y - 40, 1500);
  await touch('touchEnd', []);
  check('tapping jump jumps', up && (await until((s) => s.onGround, 3000)));

  await teleport(200, start.y);
  const a = await state();
  await touch('touchStart', [[right, 1]]);
  await page.waitForTimeout(200);
  await touch('touchStart', [
    [right, 1],
    [jump, 2],
  ]);
  const both = await until((s) => !s.onGround && s.vx > 150, 1500);
  await shot('phone-03-run-and-jump');
  await touch('touchEnd', []);
  check('right and jump work together', both && (await state()).x > a.x + 30);

  const level = await info();
  const ladder = level.ladders[0];
  await teleport(ladder.x, level.spawn.y, 800);
  const [upB, downB] = [await button('up'), await button('down')];
  check('climb buttons appear by the ladder', upB.visible && downB.visible);
  await shot('phone-04-ladder');
  await touch('touchStart', [[upB, 3]]);
  const climbed = await until((s) => s.onGround && s.y === ladder.topY, 4000);
  await touch('touchEnd', []);
  check('the up button climbs the ladder', climbed);
  await shot('phone-05-terrace');

  const lever = level.levers[0];
  await teleport(lever.x, lever.y, 800);
  const act = await button('action');
  // The hand button and the pad stay in their places on touch; the button lights up when there is something to use.
  check('the action button lights up by the lever', act.visible && act.enabled);
  await shot('phone-06-lever');
  await touch('touchStart', [[act, 4]]);
  await page.waitForTimeout(100);
  await touch('touchEnd', []);
  await page.waitForTimeout(700);
  check('the action button pulls the lever', (await info()).bridgesOpen.includes(lever.opens));
  await shot('phone-07-bridge');

  const sizes = [left, right, jump, pause, upB, downB, act].map((b) => b.css);
  check('every touch button is at least 48 CSS px', Math.min(...sizes) >= 48, `smallest ${Math.min(...sizes).toFixed(1)}`);

  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForTimeout(400);
  check('the pause button pauses', (await state()).paused);
  await shot('phone-08-paused');
  const data = await info();
  const box = await page.locator('canvas').boundingBox();
  const k = box.width / data.view.width;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + (data.view.height / 2 - 6) * k);
  await page.waitForTimeout(300);
  check('tapping Resume resumes', !(await state()).paused);

  // Turn the phone upright and back.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  check('turning upright shows the rotate notice', await page.locator('#rotate-notice').isVisible());
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  check('turning back hides it', !(await page.locator('#rotate-notice').isVisible()));
  await context.close();
}

async function portrait(browser) {
  const { context, page } = await open(browser, 'portrait', {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const { shot } = helpers(page);
  check('portrait phone sees the rotate notice', await page.locator('#rotate-notice').isVisible());
  await shot('portrait-01-notice');
  await context.close();
}

// ----- Test world: every new element, close together -----

const SIZES = [
  { tag: 'desktop', options: { viewport: { width: 1280, height: 720 } } },
  { tag: 'phone', options: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } },
];

async function world(browser, { tag, options }) {
  const { context, page } = await open(browser, `world-${tag}`, options, '?level=test:world');
  const { state, info, shot, teleport, until, hold } = helpers(page);
  const touch = tag === 'phone';
  const cdp = touch ? await context.newCDPSession(page) : null;
  const ok = (name, pass, detail) => check(`[${tag}] ${name}`, pass, detail);
  const picture = (name) => shot(`engine-${tag}-${name}`);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const elements = () => hook(() => window.__coinChase.elements());
  const messages = () => hook(() => window.__coinChase.messages());
  const session = () => hook(() => window.__coinChase.session());
  const restart = async () => {
    await hook(() => window.__coinChase.startLevel('test:world'));
    await page.waitForTimeout(700);
  };
  const setScore = (n) => hook((v) => window.__coinChase.setScore(v), n);

  /** Controls that work the same from keyboard or touch. */
  const keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'Space', action: 'KeyE' };
  const down = new Map();
  const buttonPoint = async (name) => {
    const data = await info();
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    const b = data.buttons.find((q) => q.name === name);
    return { x: box.x + b.x * k, y: box.y + b.y * k, visible: b.visible };
  };
  let finger = 1;
  const press = async (name) => {
    if (!touch) return page.keyboard.down(keys[name]);
    const p = await buttonPoint(name);
    down.set(name, { x: p.x, y: p.y, id: finger++ });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
  };
  const release = async (name) => {
    if (!touch) return page.keyboard.up(keys[name]);
    down.delete(name);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...down.values()] });
  };
  const tapPause = async () => {
    if (!touch) return page.keyboard.press('Escape');
    const p = await buttonPoint('pause');
    await page.touchscreen.tap(p.x, p.y);
  };

  await restart();
  const first = await state();
  ok('the test world loads', first.levelId === 'test:world' && first.kind === 'world');
  ok('the world name shows on entering', (await messages()).banner === 'Frostfern Heights', (await messages()).banner);
  const total = (await info()).coins.length;
  await picture('01-start');

  // Sliding: run at full speed, let go, measure how far it takes to stop.
  const slide = async (x, runMs) => {
    await teleport(x, 420, 500);
    await press('right');
    await page.waitForTimeout(runMs);
    await release('right');
    const at = await state();
    await until((s) => Math.abs(s.vx) < 1, 4000);
    const stop = await state();
    return { distance: stop.x - at.x, surface: at.surface, stopped: stop.onGround && Math.abs(stop.vx) < 1, x: stop.x };
  };
  const snow = await slide(50, 450);
  const ice = await slide(420, 800);
  ok('ice is detected underfoot', ice.surface === 'ice' && snow.surface === 'normal', `${snow.surface}, ${ice.surface}`);
  ok(
    'the slide on ice is much longer, and the player still stops',
    ice.stopped && ice.distance > snow.distance * 2.5 && ice.distance < 160,
    `snow ${snow.distance.toFixed(0)}, ice ${ice.distance.toFixed(0)} px`,
  );
  await picture('02-ice');

  // Crumbling bridge.
  const bridge = async () => (await elements()).crumbling[0];
  await teleport(870, 420, 400);
  await teleport(972, 420, 150);
  const cracking = await bridge();
  await picture('03-bridge-cracking');
  ok('the bridge cracks when stood on', cracking.state === 'cracking' && (await state()).onGround, cracking.state);
  const safeThere = (await state()).safe.x;
  ok('the bridge never counts as safe ground', safeThere < 920, `safe x ${safeThere.toFixed(0)}`);
  await teleport(700, 420, 900);
  const broke = (await bridge()).state;
  await picture('04-bridge-broken');
  ok('the bridge breaks', broke === 'broken', broke);
  await page.waitForTimeout(2600);
  ok('the bridge comes back', (await bridge()).state === 'whole');
  const lives = (await state()).lives;
  await teleport(972, 420, 100);
  await until((s) => s.lives < lives, 3000);
  ok('staying on the bridge drops the player', (await state()).lives === lives - 1);
  await page.waitForTimeout(900);

  // Traps: harmless while resting and warning, hurts only when on.
  for (const [index, label] of [[0, 'icicle'], [1, 'snow burst']]) {
    await hook(() => window.__coinChase.setLives(8));
    await teleport(1140, 420, 2300); // let protection run out
    const phase = async () => (await elements()).traps[index];
    const waitFor = async (wanted) => {
      for (let i = 0; i < 600; i++) {
        if ((await phase()).phase === wanted) return true;
        await page.waitForTimeout(16);
      }
      return false;
    };
    await waitFor('on');
    await waitFor('idle');
    const trap = await phase();
    const before = (await state()).lives;
    await teleport(trap.x, 420, 0);
    await waitFor('warn');
    await page.waitForTimeout(250);
    const safeInWarning = (await state()).lives === before;
    await picture(`05-${index ? 'burst' : 'icicle'}-warning`);
    await waitFor('on');
    await page.waitForTimeout(150);
    await picture(`06-${index ? 'burst' : 'icicle'}-on`);
    await until((s) => s.lives < before, 1500);
    ok(`the ${label} hurts only when on`, safeInWarning && (await state()).lives === before - 1);
    await page.waitForTimeout(900);
    ok(`no return beside the ${label}`, Math.abs((await state()).x - trap.x) > 60, `x ${(await state()).x.toFixed(0)}`);
  }
  await hook(() => window.__coinChase.setLives(8));

  // Riding platforms: the player keeps the same place on them.
  const ride = async (id, ms, name) => {
    await teleport(1140, 420, 200);
    const platform = async () => (await elements()).movers.find((m) => m.id === id);
    const p = await platform();
    await teleport(p.x + p.w / 2, p.y - 2, 200);
    // One round trip, so both readings come from the same frame.
    const read = () =>
      hook((key) => {
        const api = window.__coinChase;
        return [api.getState(), api.elements().movers.find((m) => m.id === key)];
      }, id);
    const [s0, p0] = await read();
    const a = { s: s0, p: p0 };
    let worst = 0;
    let far = 0;
    let riding = true;
    let taken = false;
    for (let t = 0; t < ms; t += 100) {
      await page.waitForTimeout(100);
      const [s, q] = await read();
      riding &&= s.riding === id && s.onGround;
      worst = Math.max(worst, Math.abs(s.x - q.x - (a.s.x - a.p.x)), Math.abs(s.y - q.y));
      far = Math.max(far, Math.abs(q.x - a.p.x) + Math.abs(q.y - a.p.y));
      if (!taken && t >= ms / 2) {
        taken = true;
        await picture(name);
      }
    }
    ok(`the player rides ${id} without sliding off`, riding && far > 60 && worst < 4, `moved ${far.toFixed(0)}, drift ${worst.toFixed(1)}`);
  };
  await ride('ferry', 3200, '07-ferry');
  await ride('lift', 3600, '08-lift');
  await ride('swing1', 3600, '09-swing');
  ok('moving platforms never count as safe ground', !((await state()).safe.x > 1660 && (await state()).safe.x < 1940));
  // Jumping off a platform still works.
  const perch = await state();
  await press('jump');
  const off = await until((s) => !s.onGround && s.y < perch.y - 40, 1500);
  await release('jump');
  ok('jumping from a platform works', off);

  // Rope.
  await hook(() => window.__coinChase.setLives(8));
  await teleport(2460, 420, 700);
  await press('up');
  const hung = await until((s) => s.onLadder && Math.abs(s.y - 210) < 2, 4000);
  await page.waitForTimeout(300);
  ok('the rope can be climbed and held at the top', hung && (await state()).onLadder);
  await picture('10-rope');
  await release('up');
  // Jump and direction together, as a player would press them.
  if (touch) {
    const [r, j] = [await buttonPoint('right'), await buttonPoint('jump')];
    down.set('right', { x: r.x, y: r.y, id: finger++ });
    down.set('jump', { x: j.x, y: j.y, id: finger++ });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
  } else {
    await page.keyboard.down('Space');
    await page.keyboard.down('ArrowRight');
  }
  await page.waitForTimeout(60);
  await release('jump'); // a short hop, so as not to fly past the ledge
  await until((s) => s.x > 2510, 1500);
  await release('right');
  const ledge = await until((s) => s.onGround && s.y === 240, 3000);
  ok('a jump from the rope reaches the ledge', ledge);
  await picture('11-ledge');

  // The stash, in a fresh game so earlier coin collecting does not matter.
  await hook(() => window.__coinChase.newGame('test:world'));
  await page.waitForTimeout(700);
  await hook(() => window.__coinChase.useSlot(0));
  await teleport(2810, 420, 600);
  await setScore(0);
  await teleport(2870, 420, 900);
  await picture('12-house');
  const before = (await state()).score;
  await press('action');
  await release('action');
  await page.waitForTimeout(250);
  await picture('13-stash');
  const after = (await state()).score;
  ok('the stash gives exactly 50', after - before === 50 && (await state()).stashTaken, `${before} to ${after}`);
  ok('a save note shows after the stash', (await messages()).note === 'Progress saved', (await messages()).note);
  await press('action').catch(() => {}); // the hand button is gone once the chest is open
  await release('action').catch(() => {});
  await page.waitForTimeout(400);
  ok('the stash pays only once', (await state()).score === after);

  // Coins and the stash are remembered across a restart of the scene.
  await setScore(10);
  await hook(() => window.__coinChase.collectCoin('t0'));
  await teleport(3300, 420, 700);
  const kept = await state();
  await restart();
  const again = await state();
  ok(
    'collected coins stay collected after a restart',
    again.coinsLeft === kept.coinsLeft && again.coinsLeft < total && again.stashTaken,
    `${kept.coinsLeft} then ${again.coinsLeft} of ${total}`,
  );
  ok('loading returns the player to safe ground', Math.abs(again.x - kept.safe.x) < 3, `x ${again.x.toFixed(0)}`);
  await picture('14-restarted');

  // Coins come back only when too few are left, and never in view.
  // Stand clear of the helper at 1470: a bump now drops coins and hops the hero over others.
  await teleport(1380, 420, 900);
  const early = await hook(() => {
    const api = window.__coinChase;
    // Leave 105 coins' worth, with the score at 0: enough to reach 100.
    const ids = api.elements().coins.map((c) => c.id);
    for (const id of ids.slice(0, ids.length - 106)) api.collectCoin(id);
    api.setScore(0);
    api.collectCoin(api.elements().coins[0].id);
    return { left: api.elements().coins.length, waiting: api.elements().waiting.length };
  });
  ok('coins stay gone while enough remain', early.left === 105 && early.waiting === 0, `${early.left} left`);
  await page.waitForTimeout(100);
  const low = await hook(() => {
    const api = window.__coinChase;
    for (const c of api.elements().coins.slice(0, 60)) api.collectCoin(c.id);
    api.setScore(0);
    const inView = (e) => e.coins.filter((c) => c.x > e.camera.x && c.x < e.camera.x + e.camera.width).map((c) => c.id);
    const seenBefore = inView(api.elements());
    api.collectCoin(api.elements().coins.at(-1).id);
    const e = api.elements();
    const appeared = inView(e).filter((id) => !seenBefore.includes(id));
    return { present: e.coins.length, waiting: e.waiting.length, appeared: appeared.length };
  });
  ok(
    'coins come back when too few are left, but not in view',
    low.present + low.waiting === total && low.waiting > 0 && low.appeared === 0,
    `${low.present} back, ${low.waiting} waiting`,
  );
  ok('the stash does not come back', (await state()).stashTaken);
  await teleport(3800, 420, 1200);
  await teleport(100, 420, 1200);
  await teleport(3800, 420, 1200);
  ok('waiting coins return once out of sight', (await state()).coinsWaiting === 0);

  // Game over.
  await restart();
  await setScore(40);
  await hook(() => window.__coinChase.setLives(1));
  await teleport(1800, 640, 400);
  await picture('15-out-of-lives');
  await page.waitForTimeout(2600);
  const over = await state();
  const entry = (await session()).state.scoreAtWorldEntry;
  ok(
    'losing all lives restores the score from world entry',
    over.lives === 8 && over.score === entry && over.levelId === 'test:world' && Math.abs(over.x - 90) < 5,
    `score ${over.score}, lives ${over.lives}`,
  );
  ok('coins and stash are back after game over', over.coinsLeft === total && !over.stashTaken);

  // Pause menu.
  await hook(() => window.__coinChase.useSlot(null));
  const choose = async (index) => {
    if (touch) {
      const data = await info();
      const box = await page.locator('canvas').boundingBox();
      const k = box.width / data.view.width;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + (data.view.height / 2 - 6 + index * 76) * k);
    } else {
      const now = (await hook(() => window.__coinChase.menu())).index;
      for (let i = now; i < index; i++) await page.keyboard.press('ArrowDown');
      for (let i = now; i > index; i--) await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(300);
  };
  await tapPause();
  await page.waitForTimeout(300);
  await choose(1);
  const unsaved = (await hook(() => window.__coinChase.menu())).status;
  ok('Save now says plainly when the game is not saved', unsaved === 'This game is not being saved.', unsaved);
  await hook(() => window.__coinChase.useSlot(1));
  await choose(1);
  await picture('16-paused');
  const saved = (await hook(() => window.__coinChase.menu())).status;
  const stored = await hook(() => window.localStorage.getItem('coin-chase-slot-1') !== null);
  ok('Save now saves and confirms', saved === 'Progress saved.' && stored, saved);
  await choose(0);
  ok('Resume resumes', !(await state()).paused);

  // Reaching the target.
  await teleport(100, 420, 1200);
  await setScore(99);
  await hook(() => window.__coinChase.collectCoin('t1'));
  await page.waitForTimeout(500);
  await picture('17-alert');
  const alert = await state();
  await press('right').catch(() => {});
  await page.waitForTimeout(300);
  await release('right').catch(() => {});
  ok('the target alert fires at 100 and holds the player', alert.alerting && (await state()).x === alert.x);
  let racing = false;
  for (let i = 0; i < 50 && !racing; i++) {
    await page.waitForTimeout(100);
    racing = (await session()).state.progress.raceActive;
  }
  ok('the alert leads into the race', racing);

  // Quit to title.
  await restart();
  await setScore(0);
  await tapPause();
  await page.waitForTimeout(300);
  await choose(2);
  const scene = await hook(() => window.__coinChaseMenus && window.__coinChaseMenus().scene);
  ok('Quit to title leaves the game', (await session()).hasGame === false && scene === 'Title', `${scene}`);
  await picture('18-quit');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    await desktop(browser);
    await phone(browser);
    await portrait(browser);
    for (const size of SIZES) await world(browser, size);
  } catch (e) {
    check('playtest ran to the end', false, e.message);
  } finally {
    await browser.close();
  }
  check('no console or page errors', errors.length === 0, errors.join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
