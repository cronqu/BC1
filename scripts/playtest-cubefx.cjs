/* Browser playtest of the Cube world's turning rooms (the fixture level test:cube).
   Usage: node scripts/playtest-cubefx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const G = 420;
const CELL = 52;
// The fixture's three rooms (left edges). Every room is 9 cubes across with its top at 4.
const ROOMS = { A: 420, B: 1300, C: 2200 };
const TOP = 4;
const INDEX = { A: 0, B: 1, C: 2 };
const col = (room, c) => ROOMS[room] + c * CELL + CELL / 2;
const feet = (row) => TOP + (row + 1) * CELL;
// The same in every orientation: a step on the floor and, beside it, the block under the middle switch.
const STEP = { col: 3, y: feet(6) };
const PERCH = { col: 4, y: feet(5) };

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

/** Watches every frame for the hero's box ever being inside a cube. */
const watch = (page) =>
  page.evaluate(() => {
    window.__inCube = [];
    const tick = () => {
      requestAnimationFrame(tick);
      let s, rooms;
      try {
        s = window.__coinChase.getState();
        rooms = window.__coinChase.cube();
      } catch {
        return;
      }
      if (!s) return;
      for (const room of rooms) {
        if (room.turning) continue;
        room.rows.forEach((row, r) =>
          [...row].forEach((char, c) => {
            if (char !== '#' && char !== '^') return;
            const x = room.rect.x + c * room.cell;
            const y = room.rect.y + r * room.cell;
            const slack = 2;
            if (s.x + 14 - slack > x && s.x - 14 + slack < x + room.cell && s.y - slack > y && s.y - 44 + slack < y + room.cell) {
              window.__inCube.push(`${room.id} o${room.orientation} ${r},${c} at ${s.x.toFixed(1)},${s.y.toFixed(1)}`);
            }
          }),
        );
      }
    };
    tick();
  });

async function helpers(page, context, touch = false) {
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const rooms = () => hook(() => window.__coinChase.cube());
  const room = async (name) => (await rooms())[INDEX[name]];
  const session = () => hook(() => window.__coinChase.session().state);
  const messages = () => hook(() => window.__coinChase.messages());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `cube-${name}.png`) });
  const waitFor = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await d.wait(16);
    }
    return false;
  };
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(8);
    });
  const fresh = async () => {
    await d.releaseAll();
    await hook(() => window.__coinChase.newGame('test:cube'));
    await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'test:cube');
    await d.wait(400);
  };
  const settled = (name) =>
    waitFor(async () => {
      const r = await room(name);
      return !r.turning && !r.cooling && (await d.state()).onGround;
    });
  /** Presses "use" with real input and waits for the turn to end and the hero to land. */
  const turn = async (name, during) => {
    await settled(name);
    const before = (await room(name)).orientation;
    await d.tap('action');
    const began = await waitFor(async () => {
      const r = await room(name);
      return r.turning || r.orientation !== before;
    }, 1500);
    if (during) await during();
    await settled(name);
    return began && (await room(name)).orientation !== before;
  };
  /**
   * From the floor left of the step, up the step and onto the block under the middle switch, as a
   * player would: after a jump that goes elsewhere, look where you are and carry on from there.
   */
  const toPerch = async (name) => {
    // Room A's ledge is two cubes wide, so aim a little further along it.
    const aim = col(name, PERCH.col) + (name === 'A' ? 20 : 0);
    for (let attempt = 0; attempt < 6; attempt++) {
      const at = await d.state();
      if (Math.abs(at.y - PERCH.y) < 3 && at.x > col(name, PERCH.col) - CELL / 2) {
        // Close enough to the switch.
        return at.x - col(name, PERCH.col) < 30 || d.walk(col(name, PERCH.col) + 12, { tolerance: 14 });
      }
      // A hop can carry over the block and come down on the floor beyond the step, with no way back by walking.
      if (Math.abs(at.y - G) < 3 && at.x > col(name, STEP.col) + CELL / 2) return false;
      if (Math.abs(at.y - STEP.y) < 3 && Math.abs(at.x - col(name, STEP.col)) < CELL) await d.hop(aim, PERCH.y);
      else {
        await d.walk(col(name, 2) - 36, { tolerance: 14 });
        await d.hop(col(name, STEP.col), STEP.y);
      }
    }
    return false;
  };
  return { ...d, hook, rooms, room, session, messages, shot, waitFor, calm, fresh, settled, turn, toPerch };
}

/** Is the saved spot fair in the room as it stands now? */
function safeProblem(room, safe) {
  const c = Math.floor((safe.x - room.rect.x) / room.cell);
  const r = Math.floor((safe.y - 1 - room.rect.y) / room.cell);
  const at = (row, column) => room.rows[row]?.[column];
  if (at(r, c) === undefined) return 'outside the room';
  if (at(r, c) === '#' || at(r, c) === '^') return 'inside a cube';
  if (at(r + 1, c) !== '#') return 'not on a cube';
  if ([at(r, c - 1), at(r, c + 1), at(r - 1, c)].includes('^')) return 'beside prickles';
  if (Math.abs(safe.x - (room.rect.x + (c + 0.5) * room.cell)) > 0.5) return 'not in the middle of its cube';
  return '';
}

const coinIds = (room) => room.coins.map((c) => c.id);

/** Rooms A, B and C from entry to exit with real keys. */
async function solve(browser) {
  const { context, page } = await open(browser, 'solve', DESKTOP, '?level=test:cube');
  const t = await helpers(page, context);
  await t.calm();
  await watch(page);

  // ----- Room A: one turn -----
  const a0 = await t.room('A');
  check('room A starts as written, with its way out high up', a0.orientation === 0 && a0.rows[7][8] === '#' && a0.rows[0][7] === '.');
  check('walking in on the left', (await t.walk(col('A', 2) - 4, { tolerance: 14 })) && (await t.state()).y === G, `x ${(await t.state()).x.toFixed(0)}`);
  await t.wait(900);
  const cam = (await t.elements()).camera;
  const rect = (await t.room('A')).rect;
  check('the view holds the whole room', rect.x >= cam.x && rect.x + rect.w <= cam.x + cam.width && Math.abs(cam.x + cam.width / 2 - (rect.x + rect.w / 2)) < 12, `view ${cam.x.toFixed(0)} to ${(cam.x + cam.width).toFixed(0)}, room ${rect.x} to ${rect.x + rect.w}`);
  check('the switch does nothing from the floor', (await t.tap('action'), await t.wait(500), (await t.room('A')).orientation === 0));
  check('up the step to the switch', await t.toPerch('A'));
  await t.wait(200);
  const hint = await t.messages();
  check('a hint says how to turn the room', /turn the room/i.test(hint.hint), hint.hint);
  await t.shot('roomA-before');

  // In the air, the switch does not work.
  await t.press('jump');
  await t.wait(120);
  const air = await t.state();
  await t.tap('action');
  await t.release('jump');
  await t.wait(200);
  check('the switch cannot be used in the air', !air.onGround && (await t.room('A')).orientation === 0);
  await t.settled('A');

  // While the room turns: hold right and press jump.
  // Every frame of the turn, noted from inside the page.
  await t.hook(() => {
    window.__turn = [];
    const tick = () => {
      const r = window.__coinChase.cube()[0];
      if (r.turning) {
        const s = window.__coinChase.getState();
        window.__turn.push({ x: s.x, y: s.y, p: r.progress });
      } else if (window.__turn.length) return;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const turned = await t.turn('A', async () => {
    await t.press('right');
    await t.press('jump');
    // Let go before the end, so nothing is left held when the hero is free again.
    await t.waitFor(async () => !(await t.room('A')).turning || (await t.room('A')).progress > 0.4, 2000);
    await t.release('jump');
    await t.release('right');
  });
  const samples = await t.hook(() => window.__turn);
  const still = samples.every((q) => q.x === samples[0].x && q.y === samples[0].y);
  check('the switch turns the room clockwise', turned && (await t.room('A')).orientation === 1);
  check('the hero is held still while it turns, whatever is pressed', samples.length > 10 && still, `${samples.length} frames`);
  const landed = await t.state();
  check('no jump pressed during the turn comes out after it', landed.onGround && Math.abs(landed.vy) < 60, `vy ${landed.vy.toFixed(0)}`);
  const a1 = await t.room('A');
  check('the way out is now at floor level on the right', a1.rows[7][8] === '.' && a1.rows[7][0] === '#');
  check('the spot to come back to is where the hero landed', safeProblem(a1, landed.safe) === '' && Math.abs(landed.safe.y - landed.y) < 2 && Math.abs(landed.safe.x - landed.x) < 27, `safe ${landed.safe.x},${landed.safe.y}, hero ${landed.x.toFixed(0)},${landed.y.toFixed(0)} ${safeProblem(a1, landed.safe)}`);
  await t.shot('roomA-after');
  // Over the switch block and down the far side. A hop that misses can land underneath it, already on the way out.
  await t.toPerch('A');
  const out = await t.walk(ROOMS.A + 9 * CELL + 70);
  const past = await t.state();
  check('room A: out of the right side', out && past.x > ROOMS.A + 9 * CELL && past.y === G && past.lives === 8, `x ${past.x.toFixed(0)}`);

  // A saved game: the spot is outside the room, and coming back to it the way back is open.
  const saved = (await t.session()).progress.safeGround;
  check('a saved game never keeps a spot inside a room', !saved || Object.values(ROOMS).every((x) => saved.x < x || saved.x > x + 9 * CELL), saved ? `${saved.x.toFixed(0)},${saved.y}` : 'none');

  // ----- Room B: two turns, and coins that need them -----
  await t.teleport(ROOMS.B - 60);
  await t.walk(col('B', 2) - 4, { tolerance: 14 });
  await t.wait(700);
  const b0 = await t.room('B');
  const top = ['m-roomB-1-1', 'm-roomB-1-7'];
  check('room B starts with two coins out of reach', top.every((id) => coinIds(b0).includes(id)) && b0.rows[7][8] === '#');
  await t.shot('roomB-before');
  await t.toPerch('B');
  const perchCoin = 'm-roomB-5-4';
  check('the coin by the switch is picked up', !coinIds(await t.room('B')).includes(perchCoin));
  const collected = (await t.session()).progress.collectedCoinIds.length;
  await t.turn('B');
  const b1 = await t.room('B');
  check('after one turn there is still no way out on the right', b1.orientation === 1 && b1.rows[7][8] === '#');
  await t.toPerch('B');
  await t.turn('B', async () => {
    await t.waitFor(async () => (await t.room('B')).progress > 0.3, 2000);
    await t.shot('roomB-mid');
  });
  const b2 = await t.room('B');
  check('after two turns the way out is on the floor', b2.orientation === 2 && b2.rows[7][8] === '.');
  check('a collected coin stays collected through turns', !coinIds(b2).includes(perchCoin) && (await t.session()).progress.collectedCoinIds.length >= collected);
  await t.shot('roomB-after');
  const left = await t.walk(col('B', 1), { tolerance: 16 });
  check('a coin that was up high is now picked up on the floor', left && !coinIds(await t.room('B')).includes('m-roomB-1-7'));
  await t.toPerch('B');
  const outB = await t.walk(ROOMS.B + 9 * CELL + 70);
  const endB = await t.room('B');
  const pb = await t.state();
  check('room B: out of the right side, both high coins collected', outB && pb.x > ROOMS.B + 9 * CELL && pb.y === G && pb.lives === 8 && top.every((id) => !coinIds(endB).includes(id)), `x ${pb.x.toFixed(0)}`);

  // ----- Room C: a prickly cube and both switches -----
  await t.teleport(ROOMS.C - 60);
  await t.walk(col('C', 2) - 4, { tolerance: 14 });
  await t.wait(700);
  // Inside the door there is a gap in the floor (a door, once the room turns), with a sill over it.
  await t.teleport(col('C', 1), G, 500);
  const sill = await t.state();
  check('a gap in the floor can be stood on', sill.onGround && sill.y === G && (await t.room('C')).rows[8][1] === '.', `${sill.x.toFixed(0)},${sill.y}`);
  await t.walk(col('C', 2) - 4, { tolerance: 14 });
  const c0 = await t.room('C');
  check('room C has a switch for each way round', c0.switches.map((s) => s.turn).sort().join() === '-1,1');
  await t.shot('roomC-before');
  await t.toPerch('C');
  await t.walk(col('C', 6), { tolerance: 12 });
  await t.turn('C');
  const c3 = await t.room('C');
  check('the other switch turns counter-clockwise', c3.orientation === 3 && c3.rows[7][8] === '.', `orientation ${c3.orientation}`);
  await t.shot('roomC-after');
  await t.hop(col('C', 6), feet(3));
  await t.walk(col('C', 4), { tolerance: 16 }); // off the far end of the ledge before going right
  const outC = await t.walk(ROOMS.C + 9 * CELL + 70);
  const pc = await t.state();
  check('room C: out of the right side without a lost life', outC && pc.x > ROOMS.C + 9 * CELL && pc.y === G && pc.lives === 8, `x ${pc.x.toFixed(0)}, lives ${pc.lives}`);

  // Back past a room: a game saved beyond it reopens with the way back open.
  await t.hook((x) => {
    // The saved spot, as a loaded game would have it.
    window.__coinChase.session().state.progress.safeGround = { x, y: 420 };
    window.__coinChase.startLevel('test:cube');
  }, ROOMS.B + 9 * CELL + 90);
  await t.wait(700);
  check('the game starts again from the saved spot', Math.abs((await t.state()).x - (ROOMS.B + 9 * CELL + 90)) < 1, `x ${(await t.state()).x.toFixed(0)}`);
  const after = await t.rooms();
  check('loading a save beyond two rooms leaves their right doors open', after[0].rows[7][8] === '.' && after[1].rows[7][8] === '.' && after[2].orientation === 0, after.map((r) => r.orientation).join());

  const inside = await t.hook(() => window.__inCube);
  check('the hero was never inside a cube', inside.length === 0, inside.slice(0, 3).join(' | '));
  await context.close();
}

/** Landing, walking, a coin and a lost life in each of the four orientations (room C). */
async function orientations(browser) {
  const { context, page } = await open(browser, 'orientations', DESKTOP, '?level=test:cube');
  const t = await helpers(page, context);
  await watch(page);
  const C = ROOMS.C;
  // For each orientation: a coin on the floor, the spot to walk to it from, and a way onto the prickles.
  const plans = [
    { o: 0, turns: 4, coin: 'o-roomC-7-1', from: [col('C', 0), G], key: 'right', prick: { from: [col('C', 6), feet(3)], key: 'right' } },
    { o: 1, turns: 1, coin: 'o-roomC-1-7', from: [col('C', 6), G], key: 'right', prick: { from: [col('C', 5) + 8, G], key: 'left' } },
    { o: 2, turns: 2, coin: 'o-roomC-1-7', from: [col('C', 2), G], key: 'left', prick: { from: [col('C', 1), G], key: 'jump' } }, // jump up into it
    { o: 3, turns: 3, coin: 'o-roomC-7-1', from: [col('C', 6), G], key: 'right', prick: { from: [col('C', 3) + 8, feet(1)], key: 'right', settle: 0 } }, // beside it, in the air
  ];
  for (const plan of plans) {
    await t.fresh();
    await t.calm();
    for (let i = 0; i < plan.turns; i++) {
      await t.teleport(col('C', PERCH.col), PERCH.y, 500);
      await t.turn('C');
    }
    const tag = `orientation ${plan.o}`;
    const here = await t.room('C');
    const s = await t.state();
    check(`${tag}: the hero lands`, here.orientation === plan.o && s.onGround && s.x > C && s.x < C + 9 * CELL, `o${here.orientation}, ${s.x.toFixed(0)},${s.y}`);
    check(`${tag}: the spot to come back to is fair`, safeProblem(here, s.safe) === '', `${s.safe.x},${s.safe.y} ${safeProblem(here, s.safe)}`);

    // Right still means right.
    await t.teleport(col('C', 5), G, 400);
    const before = (await t.state()).x;
    await t.press('right');
    const moved = await t.waitFor(async () => (await t.state()).x > before + 30, 2500);
    await t.release('right');
    check(`${tag}: walks right when right is pressed`, moved);

    await t.teleport(plan.from[0], plan.from[1], 400);
    const had = coinIds(await t.room('C'));
    await t.press(plan.key);
    const got = await t.waitFor(async () => !coinIds(await t.room('C')).includes(plan.coin), 2500);
    await t.release(plan.key);
    check(`${tag}: picks up a coin`, got && (had.includes(plan.coin) || plan.o === 0), plan.coin);

    await t.settled('C');
    await t.calm();
    await t.teleport(plan.prick.from[0], plan.prick.from[1], plan.prick.settle ?? 250);
    await t.press(plan.prick.key);
    const hurt = await t.waitFor(async () => (await t.state()).lives === 7, 3000);
    await t.release(plan.prick.key);
    await t.waitFor(async () => (await t.state()).invulnerable, 3000);
    await t.wait(500);
    const back = await t.state();
    const now = await t.room('C');
    check(`${tag}: the prickly cube costs a life`, hurt && back.score === 0);
    check(`${tag}: comes back on safe ground in the room`, back.onGround && back.lives === 7 && now.orientation === plan.o && safeProblem(now, { x: back.safe.x, y: back.safe.y }) === '' && Math.abs(back.y - back.safe.y) < 2 && back.x > C && back.x < C + 9 * CELL, `${back.x.toFixed(0)},${back.y} ${safeProblem(now, back.safe)}`);
    await t.shot(`roomC-orientation-${plan.o}`);
  }

  // Four turns: the collected coin stays away, the rest are where they started; and the cool-down.
  await t.fresh();
  await t.calm();
  await t.teleport(col('C', PERCH.col), PERCH.y, 500);
  const start = await t.room('C');
  check('the coin by the middle switch is picked up', !coinIds(start).includes('o-roomC-5-4'));
  for (let i = 0; i < 4; i++) {
    await t.teleport(col('C', PERCH.col), PERCH.y, 500);
    await t.turn('C');
  }
  const full = await t.room('C');
  check('after four turns everything is back, and the collected coin is not', full.orientation === 0 && full.rows.join() === start.rows.join() && JSON.stringify(full.coins) === JSON.stringify(start.coins), coinIds(full).join(' '));

  await t.teleport(col('C', PERCH.col), PERCH.y, 500);
  await t.settled('C');
  await t.tap('action');
  await t.waitFor(async () => !(await t.room('C')).turning && (await t.room('C')).orientation === 1, 3000);
  await t.teleport(col('C', PERCH.col), PERCH.y, 0);
  const cooling = (await t.room('C')).cooling;
  await t.tap('action');
  const ignored = !(await t.room('C')).turning;
  check('a switch rests for a moment after a turn', cooling && ignored);
  const inside = await t.hook(() => window.__inCube);
  check('the hero was never inside a cube (every orientation)', inside.length === 0, inside.slice(0, 3).join(' | '));
  await context.close();
}

/** Reduced motion: a quick fade instead of the spin. */
async function fade(browser) {
  const { context, page } = await open(browser, 'fade', DESKTOP, '?level=test:cube');
  const t = await helpers(page, context);
  await t.calm();
  await t.hook(() => window.__coinChase.forceReducedMotion(true));
  await t.teleport(col('A', PERCH.col), PERCH.y, 900);
  // Watch every frame from inside the page.
  const seen = t.hook(
    () =>
      new Promise((resolve) => {
        let fading = false;
        let spun = false;
        let frames = 0;
        let start = null;
        const tick = (now) => {
          const r = window.__coinChase.cube()[0];
          if (r.turning) {
            start ??= now;
            frames += 1;
            fading ||= r.fading;
            spun ||= !r.fading;
          } else if (start !== null) return resolve({ fading, spun, frames, ms: now - start, o: r.orientation });
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await t.tap('action');
  const result = await seen;
  await t.settled('A');
  const s = await t.state();
  check('with reduced motion the room fades instead of spinning', result.fading && !result.spun && result.o === 1 && s.onGround, `${result.frames} frames, ${result.ms.toFixed(0)} ms`);
  await t.shot('fade-after');
  const rows = (await t.room('A')).rows;
  check('the faded turn puts everything in the same places', rows[7][8] === '.' && (await t.room('A')).coins.length > 0);
  await context.close();
}

/** Touch at phone size: the pad, the hand button and the whole room on screen. */
async function phone(browser) {
  const { context, page } = await open(browser, 'phone', PHONE, '?level=test:cube');
  await page.touchscreen.tap(422, 195); // any touch brings up the buttons
  const t = await helpers(page, context, true);
  await t.calm();
  await watch(page);
  await t.walk(col('A', 2) - 4, { tolerance: 14 });
  await t.wait(800);
  const info = await t.info();
  const cam = await t.hook(() => window.__coinChase.elements().camera);
  const r = (await t.room('A')).rect;
  const buttons = Object.fromEntries(info.buttons.map((b) => [b.name, b]));
  const screen = { left: r.x - cam.x, right: r.x + r.w - cam.x };
  check('[phone] the whole room is on screen', screen.left >= 0 && screen.right <= info.view.width && r.y >= 0 && r.y + r.h <= info.view.height, `${screen.left.toFixed(0)} to ${screen.right.toFixed(0)} of ${info.view.width.toFixed(0)}`);
  const pad = buttons.pad;
  check('[phone] the pad and the jump and hand buttons sit clear of the room', pad.x + pad.size / 2 <= screen.left && buttons.action.x - buttons.action.size / 2 >= screen.right && buttons.jump.x - buttons.jump.size / 2 >= screen.right);
  const k = (await page.locator('canvas').boundingBox()).width / info.view.width;
  check('[phone] the buttons are at least 48 CSS px', [buttons.action, buttons.jump, pad].every((b) => b.size * k >= 48), `hand ${(buttons.action.size * k).toFixed(0)} px`);
  check('[phone] the hand button is dim away from the switch', !buttons.action.enabled);
  await t.shot('phone-roomA-before');
  // The hint shows once and fades after a while, so note it whenever it appears.
  await t.hook(() => {
    window.__hint = '';
    const tick = () => {
      const { hint } = window.__coinChase.messages();
      if (/turn the room/i.test(hint)) window.__hint = hint;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const up = await t.toPerch('A');
  await t.wait(300);
  const lit = (await t.info()).buttons.find((b) => b.name === 'action');
  const hint = await t.hook(() => window.__hint);
  check('[phone] the hand button lights up by the switch, with a touch hint', up && lit.enabled && /hand button to turn/i.test(hint), `on the block ${up}, lit ${lit.enabled}, "${hint}"`);
  const turned = await t.turn('A');
  check('[phone] tapping it turns the room', turned && (await t.room('A')).orientation === 1);
  await t.shot('phone-roomA-after');
  await t.toPerch('A');
  const out = await t.walk(ROOMS.A + 9 * CELL + 70);
  const left = await t.state();
  check('[phone] and out of the right side by touch', out && left.x > ROOMS.A + 9 * CELL && left.y === G, `x ${left.x.toFixed(0)}, y ${left.y.toFixed(0)}`);
  check('[phone] the hero was never inside a cube', (await t.hook(() => window.__inCube)).length === 0);
  await context.close();
}

/** The earlier worlds have no turning rooms and play as before. */
async function others(browser) {
  for (const id of ['world:ice', 'world:desert', 'world:normal']) {
    const { context, page } = await open(browser, id, DESKTOP, `?level=${id}`);
    const t = await helpers(page, context);
    const rooms = await t.rooms();
    const level = await t.info();
    const s = await t.state();
    await t.press('right');
    const moved = await t.waitFor(async () => (await t.state()).x > s.x + 60, 3000);
    await t.release('right');
    await t.wait(300);
    const cam = (await t.elements()).camera;
    const now = await t.state();
    const follows = now.x - cam.x > 0 && now.x - cam.x < cam.width;
    check(`${id}: no turning rooms, same coins, walking and camera as before`, rooms.length === 0 && s.coinsLeft === level.coins.length && moved && follows, `${s.coinsLeft} coins`);
    await context.close();
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const [label, run] of Object.entries({ solve, orientations, fade, phone, others })) {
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
