/* Browser playtest of the Ladder world's mechanics: easy, sliding and rolling ladders, a tall climb and the
   quick gloves. Real keys and touches. Usage: node scripts/playtest-ladderfx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
// The fixture (src/levels/testLadder.ts).
const G = 1860;
const at = (n) => G - n * 150;
const VIEW_H = 540;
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

async function helpers(page, context, touch) {
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const ladder = (id) => hook((i) => window.__coinChase.ladders().find((l) => l.id === i), id);
  /** Game time in ms: it stands still when the game does. */
  const clock = () => hook(() => window.__coinChase.desert().clockMs);
  const messages = () => hook(() => window.__coinChase.messages());
  const camera = () => hook(() => window.__coinChase.falling().camera);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `ladder-${name}.png`) });
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(8);
    });
  const teleport = (x, y, settle = 350) => d.teleport(x, y, settle);
  const poll = async (test, ms = 15000) => {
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
    await poll(async () => (await clock()) >= end);
  };
  /** A sliding ladder resting at a place, with time to spare. */
  const resting = (id, where, spare = 1400) =>
    poll(async () => {
      const l = await ladder(id);
      return l.state === 'resting' && l.msToNext > spare && Object.entries(where).every(([k, v]) => Math.abs(l[k] - v) < 0.5);
    }, 25000);
  /** Holds Up or Down until the feet pass `y`, then lets go. */
  const climbTo = async (y, name = 'up') => {
    await d.press(name);
    const ok = await d.until((s) => (name === 'up' ? s.y <= y : s.y >= y), 5000);
    await d.release(name);
    await d.wait(60);
    return ok;
  };
  /** How fast the hero climbs, in pixels per second of game time, while Up is already held. */
  const climbRate = () =>
    hook(
      () =>
        new Promise((done) => {
          const read = () => ({ t: window.__coinChase.desert().clockMs, y: window.__coinChase.getState().y });
          let first = null;
          let last = null;
          const tick = () => {
            const now = read();
            // From the second frame on, once the climb is under way.
            if (!first) {
              first = last = now;
              requestAnimationFrame(tick);
              return;
            }
            if (now.t - first.t >= 400 || !window.__coinChase.getState().onLadder) {
              done(((first.y - last.y) / Math.max(1, last.t - first.t)) * 1000);
              return;
            }
            last = now;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
  return { ...d, hook, ladder, clock, messages, camera, shot, calm, teleport, poll, pass, resting, climbTo, climbRate };
}

/** A fixed ladder: grabbing, stepping off, climbing down and hopping are all forgiving. */
async function easy(t, tag) {
  const { state, teleport, until, press, release, releaseAll, wait, pass, climbTo, shot, calm } = t;
  const ok = (label, good, detail) => check(`${tag}: ${label}`, good, detail);
  await calm();

  await teleport(330, G);
  await press('right');
  await press('up');
  const grabbed = await until((s) => s.ladder === 'fixed', 3000);
  await release('right');
  await until((s) => !s.onLadder && s.onGround, 3000);
  await wait(150); // the step off the top settles over a frame or two
  const top = await state();
  await release('up');
  ok('walking past a ladder holding Up takes it, and the top is stepped on to by itself', grabbed && top.onGround && top.y === G - 150, `grabbed ${grabbed}, on the ground ${top.onGround}, x ${top.x.toFixed(0)}, y ${top.y}`);
  await press('right');
  await wait(300);
  await release('right');
  await wait(300);
  const walked = await state();
  ok('and walked off along the ledge', walked.onGround && walked.y === G - 150 && walked.x > 450, `x ${walked.x.toFixed(0)}`);

  await teleport(450, G - 150);
  await press('down');
  const took = await until((s) => s.ladder === 'fixed', 1500);
  const foot = await until((s) => !s.onLadder && s.y === G, 4000);
  await release('down');
  ok('Down on a ledge takes the ladder below from 30 px away', took && foot);

  await teleport(445, G);
  await press('up');
  await wait(200);
  const before = await state();
  await press('jump');
  const air = await until((s) => s.ladder === 'fixed' && s.y < G - 10, 1500);
  await releaseAll();
  ok('a jump beside a ladder with Up held catches it in mid-air', !before.onLadder && air);

  // On the ladder, a short touch of sideways does not let go; a jump just after it hops off.
  // The press has to be short by the game's clock. A busy machine can stretch one, so it is tried again then.
  // The page notes the game's clock as each key or finger goes down or up.
  await t.hook(() => {
    window.__inputs = [];
    for (const type of ['keydown', 'keyup', 'touchstart', 'touchend']) {
      window.addEventListener(type, () => window.__inputs.push(window.__coinChase.desert().clockMs), true);
    }
  });
  const sideways = async (ms, then) => {
    for (let i = 0; ; i++) {
      await releaseAll();
      await teleport(420, G);
      await climbTo(G - 70);
      await t.hook(() => (window.__inputs.length = 0));
      await press('right');
      await pass(ms);
      await then();
      const held = await t.hook(() => window.__inputs.at(-1) - window.__inputs[0]);
      if (held < 200 || i === 4) return held;
    }
  };
  // A touch takes longer to send than a key, so it is waited on for less.
  const short = await sideways(tag === 'phone' ? 0 : 90, () => release('right'));
  await pass(200);
  const still = await state();
  ok('a short touch of sideways keeps hold', short < 200 && still.ladder === 'fixed', `${short.toFixed(0)} ms`);
  const late = await sideways(tag === 'phone' ? 60 : 160, () => press('jump'));
  const hopped = await until((s) => !s.onLadder && s.vy < -250, 800);
  await releaseAll();
  ok('sideways and then jump, a moment later, hops off', hopped, `${late.toFixed(0)} ms after`);
  await until((s) => s.onGround, 3000);

  await teleport(420, G);
  await climbTo(G - 70);
  await press('right');
  const gone = await until((s) => !s.onLadder, 1500);
  await release('right');
  await until((s) => s.onGround, 3000);
  ok('holding sideways lets go', gone);
  if (tag === 'desktop') await shot('fixed');
}

async function sliding(t, tag) {
  const { state, ladder, teleport, until, press, release, releaseAll, wait, climbTo, resting, shot, calm, hook } = t;
  const ok = (label, good, detail) => check(`${tag}: ${label}`, good, detail);
  await calm();

  await resting('slide1', { x: 890 });
  await teleport(884, G, 200);
  const lives = (await state()).lives;
  await press('up');
  const on = await until((s) => s.ladder === 'slide1', 1500);
  await until((s) => s.y <= G - 50, 2000);
  await release('up');
  let apart = 0;
  let shots = tag === 'desktop';
  const arrived = await t.poll(async () => {
    const [s, l] = await hook(() => [window.__coinChase.getState(), window.__coinChase.ladders().find((q) => q.id === 'slide1')]);
    apart = Math.max(apart, s.ladder === 'slide1' ? Math.abs(s.x - l.x) : 999);
    if (shots && l.x > 1030 && l.x < 1150) {
      shots = false;
      await shot('sliding-sideways');
    }
    return l.state === 'resting' && l.x === 1250;
  }, 9000);
  const there = await state();
  ok('the hero rides a sliding ladder from one side of the dip to the other', on && arrived && apart < 2, `x ${there.x.toFixed(0)}, at most ${apart.toFixed(1)} px off the ladder`);
  await press('right');
  await until((s) => !s.onLadder, 1500);
  await until((s) => s.onGround, 2000);
  await release('right');
  await wait(300);
  const off = await state();
  ok('and steps off on the far ledge, with nothing lost', off.onGround && off.y === G && off.x > 1240 && off.lives === lives, `x ${off.x.toFixed(0)}, y ${off.y}`);

  // Up and down: from the street to a high ledge.
  await resting('lift1', { topY: G - 150 });
  await teleport(1560, G, 200);
  await press('up');
  await until((s) => s.ladder === 'lift1', 1500);
  await until((s) => !s.onLadder && s.y === G - 150, 3000);
  await release('up');
  await wait(100);
  const onTop = await state();
  ok('the top of a moving ladder can be stood on', onTop.onLadderTop && onTop.onGround && onTop.y === G - 150, `y ${onTop.y}`);
  let riding = 0;
  if (tag === 'desktop') await t.poll(async () => (await ladder('lift1')).topY < G - 200);
  if (tag === 'desktop') await shot('sliding-up');
  const high = await t.poll(async () => {
    const [s, l] = await hook(() => [window.__coinChase.getState(), window.__coinChase.ladders().find((q) => q.id === 'lift1')]);
    riding = Math.max(riding, Math.abs(s.y - l.topY));
    return l.state === 'resting' && l.topY === G - 300;
  }, 9000);
  await press('right');
  await until((s) => s.x > 1610, 2000);
  await release('right');
  await wait(350);
  const ledge = await state();
  ok('it carries the hero up, to step off on the high ledge', high && riding < 3 && ledge.onGround && ledge.y === G - 300 && !ledge.onLadderTop, `x ${ledge.x.toFixed(0)}, y ${ledge.y}, at most ${riding.toFixed(1)} px off the top`);

  // And down again, taken from the ledge.
  await resting('lift1', { topY: G - 300 }, 2200); // time to climb to its foot before it moves
  await teleport(1590, G - 300, 100);
  await press('down');
  const back = await until((s) => s.ladder === 'lift1', 1500);
  await until((s) => s.y >= G - 151, 3000);
  await wait(300);
  const hang = await state();
  ok('climbing down past a foot with nothing under it holds on', back && hang.ladder === 'lift1' && Math.abs(hang.y - (G - 150)) < 1, `y ${hang.y.toFixed(1)}`);
  await release('down');
  await resting('lift1', { topY: G - 150 });
  const low = await state();
  await press('down');
  const landed = await until((s) => !s.onLadder && s.y === G && s.onGround, 2000);
  await releaseAll();
  ok('it brings the hero down to the street', low.ladder === 'lift1' && Math.abs(low.y - G) < 1 && landed, `y ${low.y.toFixed(1)}`);

  // Two ladders that meet: hop from one to the other.
  await resting('chain1', { x: 2490 });
  await teleport(2490, G, 200);
  await press('up');
  await until((s) => s.ladder === 'chain1', 1500);
  await until((s) => s.y <= G - 60, 2000);
  await release('up');
  await resting('chain1', { x: 2730 });
  const other = await ladder('chain2');
  if (tag === 'desktop') await shot('chain');
  await press('right');
  await press('jump');
  const hop = await until((s) => s.ladder === 'chain2', 1500);
  await releaseAll();
  ok('a jump takes the hero from one moving ladder to the next', hop && Math.abs(other.x - 2770) < 1);
  await resting('chain2', { x: 3010 });
  await press('right');
  await until((s) => s.x > 3055 && s.onGround && s.y === G, 4000);
  await release('right');
  await wait(300);
  const end = await state();
  ok('the second carries them on to the far ledge', end.onGround && end.y === G && end.x > 3000 && end.lives === lives, `x ${end.x.toFixed(0)}, y ${end.y}`);
  if (tag === 'desktop') {
    await calm();
    ok('riding the ladders costs no life', (await state()).lives === 8);
  }
}

async function rolling(t) {
  const { state, ladder, teleport, until, press, release, releaseAll, wait, pass, climbTo, clock, shot, calm, hook, poll } = t;
  await calm();
  const is = (name, ms) => poll(async () => (await ladder('roll1')).state === name, ms);
  /** Just come out, so there is the whole of its time to get on. */
  const fresh = () => poll(async () => {
    const l = await ladder('roll1');
    return l.state === 'out' && l.msToNext > 3500;
  }, 20000);

  // Nobody on it: watch a whole cycle against the game's clock.
  await teleport(2000, G, 200);
  await is('out', 20000);
  await is('warn', 20000);
  const warnAt = await clock();
  await pass(900);
  const warning = await ladder('roll1');
  await shot('warning');
  const sounds = await hook(() => window.__coinChase.audio.state().effects);
  await is('away', 6000);
  const warned = (await clock()) - warnAt;
  await pass(700);
  await shot('rolled-up');
  check('it warns for at least 1.2 s before it rolls up, wobbling, with a sound', warned >= 1200 && warning.wobbling && sounds.ladderWarn >= 1, `${(warned / 1000).toFixed(2)} s`);
  await teleport(2100, G, 100);
  await press('up');
  await wait(200);
  const none = await state();
  await releaseAll();
  check('a rolled-up ladder cannot be taken', !none.onLadder && none.y === G);
  check('and it comes back', await is('out', 6000));

  await fresh();
  await teleport(2100, G, 150);
  await climbTo(G - 80);
  await is('waiting', 12000);
  await pass(2500);
  const held = await ladder('roll1');
  const on = await state();
  await shot('waiting');
  check('with the hero on it, it waits and shows that it waits', held.state === 'waiting' && held.sign && !held.away && on.ladder === 'roll1' && on.y < G - 70, `state ${held.state}, sign ${held.sign}`);

  await climbTo(G - 200);
  await until((s) => !s.onLadder, 2000);
  await wait(200);
  const top = await ladder('roll1');
  check('standing on its top still counts as on it', (await state()).onLadderTop && top.state === 'waiting', top.state);
  await press('right');
  await until((s) => s.x > 2150, 2000);
  await release('right');
  await wait(100);
  const after = await ladder('roll1');
  check('once the hero is on the rest ledge it warns again before going', after.state === 'warn' && after.msToNext > 1200, `${after.state}, ${after.msToNext.toFixed(0)} ms left`);
  await is('away', 6000);
  const rest = await state();
  check('the hero stays safe on the rest ledge', rest.onGround && rest.y === G - 200 && rest.lives === 8, `y ${rest.y}`);

  await hook(() => window.__coinChase.setLadderWhenOccupied('drop'));
  await fresh();
  await teleport(2100, G, 150);
  await climbTo(G - 80);
  const fell = await until((s) => !s.onLadder && s.onGround && s.y === G, 14000);
  const gone = await ladder('roll1');
  check("set to 'drop', it rolls up with the hero on it and they drop", fell && gone.away && (await state()).lives === 8, `ladder ${gone.state}`);
  await hook(() => window.__coinChase.setLadderWhenOccupied(null));
}

async function tall(browser) {
  const { context, page } = await open(browser, 'tall', DESKTOP, '?level=test:ladder&portalSpot=1');
  const t = await helpers(page, context, false);
  const { state, teleport, until, wait, press, release, releaseAll, calm, shot, camera, messages, hook, poll } = t;
  await calm();

  await teleport(3380, G, 700);
  const low = await camera();
  await press('up');
  const first = await until((s) => !s.onLadder && s.y === at(1), 4000);
  await release('up');
  check('the tower is climbed ladder by ladder', first && (await state()).onGround);
  await teleport(3660, at(9), 900);
  const high = await camera();
  check('the view follows up a level 2,000 px tall', low.y - high.y > 1200 && Math.abs(at(9) - high.y - VIEW_H * 0.62) < 12, `view top ${low.y.toFixed(0)} to ${high.y.toFixed(0)}`);
  await press('up');
  const roof = await until((s) => !s.onLadder && s.y === at(10), 4000);
  await release('up');
  await wait(900);
  check('to the roof, 1,500 px up', roof);
  await shot('tall');

  await teleport(3700, at(9), 700);
  const before = await state();
  await press('right');
  const caught = await until((s) => s.climb.rescuing, 5000);
  await release('right');
  const from = (await state()).climb.caughtAt;
  const toast = (await messages()).toast;
  await until((s) => !s.climb.rescuing && s.onGround, 4000);
  const saved = await state();
  check('a long fall in the tall part is caught', caught && from.y > at(9) + 255 && from.y < at(9) + 340, from ? `caught ${(from.y - at(9)).toFixed(0)} px down` : 'not caught');
  check('and costs nothing', saved.y === at(9) && saved.lives === before.lives && saved.score >= before.score && toast === 'Saved! Floating back up.', `y ${saved.y}, lives ${saved.lives}`);

  await teleport(3360, at(9), 400);
  await press('left');
  await wait(700);
  await release('left');
  const rail = await state();
  check('a rail stops a walk off the side of the tower', rail.y === at(9) && rail.x > 3310, `x ${rail.x.toFixed(0)}`);

  // A life lost high up: back to the safe ledge, with the view there at once.
  await teleport(3600, at(8), 700);
  // Out in the open air, where no safer place can be noted, and hurt there.
  await teleport(3850, at(2), 0);
  await hook(() => window.__coinChase.hurt());
  await until((s) => s.lives < 8, 2000);
  await poll(async () => (await state()).y === at(8), 3000);
  await wait(50);
  const back = await state();
  const view = await camera();
  check('after a life lost the view is at the safe ledge at once', back.lives === 7 && back.y === at(8) && back.y - view.y > 40 && back.y - view.y < VIEW_H, `feet ${(back.y - view.y).toFixed(0)} px down, y ${back.y}, lives ${back.lives}`);

  await calm();
  await teleport(1070, 2240, 200);
  check('falling out of the bottom still costs a life', await until((s) => s.lives === 7, 3000));
  await until((s) => s.onGround && s.y <= G + 1, 4000);

  await calm();
  await teleport(3520, at(5), 1200);
  const portal = await hook(() => window.__coinChase.portal());
  await shot('portal');
  check('a portal spot high in the tower works', portal.present && portal.y === at(5) && (await state()).onGround, `${portal.x}, ${portal.y}`);
  await context.close();

  // The fly-over goes up to the top and comes home.
  const fly = await open(browser, 'peek', DESKTOP, '?level=test:ladder&peek=1');
  const seen = await fly.page.evaluate(
    () =>
      new Promise((done) => {
        const views = [];
        const tick = () => {
          const p = window.__coinChase.peek();
          if (!p) return done({ top: Math.min(...views), last: window.__coinChase.falling().camera.y, n: views.length });
          views.push(p.camera.y);
          requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  check('the fly-over visits the top of the tower and comes back', seen.n > 30 && seen.top < 200 && seen.last > 1400, `view top ${seen.top.toFixed(0)}, home ${seen.last.toFixed(0)}`);
  await fly.context.close();
}

async function gloves(browser) {
  const { context, page } = await open(browser, 'gloves', DESKTOP, '?level=test:ladder');
  const t = await helpers(page, context, false);
  const { state, teleport, until, wait, press, releaseAll, calm, shot, messages, hook, climbRate } = t;
  await calm();
  const speeds = [];
  const measure = async () => {
    await teleport(3660, at(1), 400);
    await press('up');
    await until((s) => s.onLadder && s.y < at(1) - 8, 1500);
    speeds.push(Math.abs(Math.round((await state()).vy)));
    const rate = await climbRate();
    await releaseAll();
    return rate;
  };
  const slow = await measure();

  await teleport(150, G);
  await press('right');
  await until((s) => s.x > 330, 4000);
  await releaseAll();
  await wait(700);
  const words = await messages();
  const powers = await hook(() => window.__coinChase.powerUps());
  await shot('quick-gloves');
  check('the secret gives the quick gloves, with a badge and a banner', powers.active.includes('quickClimb') && powers.badges.some((b) => b.id === 'quickClimb') && /quick gloves/i.test(words.power), words.power);
  const fast = await measure();
  check('with them climbing is about 40% faster', Math.abs(slow - 150) < 8 && Math.abs(fast / slow - 1.4) < 0.08 && speeds.join() === '150,210', `${slow.toFixed(0)} to ${fast.toFixed(0)} px/s measured, set ${speeds.join(' and ')}`);
  await context.close();
}

async function hints(browser) {
  const { context, page } = await open(browser, 'hints', DESKTOP, '?level=test:ladder');
  const t = await helpers(page, context, false);
  const problems = await page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const l = await import('/src/levels/testLadder.ts');
    return v.validateLevel(l.testLadder);
  });
  check('the fixture passes validate', problems.length === 0, problems.join('; '));
  const says = async (x, words) => {
    await t.teleport(x, G, 100);
    return t.poll(async () => (await t.messages()).hint === words, 9000);
  };
  check('a sliding ladder is introduced', await says(800, 'This ladder slides. Hop on!'));
  check('a rolling ladder is introduced', await says(2040, 'This ladder rolls up. Wait for it.'));
  await context.close();
}

/** Worlds 1 to 5 do not ask for easy ladders: theirs behave as they did. */
async function unchanged(browser) {
  let { context, page } = await open(browser, 'ice', DESKTOP, '?level=race:ice&score=100');
  let t = await helpers(page, context, false);
  await t.hook(() => {
    window.__coinChase.race.setSpeedMultiplier(0.02);
    window.__coinChase.race.skipCountdown();
  });
  await t.wait(400);
  await t.teleport(1350, 1050, 400);
  await t.press('up');
  await t.until((s) => s.onLadder && s.y < 1042, 1500);
  const set = Math.abs((await t.state()).vy);
  const rate = await t.climbRate();
  const top = await t.until((s) => !s.onLadder && s.onGround && s.y === 880, 4000);
  await t.releaseAll();
  // Measured on this rope before the ladder work: 150.0 px/s, standing at the top, one floor (170 px) up.
  // The measured rate can be one physics step out over 400 ms, which is 4%.
  check('race:ice: a rope is climbed as fast as before', set === 150 && Math.abs(rate - 150) < 8 && top, `${rate.toFixed(1)} px/s measured, set ${set}`);
  await context.close();

  ({ context, page } = await open(browser, 'normal', DESKTOP, '?level=world:normal'));
  t = await helpers(page, context, false);
  await t.teleport(2882 + 28, 270, 400);
  await t.press('down');
  await t.wait(300);
  const far = await t.state();
  await t.releaseAll();
  check('world:normal: Down 28 px from a ladder still does nothing', !far.onLadder && far.y === 270);
  await t.teleport(2882, 420, 300);
  await t.climbTo(340);
  await t.press('right');
  await t.pass(80);
  const off = await t.state();
  await t.releaseAll();
  check('world:normal: sideways still lets go at once', !off.onLadder && off.climbScale === 1);
  await context.close();
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', PHONE, '?level=test:ladder');
  const t = await helpers(page, context, true);
  await t.calm();
  await page.touchscreen.tap(422, 195); // any touch brings up the buttons
  await t.wait(500);
  await easy(t, 'phone');
  await sliding(t, 'phone');

  await t.teleport(890, G, 200);
  await t.resting('slide1', { x: 890 }, 1000);
  await t.press('up');
  await t.until((s) => s.ladder === 'slide1', 1500);
  await t.pass(300);
  await t.release('up');
  await t.wait(300);
  await t.shot('phone-sliding');
  const data = await t.info();
  const box = await page.locator('canvas').boundingBox();
  const k = box.width / data.view.width;
  const sizes = data.buttons.filter((b) => b.visible).map((b) => b.size * k);
  check('phone: touch buttons are at least 48 CSS px', sizes.length >= 4 && Math.min(...sizes) >= 48, Math.min(...sizes).toFixed(1));
  await t.releaseAll();
  await t.teleport(3660, at(6), 900);
  await t.shot('phone-tall');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    const desk = await open(browser, 'desk', DESKTOP, '?level=test:ladder');
    const t = await helpers(desk.page, desk.context, false);
    await easy(t, 'desktop');
    await sliding(t, 'desktop');
    await rolling(t);
    await desk.context.close();
    await tall(browser);
    await gloves(browser);
    await hints(browser);
    await unchanged(browser);
    await phone(browser);
  } catch (e) {
    check('the playtest ran to the end', false, e.stack);
  }
  await browser.close();
  check('no errors in the browser console', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
