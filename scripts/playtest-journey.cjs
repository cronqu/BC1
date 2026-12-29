/*
 * One new game, from the title screen to the victory scene, without a single development shortcut.
 * Usage: node scripts/playtest-journey.cjs [base URL] [phone|desktop]
 *
 * phone:   844 by 390, touch only (the default).
 * desktop: 1280 by 720, keys (and the mouse for the Mansion pad buttons that have no key: a known floor, the roof race).
 *
 * What is real: every press. There is no URL shortcut, teleport, score, lives or save data set by the test,
 * and the get-ready break runs at its full length with the hands left off and "Yes" held, the grown-up check on.
 * The development hooks are used to READ state so the bot can steer: where the hero is, what moves, which
 * buttons are on screen and where Maya is hiding (a child finds her by ear). The hooks that change the game are
 * replaced with ones that throw and are counted, and the count is checked at the end.
 * Stories and fly-overs are left by their Skip button. The route walking is shared with the world playtests.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver, mainParts: iceParts } = require('./playtest-ice.cjs');
const race = require('./playtest-race.cjs');
const { passBreak } = require('./playtest-break.cjs');
const desert = require('./playtest-desert.cjs');
const normal = require('./playtest-normal.cjs');
const falling = require('./playtest-falling.cjs');
const cube = require('./playtest-cube.cjs');
const ladder = require('./playtest-ladder.cjs');
const scary = require('./playtest-scary.cjs');
const manorTest = require('./playtest-mansion.cjs');

const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
};
const BREAKS = ['move', 'water', 'bathroom', 'air'];
const FLOOR_NUMBERS = [3, 88, 250, 999, 1000];
/** Everything on the development hook that changes the game. None of it may be called. */
const SHORTCUTS = [
  'teleport', 'setScore', 'setLives', 'newGame', 'startLevel', 'collectCoin', 'setWorldIndex', 'setWorldOrder', 'setShop',
  'startRide', 'setMayaPlace', 'setRideTime', 'gotoFloor', 'markFloorsChased', 'finishSecret', 'grantPowerUp',
  'forceReducedMotion', 'changeSettings', 'setTopEdgeCostsLife', 'setLadderWhenOccupied', 'setDark', 'useSlot',
  'loadSlot', 'resumeSlot', 'hurt', 'showFlight', 'addPrompt',
];

const results = [];
const errors = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const clockText = (ms) => `${Math.floor(ms / 60000)} min ${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')} s`;

/** The page, its input and the readers everything else uses. */
async function player(browser, base, size) {
  const context = await browser.newContext(SIZES[size]);
  const page = await context.newPage();
  const touch = size === 'phone';
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  // Counts what is typed, so a touch run can show that no key was pressed.
  await context.addInitScript(() => {
    window.__keys = 0;
    window.__loads = Number(sessionStorage.getItem('journey-loads') || 0) + 1;
    sessionStorage.setItem('journey-loads', String(window.__loads));
    window.addEventListener('keydown', () => window.__keys++, true);
  });
  await page.goto(`${base}/`);
  await page.waitForFunction(() => window.__coinChase);
  const cdp = await context.newCDPSession(page);
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const state = () => hook(() => window.__coinChase.getState());
  const saved = () => hook(() => window.__coinChase.session().state);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `journey-${size}-${name}.png`) });
  const until = async (test, ms = 8000, every = 100) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await wait(every);
    }
    return false;
  };
  const guard = () =>
    hook((names) => {
      window.__shortcuts = [];
      const block = (object, name) => {
        object[name] = () => {
          window.__shortcuts.push(name);
          throw new Error(`the journey may not call ${name}`);
        };
      };
      for (const name of names) block(window.__coinChase, name);
      block(window.__coinChase.race, 'setSpeedMultiplier');
      block(window.__coinChase.race, 'skipCountdown');
    }, SHORTCUTS);
  /** A tap, or on a desktop the keyboard focus moved to the button and Enter. */
  const press = async (id) => {
    const there = await until(async () => !!(await menu())?.buttons.some((b) => b.id === id), 8000);
    if (!there) throw new Error(`no button "${id}" on ${(await menu())?.scene}`);
    const now = await menu();
    const button = now.buttons.find((b) => b.id === id);
    if (touch) await page.touchscreen.tap(button.x, button.y);
    else {
      for (let i = 0; i <= now.buttons.length && (await menu()).focus !== id; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await wait(300);
  };
  /** The page as the world bots' own `open` functions expect it, without their shortcuts or pinned Maya. */
  const shim = () => {
    const nothing = async () => {};
    const same = new Proxy(page, {
      get(target, key) {
        if (key === 'goto' || key === 'on' || key === 'routeWebSocket') return nothing;
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    const fake = { newPage: async () => same, addInitScript: nothing, newCDPSession: () => context.newCDPSession(page), close: nothing };
    return { newContext: async () => fake, context: fake };
  };
  return { size, touch, context, page, cdp, d, hook, wait, menu, state, saved, shot, until, guard, press, shim };
}

// ----- The record kept -----

function ledger() {
  const worlds = [];
  const stuck = [];
  let current = null;
  return {
    worlds,
    stuck,
    get current() {
      return current;
    },
    async enter(p, name) {
      if (current?.name === name) return current;
      const { stats, score } = await p.saved();
      current = { name, from: Date.now(), coinsFrom: stats.coinsCollected, livesFrom: stats.livesLost, entry: score, maya: 'not found', breakChoice: '', breakMs: 0, raceTries: 0, gameOvers: 0, stuck: 0 };
      worlds.push(current);
      console.log(`--- ${name}: entered with a score of ${score}`);
      return current;
    },
    async leave(p) {
      const w = current;
      const { stats, score } = await p.saved();
      Object.assign(w, { ms: Date.now() - w.from, coins: stats.coinsCollected - w.coinsFrom, lives: stats.livesLost - w.livesFrom, left: score });
      console.log(
        `WORLD ${w.name}: ${clockText(w.ms)}, ${w.coins} coins, entry score ${w.entry}, left with ${w.left}, ${w.lives} lives lost, break "${w.breakChoice}" (${(w.breakMs / 1000).toFixed(0)} s), Maya ${w.maya}, race tries ${w.raceTries}, game overs ${w.gameOvers}, stuck ${w.stuck}`,
      );
      current = null;
    },
    async note(p, what) {
      const s = await p.state().catch(() => null);
      const name = `stuck-${String(stuck.length + 1).padStart(2, '0')}`;
      await p.shot(name);
      const text = `${current?.name ?? '?'}: ${what}${s ? ` at x ${s.x.toFixed(0)}, y ${s.y.toFixed(0)}, lives ${s.lives}, score ${s.score}` : ''} (${p.size} ${name}.png)`;
      stuck.push(text);
      if (current) current.stuck++;
      console.log(`      STUCK ${text}`);
    },
  };
}

// ----- Screens between the levels -----

async function skipStory(p) {
  const id = (await p.menu())?.storyId;
  await p.press('skip').catch(() => {});
  await p.until(async () => (await p.menu())?.storyId !== id, 6000);
}

async function skipPeek(p) {
  const peek = await p.hook(() => window.__coinChase.peek());
  if (!peek) return;
  if (p.touch) await p.page.touchscreen.tap(peek.skip.x, peek.skip.y);
  else await p.page.keyboard.press('Enter');
  await p.wait(600);
}

async function slides(p) {
  const pick = Math.floor(Math.random() * 8);
  await p.press(`slide-${pick}`);
  await p.until(async () => (await p.menu())?.phase === 'reveal', 20000);
  await p.wait(600);
  const now = await p.menu();
  console.log(`      slide ${pick + 1} paid ${now.shown[now.chosen]}`);
  await p.shot('slides');
  await p.press('continue');
  await p.until(async () => (await p.menu())?.scene !== 'Slides', 8000);
}

async function getReady(p, book, count) {
  const choice = BREAKS[count % BREAKS.length];
  const from = Date.now();
  await p.shot(`break-${count + 1}-${choice}`);
  const seen = await passBreak(p.page, p.touch, choice, 300_000);
  const w = book.current;
  if (w) Object.assign(w, { breakChoice: choice, breakMs: Date.now() - from });
  check(`break ${count + 1} (${choice}) is played through at full length`, !!seen, `${((Date.now() - from) / 1000).toFixed(0)} s`);
  if (!seen) throw new Error(`the break could not be passed: ${JSON.stringify(await p.menu())}`);
}

/** Taps the race's Continue button. */
async function pressContinue(p) {
  await p.wait(900);
  const button = (await p.hook(() => window.__coinChase.race.hud())).button;
  if (!button || !p.touch) return p.page.keyboard.press('Enter');
  const data = await p.hook(() => window.__coinChase.levelInfo());
  const box = await p.page.locator('canvas').boundingBox();
  const k = box.width / data.view.width;
  await p.page.touchscreen.tap(box.x + button.x * k, box.y + button.y * k);
}

const racing = (p) => p.hook(() => window.__coinChase.race.state());
const fingersFor = (p) => (p.touch ? race.fingers(p.page, p.cdp) : undefined);

/** The opening race. Winning is not needed to go on; finishing is what is tried. */
async function opening(p) {
  await p.until(async () => (await racing(p))?.phase === 'running', 20000);
  const from = Date.now();
  const data = await p.hook(() => window.__coinChase.levelInfo());
  const b = race.bot(p.page, fingersFor(p));
  let failure = '';
  try {
    for (const step of race.openingSteps(b, (n) => data.spawn.y - n * 170)) await step();
  } catch (e) {
    failure = e.message;
    await p.shot('opening-stuck');
  }
  await b.releaseAll();
  await p.until(async () => (await racing(p))?.phase === 'over', 150_000);
  const r = await racing(p);
  check('the opening race is run to its end with real input', r?.phase === 'over', `${clockText(Date.now() - from)}, ${r?.order.join(' ')}${failure ? `; the bot stopped: ${failure}` : ''}`);
  await p.shot('opening-result');
  await pressContinue(p);
  await p.until(async () => (await p.menu()) !== null, 20000);
}

/** A thief race, and again after a lost one, until it is won or the world starts again. */
async function thiefRace(p, book) {
  const s = await p.state();
  const id = s.levelId.split(':')[1];
  const w = book.current ?? (await book.enter(p, id));
  w.called = false;
  await p.until(async () => (await racing(p))?.phase === 'running', 30000);
  w.raceTries++;
  const from = Date.now();
  const { floor, failure } = await race.climbTower(p.page, id, { io: fingersFor(p) });
  await p.until(async () => (await racing(p))?.phase !== 'running', failure ? 150_000 : 8000);
  const r = await racing(p);
  if (r?.phase === 'over' && r.order[0] === 'player') {
    check(`the ${id} thief race is won with real input`, true, `try ${w.raceTries}, ${clockText(Date.now() - from)}`);
    await p.shot(`race-${id}-won`);
    await pressContinue(p);
    await p.until(async () => (await p.menu()) !== null, 20000);
    return;
  }
  await book.note(p, `${id} thief race, try ${w.raceTries}: reached floor ${floor} of 4; ${failure || `order ${r?.order.join(' ')}`}`);
  if (w.raceTries >= 5) throw new Error(`the ${id} thief race was not won in ${w.raceTries} tries`);
  await p.until(async () => ['countdown', undefined].includes((await racing(p).catch(() => null))?.phase), 150_000);
}

// ----- The worlds -----

/** Each world's main path, as { name, done(state), run }. The walking is the world playtest's own. */
async function route(p, name) {
  const browser = p.shim();
  const byEnd = (d, list) => list.map(([part, end, run]) => ({ name: part, end, done: (s) => s.x >= end - 30, run }));
  const size = p.size;
  const options = { ...SIZES[size] };
  if (name === 'ice') {
    const d = await driver(p.page, p.context, p.touch);
    const stopped = async () => over(p, 'world:ice');
    const ends = { arrival: 880, 'first ice': 1900, 'ice bridges': 2960, 'moving platform': 3900, helpers: 5360, icicles: 6480, 'forest edge': 6600, house: 7480, 'past the house': 8120, 'snowy hollow': 8400, 'bridge chain': 8850, swing: 9260, 'last ice': 10400, 'far end': 10760 };
    // The Ice list leaves the stash to its caller, so its house part is done once the hero is at the chest.
    return { d, parts: iceParts(d, stopped).map(([part, todo, run]) => ({ name: part, end: ends[part], done: part === 'house' ? (s) => s.x > 7440 : (s) => !todo(s), run })) };
  }
  if (name === 'desert') {
    const d = await desert.open(browser, 'journey', options, '', p.touch);
    return { d, parts: byEnd(d, desert.parts(d)) };
  }
  if (name === 'normal') {
    const d = await normal.open(browser, size, '', p.touch);
    return { d, parts: byEnd(d, normal.mainParts(d)) };
  }
  if (name === 'falling') {
    const d = await falling.open(browser, 'journey', options, '', p.touch);
    // Done on its island, or once on a lower one: a ride on Maya can carry the hero down past a part.
    return { d, parts: falling.parts(d).map(([part, x, y, run]) => ({ name: part, end: x, done: (s) => s.y > y + 300 || (s.x >= x - 30 && Math.abs(s.y - y) < 3), run })) };
  }
  const mod = { cube, ladder, scary }[name];
  const d = await mod.open(browser, 'journey', options, '', p.touch);
  return { d, parts: byEnd(d, mod.parts(d)) };
}

/** In one of the safe dips (floor 478), as a child would: hold the way on and jump out. */
async function outOfDip(p, d, towards) {
  for (let i = 0; i < 3; i++) {
    const s = await p.state();
    if (!s || Math.abs(s.y - 478) > 6) return;
    await d.press(towards >= s.x ? 'right' : 'left');
    await d.press('jump');
    await d.until((q) => q.onGround && q.y < 440, 2000);
    await d.releaseAll();
    await p.wait(300);
  }
}

/** The level has been left, or the thief has called. */
async function over(p, levelId) {
  if (await p.menu()) return true;
  const s = await p.state();
  return !s || s.alerting || s.levelId !== levelId;
}

const companion = (p) => p.hook(() => window.__coinChase.companion()).catch(() => null);

/**
 * Puts a ride down in the record. One can start and end inside a single part of the walk, so her visit being
 * used up counts as much as seeing her being ridden.
 */
async function noteMaya(p, w) {
  const m = await companion(p);
  if (m && m.phase !== 'waiting' && w.maya === 'not found') w.maya = `found (place ${m.place})`;
  return m;
}

/** Waits out a ride, hands off, as a child might who likes sitting on her. */
async function rideOut(p, d, w) {
  const m = await noteMaya(p, w);
  if (!m?.riding) return;
  await d.releaseAll();
  await p.shot(`maya-${w.name}`);
  await p.until(async () => !(await companion(p))?.riding, 90_000, 250);
  await p.wait(1500);
}

/**
 * Goes to her hiding place once the hero is near it on the same storey, walking and jumping there with real
 * input. `floorY` is where the hero stands below her.
 */
async function seekMaya(p, d, w, levelId) {
  const m = await companion(p);
  if (!m) return;
  if (m.riding) return rideOut(p, d, w);
  if (m.phase !== 'waiting' || !m.spot) return;
  const s = await p.state();
  const up = s.y - m.spot.y;
  if (!(up > -20 && up < 130) || s.x < m.spot.x - 200 || s.x > m.spot.x + 900) return;
  const move = d.travel ?? ((x) => d.walk(x, { stop: false }));
  for (const side of [-1, 1, -1]) {
    if (await over(p, levelId)) return;
    const now = await p.state();
    if (Math.abs(now.x - (m.spot.x + side * 100)) > 60) await move(m.spot.x + side * 100);
    if (!(await companion(p))?.riding) {
      await d.releaseAll();
      await d.press(side < 0 ? 'right' : 'left');
      if (up > 40) await d.press('jump');
      await p.until(async () => (await companion(p))?.riding || ((await p.state()).x - m.spot.x) * side < -20, 2500, 30);
      await d.releaseAll();
      await p.wait(700);
    }
    if ((await companion(p))?.riding) return rideOut(p, d, w);
  }
  console.log(`      Maya at ${m.spot.x},${m.spot.y} was not reached from here`);
}

/** Opens the stash if the hero is just past it: walk back to the chest and press Use. */
async function seekStash(p, d, levelId) {
  if (await over(p, levelId)) return;
  const s = await p.state();
  if (s.stashTaken) return;
  const stash = (await d.info()).stash;
  if (!stash || Math.abs(s.y - stash.y) > 6 || s.x < stash.x - 250 || s.x > stash.x + 800) return;
  await d.walk(stash.x, { tolerance: 16 });
  if (await over(p, levelId)) return;
  await d.tap('action');
  await p.until(async () => (await p.state())?.stashTaken || (await over(p, levelId)), 2000, 50);
}

/**
 * Still short of 100: go for coins that lie on the hero's own stretch of solid floor, so that no gap has to
 * be crossed for them. Stops at the first of: enough points, the thief's call, or no such coin left.
 */
async function gather(p, d, levelId) {
  const tried = new Set();
  for (let guard = 0; guard < 60; guard++) {
    if (await over(p, levelId)) return true;
    const s = await p.state();
    if (s.score >= 100) return true;
    const info = await d.info();
    const { coins } = await d.elements();
    const floors = info.platforms.filter((f) => Math.abs(f.y - s.y) < 4).sort((a, b) => a.x - b.x);
    const joined = (x) => {
      const [from, to] = [Math.min(x, s.x), Math.max(x, s.x)];
      let reach = from;
      for (const f of floors) if (f.x <= reach + 1 && f.x + f.w > reach) reach = f.x + f.w;
      return reach >= to;
    };
    const { helpers, traps } = await d.elements();
    // The walk has to jump the prickles itself, and a coin past them, past a helper or past a trap costs
    // more: a bump takes 10 points, so it counts as much further away.
    const crossed = (c, list) => list.filter((h) => Math.abs(h.y - s.y) < 260 && h.x + (h.w ?? 0) > Math.min(s.x, c.x) - 60 && h.x < Math.max(s.x, c.x) + 60);
    const prickles = (info.hazards ?? []).filter((h) => Math.abs(h.y + h.h - s.y) < 30);
    const cost = (c) => Math.abs(c.x - s.x) + 1500 * crossed(c, [...helpers, ...traps]).length + 500 * crossed(c, prickles).length;
    const near = coins
      .filter((c) => !tried.has(c.id) && s.y - c.y > -10 && s.y - c.y < 170 && joined(c.x))
      .sort((a, b) => cost(a) - cost(b))[0];
    if (!near) return false;
    tried.add(near.id);
    const dir = Math.sign(near.x - s.x) || 1;
    const jumps = crossed(near, prickles)
      .map((h) => (dir > 0 ? h.x - 55 : h.x + h.w + 55))
      .sort((a, b) => (a - b) * dir);
    await d.walk(near.x, { tolerance: 16, ms: 20000, jumps });
    if (await over(p, levelId)) return true;
    if (s.y - near.y > 50) {
      await d.press('jump');
      await p.wait(450);
      await d.release('jump');
      await d.until((q) => q.onGround, 2000);
    }
  }
  return false;
}

async function world(p, book) {
  const s = await p.state();
  const levelId = s.levelId;
  const name = levelId.split(':')[1];
  const w = await book.enter(p, name);
  await p.wait(900);
  const { d, parts } = await route(p, name);
  const gameOver = async () => {
    const now = await p.state();
    if (now?.lives !== 0) return false;
    await d.releaseAll();
    w.gameOvers++;
    await book.note(p, 'out of lives, the world starts again');
    await p.until(async () => (await p.state())?.lives > 0, 30000);
    await p.wait(1500);
    return true;
  };
  for (let i = 0; i < parts.length; i++) {
    if (await over(p, levelId)) break;
    const part = parts[i];
    let tries = 0;
    let done = false;
    let restarted = false;
    while (tries < 4 && !done && !restarted) {
      if (part.done(await p.state())) break;
      tries++;
      let why = '';
      await outOfDip(p, d, part.end);
      try {
        await part.run();
      } catch (e) {
        why = e.message.split('\n')[0];
      }
      await d.releaseAll();
      // Met on the way: the ride is waited out before the part is judged, as it may have carried the hero on.
      await rideOut(p, d, w);
      restarted = await gameOver();
      if (restarted || (await over(p, levelId))) break;
      done = part.done(await p.state());
      if (!done) {
        await book.note(p, `"${part.name}", try ${tries}${why ? `: ${why}` : ''}`);
        await p.wait(1500);
      }
    }
    if (restarted) {
      i = -1;
      continue;
    }
    if (await over(p, levelId)) break;
    const now = await p.state();
    console.log(`      ${name} ${part.name}: x ${now.x.toFixed(0)}, score ${now.score}, lives ${now.lives}`);
    await seekStash(p, d, levelId);
    await seekMaya(p, d, w, levelId);
  }
  // Ride over, then enough points: the thief calls by itself.
  if (!(await over(p, levelId))) await rideOut(p, d, w);
  if (!(await over(p, levelId)) && (await p.state()).score < 100) {
    console.log(`      ${name}: end of the route with ${(await p.state()).score}, going back for coins`);
    await gather(p, d, levelId);
  }
  const called = await p.until(async () => over(p, levelId), 8000);
  await d.releaseAll();
  if (!called) {
    await book.note(p, `end of the route without the thief's call (Maya ${JSON.stringify((await companion(p))?.spot)})`);
    throw new Error(`${name}: could not reach the thief's call`);
  }
  await noteMaya(p, w);
  w.called = true; // the screens that follow can take a moment to open
  check(`${name}: 100 points with real input, and the thief calls`, true, `score ${(await p.saved()).score}`);
}

// ----- World 8, the Mansion -----

async function mansion(p, book) {
  const w = await book.enter(p, 'mansion');
  const options = SIZES[p.size];
  const d = await manorTest.open(p.shim(), 'journey', options, '');
  // The pad's taps and the floors' walking are the Mansion playtest's own. The stash is picked up on the way.
  const raw = { travel: d.travel, walk: d.walk };
  const onFloor = async () => (await d.state())?.levelId?.startsWith('floor:');
  const takeStash = async () => {
    const m = await d.manor();
    if (!m.setPiece || (await d.session()).progress.stashTaken) return;
    const s = await d.state();
    const stash = await p.hook(async () => {
      const { getLevel } = await import('/src/levels/index.ts');
      return getLevel(window.__coinChase.getState().levelId).mansion.setPiece.stash;
    });
    if (!s.onGround || Math.abs(s.y - stash.y) > 4 || s.x < stash.x - 40 || s.x > stash.x + 700) return;
    const before = (await d.session()).score;
    await raw.walk(stash.x, { tolerance: 16 });
    await d.action();
    const taken = await d.poll(async () => (await d.session()).progress.stashTaken, 3000);
    check('the stash in the house on the third floor is opened with the Use button', taken, `${before} to ${(await d.session()).score}`);
  };
  d.travel = async (...args) => {
    const result = await raw.travel(...args);
    if (await onFloor()) await takeStash();
    return result;
  };
  const arrive = async (from) => {
    const there = await p.until(async () => {
      const s = await d.state();
      if (s?.peeking) await skipPeek(p);
      return !!s && s.levelId !== from && s.onGround && !s.peeking;
    }, 20000);
    await p.wait(900);
    return there;
  };
  let chaseTries = 0;
  let routeTries = 0;
  const gathered = new Set();
  for (let guard = 0; guard < 60; guard++) {
    if (await p.menu()) return;
    const s = await d.state();
    if (!s || !(s.levelId === 'world:mansion' || s.levelId.startsWith('floor:'))) return;
    if (s.lives === 0) {
      w.gameOvers++;
      await book.note(p, 'out of lives, the Mansion starts again');
      await p.until(async () => (await d.state())?.lives > 0, 30000);
      await p.wait(1500);
      continue;
    }
    if (s.peeking) {
      await skipPeek(p);
      continue;
    }
    await rideOut(p, d, w);
    const m = await d.manor();
    const style = m.floor;
    if (style && m.thief?.phase === 'waiting') {
      // ----- A floor not yet chased -----
      console.log(`      mansion ${style}: score ${s.score}, lives ${s.lives}`);
      const maya = await companion(p);
      if (style === 'attic' && maya?.phase === 'waiting' && maya.spot && maya.spot.y > 400) {
        await d.travel(maya.spot.x - 100);
        await d.walk(maya.spot.x, { tolerance: 30 });
        await rideOut(p, d, w);
      }
      let worked = {};
      try {
        worked = await manorTest.ROUTES[style](d);
      } catch (e) {
        await book.note(p, `${style}: ${e.message.split('\n')[0]}`);
      }
      await d.releaseAll();
      for (const [what, ok] of Object.entries(worked)) if (!ok) await book.note(p, `${style}: did not manage to ${what}`);
      await rideOut(p, d, w);
      const thiefX = await p.hook(async () => {
        const { getLevel } = await import('/src/levels/index.ts');
        return getLevel(window.__coinChase.getState().levelId).mansion.thief.x;
      });
      const seen = await d.chase(thiefX);
      const after = await d.manor();
      const chased = after.state.visits.find((v) => v.style === style)?.chased;
      if (chased) check(`${style}: the thief is chased off the floor`, true, seen.phases);
      else {
        await book.note(p, `${style}: the thief is still here`);
        if (++chaseTries > 4) throw new Error(`could not chase the thief on the ${style} floor`);
      }
      await takeStash();
      await p.shot(`mansion-${style}`);
      continue;
    }
    // ----- At an elevator: choose where next -----
    const visits = m.state.visits;
    const chased = visits.filter((v) => v.chased).length;
    const score = s.score;
    if (style && chased === 5 && score < 100) {
      gathered.add(style);
      if (await gather(p, d, s.levelId)) continue;
    }
    const door = m.elevators[style ? 1 : 0];
    await raw.travel(door.x - 5);
    await d.walk(door.x, { tolerance: 20 });
    await takeStash();
    if (!(await d.openPad())) {
      await book.note(p, 'the number pad did not open at the elevator');
      if (++routeTries > 4) throw new Error('could not use the elevator');
      continue;
    }
    const panel = (await d.manor()).panel;
    const from = s.levelId;
    if (chased === 5 && score >= 100) {
      await p.shot('mansion-race-offered');
      check('five floors and 100 points with real input, and the pad offers the roof race', panel.buttons.some((b) => b.id === 'race'), `score ${score}`);
      await d.click('race');
      await p.until(async () => !!(await p.menu()), 8000);
      return;
    }
    const open = visits.find((v) => !v.chased) ?? (chased === 5 ? visits.find((v) => !gathered.has(v.style)) : null);
    if (chased < 5 && !visits.some((v) => !v.chased)) {
      await d.type(String(FLOOR_NUMBERS[visits.length]));
      await d.goButton();
    } else if (open) await d.click(`known-${open.floor}`);
    else {
      await book.note(p, `all floors walked and only ${score} points`);
      throw new Error('could not reach 100 points in the Mansion');
    }
    if (!(await arrive(from))) await book.note(p, 'the elevator did not arrive');
  }
  throw new Error('the Mansion took more than 60 elevator stops');
}

// ----- The end -----

async function victory(p) {
  const seen = [];
  let words = [];
  const done = await p.until(async () => {
    const m = await p.menu();
    if (m?.scene !== 'VictoryScene') return false;
    if (!seen.includes(m.step)) seen.push(m.step);
    if (m.step === 'stats' && m.elapsed > 2500) {
      words = m.words;
      await p.shot('victory-stats');
    }
    if (m.step === 'end') return m.elapsed > 2500;
    if (m.elapsed > 2500) {
      const { width, height } = p.page.viewportSize();
      if (p.touch) await p.page.touchscreen.tap(width / 2, height / 2);
      else await p.page.keyboard.press('Enter');
      await p.wait(700);
    }
    return false;
  }, 180_000);
  await p.shot('victory-end');
  check('the victory scene is played to its last step', done, seen.join(' '));
  console.log(`      final stats: ${words.join(' | ')}`);
}

// ----- The whole journey -----

async function journey(browser, base, size) {
  const p = await player(browser, base, size);
  const book = ledger();
  const from = Date.now();
  const clean = await p.hook(() => ({
    query: window.location.search,
    brk: window.sessionStorage.getItem('coin-chase-dev-break'),
    pin: window.__mayaPlace ?? null,
    saves: window.localStorage.length,
  }));
  check('a clean start: no address options, no test switch for the break or Maya, no saved game', !clean.query && clean.brk === null && clean.pin === null && clean.saves === 0, JSON.stringify(clean));
  await p.guard();
  let breaks = 0;
  let finished = false;
  let idle = Date.now();
  try {
    while (!finished) {
      if (Date.now() - from > 105 * 60_000) throw new Error('105 minutes passed');
      const m = await p.menu();
      const s = m ? null : await p.state();
      if (m) {
        idle = Date.now();
        if (m.scene === 'Title') {
          await p.shot('title');
          await p.press('play');
        } else if (m.scene === 'Slots') {
          await p.press('new-0');
        } else if (m.scene === 'Customize') {
          await p.press('surprise');
          await p.press('start');
        } else if (m.scene === 'Intro') {
          await p.press('skip');
          await p.until(async () => (await p.menu())?.scene !== 'Intro', 8000);
        } else if (m.scene === 'Slides') await slides(p);
        else if (m.scene === 'Story') {
          const id = m.storyId;
          const done = /^world:(\w+):end$/.exec(id ?? '')?.[1];
          await skipStory(p);
          if (done && book.current?.name === done) await book.leave(p);
        } else if (m.scene === 'Break') await getReady(p, book, breaks++);
        else if (m.scene === 'VictoryScene') {
          await victory(p);
          finished = true;
        } else await p.wait(500);
        continue;
      }
      if (s?.peeking) await skipPeek(p);
      else if (s && !s.alerting && s.levelId === 'openingRace') await opening(p);
      else if (s && !s.alerting && s.levelId.startsWith('race:')) await thiefRace(p, book);
      else if (s && !s.alerting && (s.levelId === 'world:mansion' || s.levelId.startsWith('floor:'))) await mansion(p, book);
      else if (s && !s.alerting && s.levelId.startsWith('world:') && !(book.current?.called && s.levelId === `world:${book.current.name}`)) await world(p, book);
      else {
        if (Date.now() - idle > 60_000) throw new Error(`nothing to do for a minute: ${JSON.stringify(s)}`);
        await p.wait(200);
        continue;
      }
      idle = Date.now();
    }
  } catch (e) {
    await p.shot('stopped');
    check('the journey reaches the victory scene', false, e.message.split('\n').slice(0, 3).join(' '));
  }
  const total = Date.now() - from;
  const end = await p.hook(() => ({ state: window.__coinChase.session().state, keys: window.__keys, loads: window.__loads, shortcuts: window.__shortcuts }));
  check('the journey ends with all eight worlds finished', finished && end.state.worldIndex === 8, `world index ${end.state.worldIndex}`);
  check('no development shortcut was called and the page was loaded once', end.shortcuts.length === 0 && end.loads === 1, `${end.shortcuts.join() || 'none'}, ${end.loads} load`);
  if (p.touch) check('touch only: no key was pressed', end.keys === 0, `${end.keys} keydown events`);
  console.log(`\n      ${size}: total ${clockText(total)}; lives at the end ${end.state.lives}, lives lost ${end.state.stats.livesLost}, coins collected ${end.state.stats.coinsCollected}`);
  for (const w of book.worlds) {
    console.log(
      `      ${w.name.padEnd(8)} ${w.ms ? clockText(w.ms) : 'unfinished'}; coins ${w.coins ?? '?'}; lives lost ${w.lives ?? '?'}; break ${w.breakChoice || 'none'}; Maya ${w.maya}; race tries ${w.raceTries}; game overs ${w.gameOvers}; stuck ${w.stuck}`,
    );
  }
  for (const line of book.stuck) console.log(`      stuck: ${line}`);
  await p.context.close();
  return { total, book };
}

module.exports = { player, ledger, world, mansion, thiefRace, opening, SIZES };

if (require.main === module) {
  (async () => {
    const base = process.argv[2] || 'http://localhost:5173';
    const size = process.argv[3] || 'phone';
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    await journey(browser, base, size);
    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
