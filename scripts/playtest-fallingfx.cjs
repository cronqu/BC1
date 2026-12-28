/* Browser playtest of gliding and the scrolling drops of the Falling world.
   Usage: node scripts/playtest-fallingfx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
// The fixture's ledges, from the start downwards (src/levels/testFalling.ts).
const [A, B, C, D] = [420, 1180, 2380, 3340];
const VIEW_H = 540;
const HERO_H = 44;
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
  const falling = () => page.evaluate(() => window.__coinChase.falling());
  const elements = () => page.evaluate(() => window.__coinChase.elements());
  const session = () => page.evaluate(() => window.__coinChase.session().state);
  const messages = () => page.evaluate(() => window.__coinChase.messages());
  const effects = () => page.evaluate(() => window.__coinChase.audio.state().effects);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `falling-${name}.png`) });
  const calm = () =>
    page.evaluate(() => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(8);
    });
  const teleport = (x, y, settle = 300) => d.teleport(x, y, settle);
  /** Records the hero and the view on every frame until `stop` is called. */
  const watch = () =>
    page.evaluate(() => {
      const samples = [];
      window.__watch = samples;
      const tick = () => {
        if (window.__watch !== samples) return;
        const s = window.__coinChase.getState();
        const f = window.__coinChase.falling();
        samples.push({ x: s.x, y: s.y, vy: s.vy, cam: f.camera.y, drop: f.drop, lives: s.lives, gliding: s.gliding });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  const stop = () =>
    page.evaluate(() => {
      const samples = window.__watch;
      window.__watch = null;
      return samples;
    });
  /** Game seconds, from the level's own clock, so a slow machine does not change a speed. */
  const scrollRate = async (seconds = 1.2) => {
    const read = () =>
      page.evaluate(() => ({ t: window.__coinChase.desert().clockMs / 1000, y: window.__coinChase.falling().scrollY }));
    const a = await read();
    let b = a;
    while (b.t - a.t < seconds) {
      await d.wait(50);
      b = await read();
    }
    return (b.y - a.y) / (b.t - a.t);
  };
  /** Waits for something that has to be asked of the game (the driver's `until` only reads the hero). */
  const poll = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await d.wait(16);
    }
    return false;
  };
  return { ...d, poll, falling, elements, session, messages, effects, shot, calm, teleport, watch, stop, scrollRate };
}

/** True when the hero was inside the view on every recorded frame. */
function inView(samples) {
  let low = 0;
  let high = VIEW_H;
  for (const s of samples) {
    low = Math.max(low, s.y - s.cam);
    high = Math.min(high, s.y - HERO_H - s.cam);
  }
  return { ok: low <= VIEW_H && high >= -1, detail: `feet at most ${low.toFixed(0)} of ${VIEW_H} px down, head at least ${high.toFixed(0)} px, ${samples.length} frames` };
}

async function gliding(browser) {
  const { context, page } = await open(browser, 'glide', DESKTOP, '?level=test:falling');
  const t = await helpers(page, context, false);
  const { state, teleport, until, wait, press, release, releaseAll, calm, shot } = t;
  await calm();

  // A jump from the ground, then the same jump with the button held past its top.
  await teleport(300, A);
  await t.watch();
  await press('jump');
  await until((s) => !s.onGround, 1500);
  await until((s) => s.onGround, 4000);
  await release('jump');
  const held = await t.stop();
  const rose = A - Math.min(...held.map((s) => s.y));
  const afterTop = held.filter((s) => s.gliding);
  check('jump still jumps as high as before', rose > 105 && rose < 125, `${rose.toFixed(0)} px`);
  check('holding it past the top opens the glide', afterTop.length > 5 && afterTop.every((s) => s.vy > 0 && s.vy <= 110.5), `${afterTop.length} frames gliding`);
  check('not gliding on the way up', held.every((s) => !(s.gliding && s.vy < 0)));

  // Falling in open air above the second ledge.
  await teleport(1400, 300, 0);
  await until((s) => s.vy > 420, 2000);
  const free = await state();
  await press('jump');
  await wait(60);
  const opened = await state();
  const view = await t.falling();
  check('pressing jump while falling glides at once', free.vy > 420 && opened.gliding && opened.vy <= 110.5, `${free.vy.toFixed(0)} to ${opened.vy.toFixed(0)} px/s`);
  check('the glider shows above the hero, with a sound', view.glider && (await t.effects()).glide >= 1);
  await press('right');
  await wait(300);
  const steer = await state();
  await shot('gliding');
  await release('right');
  check('steering works as usual while gliding', steer.gliding && steer.vx > 200, `vx ${steer.vx.toFixed(0)}`);
  check('falling speed stays capped', steer.vy <= 110.5, `${steer.vy.toFixed(0)} px/s`);
  await release('jump');
  await wait(250);
  const dropped = await state();
  check('letting go ends the glide', !dropped.gliding && dropped.vy > 300 && !(await t.falling()).glider, `${dropped.vy.toFixed(0)} px/s`);
  await releaseAll();

  // Walking off the cliff, a jump pressed just after leaving it still counts.
  await teleport(585, A);
  await press('right');
  await until((s) => !s.onGround, 2000);
  await page.keyboard.down('Space');
  const jumped = await until((s) => s.vy < -300, 400);
  await page.keyboard.up('Space');
  await releaseAll();
  check('a jump just after leaving a ledge still works', jumped);
  await context.close();
}

async function drops(browser) {
  const { context, page } = await open(browser, 'drops', DESKTOP, '?level=test:falling');
  const t = await helpers(page, context, false);
  const { state, teleport, until, wait, press, release, releaseAll, calm, shot, falling } = t;
  await calm();

  // Walk off the first cliff without gliding: the fastest a hero can fall.
  await teleport(560, A, 500);
  const before = await falling();
  await t.watch();
  await press('right');
  await until((s) => s.x > 700, 3000);
  await release('right');
  const inDrop = await falling();
  const hint = await t.messages();
  await until((s) => s.onGround && s.y === B, 5000);
  await wait(900);
  const fell = await t.stop();
  const landed = await falling();
  check('the glide hint is worded for keys', /hold jump \(space\) to glide/i.test(hint.hint), hint.hint);
  check('walking off the ledge starts the drop', before.drop === null && inDrop.drop === 'first');
  const moved = landed.camera.y - before.camera.y;
  check('the view scrolls down the drop', moved > 600, `${moved.toFixed(0)} px`);
  const jumpsUp = fell.filter((s, i) => i && s.cam < fell[i - 1].cam - 0.5).length;
  check('the view never goes back up on the way', jumpsUp === 0, `${jumpsUp} frames`);
  const free = inView(fell);
  check('the hero never leaves the view in free fall', free.ok && Math.max(...fell.map((s) => s.vy)) > 700, free.detail);
  const a = (await falling()).camera.y;
  await wait(500);
  const b = (await falling()).camera.y;
  check('the scrolling stops at the landing ledge', landed.drop === null && Math.abs(b - a) < 1 && Math.abs(b - (B - VIEW_H * 0.62)) < 10, `view top ${b.toFixed(0)}`);
  await shot('landing');
  await calm();
  await page.keyboard.press('Space', { delay: 400 });
  await wait(300);
  check('a jump on the landing ledge does not start the drop again', (await falling()).drop === null);

  // Standing on a platform in the long drop: the view scrolls on by itself.
  await calm();
  await teleport(1920, 1400, 800); // long enough for the view to reach its place
  const start = await falling();
  const rate = await t.scrollRate(1.2);
  check('the view scrolls at the steady speed', start.drop === 'long' && Math.abs(rate - 70) < 4, `${rate.toFixed(1)} px/s`);
  const saved = (await t.session()).progress.safeGround;
  check('a spot inside a drop is not saved', !saved || !(saved.x >= 1800 && saved.y > B && saved.y < C), JSON.stringify(saved));
  await t.poll(async () => (await falling()).cloud > 0.85);
  await shot('mid-drop-edge');
  const near = await falling();
  const s0 = await state();
  check('the cloud edge brightens and warns as it gets near', near.cloud > 0.85 && (await t.effects()).edgeWarn >= 1 && s0.y === 1400, `cloud ${near.cloud.toFixed(2)}`);
  await t.watch();
  const pushed = await until((s) => s.y > 1400 + 40, 6000);
  await wait(400);
  const push = inView(await t.stop());
  const s1 = await state();
  check('the top edge pushes the hero down through the platform', pushed && (await t.effects()).edgePush >= 1, `y ${s1.y.toFixed(0)}`);
  check('it costs no life', s1.lives === 8 && s1.score <= 3, `lives ${s1.lives}`);
  check('the hero stays in view through the push', push.ok, push.detail);

  // The same with the other setting: it costs a life, and the drop starts again.
  await page.evaluate(() => window.__coinChase.setTopEdgeCostsLife(true));
  await calm();
  await teleport(1920, 1400, 200);
  const lost = await until((s) => s.lives < 8, 8000);
  await wait(1200);
  const back = await state();
  const after = await falling();
  await page.evaluate(() => window.__coinChase.setTopEdgeCostsLife(false));
  check('with the setting on, the top edge costs one life', lost && back.lives === 7, `lives ${back.lives}`);
  check('with the safe spot above the view, the hero returns to the top ledge', back.x === 1700 && back.y === B && back.onGround && after.drop === null, `x ${back.x.toFixed(0)}, y ${back.y.toFixed(0)}`);
  check('the view is there at once', back.y - after.camera.y > HERO_H && back.y - after.camera.y < VIEW_H, `feet ${(back.y - after.camera.y).toFixed(0)} px down`);

  // A crumbling piece in a drop.
  await calm();
  await teleport(2160, 1540, 100);
  const piece = async (id) => (await t.elements()).crumbling.find((p) => p.id === id).state;
  const cracking = (await piece('crust1')) === 'cracking';
  const broke = await t.poll(async () => (await piece('crust1')) === 'broken', 3000);
  await wait(300);
  const under = await state();
  check('a crumbling piece cracks and breaks inside a drop', cracking && broke && under.y > 1545 && (await falling()).drop === 'long', `y ${under.y.toFixed(0)}`);
  await releaseAll();
  await context.close();
}

async function losingLives(browser) {
  const { context, page } = await open(browser, 'lives', DESKTOP, '?level=test:falling');
  const t = await helpers(page, context, false);
  const { state, teleport, until, wait, press, releaseAll, calm, falling } = t;
  const piece = async (id) => (await t.elements()).crumbling.find((p) => p.id === id)?.state;
  /**
   * Holds towards the helper until it bumps, which costs coins only. Then the hero is hurt where they are, as
   * a hazard would, to check how a lost life works inside a drop.
   */
  const meetHelper = async () => {
    const before = (await state()).bumps;
    const end = Date.now() + 9000;
    while (Date.now() < end) {
      const s = await state();
      if (s.bumps > before) break;
      const h = (await t.elements()).helpers[0];
      if (s.onGround && s.y === 2760) await t.steer(Math.abs(h.x - s.x) < 8 ? 0 : Math.sign(h.x - s.x));
      await wait(16);
    }
    await releaseAll();
    const bumped = await state();
    if (bumped.bumps === before || bumped.lives !== 8) return false;
    await page.evaluate(() => window.__coinChase.hurt());
    return (await state()).lives === 7;
  };

  // From a still platform inside the drop: it is still in view, so the drop carries on.
  await calm();
  await teleport(840, 2690, 250);
  const was = await falling();
  await press('left');
  await until((s) => s.y === 2760 || s.lives < 8, 3000);
  const hit = await meetHelper();
  const atHit = await falling();
  await wait(700);
  const back = await state();
  const now = await falling();
  check('a helper in a drop costs no life, and a hazard there takes one', hit);
  check('the hero returns to safe ground in view', back.x > 790 && back.x < 890 && back.y === 2690 && back.onGround, `x ${back.x.toFixed(0)}, y ${back.y.toFixed(0)}`);
  check('the drop carries on from where it was', was.drop === 'guarded' && now.drop === 'guarded' && now.scrollY >= atHit.scrollY - 0.5, `${atHit.scrollY.toFixed(0)} then ${now.scrollY.toFixed(0)}`);
  check('never above the view or in mid-air', back.y - HERO_H >= now.camera.y && back.y - now.camera.y <= VIEW_H, `feet ${(back.y - now.camera.y).toFixed(0)} px down`);

  // Straight from the ledge at the top, past a crumbling piece: the drop starts again.
  await calm();
  await teleport(930, C, 600);
  await t.watch();
  await press('left');
  await until((s) => s.y === 2760 || s.lives < 8, 4000);
  const hurt = await meetHelper();
  const broken = await piece('crust4');
  const hitView = await falling();
  await until((s) => s.y === C && s.onGround, 3000);
  const home = await state();
  const reset = await falling();
  const whole = await piece('crust4');
  const trail = await t.stop();
  check('with no safe spot in view, the hero returns to the top of the drop', hurt && home.x === 1000 && home.y === C && reset.drop === null, `x ${home.x.toFixed(0)}, y ${home.y.toFixed(0)}`);
  check('the scrolling is reset', reset.camera.y < hitView.camera.y - 100 && home.y - reset.camera.y > HERO_H, `view top ${hitView.camera.y.toFixed(0)} back to ${reset.camera.y.toFixed(0)}`);
  check('crumbled pieces are back', broken !== 'whole' && whole === 'whole', `${broken} then ${whole}`);
  const seen = inView(trail);
  check('the hero stays in view all the way', seen.ok, seen.detail);

  // Falling out of the bottom of the level still costs a life.
  await calm();
  await teleport(2390, C + 100, 0);
  check('falling out of the bottom of the level costs a life', await until((s) => s.lives === 7, 6000));
  await context.close();
}

/** Plays the whole fixture from the start to the last ledge with the keyboard. */
async function descend(t) {
  const { state, until, wait, press, release, releaseAll, steer } = t;
  const walkTo = async (x, ms = 15000) => {
    const dir = Math.sign(x - (await state()).x);
    await steer(dir);
    const ok = await until((s) => (s.x - x) * dir >= 0, ms);
    return ok;
  };
  /** Glides until a ledge at `floor`, stepping off any platform on the way towards the middle of the shaft. */
  const glideTo = async (floor, middle) => {
    await press('jump');
    let dir = 0;
    let grounded = false;
    const end = Date.now() + 40000;
    while (Date.now() < end) {
      const s = await state();
      if (s.onGround && s.y === floor) break;
      if (s.onGround) {
        if (!grounded) dir = s.x < middle ? 1 : -1;
        await steer(dir);
      } else await steer(0);
      grounded = s.onGround;
      await wait(30);
    }
    await releaseAll();
    await wait(400);
    return (await state()).y === floor;
  };

  await walkTo(700); // off the cliff
  const first = await glideTo(B, 860);
  await walkTo(1830); // along the second ledge and into the long drop
  await release('right');
  const second = await glideTo(C, 2070);
  await walkTo(860); // back along the third ledge and into the guarded drop
  await release('left');
  await press('jump');
  await until((s) => s.onGround && s.y > 2400, 8000); // the still platform
  await release('jump');
  await wait(150);
  // A jump and a glide carry the hero right over the helper.
  await press('left');
  await press('jump');
  await until((s) => s.x < 420, 5000);
  await releaseAll();
  const third = await glideTo(D, 630);
  return { first, second, third, end: await state() };
}

async function wholeLevel(browser) {
  for (const reduced of [false, true]) {
    const label = reduced ? 'with reduced motion' : 'at the usual speed';
    const { context, page } = await open(browser, label, DESKTOP, '?level=test:falling');
    const t = await helpers(page, context, false);
    await t.calm();
    await page.evaluate((on) => window.__coinChase.forceReducedMotion(on), reduced);
    if (reduced) {
      await t.teleport(1920, 1400, 800);
      const rate = await t.scrollRate(1.2);
      check('reduced motion scrolls more slowly', Math.abs(rate - 45.5) < 3, `${rate.toFixed(1)} px/s`);
      await t.teleport(90, A, 400);
      await t.calm();
    }
    await t.watch();
    const run = await descend(t);
    const trail = await t.stop();
    check(`the whole level can be played down ${label}`, run.first && run.second && run.third && run.end.lives === 8, `ledges ${run.first} ${run.second} ${run.third}, lives ${run.end.lives}, x ${run.end.x.toFixed(0)}, y ${run.end.y.toFixed(0)}`);
    const seen = inView(trail);
    check(`and the hero stays in view ${label}`, seen.ok, seen.detail);
    await context.close();
  }
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', PHONE, '?level=test:falling');
  const t = await helpers(page, context, true);
  const { state, teleport, until, wait, press, release, releaseAll, calm, shot } = t;
  await calm();
  await page.touchscreen.tap(422, 195); // any touch brings up the buttons
  await wait(500);
  await teleport(560, A, 500);
  await press('right');
  await until((s) => s.x > 700, 3000);
  await release('right');
  await press('jump');
  await wait(700);
  const up = await state();
  const hint = await t.messages();
  await shot('phone-gliding');
  check('[phone] holding the jump button glides', up.gliding && up.vy <= 110.5, `${up.vy.toFixed(0)} px/s`);
  check('[phone] the hint is worded for touch', /hold the jump button to glide/i.test(hint.hint), hint.hint);
  await release('jump');
  await wait(150);
  const off = await state();
  check('[phone] lifting the finger ends the glide', !off.gliding && off.vy > 250, `${off.vy.toFixed(0)} px/s`);
  await until((s) => s.onGround, 4000);
  await releaseAll();
  await teleport(1920, 1400, 250);
  await t.poll(async () => (await t.falling()).cloud > 0.85);
  await shot('phone-drop-edge');
  await context.close();
}

async function others(browser) {
  // A level with no glide: holding jump falls as it always has.
  const { context, page } = await open(browser, 'others', DESKTOP, '?level=test:world');
  const t = await helpers(page, context, false);
  const { state, teleport, until, press, release, calm } = t;
  await calm();
  await teleport(200, 100, 0);
  await press('jump');
  let most = 0;
  let glided = false;
  await until((s) => {
    most = Math.max(most, s.vy);
    glided ||= s.gliding;
    return s.onGround;
  }, 4000);
  await release('jump');
  check('in other worlds, jump held while falling does not glide', !glided && most > 500 && !(await state()).gliding, `${most.toFixed(0)} px/s`);
  await context.close();

  // The fly-over of a tall level.
  const flight = await open(browser, 'peek', DESKTOP, '?level=test:falling&peek=1');
  const f = await helpers(flight.page, flight.context, false);
  const peek = () => flight.page.evaluate(() => window.__coinChase.peek());
  let low = 0;
  await f.poll(async () => {
    low = (await peek())?.camera.y ?? low;
    return low > 2900;
  });
  await f.shot('flyover');
  const done = await f.until((s) => !s.peeking, 15000);
  await f.wait(300);
  const s = await f.state();
  const cam = (await f.falling()).camera.y;
  check('the fly-over visits the bottom of the level and comes home', done && low > 2900 && s.y === A && cam < 300, `seen y ${low.toFixed(0)}, home ${cam.toFixed(0)}`);
  await flight.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const [label, run] of Object.entries({ gliding, drops, losingLives, wholeLevel, phone, others })) {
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
