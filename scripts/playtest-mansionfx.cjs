/* Browser playtest of the Mansion's machinery: the elevator pad (keys and touch), floors by number, coins
   that stay taken, the escaping thief and the arrow, the house on the third floor visited, the race gate,
   a reload on a floor and the roof race. Uses the test:manor- levels.
   Usage: node scripts/playtest-mansionfx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
// The fixture (src/levels/testManor.ts).
const G = 420;
const LOBBY = { door: 300, coin: 520 };
const FLOOR = { door: 90, farDoor: 2150, thief: 1800, coins: [330, 364, 398], house: 1000, stash: 1100 };
const RACE_TOP = { x: 430, y: 440 };
const NUMBERS = [42, 7, 1000, 13, 500];
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function run(browser, tag, options) {
  const touch = !!options.hasTouch;
  const ok = (name, pass, detail) => check(`${tag}: ${name}`, pass, detail);
  const context = await browser.newContext(options);
  await pinMaya(context);
  await context.addInitScript(() => window.sessionStorage.setItem('coin-chase-dev-break', 'off')); // get-ready break: playtest-break.cjs
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  const load = async (query) => {
    await page.goto(`${BASE}/${query}`);
    await page.waitForFunction(() => window.__coinChase);
  };
  await load('?level=test:manor-lobby&manor=test');
  await page.waitForFunction(() => window.__coinChase.getState());

  const d = await driver(page, context, touch);
  const { state, teleport, wait, press, release, info } = d;
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const manor = () => hook(() => window.__coinChase.mansion());
  const session = () => hook(() => window.__coinChase.session().state);
  const menu = () => hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `mansion-${tag}-${name}.png`) });
  const poll = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await wait(30);
    }
    return false;
  };
  /** Waits until the level is running and settled: faded in, banner or not. */
  const arrived = async (levelId) => {
    const there = await poll(async () => {
      const s = await state();
      return !!s && s.levelId === levelId && s.onGround;
    });
    await wait(700);
    return there;
  };

  // ----- The pad -----
  const action = async () => {
    await press('action');
    await wait(90);
    await release('action');
  };
  const openPad = async (x) => {
    await teleport(x, G, 250);
    await action();
    const open = await poll(async () => !!(await manor()).panel, 3000);
    await wait(150);
    return open;
  };
  const button = async (id) => (await manor()).panel?.buttons.find((b) => b.id === id);
  const click = async (id) => {
    const b = await button(id);
    if (!b) throw new Error(`no pad button "${id}"`);
    if (touch) await page.touchscreen.tap(b.x, b.y);
    else await page.mouse.click(b.x, b.y);
    await wait(90);
  };
  const type = async (text) => {
    for (const digit of text) {
      if (touch) await click(digit);
      else {
        await page.keyboard.press(digit);
        await wait(40);
      }
    }
  };
  const go = async () => {
    if (touch) await click('go');
    else await page.keyboard.press('Enter');
    await wait(90);
  };
  const cancel = async () => {
    if (touch) await click('cancel');
    else await page.keyboard.press('Escape');
    await poll(async () => !(await manor()).panel, 2000);
  };
  /** Rides to a floor number from the elevator at `from`, and waits to be there. */
  const ride = async (number, from, style) => {
    await openPad(from);
    await type(String(number));
    await go();
    return arrived(`test:manor-floor-${style}`);
  };
  const sizes = async (label) => {
    const { panel } = await manor();
    const small = panel.buttons.filter((b) => b.w < 48 || b.h < 48);
    const out = panel.buttons.filter((b) => b.x - b.w / 2 < 0 || b.y - b.h / 2 < 0 || b.x + b.w / 2 > options.viewport.width || b.y + b.h / 2 > options.viewport.height);
    ok(`${label}: every pad button is at least 48 px and on screen`, !small.length && !out.length, `smallest ${Math.min(...panel.buttons.map((b) => Math.min(b.w, b.h))).toFixed(0)} px`);
  };

  /** The arrow badge must not sit on the direction pad or a button. */
  const clear = async (name) => {
    const { arrow } = await manor();
    const data = await info();
    const covered = data.buttons.filter(
      // The arrow is measured from the picture's corner; the controls are placed on the canvas.
      (b) => b.visible && Math.abs(b.x - data.view.picture.x - arrow.x) < b.size / 2 + 28 && Math.abs(b.y - arrow.y) < b.size / 2 + 28,
    );
    ok(`${name}: the arrow badge is clear of the pad and buttons, below the score`, arrow.y >= 100 && !covered.length, `${arrow.x.toFixed(0)},${arrow.y.toFixed(0)} ${covered.map((b) => b.name).join()}`);
  };

  /** Teleports near the thief and watches the escape. */
  const chase = async (shots) => {
    const phases = [];
    let shout = '';
    await teleport(FLOOR.thief - 140, G, 0);
    await poll(async () => {
      const m = await manor();
      const phase = m.thief?.phase;
      // The first look may still find the thief waiting.
      if (phase && phase !== 'waiting' && phases[phases.length - 1] !== phase) phases.push(phase);
      if (m.shout) shout = m.shout;
      if (shots && phase === 'startled' && !shots.done) {
        shots.done = true;
        await wait(250);
        await shot('shout');
      }
      return phase === 'gone';
    }, 12000);
    return { phases: phases.join(' '), shout };
  };

  // ----- The entrance hall -----
  await hook(() => window.__coinChase.useSlot(1));
  await arrived('test:manor-lobby');
  let m = await manor();
  const order = m.state.styleOrder;
  ok('the hall has an elevator, no thief and no floor number', m.floor === null && m.thief === null && m.floorPill === '' && m.elevators.length === 1);
  ok('the arrow marks the elevator in the hall', m.arrow?.target === 'elevator' && m.arrow.onScreen, JSON.stringify(m.arrow));
  const portal = await hook(() => window.__coinChase.portal());
  ok('the time portal in the hall is asleep', portal.present && portal.asleep);
  await shot('lobby');
  await teleport(LOBBY.coin, G);
  const lobbyCoins = (await session()).progress.collectedCoinIds;
  ok('a hall coin is collected', lobbyCoins.length === 1 && lobbyCoins[0] === 'manor:lobby:l0', lobbyCoins.join());

  ok('the action button at the elevator opens the pad', await openPad(LOBBY.door));
  await shot('pad-empty');
  await sizes('hall');
  const held = await state();
  if (!touch) {
    // D walks right in the level; the arrow keys belong to the pad's focus ring.
    await page.keyboard.down('KeyD');
    await wait(400);
    await page.keyboard.up('KeyD');
  } else await wait(400);
  ok('the level waits behind the pad', Math.abs((await state()).x - held.x) < 1);
  ok('the hall pad offers no floors and no race yet', !(await manor()).panel.buttons.some((b) => b.id.startsWith('known-') || b.id === 'race' || b.id === 'lobby'));
  await go();
  ok('Go with nothing typed asks for a number', (await manor()).panel.note === 'Type a floor number first.');
  await type('0');
  ok('a number cannot start with 0', (await manor()).panel.typed === '');
  await type('1001');
  await go();
  m = await manor();
  ok('1001 is turned down kindly', m.panel?.note === 'Pick a number from 1 to 1000.' && m.panel.typed === '' && m.state.visits.length === 0, m.panel?.note);
  await shot('pad-bad-number');
  await type('12');
  if (touch) await click('back');
  else await page.keyboard.press('Backspace');
  await wait(90);
  ok('backspace takes one digit off', (await manor()).panel.typed === '1');
  await cancel();
  await wait(250);
  const after = await state();
  ok('Cancel closes the pad and the game goes on (no pause menu)', !(await manor()).panel && !after.paused && after.levelId === 'test:manor-lobby');
  if (!touch) {
    await openPad(LOBBY.door);
    await type('3');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await wait(60);
    await shot('pad-focus');
    const focus = (await manor()).panel.focus;
    await page.keyboard.press('Enter');
    await wait(90);
    ok('Tab moves a ring and Enter presses that button', focus === '0' && (await manor()).panel.typed === '30', `focus ${focus}, typed ${(await manor()).panel.typed}`);
    await cancel();
  }

  // ----- Five numbers, five floors -----
  let far = false; // true once the floor's thief has gone by the far door
  const seen = [];
  for (let i = 0; i < NUMBERS.length; i++) {
    const [number, style] = [NUMBERS[i], order[i]];
    const from = i === 0 ? LOBBY.door : far ? FLOOR.farDoor : FLOOR.door;
    const there = await ride(number, from, style);
    m = await manor();
    seen.push(m.floor);
    ok(`floor ${number} is the ${style}, shown as "Floor ${number}"`, there && m.floor === style && m.floorPill === `Floor ${number}` && m.state.visits.length === i + 1, `${m.floor}, ${m.floorPill}`);
    ok(`floor ${number}: the thief waits and the arrow points right, off screen`, m.thief?.phase === 'waiting' && m.arrow?.target === 'thief' && !m.arrow.onScreen && Math.abs(m.arrow.angle) < 0.3, JSON.stringify(m.arrow));
    ok(`floor ${number}: the thief's house is ${i === 2 ? 'here' : 'not here'}`, m.setPiece === (i === 2));
    if (i === 0) {
      await shot('floor-arrive');
      await clear('pointing right');
      for (const x of FLOOR.coins) await teleport(x, G, 250);
      ok('floor coins are collected under the floor\'s own name', (await session()).progress.collectedCoinIds.filter((c) => c.startsWith(`manor:${style}:`)).length >= 3);
      await teleport(FLOOR.thief - 330, G, 900);
      const near = await manor();
      ok('on screen, a marker sits above the thief', near.arrow?.onScreen && near.arrow.target === 'thief' && near.thief.phase === 'waiting' && near.arrow.y < G - 56 && near.arrow.y > G - 110, JSON.stringify(near.arrow));
      await shot('thief-waiting');
    }
    if (i === 2) {
      const score = (await session()).score;
      await teleport(FLOOR.house, G, 900);
      await shot('house');
      await teleport(FLOOR.stash, G, 300);
      await action();
      const taken = await poll(async () => (await session()).progress.stashTaken, 3000);
      await wait(600);
      ok('the stash in the house is worth 50', taken && (await session()).score === score + 50, `${score} to ${(await session()).score}`);
    }
    const result = await chase(i === 0 ? { done: false } : null);
    far = true;
    m = await manor();
    ok(`floor ${number}: the thief shouts, runs to the elevator and leaves`, result.phases === 'startled running boarding gone' && result.shout.length > 0, `${result.phases}, "${result.shout}"`);
    ok(`floor ${number}: marked chased, the arrow now points to the elevator`, m.state.visits[i].chased && m.arrow?.target === 'elevator', JSON.stringify(m.arrow));
    if (i === 0) {
      await shot('thief-gone');
      await teleport(900, G, 900);
      const left = await manor();
      ok('far from both doors the arrow points to the nearer one, off screen', !left.arrow?.onScreen && left.arrow.target === 'elevator' && Math.abs(Math.abs(left.arrow.angle) - Math.PI) < 0.3, JSON.stringify(left.arrow));
      await shot('arrow-elevator');
      await clear('pointing left');
      await openPad(FLOOR.door);
      await sizes('one floor');
      await cancel();
      await hook(() => window.__coinChase.setScore(120));
      await openPad(FLOOR.door);
      m = await manor();
      ok('100 coins but one floor of five: no race', !m.panel.buttons.some((b) => b.id === 'race') && m.panel.words.includes('Chase Nib off all 5 floors first: 1 of 5 done.'));
      await cancel();
      await hook(() => window.__coinChase.setScore(20));
    }
    // A thief gone by the far door: the next ride is from there.
    await teleport(FLOOR.farDoor, G, 250);
  }
  ok('five numbers gave five different floors', new Set(seen).size === 5, seen.join(' '));

  // ----- All five played -----
  await openPad(FLOOR.farDoor);
  await type('99');
  await go();
  m = await manor();
  ok('a sixth new number is locked up, kindly', m.panel?.note === 'That floor is locked up tight. Try one you know!' && m.state.visits.length === 5, m.panel?.note);
  const ids = m.panel.buttons.map((b) => b.id);
  ok('the pad lists the five known floors and the hall', NUMBERS.every((n) => ids.includes(`known-${n}`)) && ids.includes('lobby'), ids.join(' '));
  ok('the floor the hero is on cannot be chosen', m.panel.buttons.find((b) => b.id === `known-${NUMBERS[4]}`).disabled);
  await sizes('five floors');
  await shot('pad-five-floors');
  await cancel();

  await hook(() => window.__coinChase.setScore(99));
  await openPad(FLOOR.farDoor);
  m = await manor();
  ok('five floors but 99 coins: no race, and the pad says why', !m.panel.buttons.some((b) => b.id === 'race') && m.panel.words.includes('You need 1 more coin for the roof race. Look around the floors!'));
  await shot('gate-closed');
  await cancel();

  // ----- Going back by number -----
  await openPad(FLOOR.farDoor);
  await click(`known-${NUMBERS[0]}`);
  await arrived(`test:manor-floor-${order[0]}`);
  m = await manor();
  let s = await session();
  ok('a known floor button goes back to that floor', m.floor === order[0] && m.floorPill === `Floor ${NUMBERS[0]}` && s.mansion.visits.length === 5);
  ok('on a chased floor there is no thief and the arrow points to the elevator', m.thief === null && m.arrow?.target === 'elevator' && !m.setPiece);
  const taken = s.progress.collectedCoinIds.filter((c) => c.startsWith(`manor:${order[0]}:`)).length;
  const left = (await hook(() => window.__coinChase.elements())).coins.length;
  ok('coins taken there stay taken', taken >= 3 && left === 15 - taken, `${taken} taken, ${left} left`);
  await ride(NUMBERS[2], FLOOR.door, order[2]);
  const score = (await session()).score;
  await teleport(FLOOR.stash, G, 300);
  await action();
  await wait(500);
  m = await manor();
  s = await session();
  ok('typing the third number again: the house is still there and the stash stays taken', m.setPiece && s.progress.stashTaken && s.score === score);
  await openPad(FLOOR.door);
  await click('lobby');
  await arrived('test:manor-lobby');
  ok('the Hall button goes down to the entrance hall, floor coins and hall coins kept', (await manor()).floor === null && (await session()).progress.collectedCoinIds.includes('manor:lobby:l0'));

  // ----- A reload on a floor -----
  await ride(NUMBERS[1], LOBBY.door, order[1]);
  const before = await session();
  await load('?manor=test');
  await wait(500);
  const resumed = await hook(() => window.__coinChase.resumeSlot(1));
  await arrived(`test:manor-floor-${order[1]}`);
  const back = await state();
  const now = await session();
  ok('after a reload the hero is back on the same floor, on safe ground', resumed && back.levelId === `test:manor-floor-${order[1]}` && back.onGround && Math.abs(back.x - 150) < 80, `${back.levelId}, x ${back.x}`);
  ok('with the floor number, score, lives, coins and chased floors', (await manor()).floorPill === `Floor ${NUMBERS[1]}` && now.score === before.score && now.lives === before.lives && now.progress.collectedCoinIds.length === before.progress.collectedCoinIds.length && now.mansion.visits.every((v) => v.chased));

  // ----- The roof race -----
  await hook(() => window.__coinChase.setScore(100));
  await openPad(FLOOR.door);
  m = await manor();
  ok('five floors chased and 100 coins: the race is offered', m.panel.buttons.some((b) => b.id === 'race'));
  await shot('gate-open');
  await click('race');
  const told = await poll(async () => (await menu())?.storyId === 'race:mansion:start', 4000);
  ok('the race starts with its story', told, (await menu())?.storyId);
  const racing = async () => (await hook(() => window.__coinChase.race.state()))?.phase;
  await wait(300);
  await page.keyboard.press('Enter');
  const counting = await poll(async () => {
    const st = await state();
    if (st?.levelId !== 'test:manor-race') return false;
    if (st.peeking) await page.keyboard.press('Enter');
    return (await racing()) === 'countdown' && !st.peeking;
  }, 15000);
  ok('then the roof race', counting);
  const start = await session();
  await hook(() => {
    window.__coinChase.race.setSpeedMultiplier(6);
    window.__coinChase.race.skipCountdown();
  });
  const lost = await poll(async () => (await session()).lives === start.lives - 1, 15000);
  const again = await poll(async () => (await racing()) === 'countdown' && (await session()).progress.raceActive, 15000);
  ok('a lost race costs a life and 10 coins and starts again', lost && again && (await session()).score === start.score - 10);
  await shot('race');
  await hook(() => {
    window.__coinChase.race.setSpeedMultiplier(0.01);
    window.__coinChase.race.skipCountdown();
  });
  await poll(async () => (await racing()) === 'running', 6000);
  await teleport(RACE_TOP.x, RACE_TOP.y, 400);
  const ended = await poll(async () => {
    if ((await menu())?.storyId === 'world:mansion:end') return true;
    await page.keyboard.press('Enter');
    await wait(300);
    return false;
  }, 15000);
  ok('winning plays the ending story', ended, (await menu())?.storyId);
  const victory = await poll(async () => {
    if ((await menu())?.scene === 'VictoryScene') return true;
    await page.keyboard.press('Enter');
    await wait(300);
    return false;
  }, 15000);
  ok('and then the victory scene', victory, (await menu())?.scene);

  // ----- A game over on a floor -----
  await load('?level=test:manor-floor-attic&manor=test&floor=8&lives=1');
  await arrived('test:manor-floor-attic');
  await hook(() => window.__coinChase.hurt());
  const home = await arrived('test:manor-lobby');
  s = await session();
  ok('a game over on a floor goes back to the hall with the floors forgotten', home && s.mansion.visits.length === 0 && s.mansion.currentFloor === null);
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    await run(browser, 'desktop', DESKTOP);
    await run(browser, 'phone', PHONE);
  } finally {
    await browser.close();
  }
  check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
