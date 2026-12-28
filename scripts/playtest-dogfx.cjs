/* Browser playtest of Maya mode, the ride on the shiba (fixtures src/levels/testDog.ts). Usage: node scripts/playtest-dogfx.cjs [base URL] */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const G = 420; // the flat, dark and cube fixtures' ground
const L = 620; // the ladder fixture's street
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
  await context.addInitScript(() => window.sessionStorage.setItem('coin-chase-dev-break', 'off')); // get-ready break: playtest-break.cjs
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

async function helpers(page, context, touch) {
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const maya = () => hook(() => window.__coinChase.companion());
  const session = () => hook(() => window.__coinChase.session().state);
  const messages = () => hook(() => window.__coinChase.messages());
  const clock = () => hook(() => window.__coinChase.desert().clockMs);
  const elements = () => hook(() => window.__coinChase.elements());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `dog-${name}.png`) });
  const poll = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await d.wait(16);
    }
    return false;
  };
  /** Waits for `ms` of game time. */
  const pass = async (ms) => {
    const end = (await clock()) + ms;
    await poll(async () => (await clock()) >= end, ms * 4 + 8000);
  };
  const fresh = async (id) => {
    await d.releaseAll();
    await hook((i) => window.__coinChase.newGame(i), id);
    await page.waitForFunction((i) => window.__coinChase.getState()?.levelId === i && window.__coinChase.companion(), id);
    await d.wait(500);
  };
  const ride = async (ms) => {
    await hook((m) => window.__coinChase.startRide(m), ms);
    await poll(async () => (await maya()).riding);
    await d.wait(120);
  };
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(8);
    });
  /** Holds a button until the test on the state holds. */
  const hold = async (name, test, ms = 6000) => {
    await d.press(name);
    const ok = await d.until(test, ms);
    await d.release(name);
    return ok;
  };
  return { ...d, hook, maya, session, messages, clock, elements, shot, poll, pass, fresh, ride, calm, hold };
}

/** Finding Maya, hopping on, the countdown, popping, and everything that costs nothing. */
async function flat(t) {
  const { state, maya, session, messages, shot, wait, pass, poll, fresh, ride, calm, teleport, press, release, releaseAll, until, hook, elements, hold, page } = t;
  await fresh('test:dog-flat');
  let m = await maya();
  check('keys: Maya waits at the level spot, not yet ridden', m.phase === 'waiting' && m.spot?.x === 420 && m.dog && Math.abs(m.dog.x - 420) < 1 && !m.hud);
  check('she is hidden: a cover stands in front of her', m.cover && m.cover.x < 420 - 45 && m.cover.x + m.cover.w > 420 + 45 && m.cover.y < G - 90, JSON.stringify(m.cover));

  const bubble = () => hook(() => window.__coinChase.actionPrompt()?.text ?? '');
  const words = 'Woof! Who is hiding here? Walk in to find Maya!';
  // Barks from further off and then from nearby: louder, and from her side.
  const heard = async (x) => {
    await teleport(x, G);
    const n = (await maya()).woofs;
    await poll(async () => (await maya()).woofs > n, 6000);
    return (await maya()).bark;
  };
  const far = await heard(1150);
  check('from across the level she barks from the left, and no bubble says who', far && far.pan < -0.9 && (await bubble()) !== words, JSON.stringify(far));
  const near = await heard(330);
  check('nearer she is louder, and to the right', near && near.volume > far.volume + 0.2 && near.pan > 0, `${JSON.stringify(far)} then ${JSON.stringify(near)}`);
  check('each bark raises a "Woof!" at the cover', (await maya()).woofs >= 2);

  await teleport(330, G);
  const hinted = await poll(async () => (await bubble()) === words, 3000);
  check(`at her cover the bubble says "${words}"`, hinted, await bubble());
  await shot('waiting');

  await calm();
  await press('right');
  const hopped = await poll(async () => (await maya()).riding, 4000);
  await release('right');
  m = await maya();
  check('walking into the cover finds her and starts the ride with 20 seconds', hopped && m.msLeft > 19000 && m.msLeft <= 20000, `msLeft ${Math.round(m.msLeft)}`);
  const banner = await poll(async () => (await messages()).banner === 'Maya mode!', 1500);
  check('the banner says "Maya mode!"', banner, (await messages()).banner);
  const woofs = m.woofs;
  m = await maya();
  check('the countdown says Maya mode and the seconds', /^Maya mode (20|19) s$/.test(m.hud?.text ?? ''), m.hud?.text);
  await poll(async () => !(await maya()).emerging, 2000);
  m = await maya();
  check('she leaps out, then the hero is drawn sitting higher, the score unchanged', m.seat > 0 && (await state()).score === 0, `seat ${m.seat}`);
  await wait(300);
  await shot('mounted');
  await pass(4500);
  check('found, she barks at her cover no more', (await maya()).woofs === woofs, `${woofs} then ${(await maya()).woofs}`);

  await teleport(500, G);
  const before = (await maya()).msLeft;
  await pass(2000);
  const used = before - (await maya()).msLeft;
  check('the countdown runs with the game clock', used > 1800 && used < 2600, `${Math.round(used)} ms in about 2000`);

  await page.keyboard.press('Escape');
  await wait(300);
  const paused = (await maya()).msLeft;
  await wait(1500);
  const still = (await maya()).msLeft;
  check('the pause menu stops the countdown', (await state()).paused && paused === still, `${Math.round(paused)} then ${Math.round(still)}`);
  await page.keyboard.press('Escape');
  await wait(300);

  // Speed: a little faster on the ground.
  await teleport(3600, G);
  await press('right');
  await wait(700);
  const fast = (await state()).vx;
  await release('right');
  check('on Maya running is a little faster', Math.abs(fast - 230 * 1.15) < 2, `vx ${fast.toFixed(1)}`);

  // Popping a helper: exactly 10 coins.
  await teleport(540, G);
  const s0 = await session();
  const n0 = (await elements()).helpers.length;
  await press('right');
  const popped = await poll(async () => (await maya()).popped === 1, 4000);
  await release('right');
  const burst = await maya();
  await wait(120);
  await shot('pop');
  const s1 = await session();
  check('touching a helper pops it: one fewer', popped && (await elements()).helpers.length === n0 - 1, `${n0} to ${(await elements()).helpers.length}`);
  check('for exactly 10 score and 10 coins collected', s1.score - s0.score === 10 && s1.stats.coinsCollected - s0.stats.coinsCollected === 10, `score +${s1.score - s0.score}, coins +${s1.stats.coinsCollected - s0.stats.coinsCollected}`);
  check('ten coins burst out and fly to the hero', burst.coinsFlying === 10 && (await poll(async () => (await maya()).coinsFlying === 0, 3000)), `${burst.coinsFlying} flying`);
  check('the lives are unchanged', s1.lives === s0.lives);

  // Harm: spikes, the snow puff, the icicle, the storm and quicksand cost nothing.
  const keep = () => hook(() => window.__coinChase.setRideTime(20000));
  await keep();
  await calm();
  await teleport(1244, G - 18, 900);
  let s = await state();
  check('spikes cost nothing', s.lives === 8 && s.score === 0 && (await maya()).riding, `lives ${s.lives}`);
  await teleport(1360, G, 200);
  const puffed = await poll(async () => (await elements()).traps.find((q) => q.id === 'puff')?.phase === 'on', 8000);
  await wait(500);
  s = await state();
  check('a snow puff going off costs nothing', puffed && s.lives === 8 && s.score === 0 && Math.abs(s.x - 1360) < 5, `lives ${s.lives}`);
  await teleport(1500, G, 200);
  const dripped = await poll(async () => (await elements()).traps.find((q) => q.id === 'drip')?.phase === 'on', 8000);
  await wait(700);
  s = await state();
  check('a falling icicle costs nothing', dripped && s.lives === 8 && s.score === 0, `lives ${s.lives}`);

  await teleport(1720, G, 200);
  await pass(2500);
  const sand = await hook(() => window.__coinChase.desert().quicksand);
  s = await state();
  check('quicksand does not pull Maya under', s.lives === 8 && s.y <= G + 1 && (await maya()).riding, `feet ${s.y.toFixed(1)}, ${JSON.stringify(sand).slice(0, 80)}`);
  await shot('quicksand');
  check('and the quicksand advice is not shown to a rider', !(await messages()).hint.startsWith('Quicksand'), (await messages()).hint);

  await keep();
  await teleport(2000, G, 200);
  const windy = await poll(async () => (await hook(() => window.__coinChase.desert().storms))[0].phase === 'on', 8000);
  const x0 = (await state()).x;
  await pass(800);
  check('the sandstorm does not push her', windy && Math.abs((await state()).x - x0) < 1, `moved ${((await state()).x - x0).toFixed(1)}`);

  await hook(() => window.__coinChase.hurt());
  await wait(400);
  s = await state();
  check('a direct hurt costs nothing', s.lives === 8 && s.score === 0 && !s.climb.rescuing && (await maya()).riding, `lives ${s.lives}, score ${s.score}`);

  // Into the pit.
  await keep();
  await teleport(2180, G);
  await press('right');
  const fell = await poll(async () => (await messages()).toast === 'Maya carried you back!', 6000);
  await release('right');
  await wait(500);
  s = await state();
  check('a pit fall puts hero and dog back on safe ground at no cost', fell && s.onGround && s.y === G && s.x < 2250 && s.lives === 8 && s.score === 0 && (await maya()).riding, `x ${s.x.toFixed(0)}, y ${s.y}, lives ${s.lives}`);
  await shot('carried-back');

  // A jump clears the same pit: speed-up does not stop anything being jumped.
  await teleport(2100, G);
  await press('right');
  await until((q) => q.x >= 2225, 3000);
  await press('jump');
  await until((q) => q.x > 2400 && q.onGround, 3000);
  await releaseAll();
  s = await state();
  check('she jumps the pit', s.x > 2360 && s.y === G, `x ${s.x.toFixed(0)}`);

  // Indoors the clock holds.
  await keep();
  await teleport(2850, G, 400);
  const in0 = await maya();
  await pass(1200);
  const in1 = await maya();
  check("inside the thief's house the countdown holds", in1.clockHeld && in0.msLeft === in1.msLeft, `${Math.round(in0.msLeft)} then ${Math.round(in1.msLeft)}`);
  await teleport(3100, G, 400);
  const out0 = (await maya()).msLeft;
  await pass(800);
  check('and runs again outside', (await maya()).msLeft < out0 - 500);

  // The last seconds, the end and the grace time.
  await teleport(3060, G);
  const helpersLeft = (await elements()).helpers.length;
  await hook(() => window.__coinChase.setRideTime(4600));
  const seen = new Set();
  for (let i = 0; i < 20; i++) {
    seen.add((await maya()).hud?.alpha);
    if (seen.size === 2) break;
    await wait(60);
  }
  check('the countdown blinks in the last 5 seconds', seen.has(1) && seen.has(0.35), [...seen].join(', '));
  await shot('last-seconds');
  const ended = await poll(async () => (await maya()).phase === 'done', 8000);
  await wait(300);
  m = await maya();
  check('at 0 the ride ends: countdown gone, Maya barks beside the hero', ended && !m.riding && !m.hud && m.leaving && m.seat === 0);
  check('with a short time when nothing costs', m.protects && m.graceMs > 1000, `grace ${Math.round(m.graceMs)}`);
  await hook(() => window.__coinChase.hurt());
  await wait(200);
  check('a hurt in that time costs nothing', (await state()).lives === 8);
  await shot('arf');
  await pass(1200);
  await shot('trotting');
  const gone = await poll(async () => !(await maya()).leaving, 6000);
  check('she trots away and is gone', gone && (await maya()).dog === null);

  // Afterwards costs are costs again, and a helper stays.
  await calm();
  await hook(() => window.__coinChase.setScore(50));
  await teleport(3260, G, 900); // the helper that walks here was never met on Maya
  s = await state();
  check('after the grace a helper bumps for coins again', s.score === 40 && s.lives === 8, `score ${s.score}`);
  check('popped helpers stay gone for the visit', helpersLeft < n0 && (await elements()).helpers.length === helpersLeft, `${n0} at first, ${helpersLeft} left`);

  await teleport(420, G, 700);
  m = await maya();
  check('once a visit: her spot is empty and gives no second ride', m.phase === 'done' && !m.riding && !m.spot && !m.dog && !m.hud);
  await hold('left', (q) => q.x < 380, 3000);
  check('still no ride after walking through', (await maya()).phase === 'done');
}

/** A ride saved and loaded again, and a ride cut off by the race. */
async function reloadAndRace(t) {
  const { state, maya, session, wait, fresh, ride, teleport, hook, poll, shot, page, pass } = t;
  await fresh('test:dog-flat');
  await hook(() => window.__coinChase.useSlot(0));
  await teleport(400, G, 500);
  await poll(async () => (await maya()).riding);
  await teleport(3600, G);
  await pass(3000);
  const before = (await maya()).msLeft;
  await page.reload();
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await wait(500);
  const loaded = await hook(() => window.__coinChase.loadSlot(0));
  await hook(() => window.__coinChase.startLevel('test:dog-flat'));
  await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'test:dog-flat' && window.__coinChase.companion());
  await wait(600);
  let m = await maya();
  check('after a reload the hero is back on Maya with the time left, not a fresh 20 s', loaded && m.riding && m.msLeft <= before && m.msLeft > before - 3000, `${Math.round(before)} before, ${Math.round(m.msLeft)} after`);
  check('and no dog waits to be found again', m.spot === null && m.hud !== null);
  await shot('reloaded');
  await hook(() => window.__coinChase.useSlot(null));

  await fresh('test:dog-flat');
  await ride(20000);
  await teleport(3600, G, 900);
  await hook(() => window.__coinChase.setScore(100));
  await pass(2500);
  const during = await state();
  check("at 100 points the thief's call waits for the ride to end", !during.alerting && during.score === 100 && (await maya()).riding && (await maya()).holdsAlert);
  await hook(() => window.__coinChase.setRideTime(600));
  const alerted = await poll(async () => (await state()).alerting, 5000);
  const started = await poll(async () => (await session()).progress.raceActive, 9000);
  let s = await session();
  check('then the thief spots the hero and calls the race', alerted && started, `alerted ${alerted}, race ${started}`);
  check('the ride ends as the race starts', s.progress.companionMs === 0 && (await maya()) === null, `companionMs ${s.progress.companionMs}`);
  // Past the race's story, into the race itself.
  const raced = await poll(async () => {
    if ((await maya()) !== null && (await state())?.kind === 'thiefRace') return true;
    await page.keyboard.press('Enter');
    await wait(400);
    return false;
  }, 25000);
  await wait(900);
  m = await maya();
  check('and there is no Maya in the race', raced && !m.riding && !m.spot && !m.dog && !m.hud);
  await shot('race-no-dog');
}

/** Ghosts in the dark, the faded one too. */
async function dark(t) {
  const { state, maya, session, wait, fresh, ride, calm, teleport, press, release, poll, shot, hook } = t;
  await fresh('test:dog-dark');
  await teleport(330, G, 500);
  await shot('dark-waiting');
  await press('right');
  await poll(async () => (await maya()).riding, 4000);
  await release('right');
  await wait(2400); // the banner goes
  await shot('dark-mounted');
  await calm();
  const ghosts = () => hook(() => window.__coinChase.ghosts());
  const n0 = (await ghosts()).length;
  const faded = (await ghosts()).find((g) => g.id === 'faded');
  await teleport(870, G, 300);
  const count0 = (await maya()).popped;
  const s0 = await session();
  await press('right');
  await poll(async () => !(await ghosts()).some((g) => g.id === 'faded'), 4000);
  await release('right');
  await wait(100);
  await shot('dark-pop');
  const s1 = await session();
  check('a faded ghost pops at a touch', faded?.phase !== 'solid' && !(await ghosts()).some((g) => g.id === 'faded'), `it was ${faded?.phase}`);
  check('for exactly 10', s1.score - s0.score === 10 && (await maya()).popped === count0 + 1, `score +${s1.score - s0.score}`);
  await teleport(1330, G, 100);
  await poll(async () => !(await ghosts()).some((g) => g.id === 'far'), 6000);
  check('a drifting ghost pops too', !(await ghosts()).some((g) => g.id === 'far') && (await state()).lives === 8, `${n0} to ${(await ghosts()).length}`);
}

/** Ladders, the rope, the swing, the moving platform, the sliding and rolling ladders, and a pit. */
async function ladders(t) {
  const { state, maya, fresh, ride, calm, teleport, press, release, releaseAll, until, wait, poll, shot, hook, hold, elements } = t;
  await fresh('test:dog-ladders');
  await ride(20000);
  await calm();
  const riding = async () => (await maya()).riding;
  const keep = () => hook(() => window.__coinChase.setRideTime(20000));

  await teleport(700, L);
  await press('up');
  const up = await until((s) => s.ladder === 'fixed' && s.y < L - 80, 4000);
  await shot('ladder');
  const top = await until((s) => !s.onLadder && s.y === L - 180 && s.onGround, 4000);
  await release('up');
  check('she climbs a ladder and steps off the top', up && top && (await riding()), `y ${(await state()).y}`);
  const pops = (await maya()).popped;
  await hold('right', (s) => s.x >= 830, 2500);
  await poll(async () => (await maya()).popped > pops, 3000);
  check('and pops the helper up there', (await maya()).popped === pops + 1 && (await state()).lives === 8);

  await keep();
  await teleport(1000, L);
  const rope = await hold('up', (s) => s.onLadder && s.y < L - 120, 4000);
  check('she climbs a rope', rope && (await riding()), `y ${(await state()).y.toFixed(0)}`);
  await hold('down', (s) => !s.onLadder && s.y === L, 4000);

  await keep();
  const swung = await poll(async () => {
    const w = (await elements()).movers.find((q) => q.id === 'swing');
    if (!w) return false;
    await hook(([x, y]) => window.__coinChase.teleport(x, y), [w.x + 60, w.y - 1]);
    await wait(500);
    return (await state()).riding === 'swing';
  }, 8000);
  const a = (await state()).x;
  let most = 0;
  let carriedBySwing = swung;
  for (let i = 0; i < 12; i++) {
    await wait(150);
    const now = await state();
    most = Math.max(most, Math.abs(now.x - a));
    carriedBySwing &&= now.riding === 'swing';
  }
  await shot('swing');
  check('she rides a swing', carriedBySwing && most > 30 && (await riding()), `carried ${most.toFixed(0)} px`);

  await keep();
  await teleport(1640, L);
  const at = await poll(async () => {
    const f = (await elements()).movers.find((q) => q.id === 'ferry');
    return f && f.x < 1704;
  }, 12000);
  await hold('right', (s) => s.x >= 1745, 2500);
  const on = (await state()).riding;
  const carried = await until((s) => s.x > 1900, 9000);
  await shot('mover');
  check('she rides a moving platform over a pit', at && on === 'ferry' && carried && (await riding()), `on ${on}, x ${(await state()).x.toFixed(0)}`);
  await releaseAll();

  await keep();
  const rest = await poll(async () => {
    const l = (await hook(() => window.__coinChase.ladders())).find((q) => q.id === 'slider');
    return l.state === 'resting' && l.x === 2220 && l.msToNext > 1500;
  }, 15000);
  await teleport(2220, L, 100);
  const took = await hold('up', (s) => s.ladder === 'slider' && s.y < L - 60, 2500);
  const x0 = (await state()).x;
  const slid = await until((s) => s.x > x0 + 80, 7000);
  check('she rides a sliding ladder', rest && took && slid && (await riding()), `x ${x0.toFixed(0)} to ${(await state()).x.toFixed(0)}`);
  await releaseAll();

  await keep();
  await poll(async () => (await hook(() => window.__coinChase.ladders())).find((q) => q.id === 'roller')?.msToNext > 2500, 20000);
  await teleport(2560, L, 100);
  const rolled = await hold('up', (s) => !s.onLadder && s.y === L - 130 && s.onGround, 5000);
  check('she climbs a rolling ladder', rolled && (await riding()), `y ${(await state()).y}`);

  await keep();
  await teleport(2660, L);
  await press('right');
  const back = await poll(async () => (await state()).y === L && (await state()).onGround && (await state()).x < 2700 && (await state()).x > 2600, 1500);
  await poll(async () => (await t.messages()).toast === 'Maya carried you back!', 6000);
  await release('right');
  await wait(600);
  const s = await state();
  check('a pit in the ladder street costs nothing either', s.lives === 8 && s.onGround && s.y === L && s.x < 2700 && (await riding()), `x ${s.x.toFixed(0)}, ${back}`);
}

/** The cube room: a turn carries hero and dog. */
async function cube(t) {
  const { state, maya, fresh, ride, calm, teleport, tap, wait, poll, shot, hook } = t;
  await fresh('test:dog-cube');
  await ride(20000);
  await calm();
  const room = async () => (await hook(() => window.__coinChase.cube()))[0];
  const r0 = await room();
  const dial = r0.switches[0];
  await teleport(dial.x, dial.y + r0.cell / 2, 700);
  const before = await maya();
  await tap('action');
  const turning = await poll(async () => (await room()).turning, 2000);
  const t0 = (await maya()).msLeft;
  await wait(200);
  const mid = await maya();
  await shot('cube-turning');
  await poll(async () => !(await room()).turning, 4000);
  const r1 = await room();
  check('a cube turns with the rider', turning && r1.orientation !== r0.orientation, `orientation ${r0.orientation} to ${r1.orientation}`);
  check('the countdown holds while it spins', Math.abs(mid.msLeft - t0) < 1, `${Math.round(t0)} and ${Math.round(mid.msLeft)}`);
  check('the dog goes round with the hero', mid.dog && before.dog && Math.hypot(mid.dog.x - before.dog.x, mid.dog.y - before.dog.y) > 4, JSON.stringify(mid.dog));
  await poll(async () => (await state()).onGround, 4000);
  await wait(400);
  await shot('cube-turned');
  const s = await state();
  check('and lands still riding, with nothing lost', (await maya()).riding && s.lives === 8 && s.score >= 0 && s.onGround);
}

/** The falling strip: gliding on Maya, a helper on the way down. */
async function fall(t) {
  const { state, maya, session, fresh, ride, calm, teleport, press, release, releaseAll, until, wait, poll, shot, hook } = t;
  await fresh('test:dog-fall');
  await ride(20000);
  await calm();
  await teleport(700, 800, 100);
  await poll(async () => (await maya()).popped === 1, 6000);
  const left = (await hook(() => window.__coinChase.elements())).helpers.length;
  check('pops a helper in the falling world', (await maya()).popped === 1 && left === 0 && (await state()).lives === 8, `popped ${(await maya()).popped}, ${left} left`);
  await teleport(560, 420, 900);
  await press('right');
  await until((s) => s.x > 640, 3000);
  await press('jump');
  const glided = await until((s) => s.gliding && s.y > 500, 4000);
  await shot('gliding');
  await releaseAll();
  await until((s) => s.onGround, 5000);
  const s0 = await state();
  check('she glides down the drop', glided && (await maya()).riding, `landed at ${s0.x.toFixed(0)}, ${s0.y}`);
  await teleport(1000, 1180, 700);
  check('and runs on below, still riding', (await maya()).riding && (await state()).y === 1180);
}

/** The same with touches on a phone, and where the countdown sits. */
async function phone(t) {
  const { state, maya, session, fresh, calm, teleport, press, release, until, wait, poll, shot, messages, hook, page } = t;
  await fresh('test:dog-flat');
  await teleport(300, G, 500);
  await shot('phone-waiting');
  await calm();
  await press('right');
  const hopped = await poll(async () => (await maya()).riding, 4000);
  await release('right');
  check('touch: walking into Maya starts the ride', hopped);
  await wait(400);
  await shot('phone-banner');
  await wait(2200);
  await teleport(540, G);
  const s0 = await session();
  await press('right');
  await poll(async () => (await maya()).popped === 1, 4000);
  await release('right');
  await wait(100);
  await shot('phone-pop');
  check('touch: popping a helper gives 10', (await session()).score - s0.score === 10);
  await teleport(760, G, 100);
  await press('jump');
  const jumped = await until((s) => s.y < G - 60, 2000);
  await release('jump');
  check('touch: she jumps', jumped);
  await teleport(3600, G, 600);
  const m = await maya();
  const layout = await hook(() => window.__coinChase.layout());
  const box = m.hud;
  const hits = [...layout.buttons.filter((b) => b.visible), ...(layout.pad ? [layout.pad] : [])].filter(
    // The countdown is measured from the picture's corner; the controls are placed on the canvas.
    (b) => b.x - layout.picture.x + b.r > box.x && b.x - layout.picture.x - b.r < box.x + box.w && b.y + b.r > box.y && b.y - b.r < box.y + box.h,
  );
  const view = await hook(() => window.__coinChase.levelInfo().view);
  check('touch: the countdown covers no button and is on screen', hits.length === 0 && box.x >= 0 && box.x + box.w <= view.picture.width && box.y >= 0, `${JSON.stringify(box)} of ${view.width}`);
  await shot('phone-countdown');
  // With power-up badges too, it moves clear of them.
  for (const id of ['shield', 'spring', 'grip', 'goggles', 'quickClimb', 'bigLeaf', 'magnet', 'bigLantern', 'sandShoes', 'cloudBoots']) await hook((i) => window.__coinChase.grantPowerUp(i), id);
  await wait(500);
  const boxed = (await maya()).hud;
  const badges = await hook(() => window.__coinChase.powerUps().badges);
  const clash = badges.filter((b) => b.x + (b.w ?? 44) > boxed.x && b.x < boxed.x + boxed.w && b.y + (b.h ?? 44) > boxed.y && b.y < boxed.y + boxed.h);
  check('and clear of the power-up badges', clash.length === 0, `${badges.length} badges, countdown at ${boxed.x.toFixed(0)},${boxed.y.toFixed(0)}`);
  await shot('phone-badges');
}

/** The development shortcut: ?ride. */
async function shortcut(browser) {
  const { context, page } = await open(browser, 'shortcut', DESKTOP, '?level=test:dog-flat&ride=8');
  const m = await page.evaluate(() => window.__coinChase.companion());
  check('?ride=8 starts a level on Maya with 8 seconds', m.riding && m.msLeft <= 8000 && m.msLeft > 5500, `msLeft ${Math.round(m.msLeft)}`);
  await context.close();
  const race = await open(browser, 'race', DESKTOP, '?level=race:ice');
  const r = await race.page.evaluate(() => window.__coinChase.companion());
  check('a race level never has Maya', !r.riding && !r.spot && !r.dog && !r.hud);
  await race.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const run = async (label, options, touch, parts) => {
    const { context, page } = await open(browser, label, options, '?level=test:dog-flat');
    const t = { ...(await helpers(page, context, touch)), page };
    for (const part of parts) {
      try {
        await part(t);
      } catch (e) {
        check(`${label}: ${part.name} ran to the end`, false, e.message.split('\n')[0]);
      }
      await t.releaseAll();
    }
    await context.close();
  };
  const only = process.env.ONLY?.split(',');
  const keys = [flat, reloadAndRace, dark, ladders, cube, fall].filter((p) => !only || only.includes(p.name));
  if (keys.length) await run('keys', DESKTOP, false, keys);
  if (!only || only.includes('phone')) await run('touch', PHONE, true, [phone]);
  if (!only || only.includes('shortcut')) await shortcut(browser);
  await browser.close();
  check('no errors in the browser console', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
