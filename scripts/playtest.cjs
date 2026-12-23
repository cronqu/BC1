/* Browser playtest of the practice yard. Usage: npm run playtest -- [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, options) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  await page.goto(BASE);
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
    level.buttons.every((b) => !b.visible),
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
  const beforeHelper = await state();
  await teleport((route.x1 + route.x2) / 2, ground, 0);
  await page.evaluate(() => 0);
  const hit = await until((s) => s.lives < beforeHelper.lives, 6000);
  await page.waitForTimeout(900);
  const afterHelper = await state();
  check(
    'touching the helper costs a life and respawns clear of it',
    hit && (afterHelper.x < route.x1 - 60 || afterHelper.x > route.x2 + 60),
    `x ${afterHelper.x.toFixed(0)}`,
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
    return { x: box.x + b.x * k, y: box.y + b.y * k, css: b.size * k, visible: b.visible };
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
  check('the action button appears by the lever', act.visible && !(await button('up')).visible);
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
  await page.touchscreen.tap(box.x + box.width / 2, box.y + (data.view.height / 2 + 58) * k);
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

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    await desktop(browser);
    await phone(browser);
    await portrait(browser);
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
