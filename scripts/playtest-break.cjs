/* Browser playtest of the get-ready break and Maya's tennis ball, and of where they meet the settings, the treat
   shop and the cheese's flight. Usage: node scripts/playtest-break.cjs [base URL]
   PART=desktop or PART=phone runs one size; ONLY=break, ONLY=meets or ONLY=still one part. Pictures (at twice the size) go
   to PLAYTEST_SHOTS, or playtest-shots/. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = process.env.PLAYTEST_SHOTS || path.join(__dirname, '..', 'playtest-shots');
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
/** The break's times in the shortened runs, as a share of the real ones. */
const SHARE = '0.12';
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** The break screen as the menu hooks describe it, or null on any other screen. */
const breakInfo = (page) =>
  page.evaluate(() => {
    const m = window.__coinChaseMenus?.();
    return m && m.scene === 'Break' ? m : null;
  });

async function until(test, ms = 8000, step = 60) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await test()) return true;
    await new Promise((r) => setTimeout(r, step));
  }
  return false;
}

/** Tap (touch) or focus and press Enter (keys). */
async function press(page, touch, id) {
  const button = (await breakInfo(page)).buttons.find((b) => b.id === id);
  if (!button) throw new Error(`no button "${id}" on the break`);
  if (touch) return page.touchscreen.tap(button.x, button.y);
  for (let i = 0; i < 6 && (await breakInfo(page)).focus !== id; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
}

/**
 * A finger, the mouse button or a key held on a button until `test` passes or `ms` is up, then `more` ms longer.
 * `focus` says which button the keys are on, for a held key.
 */
async function hold(page, how, button, focus, ms, test = async () => false, more = 0) {
  let cdp = null;
  if (how === 'touch') {
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: button.x, y: button.y, id: 9 }] });
  } else if (how === 'mouse') {
    await page.mouse.move(button.x, button.y);
    await page.mouse.down();
  } else {
    for (let i = 0; i < 16 && (await focus()) !== button.id; i++) await page.keyboard.press('Tab');
    await page.keyboard.down('Enter');
  }
  await until(test, ms);
  if (more) await page.waitForTimeout(more);
  if (how === 'touch') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else if (how === 'mouse') await page.mouse.up();
  else await page.keyboard.up('Enter');
}

/** The grown-up's "Yes", held. */
async function holdYes(page, how, ms, test) {
  const button = (await breakInfo(page)).buttons.find((b) => b.id === 'grownup-yes');
  await hold(page, how, button, async () => (await breakInfo(page)).focus, ms, test);
}

const phaseIs = (page, phase, ms) => until(async () => (await breakInfo(page))?.phase === phase, ms);
/** Longer than CONFIG.breaks.guardMs, on a machine whose frames may be slow. */
const settle = (page) => page.waitForTimeout(900);

/**
 * Goes through the real break, from its first screen to "To the race!". Exported for playtest-full, which
 * shortens the break's times. Returns what was seen, or null if the break never came.
 */
async function passBreak(page, touch, choice, ms = 90_000) {
  if (!(await phaseIs(page, 'choose', 8000))) return null;
  await settle(page);
  await press(page, touch, choice);
  if (!(await phaseIs(page, 'session', 4000))) return null;
  const moves = (await breakInfo(page)).moves;
  if (!(await phaseIs(page, 'done', ms))) return null;
  await settle(page);
  await press(page, touch, choice === 'move' ? 'break-done' : 'break-back');
  if (!(await phaseIs(page, 'grownup', 4000))) return null;
  await settle(page);
  await holdYes(page, touch ? 'touch' : 'keys', 9000, async () => (await breakInfo(page))?.phase === 'ball');
  if (!(await phaseIs(page, 'ball', 1000))) return null;
  await settle(page);
  await press(page, touch, 'break-race');
  return { moves };
}

/** Everything a player might try to get past the break: keys, then taps and clicks all over the screen. */
async function hammer(page, touch) {
  for (const key of ['Escape', 'KeyP', 'Enter', 'Space', 'KeyE', 'ArrowRight', 'ArrowDown', 'Tab', 'Backspace', 'Escape']) {
    await page.keyboard.press(key);
  }
  const { width, height } = page.viewportSize();
  for (const [fx, fy] of [[0.02, 0.04], [0.98, 0.04], [0.5, 0.5], [0.78, 0.72], [0.02, 0.96], [0.98, 0.96], [0.5, 0.96]]) {
    if (touch) await page.touchscreen.tap(width * fx, height * fy);
    else await page.mouse.click(width * fx, height * fy);
  }
  await page.waitForTimeout(150);
}

/** How long the session's clock moves in `ms` of waiting. */
async function moved(page, ms) {
  const before = (await breakInfo(page)).countedMs;
  await page.waitForTimeout(ms);
  return (await breakInfo(page)).countedMs - before;
}

/** The clock stops for a touch or a key, starts again after the quiet, and can never be hurried. */
async function handsOffChecks(t, name, where) {
  const { page, touch } = t;
  const running = await moved(page, 1000);
  check(name(`${where}: left alone, the clock runs`), running > 600 && running < 1500, `${running.toFixed(0)} ms in 1000`);
  const { width, height } = page.viewportSize();
  const blank = [width * 0.03, height * 0.5];
  if (touch) await page.touchscreen.tap(...blank);
  else await page.keyboard.press('KeyA');
  await page.waitForTimeout(80);
  const tapped = await moved(page, 900);
  const info = await breakInfo(page);
  check(
    name(`${where}: ${touch ? 'a tap' : 'a key press'} stops it, with a kind line`),
    tapped < 1 && info.busy && info.words.includes('Hands off! Let your hands rest.'),
    `${tapped.toFixed(0)} ms in 900`,
  );
  await shot(t, `break-handsoff-${where}-${touch ? 'phone' : 'desktop'}`);
  await page.waitForTimeout(1000);
  const again = await moved(page, 800);
  check(name(`${where}: it runs again after the quiet`), again > 400 && !(await breakInfo(page)).busy, `${again.toFixed(0)} ms in 800`);

  const cdp = touch ? await page.context().newCDPSession(page) : null;
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: blank[0], y: blank[1], id: 7 }] });
  else await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(100);
  const held = await moved(page, 2600);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.keyboard.up('ShiftLeft');
  const released = await moved(page, 900);
  check(name(`${where}: nothing counts while ${touch ? 'a finger' : 'a key'} is held, nor just after`), held < 1 && released < 1, `${held.toFixed(0)}, then ${released.toFixed(0)}`);
  await page.waitForTimeout(900);
  if (!touch) {
    await page.mouse.move(40, 300);
    await page.waitForTimeout(1800);
    await page.mouse.move(46, 304);
    await page.waitForTimeout(80);
    const stirred = (await breakInfo(page)).busy;
    await page.mouse.move(130, 360);
    await page.waitForTimeout(80);
    check(name(`${where}: the mouse may stir, but moving it stops the clock`), !stirred && (await breakInfo(page)).busy);
    await page.waitForTimeout(1700);
  }

  // Any pattern of presses, long and short: the clock never gets more than the time that went by.
  const start = Date.now();
  const before = (await breakInfo(page)).countedMs;
  for (const [hold, gap] of [[0, 30], [0, 30], [200, 100], [0, 1700], [0, 0], [0, 0], [500, 20], [0, 400], [0, 30]]) {
    if (touch) await page.touchscreen.tap(...blank);
    else {
      await page.keyboard.down('KeyZ');
      await page.waitForTimeout(hold);
      await page.keyboard.up('KeyZ');
    }
    await page.waitForTimeout(gap);
  }
  const counted = (await breakInfo(page)).countedMs - before;
  const went = Date.now() - start;
  check(name(`${where}: no pattern of presses hurries the clock`), counted >= 0 && counted < went - 1500, `${counted.toFixed(0)} ms counted in ${went}`);
}

const shot = (t, name) => t.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

async function open(browser, size, init = null) {
  const context = await browser.newContext({ deviceScaleFactor: 2, ...SIZES[size] });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  const touch = size === 'phone';
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const saved = () => hook(() => window.__coinChase.session().state);
  const inLevel = (id, ms = 20_000) =>
    until(async () => hook((i) => {
      const s = window.__coinChase?.getState();
      return !!s && !window.__coinChaseMenus && !s.peeking && s.levelId === i;
    }, id).catch(() => false), ms);
  const storyId = () => hook(() => window.__coinChaseMenus?.().storyId ?? null);
  const share = (value) => hook((v) => (v ? window.sessionStorage.setItem('coin-chase-dev-break', v) : window.sessionStorage.removeItem('coin-chase-dev-break')), value);
  await page.goto(`${BASE}/?level=practice`);
  await page.waitForFunction(() => window.__coinChase?.getState());
  const d = await driver(page, context, touch);
  return { context, page, touch, hook, state, saved, inLevel, storyId, share, d };
}

/** The world is completed: the score reaches the target and the thief calls the race. */
async function complete(t, world) {
  await t.page.waitForTimeout(900);
  await t.hook(() => {
    window.__coinChase.setLives(8);
    window.__coinChase.setScore(100);
  });
  return until(async () => (await breakInfo(t.page)) !== null || (await t.state().catch(() => null))?.levelId === `race:${world}`, 15_000);
}

/** From "To the race!" through the race (won by standing on the flag) into the next world. */
async function winRace(t, world, next) {
  const { page, hook, storyId, inLevel } = t;
  await until(async () => (await storyId()) === `race:${world}:start`, 8000);
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter'); // skips the story and the fly-over
  if (!(await inLevel(`race:${world}`))) return false;
  await hook(() => window.__coinChase.race.skipCountdown());
  await until(async () => (await hook(() => window.__coinChase.race.state()))?.phase === 'running');
  await hook(() => {
    const { finish: f } = window.__coinChase.levelInfo().race;
    window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
  });
  await until(async () => (await hook(() => window.__coinChase.race.state()))?.phase === 'over');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  // The end story plays itself out, then the next world's start story and fly-over.
  return inLevel(`world:${next}`, 45_000);
}

/** The highest the hero's feet get above where they stood, over one full jump with the button held. */
async function jumpHeight(t, x, y = 420) {
  const { page, d } = t;
  await d.teleport(x, y, 900);
  const from = (await t.state()).y;
  const peak = page.evaluate(
    () =>
      new Promise((resolve) => {
        let top = Infinity;
        let view = null;
        let airborne = false;
        const end = performance.now() + 6000;
        const look = () => {
          const s = window.__coinChase.getState();
          if (s.y < top) {
            top = s.y;
            const layout = window.__coinChase.layout();
            view = layout && layout.player;
          }
          if (!s.onGround) airborne = true;
          if ((airborne && s.onGround) || performance.now() > end) resolve({ top, view });
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await d.press('jump');
  const { top, view } = await peak;
  await d.release('jump');
  await page.waitForTimeout(400);
  return { height: from - top, view };
}

/** Finds Maya where she hides, which starts the ride. */
async function findMaya(t) {
  const spot = await t.hook(() => window.__coinChase.companion()?.spot ?? null);
  await t.d.teleport(spot.x, spot.y, 900);
  return until(async () => (await t.hook(() => window.__coinChase.companion()))?.riding, 3000);
}

async function run(browser, size) {
  const t = await open(browser, size);
  const { page, touch, hook, saved, share, inLevel } = t;
  const name = (what) => `${size}: ${what}`;

  await hook(() => {
    window.__coinChase.newGame('world:ice');
    window.__coinChase.useSlot(0);
  });
  await inLevel('world:ice');
  await share(size === 'desktop' ? null : SHARE); // desktop: the first Move break at its real length
  check(name('completing a world brings the break, not the race'), (await complete(t, 'ice')) && (await breakInfo(page))?.phase === 'choose');
  let s = await saved();
  check(name('the break is owed in the game'), s.progress.breakOwed && s.progress.raceActive && s.ball === null);

  // Presses left over from the level choose nothing.
  await page.keyboard.press('Enter');
  check(name('a press as the screen opens chooses nothing'), (await breakInfo(page))?.phase === 'choose');
  await settle(page);
  let info = await breakInfo(page);
  const k = await hook(() => document.querySelector('canvas').getBoundingClientRect().height / 540);
  check(
    name('four large buttons: Move, Water, Bathroom, Fresh air'),
    info.buttons.map((b) => b.label).join() === 'Move,Water,Bathroom,Fresh air' && info.buttons.every((b) => b.h >= 62 * k && b.w >= 62 * k),
    info.buttons.map((b) => `${b.label} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`).join(', '),
  );
  if (size === 'phone') await shot(t, 'bt-choose-phone');
  else await shot(t, 'break-choose-desktop');
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyP');
  check(name('Escape and P do not leave the choice'), (await breakInfo(page))?.phase === 'choose' && (await hook(() => window.__coinChase.ball())) === null);

  // A reload in the middle of the break, from the title and "Continue".
  await press(page, touch, 'move');
  await phaseIs(page, 'session', 4000);
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Title');
  const menuPress = async (id, scene) => {
    await page.waitForFunction((k) => window.__coinChaseMenus?.().scene === k, scene);
    await page.waitForTimeout(400);
    const button = await hook((i) => window.__coinChaseMenus().buttons.find((b) => b.id === i), id);
    if (touch) return page.touchscreen.tap(button.x, button.y);
    for (let i = 0; i < 12 && (await hook(() => window.__coinChaseMenus().focus)) !== id; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  };
  await menuPress('play', 'Title');
  await menuPress('continue-0', 'Slots');
  check(name('after a reload, Continue returns to the break'), await phaseIs(page, 'choose', 8000));

  // Move, at its real length: four moves led, nothing to press, nothing that gets past.
  await share(null);
  await settle(page);
  const began = Date.now();
  await press(page, touch, 'move');
  await phaseIs(page, 'session', 4000);
  info = await breakInfo(page);
  const first = info.moves;
  check(
    name('the session opens with the safety line'),
    info.kind === 'safety' && info.words.includes('Go slowly.') && info.words.includes('Stop if it hurts or you feel dizzy.') && info.stepMs[0] === 3000,
    `${info.kind}, ${info.stepMs[0]} ms`,
  );
  await shot(t, `break-safety-${size}`);
  const length = info.stepMs.reduce((a, b) => a + b, 0) / 1000;
  check(
    name('Move leads four moves, each for its own time'),
    first.length === 4 && info.stepMs.slice(1).every((ms, i) => ms === (first[i] === 'farLook' ? 20_000 : 13_000)),
    `${first.join(', ')}; ${info.stepMs.join('/')}`,
  );
  await until(async () => (await breakInfo(page))?.kind === 'move', 15_000);
  await page.waitForTimeout(3000);
  await shot(t, `bt-move-${size}`);
  await hammer(page, touch);
  info = await breakInfo(page);
  check(name('keys and taps cannot get past a move'), info?.phase === 'session' && info.buttons.length === 0);
  await page.waitForTimeout(1700);
  await handsOffChecks(t, name, 'move');
  const seen = new Set([first[0]]);
  await until(async () => {
    const now = await breakInfo(page);
    if (now?.moveId) seen.add(now.moveId);
    return now?.phase === 'done';
  }, 90_000, 300);
  const took = (Date.now() - began) / 1000;
  check(name('the four moves play in turn and Done comes only when their time has run'), seen.size === 4 && took >= length, `${took.toFixed(1)} s with the pauses for ${length} s of session, saw ${[...seen].join(', ')}`);
  await settle(page);
  check(name('the one button at the end is Done'), (await breakInfo(page)).buttons.map((b) => b.label).join() === 'Done' && (await saved()).progress.breakOwed);
  await page.keyboard.press('Escape');
  await press(page, touch, 'break-done');

  // The grown-up has the last word.
  check(name('Done leads to the grown-up check'), (await phaseIs(page, 'grownup', 4000)) && (await breakInfo(page)).words.includes('Grown-up: did the player take the break?'));
  await settle(page);
  await shot(t, `break-grownup-${size}`);
  await press(page, touch, 'grownup-yes'); // a tap, or a short press of Enter
  await page.waitForTimeout(2600);
  check(name('a tap on Yes does not confirm'), (await breakInfo(page))?.phase === 'grownup' && (await saved()).ball === null && (await saved()).progress.breakOwed);
  const ways = touch ? ['touch'] : ['keys', 'mouse'];
  for (const how of ways) {
    await holdYes(page, how, 900);
    await page.waitForTimeout(1600);
    check(name(`a short hold (${how}) does not confirm`), (await breakInfo(page))?.phase === 'grownup' && (await breakInfo(page)).heldMs === 0 && (await saved()).progress.breakOwed);
  }
  for (const key of ['Escape', 'KeyP', 'Enter', 'Space', 'KeyE', 'Backspace']) await page.keyboard.press(key);
  for (const fx of [0.02, 0.98]) {
    const { width, height } = page.viewportSize();
    if (touch) await page.touchscreen.tap(width * fx, height * 0.5);
    else await page.mouse.click(width * fx, height * 0.5);
  }
  await page.waitForTimeout(300);
  check(name('nothing else gets past the grown-up check'), (await breakInfo(page))?.phase === 'grownup' && (await saved()).progress.breakOwed && (await saved()).ball === null);
  await press(page, touch, 'grownup-notyet');
  check(name('"Not yet" returns to the four choices'), (await phaseIs(page, 'choose', 4000)) && (await breakInfo(page)).buttons.length === 4);

  // A new session with new moves; then a reload on the grown-up step.
  await share(SHARE);
  await settle(page);
  await press(page, touch, 'move');
  await phaseIs(page, 'session', 4000);
  const retry = (await breakInfo(page)).moves;
  check(name('the new session has different moves'), retry.length === 4 && retry.every((id) => !first.includes(id)), retry.join(', '));
  await phaseIs(page, 'done', 40_000);
  await settle(page);
  await press(page, touch, 'break-done');
  await phaseIs(page, 'grownup', 4000);
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Title');
  await menuPress('play', 'Title');
  await menuPress('continue-0', 'Slots');
  check(name('a reload on the grown-up step returns to the break, not the race'), (await phaseIs(page, 'choose', 8000)) && (await saved()).progress.breakOwed && (await saved()).ball === null);
  await settle(page);
  await press(page, touch, 'move');
  await phaseIs(page, 'session', 4000);
  const third = (await breakInfo(page)).moves;
  check(name('and its moves are new again'), third.every((id) => !retry.includes(id)), third.join(', '));
  await phaseIs(page, 'done', 40_000);
  await settle(page);
  await press(page, touch, 'break-done');
  await phaseIs(page, 'grownup', 4000);
  await settle(page);
  await holdYes(page, ways[0], 9000, async () => (await breakInfo(page))?.phase === 'ball');
  check(name('a full hold on Yes gives the tennis ball'), await phaseIs(page, 'ball', 1000));
  s = await saved();
  check(name('one ball held, nothing owed'), s.ball === 0 && !s.progress.breakOwed && s.breaks.last.join() === third.join(), `ball ${s.ball}`);
  await shot(t, `break-ball-${size}`);
  await settle(page);
  await press(page, touch, 'break-race');
  check(name('then the race story and the race, and on into the next world'), await winRace(t, 'ice', 'desert'));

  // The next world: the ball in the HUD, and a ride whose jump is three times as high.
  await page.waitForTimeout(600);
  let ball = await hook(() => window.__coinChase.ball());
  check(name('the ball shows in the HUD'), ball?.held === true, JSON.stringify(ball));
  await shot(t, `bt-ball-hud${size === 'desktop' ? '' : '-phone'}`);
  const plain = (await jumpHeight(t, 300)).height;
  check(name('on foot the jump is as before'), plain > 100 && plain < 135 && (await saved()).ball === 0, `${plain.toFixed(0)} px`);
  check(name('finding Maya starts the ride'), await findMaya(t));
  s = await saved();
  ball = await hook(() => window.__coinChase.ball());
  check(name('the ball is used up as the ride starts'), s.ball === null && s.progress.ballRide && ball.held === false && ball.riding === true, JSON.stringify(ball));
  check(name('in the countdown pill the little ball is clear of the words'), ball.clear >= 6, `${ball.clear?.toFixed(1)} px between`);
  await hook(() => window.__coinChase.setRideTime(19_000));
  const high = await jumpHeight(t, 300);
  check(name('with the ball the ride jumps three times as high'), high.height / plain > 2.75 && high.height / plain < 3.3, `${high.height.toFixed(0)} px against ${plain.toFixed(0)} px`);
  check(name('and Maya stays in view at the top'), high.view && high.view.top > 0 && high.view.bottom < 540, JSON.stringify(high.view));
  await hook(() => window.__coinChase.setRideTime(19_000));
  await t.d.teleport(300, 420, 900);
  await t.d.press('jump');
  await page.waitForTimeout(520);
  await shot(t, `bt-ball-jump${size === 'desktop' ? '' : '-phone'}`);
  await t.d.release('jump');
  await page.waitForTimeout(1500);
  await hook(() => window.__coinChase.setRideTime(1));
  await until(async () => !(await hook(() => window.__coinChase.companion())).riding, 3000);
  await page.waitForTimeout(2500);
  const after = (await jumpHeight(t, 300)).height;
  check(name('after the ride the jump is normal again'), Math.abs(after - plain) < 10, `${after.toFixed(0)} px`);
  const camera = await hook(() => window.__coinChase.elements().camera);
  check(name('and the view is back inside the level'), (await hook(() => window.__coinChase.layout().player.bottom)) > 250, JSON.stringify(camera));

  // The second world's break: different moves again, then each of the other choices.
  await share(SHARE);
  check(name('completing the second world brings the break again'), (await complete(t, 'desert')) && (await breakInfo(page))?.phase === 'choose');
  const second = await passBreak(page, touch, 'move');
  check(name('its moves are all different from the last break'), !!second && second.moves.length === 4 && second.moves.every((id) => !third.includes(id)), `${third.join(', ')} then ${second?.moves.join(', ')}`);
  check(name('and a ball is held again, only one'), (await saved()).ball === 1);

  let last = second?.moves ?? [];
  for (const choice of ['water', 'bathroom', 'air']) {
    // Another completed world, by shortcut: the same game, so the moves already used are remembered.
    await until(async () => (await t.storyId()) === 'race:desert:start' || (await breakInfo(page)) === null, 8000);
    await hook(() => {
      const c = window.__coinChase;
      c.session().state.progress.raceActive = false;
      c.setScore(0);
      c.startLevel('world:desert');
    });
    await inLevel('world:desert');
    const full = choice === 'water'; // at its real length
    await share(full ? null : SHARE);
    await complete(t, 'desert');
    await phaseIs(page, 'choose', 8000);
    await settle(page);
    const start = Date.now();
    await press(page, touch, choice);
    await phaseIs(page, 'session', 4000);
    info = await breakInfo(page);
    const lead = info.moves;
    check(name(`${choice}: the safety line, then one move, a new one`), info.kind === 'safety' && lead.length === 1 && !last.includes(lead[0]), lead.join());
    last = lead;
    await hammer(page, touch);
    check(name(`${choice}: keys and taps cannot get past it`), (await breakInfo(page))?.phase === 'session' && (await breakInfo(page)).buttons.length === 0);
    await until(async () => ['show', 'wait'].includes((await breakInfo(page))?.kind), 40_000, 30);
    if (full) await page.waitForTimeout(1200);
    await shot(t, full ? `bt-water-${size === 'phone' ? 'phone' : 'desktop'}` : `break-${choice}-${size}`);
    await until(async () => (await breakInfo(page))?.kind === 'wait', 45_000, 30);
    check(name(`${choice}: no "I'm back!" while the time away runs`), (await breakInfo(page))?.buttons.length === 0);
    if (full) {
      await shot(t, `break-wait-${size}`);
      await handsOffChecks(t, name, 'away wait');
    }
    check(name(`${choice}: "I'm back!" comes after its time`), await phaseIs(page, 'done', 60_000));
    const took = (Date.now() - start) / 1000;
    if (full) check(name('water at its real length: not before the safety line, 13 s move and 30 s away'), took >= 46, `${took.toFixed(1)} s with the pauses`);
    await settle(page);
    await shot(t, `break-${choice}-back-${size}`);
    await press(page, touch, 'break-back');
    check(name(`${choice}: then the grown-up check`), (await phaseIs(page, 'grownup', 4000)) && (await saved()).progress.breakOwed);
    await settle(page);
    const how = touch ? 'touch' : choice === 'bathroom' ? 'mouse' : 'keys';
    await holdYes(page, how, 9000, async () => (await breakInfo(page))?.phase === 'ball');
    check(name(`${choice}: a held Yes (${how}) gives the ball`), (await phaseIs(page, 'ball', 1000)) && (await saved()).ball === 1 && !(await saved()).progress.breakOwed);
    if (choice !== 'air') {
      await settle(page);
      await press(page, touch, 'break-race');
    }
  }

  // A lost race is tried again with no break.
  await settle(page);
  await press(page, touch, 'break-race');
  await until(async () => (await t.storyId()) === 'race:desert:start', 8000);
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter');
  await inLevel('race:desert');
  await hook(() => {
    window.__coinChase.race.setSpeedMultiplier(40);
    window.__coinChase.race.skipCountdown();
  });
  await until(async () => (await hook(() => window.__coinChase.race.state()))?.phase === 'over', 20_000);
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  const retried = await until(async () => (await breakInfo(page)) === null && (await hook(() => window.__coinChase.race.state()))?.phase === 'countdown', 15_000);
  check(name('a lost race is tried again with no break'), retried && !(await saved()).progress.breakOwed);

  await t.context.close();
}

// ----- Where the break meets the settings, the treat shop and the flight -----

/** Run in the page before the game: a listening point between everything the game plays and the speakers. */
function tapSound() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (!(to instanceof AudioDestinationNode)) return connect.call(this, to, ...rest);
    const tap = this.context.createAnalyser();
    tap.fftSize = 16384; // the last third of a second
    connect.call(this, tap);
    connect.call(tap, to);
    window.__tap = tap;
    return to;
  };
}

/** The loudest sample that reaches the speakers in the next `ms`. */
const loudest = (page, ms) =>
  page.evaluate(
    (span) =>
      new Promise((done) => {
        const buffer = new Float32Array(16384);
        let top = 0;
        const end = performance.now() + span;
        const look = () => {
          window.__tap?.getFloatTimeDomainData(buffer);
          for (const v of buffer) top = Math.max(top, Math.abs(v));
          if (performance.now() < end) requestAnimationFrame(look);
          else done(window.__tap ? top : -1);
        };
        look();
      }),
    ms,
  );
const HEARD = 0.005;
const SILENT = 0.0001;

async function meets(browser, size) {
  const t = await open(browser, size, tapSound);
  const { page, touch, hook, saved, share, inLevel } = t;
  const name = (what) => `${size}: ${what}`;
  const how = touch ? 'touch' : 'mouse';
  const ways = touch ? ['touch'] : ['keys', 'mouse'];
  const settings = () => hook(() => window.__coinChase.settings());
  /** The open Settings panel, on the title screen or over the pause menu. */
  const panel = () => hook(() => window.__coinChaseMenus?.() ?? window.__coinChase.settings().panel);
  const row = async () => (await panel()).buttons.find((b) => b.id === 'grownup-check');
  const tap = async (id) => {
    const now = await panel();
    const button = now.buttons.find((b) => b.id === id);
    if (!button) throw new Error(`no button "${id}"`);
    if (touch) await page.touchscreen.tap(button.x, button.y);
    else {
      for (let i = 0; i < 16 && (await panel()).focus !== id; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(400);
  };
  const holdRow = async (way, ms, test, more) => hold(page, way, await row(), async () => (await panel()).focus, ms, test, more);
  const isOn = async () => (await settings()).grownUpCheck;

  /** The row on an open panel: a tap, a short hold and a slid finger leave it; a full hold switches it once. */
  const rowChecks = async (where) => {
    const first = await row();
    check(
      name(`${where}: Settings has "Grown-up check: on", as large as its other buttons`),
      !!first && first.label.startsWith('Grown-up check: on') && (await isOn()) === true && (!touch || (first.w >= 55.9 && first.h >= 55.9)),
      first && `${first.label.replace('\n', ' / ')}, ${first.w.toFixed(0)}x${first.h.toFixed(0)}`,
    );
    if (where === 'title') await shot(t, `settings-grownup-${size}`);
    await tap('grownup-check');
    await page.waitForTimeout(2600);
    check(name(`${where}: a tap on the row changes nothing`), (await isOn()) === true);
    for (const way of ways) {
      await holdRow(way, 900);
      await page.waitForTimeout(1600);
      check(name(`${where}: a short hold (${way}) changes nothing`), (await isOn()) === true);
    }
    if (touch) {
      const b = await row();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y, id: 9 }] });
      await page.waitForTimeout(500);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x - b.w, y: b.y, id: 9 }] });
      await page.waitForTimeout(2600);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
      check(name(`${where}: a finger slid off the row changes nothing`), (await isOn()) === true);
    }
    for (const [i, way] of ways.entries()) {
      const want = i % 2 !== 0;
      const began = Date.now();
      await holdRow(way, 12_000, async () => (await isOn()) === want);
      const took = Date.now() - began;
      await page.waitForTimeout(300);
      const label = (await row()).label;
      check(name(`${where}: a held press (${way}) switches it ${want ? 'on' : 'off'}`), (await isOn()) === want && label.startsWith(`Grown-up check: ${want ? 'on' : 'off'}`) && took >= 1900, `${took} ms`);
    }
    if ((await isOn()) === true) await holdRow(ways[0], 12_000, async () => (await isOn()) === false, 2600);
    else await holdRow(ways[0], 12_000, async () => (await isOn()) === true, 2600);
    await page.waitForTimeout(300);
  };

  // From the title screen.
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Title');
  await page.waitForTimeout(600);
  await tap('settings');
  await rowChecks('title');
  // rowChecks ends having switched it once more and held on: one change for one press.
  const fromTitle = await isOn();
  check(name('title: holding on after the change does not change it back'), fromTitle === (ways.length % 2 !== 0), `${fromTitle}`);
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Title');
  check(name('the choice is kept after a reload'), (await isOn()) === fromTitle);

  // Over the pause menu, in a game that is saved.
  await hook(() => window.__coinChase.changeSettings({ grownUpCheck: true }));
  await page.goto(`${BASE}/?level=practice`);
  await page.waitForFunction(() => window.__coinChase?.getState());
  await hook(() => {
    window.__coinChase.newGame('world:ice');
    window.__coinChase.useSlot(0);
  });
  await inLevel('world:ice');
  await page.waitForTimeout(900);
  /** A place given from the middle of the view, on the page. */
  const spot = async (x, y) => {
    const view = await hook(() => window.__coinChase.levelInfo().view);
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / view.width;
    return [box.x + (view.width / 2 + x) * k, box.y + (view.height / 2 + y) * k];
  };
  if (touch) {
    const { pause, view } = await hook(() => ({ pause: window.__coinChase.levelInfo().buttons.find((b) => b.name === 'pause'), view: window.__coinChase.levelInfo().view }));
    await page.touchscreen.tap(...(await spot(pause.x - view.width / 2, pause.y - view.height / 2)));
    await page.waitForTimeout(400);
    await page.touchscreen.tap(...(await spot(0, 219))); // the Settings line
  } else {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.press('ArrowUp'); // wraps round to Settings, the last line
    await page.keyboard.press('Enter');
  }
  await until(async () => (await settings()).panel !== null, 4000);
  await page.waitForTimeout(500);
  await rowChecks('pause');
  if ((await isOn()) !== false) await holdRow(how, 12_000, async () => (await isOn()) === false);
  const stored = () => hook(() => JSON.parse(window.localStorage.getItem('coin-chase-slot-0')).state);
  check(name('the choice is saved with the game'), (await stored()).settings.grownUpCheck === false, JSON.stringify((await stored()).settings));
  await tap('settings-done');
  if (touch) await page.touchscreen.tap(...(await spot(0, -6))); // Resume
  else await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  // With the check off the break ends with the ball, straight after "Done" or "I'm back!".
  await share(SHARE);
  for (const [choice, button] of [['move', 'break-done'], ['water', 'break-back']]) {
    if (choice !== 'move') {
      await hook(() => {
        const c = window.__coinChase;
        c.session().state.progress.raceActive = false;
        c.setScore(0);
        c.startLevel('world:ice');
      });
      await inLevel('world:ice');
    }
    await complete(t, 'ice');
    await phaseIs(page, 'choose', 8000);
    await settle(page);
    // Not the hammering of a session: here Enter and a tap on a button choose. Pause keys and the corners.
    for (const key of ['Escape', 'KeyP', 'Backspace', 'Escape']) await page.keyboard.press(key);
    const { width, height } = page.viewportSize();
    for (const [fx, fy] of [[0.02, 0.04], [0.98, 0.04], [0.02, 0.96], [0.98, 0.96]]) {
      if (touch) await page.touchscreen.tap(width * fx, height * fy);
      else await page.mouse.click(width * fx, height * fy);
    }
    await page.waitForTimeout(400);
    check(name(`${choice}: Settings cannot be opened at the choice`), (await breakInfo(page))?.phase === 'choose' && (await settings()).panel === null);
    await press(page, touch, choice);
    await phaseIs(page, 'session', 4000);
    await hammer(page, touch);
    check(name(`${choice}: nor during the session`), (await breakInfo(page))?.phase === 'session' && (await settings()).panel === null && (await breakInfo(page)).buttons.length === 0);
    await phaseIs(page, 'done', 60_000);
    await settle(page);
    check(name(`${choice}: with the check off the break is still owed at the end`), (await saved()).progress.breakOwed);
    await press(page, touch, button);
    let next = 'done';
    await until(async () => (next = (await breakInfo(page))?.phase) !== 'done', 4000, 20);
    check(name(`${choice}: ${choice === 'move' ? '"Done"' : '"I\'m back!"'} gives the ball at once`), next === 'ball' && (await saved()).ball !== null && !(await saved()).progress.breakOwed, next);
    await settle(page);
    await press(page, touch, 'break-race'); // the real way out, which forgets the keys tried above
    await until(async () => (await t.storyId()) === 'race:ice:start', 8000);
  }
  await hook(() => window.__coinChase.changeSettings({ grownUpCheck: true }));

  // The break's sounds, measured on their way to the speakers.
  const sound = (patch) => hook((p) => window.__coinChase.changeSettings(p), patch);
  const toChoose = async () => {
    await hook(() => {
      const c = window.__coinChase;
      c.session().state.progress.raceActive = false;
      c.setScore(0);
      c.startLevel('world:ice');
    });
    await inLevel('world:ice');
    await complete(t, 'ice');
    await phaseIs(page, 'choose', 8000);
    await settle(page);
  };
  await share(null); // real times: 3 s of the safety line between the first two chimes
  await sound({ muted: false, musicVolume: 0, effectsVolume: 1 });
  await toChoose();
  let heard = loudest(page, 1200);
  await press(page, touch, 'move');
  let top = await heard;
  check(name('effects alone: the chime as a session starts is heard'), top > HEARD, top.toFixed(4));
  await page.waitForTimeout(400);
  top = await loudest(page, 500);
  check(name('and nothing else: the music is at 0'), top >= 0 && top < SILENT, top.toFixed(4));
  top = await loudest(page, 2500);
  check(name('the chime at the change of step is heard'), top > HEARD && (await breakInfo(page)).kind === 'move', top.toFixed(4));
  await sound({ musicVolume: 1, effectsVolume: 0 });
  await page.waitForTimeout(900);
  top = await loudest(page, 1500);
  check(name('music alone: the break\'s music follows its volume'), top > HEARD, top.toFixed(4));
  await sound({ musicVolume: 0, effectsVolume: 0 });
  await page.waitForTimeout(900);
  top = await loudest(page, 900);
  check(name('both volumes at 0: silence'), top >= 0 && top < SILENT, top.toFixed(4));
  await sound({ musicVolume: 0.6, effectsVolume: 0.8, muted: true });
  await toChoose();
  heard = loudest(page, 4500);
  await press(page, touch, 'move');
  top = await heard;
  check(name('sound off: two chimes and the music go unheard'), top >= 0 && top < SILENT && (await breakInfo(page)).step >= 1, `${top.toFixed(4)}, step ${(await breakInfo(page)).step}`);
  await sound({ muted: false });
  await page.waitForTimeout(600);
  top = await loudest(page, 900);
  check(name('sound on again: it is heard'), top > HEARD, top.toFixed(4));

  // ----- Treats, cheese and the tennis ball -----

  /** A new game standing in the desert as the second world, with Maya in her first hiding place. */
  const fresh = async () => {
    await page.goto(`${BASE}/?level=world:desert&position=1&maya=0`);
    await page.waitForFunction(() => window.__coinChase?.getState()?.levelId === 'world:desert');
    await hook(() => window.__coinChase.useSlot(0));
    await page.waitForTimeout(900);
    return (await saved()).worldIndex;
  };
  let at = await fresh();
  check(name('the desert is the second world here'), at === 1, `world ${at}`);

  /** Every box in the top row and the ride's countdown, in the picture's own pixels. */
  const boxes = () =>
    hook(() => {
      const c = window.__coinChase;
      const { picture, buttons } = c.layout();
      const list = [{ name: 'score', x: 0, y: 0, w: 300, h: 58 }];
      for (const b of c.powerUps().badges) list.push({ name: `badge ${b.id}`, ...b });
      const held = c.shop().hud;
      if (held) list.push({ name: 'treats and cheese', x: held.x, y: held.y, w: held.w, h: held.h });
      const ball = c.ball();
      if (ball?.held) list.push({ name: 'tennis ball', x: ball.x - 17, y: ball.y - 17, w: 34, h: 34 });
      const ride = c.companion()?.hud;
      if (ride) list.push({ name: 'ride timer', x: ride.x, y: ride.y, w: ride.w, h: ride.h });
      const pause = buttons.find((b) => b.name === 'pause');
      if (pause?.visible && pause.x - picture.left - pause.r < picture.width) {
        list.push({ name: 'pause', x: pause.x - picture.left - pause.r, y: pause.y - pause.r, w: pause.r * 2, h: pause.r * 2 });
      }
      return { list, width: picture.width };
    });
  const tidy = async (what, want) => {
    const { list, width } = await boxes();
    const over = [];
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1)) {
        if (a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5) over.push(`${a.name} on ${b.name}`);
      }
    });
    const missing = want.filter((n) => !list.some((b) => b.name === n));
    const out = list.filter((b) => b.x < 0 || b.x + b.w > width + 0.5).map((b) => b.name);
    check(name(what), over.length === 0 && missing.length === 0 && out.length === 0,
      over.length + missing.length + out.length ? `${over.join(', ')}; missing ${missing.join()}; outside ${out.join()}` : list.map((b) => `${b.name} ${b.x.toFixed(0)}-${(b.x + b.w).toFixed(0)}`).join(', '));
  };

  await hook((i) => {
    window.__coinChase.session().state.ball = i - 1;
    window.__coinChase.setShop({ treats: 4, cheese: true });
  }, at);
  await page.waitForTimeout(500);
  const ALL = ['treats and cheese', 'tennis ball'];
  await tidy('treats, cheese and the ball sit side by side', ALL);
  await hook(() => window.__coinChase.startRide(20_000)); // by shortcut: nothing held is used
  await page.waitForTimeout(900);
  await tidy('and clear of the ride\'s timer', [...ALL, 'ride timer']);
  await shot(t, `hud-all-${size}`);
  await hook(() => ['shield', 'bigLeaf', 'quickClimb'].forEach((id) => window.__coinChase.grantPowerUp(id)));
  await page.waitForTimeout(900);
  const badges = (await hook(() => window.__coinChase.powerUps().badges)).map((b) => `badge ${b.id}`);
  await tidy(`and with ${badges.length} power-up badges before them`, [...ALL, 'ride timer', ...badges]);
  await shot(t, `hud-all-badges-${size}`);

  /** From the last moment of a winged ride to the next world, noting whether a break ever showed. */
  const flyOn = async () => {
    await hook(() => window.__coinChase.setRideTime(600));
    let broke = false;
    let flew = false;
    let pressed = 0;
    const world = (await saved()).worldOrder[(await saved()).worldIndex + 1];
    await until(async () => {
      const m = await hook(() => window.__coinChaseMenus?.() ?? null);
      broke ||= m?.scene === 'Break';
      flew ||= m?.scene === 'Flight';
      if (m?.scene === 'Story' && Date.now() - pressed > 1500) {
        pressed = Date.now();
        await page.keyboard.press('Enter'); // skips the next world's story
      }
      return !m && (await t.state().catch(() => null))?.levelId === `world:${world}`;
    }, 45_000, 100);
    return { broke, flew, world };
  };

  // Both held on one ride.
  at = await fresh();
  await hook((i) => (window.__coinChase.session().state.ball = i - 1), at);
  const plain = (await jumpHeight(t, 300)).height;
  await hook(() => window.__coinChase.setShop({ treats: 1, cheese: true }));
  check(name('with a ball, a treat and a cheese held, finding Maya starts the ride'), await findMaya(t));
  let s = await saved();
  check(
    name('all three are taken: wings, the longer ride and the high jumps'),
    s.ball === null && s.progress.ballRide && s.progress.companionWinged && s.progress.companionTotalMs === 25_000 && s.shop.treats === 0 && !s.shop.cheese,
    `ball ${s.ball}, ${s.progress.companionTotalMs} ms, winged ${s.progress.companionWinged}`,
  );
  await page.waitForTimeout(600);
  const high = await jumpHeight(t, 300);
  check(name('the winged ride jumps three times as high'), high.height / plain > 2.75 && high.height / plain < 3.3, `${high.height.toFixed(0)} px against ${plain.toFixed(0)} px`);
  let flight = await flyOn();
  s = await saved();
  check(name('the flight goes to the next world with no break'), flight.flew && !flight.broke && s.worldIndex === at + 1, `flight ${flight.flew}, break ${flight.broke}, world ${s.worldIndex}`);
  check(name('no break owed after it, and no ball given'), !s.progress.breakOwed && !s.progress.raceActive && s.ball === null && (await stored()).progress.breakOwed === false, `ball ${s.ball}`);

  // A ball that cannot be used yet (earned in this world) stays through a flight.
  at = await fresh();
  await hook((i) => {
    window.__coinChase.session().state.ball = i;
    window.__coinChase.setShop({ cheese: true });
  }, at);
  await findMaya(t);
  flight = await flyOn();
  s = await saved();
  check(name('a ball held through a flight is still held, with no break owed'), flight.flew && !flight.broke && s.ball === at && !s.progress.breakOwed && (await hook(() => window.__coinChase.ball()))?.held === true, `ball ${s.ball}, world ${s.worldIndex}`);

  await t.context.close();
}

/**
 * The break's movers, looked at for a while each: with reduced motion on they hold still, with it off they move
 * as before. The clock, its ring, the words and the breathing count go on either way.
 */
async function stillness(browser, size) {
  const t = await open(browser, size);
  const { page, touch, hook, inLevel, share } = t;
  const name = (what) => `${size}: ${what}`;
  const info = () => breakInfo(page);
  /** How many different pictures of each mover are seen in `ms`. */
  const watch = async (ms) => {
    const seen = [];
    const end = Date.now() + ms;
    while (Date.now() < end) {
      seen.push(await info());
      await page.waitForTimeout(70);
    }
    const kinds = (of) => new Set(seen.map((q) => JSON.stringify(of(q)))).size;
    return {
      pose: kinds((q) => q.drawn.pose),
      ball: kinds((q) => q.drawn.ballY),
      breath: kinds((q) => q.drawn.breath),
      bubbles: kinds((q) => q.drawn.bubbles),
      bubbleCount: seen.at(-1).drawn.bubbles.length,
      words: seen.at(-1).words.join(' | '),
      left: seen[0].msLeft - seen.at(-1).msLeft,
    };
  };
  const start = async (calm) => {
    await page.goto(`${BASE}/?level=practice`);
    await page.waitForFunction(() => window.__coinChase?.getState());
    await hook((on) => window.__coinChase.changeSettings({ reducedMotion: on }), calm);
    await hook(() => window.__coinChase.newGame('world:ice'));
    await inLevel('world:ice');
    await complete(t, 'ice');
    await phaseIs(page, 'choose', 8000);
    await settle(page);
  };
  for (const calm of [true, false]) {
    const how = calm ? 'reduced motion' : 'without it';
    const holds = (what, count, detail) => check(name(`${how}: ${what} ${calm ? 'holds still' : 'moves as before'}`), calm ? count === 1 : count > 4, detail ?? `${count} different pictures`);

    // The cheese's wings on Maya, as she stands.
    await share(SHARE);
    await page.goto(`${BASE}/?level=practice`);
    await page.waitForFunction(() => window.__coinChase?.getState());
    await hook((on) => window.__coinChase.changeSettings({ reducedMotion: on }), calm);
    await hook(() => window.__coinChase.setMayaPlace(0));
    await hook(() => window.__coinChase.newGame('world:ice'));
    await inLevel('world:ice');
    await page.waitForTimeout(600);
    await hook(() => window.__coinChase.setShop({ cheese: true }));
    check(name(`${how}: Maya is found, with wings`), await findMaya(t));
    await page.waitForTimeout(1200);
    const wings = new Set();
    for (let i = 0; i < 20; i++) {
      wings.add(await hook(() => window.__coinChase.companion().wingAngle));
      await page.waitForTimeout(70);
    }
    holds('the pair of wings on her', wings.size);

    await start(calm);
    holds('the wave on the first screen', (await watch(1500)).pose);
    await press(page, touch, 'move');
    await until(async () => (await info())?.phase === 'done', 60_000);
    await settle(page);
    await press(page, touch, 'break-done');
    await phaseIs(page, 'grownup', 4000);
    await settle(page);
    await holdYes(page, touch ? 'touch' : 'keys', 9000, async () => (await info())?.phase === 'ball');
    await phaseIs(page, 'ball', 2000);
    holds('the tennis ball', (await watch(1500)).ball);

    await share('0.5');
    await start(calm);
    await press(page, touch, 'air');
    await until(async () => (await info())?.kind === 'show', 20_000);
    const air = await watch(3000);
    holds('the breathing circle', air.breath);
    check(name(`${how}: the breaths are still counted, and the clock runs`), /(In|Out)  \d of 5/.test(air.words) && air.left > 1500, `${air.words.match(/(In|Out)  \d of \d/)?.[0]}, ${air.left.toFixed(0)} ms in 3 s`);
    if (calm) await shot(t, `break-still-${size}`);

    await start(calm);
    await press(page, touch, 'bathroom');
    await until(async () => (await info())?.drawn.bubbles.length > 0, 30_000);
    const wash = await watch(1500);
    holds('the cloud of wash bubbles', wash.bubbles, `${wash.bubbleCount} bubbles, ${wash.bubbles} different pictures`);

    if (calm) {
      // A movement is shown at its ends, with a cut between: a few poses, not one for every frame.
      await start(calm);
      await press(page, touch, 'move');
      await until(async () => (await info())?.kind === 'move', 20_000);
      const move = await watch(2500);
      check(name(`${how}: a led move changes pose in cuts`), move.pose <= 6, `${(await info()).moveId}: ${move.pose} different poses in 2.5 s`);
    }
  }
  await share(null);
  await t.context.close();
}

module.exports = { passBreak, hammer };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    try {
      for (const size of process.env.PART ? [process.env.PART] : ['desktop', 'phone']) {
        const only = process.env.ONLY;
        if (!only || only === 'break') await run(browser, size);
        if (!only || only === 'meets') await meets(browser, size);
        if (!only || only === 'still') await stillness(browser, size);
      }
    } catch (error) {
      check('the script ran to its end', false, String(error.stack || error));
    }
    await browser.close();
    check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
    console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
}
