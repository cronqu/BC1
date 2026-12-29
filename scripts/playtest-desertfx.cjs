/* Browser playtest of quicksand, sandstorms and the step from one world to the next.
   Usage: node scripts/playtest-desertfx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const G = 420;
// The fixture's far end: firm ground, the pit, firm ground, then the windy stretch with its rock.
const SAND = { left: 4100, right: 4300 };
const ROCK = { left: 4540, right: 4584 };
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function open(browser, label, options, query) {
  const context = await browser.newContext(options);
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(700);
  return { context, page };
}

function helpers(page) {
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const desert = () => hook(() => window.__coinChase.desert());
  const world = () => hook(() => window.__coinChase.world());
  const session = () => hook(() => window.__coinChase.session().state);
  const messages = () => hook(() => window.__coinChase.messages());
  const menu = () => hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const teleport = async (x, y = G, settle = 300) => {
    await hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await wait(settle);
  };
  const until = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await wait(16);
    }
    return false;
  };
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(50);
      window.__coinChase.setLives(8);
    });
  /** Presses jump and returns how high the feet rose. */
  const jumpHeight = async (holdMs = 450) => {
    const from = (await state()).y;
    let top = from;
    await page.keyboard.down('Space');
    const start = Date.now();
    while (Date.now() - start < 800) {
      top = Math.min(top, (await state()).y);
      if (Date.now() - start > holdMs) await page.keyboard.up('Space');
    }
    await page.keyboard.up('Space');
    return from - top;
  };
  /** The first storm's next moment of the given phase, waiting through the others. */
  const nextPhase = async (phase, ms = 15000) => {
    await until(async () => (await desert()).storms[0].phase !== phase, ms);
    return until(async () => (await desert()).storms[0].phase === phase, ms);
  };
  return { hook, state, desert, world, session, messages, menu, shot, wait, teleport, until, calm, jumpHeight, nextPhase };
}

async function quicksand(browser) {
  const { context, page } = await open(browser, 'quicksand', DESKTOP, '?level=test:world');
  const t = helpers(page);
  const { state, desert, teleport, until, wait, calm, shot } = t;

  const speed = async (x) => {
    await teleport(x);
    await page.keyboard.down('ArrowRight');
    await wait(300);
    const { vx } = await state();
    await page.keyboard.up('ArrowRight');
    return vx;
  };
  await calm();
  const firm = await speed(3940);
  const soft = await speed(4130);
  check('walking in quicksand is much slower than on firm ground', soft > 60 && soft < firm * 0.6, `${soft.toFixed(0)} px/s against ${firm.toFixed(0)}`);

  await teleport(3980);
  const high = await t.jumpHeight();
  await teleport(4200);
  const low = await t.jumpHeight();
  check('a jump from quicksand is lower', low > 30 && low < high * 0.6, `${low.toFixed(0)} px against ${high.toFixed(0)}`);
  await teleport(4200, G, 1800);
  const tapped = await t.jumpHeight(40);
  const depthAfter = (await desert()).quicksand.depth;
  check('a short tap still jumps clear from half way down', tapped > 40 && depthAfter < 12, `rose ${tapped.toFixed(0)} px, depth now ${depthAfter.toFixed(1)}`);

  // Standing still: walk in from firm ground, then let go.
  await teleport(4040, G, 600);
  await calm();
  await shot('desertfx-quicksand');
  await page.keyboard.down('ArrowRight');
  await until(async () => (await state()).x > 4180);
  await page.keyboard.up('ArrowRight');
  await until(async () => (await desert()).quicksand.depth > 0);
  const begun = await desert();
  // Time from the surface: what was already sunk while walking in counts too.
  const from = begun.clockMs - (begun.quicksand.depth / begun.quicksand.maxDepth) * 3700;
  await until(async () => (await desert()).quicksand.depth > 30);
  await shot('desertfx-sinking');
  const lost = await until(async () => (await state()).lives < 8, 8000);
  const took = ((await desert()).clockMs - from) / 1000;
  check('standing still sinks and costs a life after about 3.5 to 4 s', lost && took > 3.4 && took < 4.2, `${took.toFixed(2)} s of game time`);
  await wait(1200);
  const back = await state();
  const q = (await desert()).quicksand;
  check('it costs exactly one life and 10 points', back.lives === 7 && back.score === 40, `lives ${back.lives}, score ${back.score}`);
  check('the player comes back on firm ground', !q.in && back.onGround && back.y === G && (back.x < SAND.left - 20 || back.x > SAND.right + 20), `x ${back.x.toFixed(0)}, y ${back.y.toFixed(0)}`);

  // Crossing while moving and jumping.
  await teleport(4040, G, 2300);
  await calm();
  await page.keyboard.down('ArrowRight');
  let jumps = 0;
  const end = Date.now() + 10000;
  while (Date.now() < end) {
    const s = await state();
    if (s.x > 4330 || s.lives < 8) break;
    if (s.onGround && s.x > SAND.left) {
      await page.keyboard.press('Space', { delay: 60 });
      jumps += 1;
    }
  }
  await page.keyboard.up('ArrowRight');
  const across = await state();
  check('moving and jumping across a 200 px pit costs no life', across.x > SAND.right && across.lives === 8, `x ${across.x.toFixed(0)}, ${jumps} jumps, lives ${across.lives}`);

  // Out again from just short of the bottom.
  const deep = async (x) => {
    await teleport(x, G, 0);
    return until(async () => (await desert()).quicksand.depth >= 36, 6000);
  };
  await calm();
  await deep(4200);
  const sunk = (await desert()).quicksand.depth;
  await page.keyboard.down('Space');
  const cleared = await until(async () => (await state()).y < G - 2, 1500);
  await page.keyboard.up('Space');
  await wait(100);
  check('a jump from nearly the bottom clears the surface', cleared && (await state()).lives === 8, `from ${sunk.toFixed(0)} of 40 px`);
  for (const [name, x, key, done] of [
    ['right', 4282, 'ArrowRight', (s) => s.x > SAND.right + 14 && s.y === G],
    ['left', 4118, 'ArrowLeft', (s) => s.x < SAND.left - 14 && s.y === G],
  ]) {
    await teleport(x, G, 0);
    await until(async () => (await desert()).quicksand.depth >= 28);
    const depth = (await desert()).quicksand.depth;
    await page.keyboard.down(key);
    const out = await until(async () => done(await state()), 3000);
    await page.keyboard.up(key);
    check(`pushing against the ${name} edge climbs out`, out && (await state()).lives === 8, `from ${depth.toFixed(0)} px deep`);
  }
  await context.close();
}

async function storms(browser) {
  const { context, page } = await open(browser, 'storm', DESKTOP, '?level=test:world');
  const t = helpers(page);
  const { state, desert, teleport, until, wait, calm, shot, messages, nextPhase } = t;
  await calm();
  await nextPhase('idle');
  await teleport(4700, G, 500);

  // Times the warning and the first push inside the page, frame by frame.
  const timing = page.evaluate(
    () =>
      new Promise((resolve) => {
        let warned = null;
        let early = false;
        const tick = () => {
          const d = window.__coinChase.desert();
          if (d.storms[0].phase === 'warn' && warned === null) warned = d.clockMs;
          if (Math.abs(d.push) > 0) {
            if (warned === null) early = true;
            resolve({ gap: d.clockMs - warned, early });
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await until(async () => (await desert()).storms[0].phase === 'warn', 15000);
  await wait(500);
  const warning = await messages();
  const drifting = await desert();
  const still = await state();
  await shot('desertfx-storm-warning');
  check('the first warning comes with a hint', /sandstorm is coming/i.test(warning.hint), warning.hint);
  check('the warning shows drifting dust but does not push', drifting.streaks > 0 && drifting.push === 0 && Math.abs(still.vx) < 1, `${drifting.streaks} streaks`);
  const { gap, early } = await timing;
  check('the warning comes at least 1.5 s before any push', !early && gap >= 1500, `${(gap / 1000).toFixed(2)} s`);

  await wait(600);
  const onGround = await state();
  const blowing = await desert();
  await shot('desertfx-storm-blowing');
  check('the storm pushes the player downwind', onGround.vx > 100 && blowing.push > 0 && blowing.streaks <= 20, `vx ${onGround.vx.toFixed(0)}, ${blowing.streaks} streaks`);
  await teleport(4700, G, 200);
  await page.keyboard.down('Space');
  await wait(330);
  const air = await state();
  await page.keyboard.up('Space');
  check('the push is stronger in the air', !air.onGround && air.vx > onGround.vx + 25, `${air.vx.toFixed(0)} in the air, ${onGround.vx.toFixed(0)} on the ground`);

  await nextPhase('on');
  await teleport(4760, G, 100);
  await page.keyboard.down('ArrowLeft');
  await wait(400);
  const a = await state();
  await wait(500);
  const b = await state();
  await page.keyboard.up('ArrowLeft');
  check('holding against the storm still gains ground', b.x < a.x - 20 && b.vx < -40 && b.vx > -150, `vx ${b.vx.toFixed(0)}`);

  await nextPhase('on');
  await teleport(4620, G, 500);
  const hidden = await state();
  await wait(600);
  const hiddenLater = await state();
  const d = await desert();
  await shot('desertfx-shelter');
  check('behind the rock there is no push', d.storms[0].phase === 'on' && d.sheltered && d.push === 0 && Math.abs(hiddenLater.x - hidden.x) < 1, `x ${hidden.x.toFixed(0)} to ${hiddenLater.x.toFixed(0)}`);
  await teleport(ROCK.left - 30, G, 250);
  const exposed = await desert();
  check('the downwind side of a block is the only shelter', !exposed.sheltered && exposed.push > 0, `push ${exposed.push.toFixed(0)}`);

  await nextPhase('on');
  await teleport(4700, G, 200);
  await page.keyboard.press('Escape');
  await wait(200);
  const p1 = await state();
  const c1 = (await desert()).storms[0].msLeft;
  await wait(800);
  const p2 = await state();
  const c2 = (await desert()).storms[0].msLeft;
  await page.keyboard.press('Escape');
  check('nothing moves and the storm waits during a pause', p1.paused && p1.x === p2.x && c1 === c2, `x ${p1.x.toFixed(0)} to ${p2.x.toFixed(0)}`);

  // Lose a life by falling just as a storm starts, with the safe spot inside it.
  await nextPhase('idle');
  await teleport(4640, G, 600);
  await nextPhase('on');
  await teleport(4640, G + 400, 0);
  await until(async () => (await state()).invulnerable, 3000);
  await teleport(4720, G, 250);
  const shielded = await desert();
  const s1 = await state();
  await wait(500);
  const s2 = await state();
  check(
    'respawn protection stops the push',
    s2.invulnerable && shielded.storms[0].phase === 'on' && shielded.push === 0 && Math.abs(s2.x - s1.x) < 1,
    `${shielded.storms[0].phase}, push ${shielded.push}, x ${s1.x.toFixed(0)} to ${s2.x.toFixed(0)}`,
  );

  await nextPhase('idle');
  await teleport(4700, G, 100);
  await nextPhase('warn');
  await wait(400);
  const again = await messages();
  check('the hint shows the first time only', !/sandstorm/i.test(again.hint), `"${again.hint}"`);
  await context.close();
}

/** Wins the thief race that is on screen and moves past the result. */
async function winRace(t, page) {
  await t.hook(() => window.__coinChase.race.skipCountdown());
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
  const data = await t.hook(() => window.__coinChase.levelInfo());
  await t.teleport(1180, data.race.finish.y + data.race.finish.h, 600);
  const before = await t.state();
  await page.keyboard.down('ArrowRight');
  const won = await t.until(async () => (await t.hook(() => window.__coinChase.race.state()))?.phase === 'over', 5000);
  await page.keyboard.up('ArrowRight');
  const score = (await t.session()).score;
  await t.wait(900);
  await page.keyboard.press('Enter');
  await t.until(async () => (await t.menu())?.storyId === 'world:ice:end', 4000);
  await t.wait(1200);
  await page.keyboard.press('Enter');
  return { won, before: before.score, score };
}

/** Where the Ice race must be played for the last world, the Mansion, to follow it, and what to expect there. */
async function beforeLast(browser) {
  const { context, page } = await open(browser, 'flow', DESKTOP, '?level=race:ice');
  const plan = await page.evaluate(async () => {
    const { CONFIG } = await import('/src/config.ts');
    const { NAMES } = await import('/src/names.ts');
    const order = CONFIG.worlds.defaultOrder;
    // Ice moves down from the front of the order to just ahead of the last world.
    const position = order.length - 2;
    return { position, id: order[order.length - 1], name: NAMES.worlds[order[order.length - 1]], speed: 1 + CONFIG.race.thiefStepPerPosition * position };
  });
  await context.close();
  return plan;
}

async function flow(browser) {
  // Every world is built, so the last one follows like any other: no "coming soon" screen.
  const plan = await beforeLast(browser);
  let { context, page } = await open(browser, 'flow', DESKTOP, `?level=race:ice&score=150&position=${plan.position}`);
  let t = helpers(page);
  await t.hook(() => window.__coinChase.useSlot(2));
  const first = await t.world();
  check(
    'the shortcut starts on the world just ahead of the Mansion',
    first.worldIndex === plan.position && first.worldOrder[plan.position] === 'ice' && first.worldOrder[plan.position + 1] === plan.id && plan.id === 'mansion' && Math.abs(first.thiefSpeedMultiplier - plan.speed) < 0.001,
    `index ${first.worldIndex}, next ${first.worldOrder[plan.position + 1]}, thief x${first.thiefSpeedMultiplier}, expected x${plan.speed.toFixed(2)}`,
  );
  let result = await winRace(t, page);
  const onward = await t.until(async () => (await t.menu())?.storyId === 'world:mansion:start', 5000);
  check("winning leads on to the Mansion's start story", result.won && onward, (await t.menu())?.storyId ?? (await t.menu())?.scene);
  const named = await t.until(async () => (await t.menu())?.caption?.includes(plan.name), 4000);
  await t.wait(500);
  await t.shot('flow-last-world');
  check('the story names the next world', named, (await t.menu())?.caption);
  const s = await t.session();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('coin-chase-slot-2') ?? 'null')?.state);
  check('the game is saved there', saved?.worldIndex === plan.position + 1 && saved.score === s.score && saved.progress.entered, `index ${saved?.worldIndex}, score ${saved?.score}`);
  check('100 points come off and the world index moves on by one', result.score === result.before - 100 && s.score === result.score && s.worldIndex === plan.position + 1, `${result.before} to ${s.score}, index ${s.worldIndex}`);
  check(
    'the Mansion starts fresh: no race on, no floor chosen or visited',
    !s.progress.raceActive && s.mansion.currentFloor === null && s.mansion.visits.length === 0 && s.scoreAtWorldEntry === result.score,
    `entry score ${s.scoreAtWorldEntry}, visits ${s.mansion.visits.length}`,
  );
  await page.keyboard.press('Enter'); // skip the story and the fly-over
  const inHall = await t.until(async () => (await t.menu()) === null && (await t.state())?.levelId === 'world:mansion' && !(await t.state()).peeking, 6000);
  await t.wait(400);
  for (const key of ['Escape', 'ArrowDown', 'ArrowDown', 'Enter']) {
    await page.keyboard.press(key);
    await t.wait(250);
  }
  check('there is a way back to the title', inHall && (await t.until(async () => (await t.menu())?.scene === 'Title', 4000)));
  await context.close();

  // The next world exists. Ice stands in as the second world, so the same level follows itself.
  ({ context, page } = await open(browser, 'flow', DESKTOP, '?level=race:ice&score=150'));
  t = helpers(page);
  await t.hook(() => window.__coinChase.setWorldOrder(['ice', 'ice', 'normal', 'falling', 'cube', 'ladder', 'scary', 'mansion']));
  result = await winRace(t, page);
  const intro = await t.until(async () => (await t.menu())?.storyId === 'world:ice:start', 5000);
  check("the next world's start story plays", intro);
  // Left to play out: skipping a story leaves the fly-over out as well.
  const flying = await t.until(async () => (await t.state())?.peeking === true, 30000);
  check('then its fly-over', flying);
  const n = await t.session();
  check(
    'the next world is entered: score recorded and a fresh portal spot',
    n.worldIndex === 1 && n.progress.entered && n.scoreAtWorldEntry === result.score && n.progress.portal.spot !== null && !n.progress.portal.used && !n.progress.stashTaken,
    `index ${n.worldIndex}, entry score ${n.scoreAtWorldEntry}, spot ${n.progress.portal.spot}`,
  );
  await context.close();

  for (const [query, index, factor] of [
    ['?level=race:ice&position=2', 2, 1.06],
    ['?level=world:ice&position=2', 2, null],
    ['?level=race:ice&position=6', 6, 1.18],
  ]) {
    ({ context, page } = await open(browser, 'flow', DESKTOP, query));
    t = helpers(page);
    const w = await t.world();
    const speedOk = factor === null || Math.abs(w.thiefSpeedMultiplier - factor) < 0.001;
    check(`${query}: that position in the order, and the thief's speed for it`, w.worldIndex === index && w.worldOrder[index] === 'ice' && speedOk, `index ${w.worldIndex}, thief x${w.thiefSpeedMultiplier}`);
    await context.close();
  }
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', PHONE, '?level=test:world');
  const t = helpers(page);
  const { state, desert, teleport, until, wait, calm, shot } = t;
  const cdp = await context.newCDPSession(page);
  const places = async () => {
    const data = await t.hook(() => window.__coinChase.levelInfo());
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    return Object.fromEntries(data.buttons.map((b) => [b.name, { x: box.x + b.x * k, y: box.y + b.y * k }]));
  };
  await calm();
  await teleport(4200, G, 100);
  await page.touchscreen.tap(422, 195); // any touch brings up the buttons
  await until(async () => (await desert()).quicksand.depth > 22);
  await shot('desertfx-phone');
  const at = await places();
  // A slow screenshot can outlast the sinking, so start the crossing afresh from the sand.
  await teleport(4040, G, 500);
  await calm();
  await teleport(4200, G, 0);
  await until(async () => (await desert()).quicksand.depth > 12);
  const right = { ...at.right, id: 1 };
  const jump = { ...at.jump, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] });
  const end = Date.now() + 8000;
  while (Date.now() < end && (await state()).x < 4320) {
    if ((await state()).onGround) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right, jump] });
      await wait(80);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [jump] });
    }
    await wait(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [right] });
  const s = await state();
  check('[phone] touch buttons get the player out of the sand', s.x > SAND.right && s.lives === 8, `x ${s.x.toFixed(0)}, lives ${s.lives}`);
  await t.nextPhase('warn');
  await teleport(4680, G, 900);
  await shot('desertfx-phone-storm-warning');
  await t.nextPhase('on');
  await teleport(4680, G, 500);
  await shot('desertfx-phone-storm');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const [label, run] of Object.entries({ quicksand, storms, flow, phone })) {
    try {
      await run(browser);
    } catch (e) {
      check(`${label} ran to the end`, false, e.message.split('\n')[0]);
    }
  }
  await browser.close();
  check('no console or page errors', errors.length === 0, errors.join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
