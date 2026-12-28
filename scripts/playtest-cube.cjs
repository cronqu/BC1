/* Browser playtest of World 5, the Cube world. Usage: node scripts/playtest-cube.cjs [base URL]
   ONLY=data,effects,route,... runs some parts. Real keys (or touches) do the playing; rooms are
   walked by following the room solver's next step from wherever the hero actually is. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const WORLD = '?level=world:cube';
const G = 420;
const results = [];
const errors = [];
const at = (storey) => 1730 - storey * 170; // race ledges

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function open(browser, label, options, query = WORLD, touch = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase);
  await page.waitForTimeout(700);
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const session = () => hook(() => window.__coinChase.session().state);
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `cubeworld-${name}.png`) });
  const go = async (q = WORLD) => {
    await d.releaseAll();
    await page.goto(`${BASE}/${q}`);
    await page.waitForFunction(() => window.__coinChase?.getState());
    await d.wait(800);
  };
  const poll = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await d.wait(16);
    }
    return false;
  };

  /**
   * Runs towards x with real input: jumps at the listed places, over helpers, and again whenever
   * something solid has stopped them. Returns false if a life was lost or time ran out.
   */
  const travel = async (target, { jumps = [], ms = 30000 } = {}) => {
    const first = await d.state();
    const dir = Math.sign(target - first.x) || 1;
    const todo = [...jumps];
    const end = Date.now() + ms;
    let jumpUntil = 0;
    let still = 0;
    let ok = false;
    while (Date.now() < end) {
      const { s, e } = await hook(() => ({ s: window.__coinChase.getState(), e: window.__coinChase.elements() }));
      if (s.lives < first.lives || s.alerting || s.levelId !== first.levelId) break;
      if ((target - s.x) * dir <= 0) {
        ok = true;
        break;
      }
      const helper = e.helpers.some((h) => {
        const a = (h.x - s.x) * dir;
        return a > 30 && a < 95 && Math.abs(h.y - s.y) < 10;
      });
      const listed = todo.length && (s.x - todo[0]) * dir >= -20;
      still = s.onGround && Math.abs(s.vx) < 35 ? still + 1 : 0;
      await d.steer(dir);
      if (s.onGround && (listed || helper || still > 4) && Date.now() > jumpUntil) {
        if (listed) todo.shift();
        still = 0;
        await d.release('jump');
        await d.press('jump');
        jumpUntil = Date.now() + 450;
      } else if (Date.now() > jumpUntil && s.onGround) await d.release('jump');
    }
    await d.releaseAll();
    await d.wait(200);
    return ok;
  };
  const mover = async (id) => (await d.elements()).movers.find((m) => m.id === id);
  const waitMover = (id, test) => poll(async () => test((await mover(id)).x), 20000);

  // ----- Turning rooms -----

  const room = async (id) => (await hook(() => window.__coinChase.cube())).find((q) => q.id === id);

  /** Where the hero is in the room, and the shortest way to `goal` ('left', 'right' or 'turn'). */
  const plan = (id, goal) =>
    hook(
      async ([id, goal]) => {
        const { solver } = await import('/src/levels/cubeSolve.ts');
        const { cubeWorldRooms } = await import('/src/levels/cube.ts');
        const data = cubeWorldRooms.find((q) => q.id === id);
        const live = window.__coinChase.cube().find((q) => q.id === id);
        const s = window.__coinChase.getState();
        const n = data.layout.length;
        const { rect, cell } = live;
        const r = Math.floor((s.y - 1 - rect.y) / cell);
        let c = Math.max(-1, Math.min(n, Math.floor((s.x - rect.x) / cell)));
        // Standing on the edge of a cube, the hero's middle may be over the gap beside it.
        if (c >= 0 && c < n && r < n - 2) {
          const solid = (column) => live.rows[r + 1]?.[column] !== '.' && live.rows[r + 1]?.[column] !== 'o';
          if (!solid(c)) {
            const near = s.x - (rect.x + c * cell) < cell / 2 ? c - 1 : c + 1;
            if (solid(near)) c = near;
          }
        }
        const S = solver(data);
        const from = { o: live.orientation, r, c };
        let path = null;
        for (const q of S.explore(from).values()) {
          const done = goal === 'turn' ? q.path.at(-1)?.turn : S.leftRight(q.place) === goal;
          if (done) {
            path = q.path;
            break;
          }
        }
        return { from, path, dials: S.switches(from), rect, cell };
      },
      [id, goal],
    );

  const settled = (id) =>
    poll(async () => {
      const q = await room(id);
      return !q.turning && !q.cooling && (await d.state()).onGround;
    }, 5000);

  /** Does one step of a plan with real input. */
  const step = async (id, p) => {
    const [first] = p.path;
    const x = (c) => p.rect.x + (c + 0.5) * p.cell;
    const feet = (r) => p.rect.y + (r + 1) * p.cell;
    if (first.turn) {
      const dial = p.dials.find((q) => q.turn === first.turn);
      // Lean towards the switch, so that it is within reach (40 px either side of it).
      await d.walk(x(p.from.c) + Math.sign(dial.c - p.from.c) * 20, { tolerance: 7, ms: 6000 });
      await settled(id);
      const before = (await room(id)).orientation;
      await d.tap('action');
      await poll(async () => {
        const q = await room(id);
        return q.turning || q.orientation !== before;
      }, 1500);
      await settled(id);
      return;
    }
    const jumps = first.through[0] && first.through[0].r < p.from.r;
    if (jumps) {
      if (Math.abs((await d.state()).x - x(p.from.c)) > 9) await d.walk(x(p.from.c), { tolerance: 8, ms: 6000 });
      await d.hop(x(first.to.c), feet(first.to.r));
    } else {
      let last = first;
      for (const next of p.path.slice(1)) {
        if (next.turn || next.to.r !== p.from.r || next.through.length !== 1) break;
        last = next;
      }
      await d.walk(x(last.to.c), { tolerance: 12, ms: 6000 });
    }
  };

  /** Plays a room until the hero is out of it on the side asked for. */
  const leaveRoom = async (id, side = 'right') => {
    const started = (await d.state()).lives;
    for (let i = 0; i < 40; i++) {
      await settled(id);
      const p = await plan(id, side);
      const s = await d.state();
      if (s.lives < started || s.alerting) return false;
      if (side === 'right' ? s.x > p.rect.x + p.rect.w + 24 : s.x < p.rect.x - 24) return true;
      if (!p.path) return false;
      if (!p.path.length) await d.walk(side === 'right' ? p.rect.x + p.rect.w + 60 : p.rect.x - 60, { ms: 6000 });
      else await step(id, p);
    }
    return false;
  };

  /** Uses a switch once, going to whichever is nearest. */
  const turnOnce = async (id) => {
    const before = (await room(id)).orientation;
    for (let i = 0; i < 12; i++) {
      await settled(id);
      const p = await plan(id, 'turn');
      if (!p.path) return false;
      await step(id, p);
      if ((await room(id)).orientation !== before) return true;
    }
    return false;
  };

  return { ...d, context, page, hook, session, menu, shot, go, poll, travel, mover, waitMover, room, settled, leaveRoom, turnOnce };
}

/** Where a life lost is allowed to bring the player back. */
function safeProblem(level, s) {
  const near = (l, r, y, m) => s.x > l - m && s.x < r + m && Math.abs(y - s.y) < 80;
  if (level.helpers.some((h) => near(h.x1, h.x2, h.y, 70))) return 'beside a helper';
  if (![...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x && s.x <= p.x + p.w)) {
    return 'not on still ground';
  }
  return '';
}

/** Is the saved spot fair in the room as it stands now? */
function roomSafeProblem(room, safe) {
  const c = Math.floor((safe.x - room.rect.x) / room.cell);
  const r = Math.floor((safe.y - 1 - room.rect.y) / room.cell);
  const at = (row, column) => room.rows[row]?.[column];
  if (at(r, c) === undefined) return 'outside the room';
  if (at(r, c) === '#' || at(r, c) === '^') return 'inside a cube';
  if (at(r + 1, c) !== '#' && r !== room.rows.length - 2) return 'not on a cube';
  if ([at(r, c - 1), at(r, c + 1), at(r - 1, c)].includes('^')) return 'beside prickles';
  return '';
}

async function data(d) {
  const level = await d.info();
  const problems = await d.page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const l = await import('/src/levels/cube.ts');
    return v.validateLevel(l.cubeWorld);
  });
  check('the level passes validate', problems.length === 0, problems.join('; '));
  const inRooms = await d.page.evaluate(async () => {
    const { allCoins } = await import('/src/levels/cubeRoom.ts');
    const { cubeWorld } = await import('/src/levels/cube.ts');
    return allCoins(cubeWorld).map((c) => ({ id: c.id, x: c.x, y: c.y }));
  });
  const h = level.houses[0];
  const isMain = (c) => c.id.startsWith('m');
  const total = inRooms.length;
  const main = inRooms.filter(isMain).length;
  const before = inRooms.filter((c) => c.x < h.x);
  const mainBefore = before.filter(isMain).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : (s.coins ?? 5)), 0);
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}; secrets ${bonus}; size ${level.width} x ${level.height}`);
  check('at most 30 main coins and 40 in all before the house, secrets counted', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('coins and stash are worth at least 150', total + 50 >= 150, `${total + 50}`);
  check('3 portal spots and 2 secrets of different kinds', level.portalSpots.length === 3 && level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind, level.secrets.map((s) => s.kind).join());
  const share = h.x / level.width;
  check('the house is 60 to 70% of the way, with the stash inside, and both secrets to its left', share > 0.6 && share < 0.7 && level.stash.x > h.x && level.stash.x < h.x + h.w && level.secrets.every((s) => s.x < h.x), `${(share * 100).toFixed(0)}%`);
  check('seven turning rooms on the way and one off it', level.cubeRooms.filter((r) => !r.optional).length === 7 && level.cubeRooms.filter((r) => r.optional).length === 1);
  const buried = level.coins.filter((c) => [...level.platforms, ...level.oneWay].some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h));
  check('no coin is inside a platform', buried.length === 0, buried.map((c) => c.id).join(' '));
  return level;
}

/** The turning rooms in the real level. */
async function effects(d) {
  await d.go();
  await d.shot('01-start');
  await d.press('right');
  await d.until((s) => s.x > 1400, 3000);
  await d.shot('02-note-blocks');
  await d.releaseAll();
  check('walking over the note blocks is harmless', (await d.travel(1760)) && (await d.state()).y === G && (await d.state()).lives === FULL && (await d.state()).bumps === 0);
  await d.tap('action');
  await d.wait(500);
  check('a switch does nothing from outside the room', (await d.room('first')).orientation === 0);
  // In by the door, and up to the switch.
  await d.walk(1800 + 52 * 2.5 - 24, { tolerance: 10 });
  await d.wait(900);
  const cam = (await d.elements()).camera;
  const first = await d.room('first');
  check('the view holds the whole room', first.rect.x >= cam.x && first.rect.x + first.rect.w <= cam.x + cam.width);
  const said = await d.hook(() => window.__coinChase.actionPrompt()?.text ?? '');
  check('a bubble says how to turn the room', /turn the room/i.test(said), said);
  await d.shot('03-first-room');
  check('the way out starts in the ceiling', first.rows[0][3] === '.' && first.rows[3][4] === '#');
  check('one turn with the use key', await d.turnOnce('first'));
  const turned = await d.room('first');
  check('the way out has come down to the floor on the right', turned.orientation === 1 && turned.rows[3][4] === '.');
  await d.shot('04-first-turned');

  // Ground, coming back and controls in each of the four orientations.
  for (let i = 0; i < 4; i++) {
    const q = await d.room('first');
    const s = await d.state();
    const problem = roomSafeProblem(q, s.safe);
    const x0 = s.x;
    await d.press('right');
    const right = await d.until((t) => t.x > x0 + 12, 1500);
    await d.releaseAll();
    await d.wait(250);
    const x1 = (await d.state()).x;
    await d.press('left');
    const left = await d.until((t) => t.x < x1 - 12, 1500);
    await d.releaseAll();
    await d.wait(250);
    check(`orientation ${q.orientation}: standing on a cube, fair spot to come back to, right is right`, s.onGround && !problem && right && left, `${s.x.toFixed(0)},${s.y} ${problem}`);
    if (i < 3) await d.turnOnce('first');
  }

  // The prickly cube: one life, and back in the room on safe ground.
  await d.calm();
  const prickle = await d.room('prickle');
  await d.teleport(prickle.rect.x + 52 * 2.5, G, 600);
  await d.press('right');
  const hurt = await d.until((s) => s.lives === FULL - 1, 4000);
  await d.releaseAll();
  await d.wait(1800);
  const back = await d.state();
  const now = await d.room('prickle');
  check('the prickly cube costs one life and the hero comes back safely in the room', hurt && back.lives === FULL - 1 && back.onGround && back.x > now.rect.x && back.x < now.rect.x + now.rect.w && !roomSafeProblem(now, back.safe), `${back.x.toFixed(0)},${back.y} ${roomSafeProblem(now, back.safe)}`);
}

/** The main path, in parts that can be tried again. Each is [name, end x, how, picture]. */
function parts(d) {
  const through = (id, end) => async () => {
    const q = await d.room(id);
    if ((await d.state()).x < q.rect.x) await d.travel(q.rect.x - 30);
    // On from the door, unless already past the end of this part (running back would overshoot).
    if ((await d.leaveRoom(id)) && (await d.state()).x < end - 20) await d.travel(end);
  };
  return [
    ['the play mat', 1760, () => d.travel(1760)],
    ['room 1, one turn', 2120, through('first', 2120)],
    ['block steps', 2720, () => d.travel(2720, { jumps: [2235] })],
    ['room 2, two turns', 3120, through('twice', 3120), '05-two-turns'],
    ['loose cubes', 3800, () => d.travel(3800)],
    ['room 3, the other way', 4250, through('other', 4250), '06-other-way'],
    ['the toy ferry', 4720, async () => {
      if ((await d.state()).x < 4280) await d.travel(4280);
      await d.walk(4310, { tolerance: 14 });
      if (!(await d.waitMover('ferry', (x) => x < 4350))) return;
      await d.walk(4400, { tolerance: 20 });
      if (!(await d.waitMover('ferry', (x) => x > 4490))) return;
      await d.travel(4730);
    }],
    ['room 4, two switches', 5420, through('choice', 5420), '07-two-switches'],
    ['to the grove', 6750, () => d.travel(6750)],
    ['into the house', 7020, () => d.walk(7020, { tolerance: 20 })],
    ['past the house and hollow', 7740, () => d.travel(7740)],
    ['room 5, coins that need a turn', 8170, through('stars', 8170), '08-coin-room'],
    ['over the gap', 8720, () => d.travel(8720, { jumps: [8350] })],
    ['room 6, the prickly cube', 9160, through('prickle', 9160), '09-prickly-room'],
    ['loose cubes again', 9640, () => d.travel(9640)],
    ['room 7, the big one', 10080, through('big', 10080), '10-big-room'],
    ['the far end', 10830, () => d.travel(10830)],
  ];
}

/** A picture of each new idea, taken as the hero walks in. */
async function roomPicture(d, name) {
  const id = { '05-two-turns': 'twice', '06-other-way': 'other', '07-two-switches': 'choice', '08-coin-room': 'stars', '09-prickly-room': 'prickle', '10-big-room': 'big' }[name];
  const q = await d.room(id);
  await d.travel(q.rect.x - 30);
  await d.walk(q.rect.x + 52 * 1.5, { tolerance: 14 });
  await d.wait(700);
  await d.shot(name);
}

async function walkParts(d, list, label, pictures) {
  for (const [name, end, run, picture] of list) {
    await d.calm(); // the coin budget has its own check; here the thief must not be called half way
    if (pictures && picture) await roomPicture(d, picture);
    let tries = 0;
    let s;
    while (tries < 3) {
      tries++;
      await run();
      s = await d.state();
      if (s.x >= end - 30) break;
      console.log(`      retry ${name}: at ${s.x.toFixed(0)},${s.y.toFixed(0)} lives ${s.lives}`);
      await d.wait(1500);
    }
    check(`${label}: ${name}`, s.x >= end - 30, `x ${s.x.toFixed(0)}${tries > 1 || s.lives < FULL ? `, ${tries} tries, ${FULL - s.lives} lives lost` : ''}`);
  }
}

async function route(d) {
  await d.go();
  await walkParts(d, parts(d), 'route', true);
  await d.shot('11-far-end');
}

/** The coin budget: the stash is what usually reaches 100. */
async function budget(d) {
  const run = async (score) => {
    await d.go(`${WORLD}&score=${score}&lives=${FULL}`);
    await d.hook(() => {
      const api = window.__coinChase;
      for (const c of api.elements().coins) if (c.id.startsWith('o')) api.collectCoin(c.id);
    });
    await d.hook((n) => window.__coinChase.setScore(n), score);
  };
  /** Gives the player the main coins behind x (room coins too), as if none had been missed. */
  const sweep = (to) =>
    d.hook(async (to) => {
      const { allCoins } = await import('/src/levels/cubeRoom.ts');
      const { cubeWorld } = await import('/src/levels/cube.ts');
      for (const c of allCoins(cubeWorld)) if (c.id.startsWith('m') && c.x <= to) window.__coinChase.collectCoin(c.id);
    }, to);

  await run(60);
  await d.teleport(6750);
  await sweep(6819);
  await d.travel(7020);
  await d.wait(200);
  const inside = await d.state();
  check('entering with 60 and every main coin so far, the score is under 100 before the stash', inside.score < 100 && !inside.alerting, `score ${inside.score}`);
  await d.walk(7020, { tolerance: 20 });
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await run(0);
  await sweep(7100);
  await d.teleport(7020);
  await d.tap('action');
  await d.wait(400);
  const half = (await d.state()).score;
  await sweep(10900);
  const called = await d.until((s) => s.alerting, 2000);
  check('entering with 0: main coins and the stash reach 100', called, `${half} at the house, ${(await d.state()).score} in all`);
}

async function forest(d, tag, name) {
  await d.go();
  await d.teleport(6720);
  await d.wait(500);
  await d.shot(name.grove);
  await d.calm();
  const entered = await d.walk(7020, { tolerance: 20 });
  check(`${tag}: the house can be entered`, entered && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
  await d.calm();
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(name.stash);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  const boxes = (await d.hook(() => window.__coinChase.layout())).boxes;
  const clash = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).map((b) => `${a.name}/${b.name}`));
  check(`${tag}: the stash message shows, with no panels overlapping`, boxes.length > 0 && clash.length === 0, `${boxes.map((b) => b.name).join()} ${clash.join()}`);
  await d.calm();
  // Just past the house (it ends at 7100), well short of the next lookout, whose patrol starts at 7220.
  const on = await d.travel(7110);
  const there = await d.state();
  check(`${tag}: the player can leave the house and carry on`, on && there.lives === FULL && there.bumps === 0, `x ${there.x.toFixed(0)}, lives ${there.lives}`);
  const back = await d.travel(6760);
  const home = await d.state();
  check(`${tag}: and walk back out the way they came`, back && home.lives === FULL && home.bumps === 0, `x ${home.x.toFixed(0)}, lives ${home.lives}`);
}

async function portals(d) {
  for (const n of [0, 1, 2]) {
    await d.go(`${WORLD}&portalSpot=${n}&score=70`);
    const p = await d.hook(() => window.__coinChase.portal());
    let ok = true;
    if (n === 0) {
      // Back past the start, through the toy box, into the nook behind it.
      await d.walk(660, { tolerance: 20 });
      ok = await d.leaveRoom('toybox', 'left');
      ok = (await d.walk(p.x, { tolerance: 16 })) && ok;
    } else if (n === 1) {
      await d.teleport(5930);
      ok = await d.hop(6030, 328);
      await d.hop(6160, 236);
      ok = (await d.walk(p.x, { tolerance: 16 })) && ok;
    } else {
      await d.teleport(7360);
      ok = await d.walk(p.x, { tolerance: 16 });
    }
    await d.wait(900);
    await d.shot(`${12 + n}-portal-${n + 1}`);
    const s = await d.state();
    ok = ok && Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 3;
    await d.tap('action');
    await d.wait(500);
    const open = (await d.hook(() => window.__coinChase.portal())).panelOpen;
    check(`portal spot ${n + 1} (${p.x}, ${p.y}) is reached on foot and the portal opens there`, p.present && ok && open, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}, lives ${s.lives}`);
  }
}

async function secrets(d) {
  await d.go();
  const secret = async (id) => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === id);
  // The block shower: touch the hidden object, then stand under each falling coin.
  await d.teleport(3500);
  let score = (await d.state()).score;
  await d.walk(3600, { tolerance: 14 });
  const started = await d.poll(async () => (await secret('cube-catch')).playing, 3000);
  const end = Date.now() + 25000;
  let pictured = false;
  while (Date.now() < end) {
    const q = await secret('cube-catch');
    if (!q.playing) break;
    const me = await d.state();
    const low = [...q.game.coins].sort((a, b) => b.y - a.y)[0];
    const dx = low ? low.x - me.x - me.vx * 0.1 : 0;
    await d.steer(Math.abs(dx) < 14 ? 0 : Math.sign(dx));
    if (!pictured && low && low.y > 250) {
      pictured = true;
      await d.shot('15-secret-shower');
    }
    await d.wait(30);
  }
  await d.releaseAll();
  let q = await secret('cube-catch');
  check('the block shower starts and pays out', started && q.finished && q.paid === 3 && (await d.state()).lives === FULL, `paid ${q.paid}, score ${score} to ${(await d.state()).score}`);

  // The toy chimes, on their ledge.
  await d.teleport(5470);
  const up = await d.hop(5590, 328);
  score = (await d.state()).score;
  await d.walk(5645, { tolerance: 14 });
  await d.press('jump');
  await d.poll(async () => (await secret('cube-chimes')).playing, 2000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.wait(300);
  await d.shot('16-secret-chimes');
  const answering = await d.poll(async () => (await secret('cube-chimes')).game.stage === 'answer', 9000);
  for (let guard = 0; guard < 8; guard++) {
    q = await secret('cube-chimes');
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 20 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret('cube-chimes');
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  q = await secret('cube-chimes');
  check('the toy chimes can be reached and played to the end', up && answering && q.finished && q.paid === 3, `paid ${q.paid}`);
}

/** Nothing traps the player: dips, pits and every room, turned by real use of its switches. */
async function stuck(d, level) {
  await d.go();
  for (const [name, x, left, right] of [['loose-cube dip', 3345, 3200, 3490], ['shady hollow', 7480, 7370, 7600], ['second loose-cube dip', 9400, 9270, 9530]]) {
    for (const dir of [1, -1]) {
      await d.calm();
      await d.teleport(x, 478);
      const out = await d.travel(dir > 0 ? right : left, { ms: 9000 });
      const s = await d.state();
      check(`out of the ${name}, ${dir > 0 ? 'forward' : 'back'}`, out && s.lives === FULL && s.bumps === 0 && s.y === G, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    }
  }
  const drop = async (name, from, to, wait) => {
    await d.calm();
    await d.releaseAll();
    await d.wait(2300);
    await d.teleport(from);
    if (wait) await wait();
    await d.teleport(to, G, 50);
    const fell = await d.until((s) => s.lives < FULL, 9000);
    await d.wait(1500);
    const s = await d.state();
    const problem = safeProblem(level, s);
    check(`${name}: one life lost, back on safe ground`, fell && s.lives === FULL - 1 && s.onGround && !problem, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)} ${problem}`);
  };
  await drop('ferry gap', 4230, 4560, () => d.waitMover('ferry', (x) => x < 4345)); // beside the ferry
  await drop('the far gap', 8250, 8461);

  for (const data of level.cubeRooms) {
    await d.go();
    const q = await d.room(data.id);
    // The toy box lies behind the start, so it is entered from the right.
    const fromRight = q.rect.x < 1000;
    await d.teleport(fromRight ? q.rect.x + q.rect.w + 40 : q.rect.x - 40);
    await d.walk(fromRight ? q.rect.x + q.rect.w - 78 : q.rect.x + 78, { tolerance: 14 });
    const log = [];
    let ok = true;
    let side = fromRight ? 'right' : 'left';
    for (let i = 0; i < 3 && ok; i++) {
      await d.calm();
      ok = await d.turnOnce(data.id);
      side = side === 'right' ? 'left' : 'right';
      ok = ok && (await d.leaveRoom(data.id, side));
      log.push(`o${(await d.room(data.id)).orientation} ${side} ${ok ? 'out' : 'STUCK'}`);
    }
    check(`room "${data.id}": turned by hand, then out of either side`, ok && (await d.state()).lives === FULL && (await d.state()).bumps === 0, log.join(', '));
  }
}

/** Climbs the block tower with real keys. */
async function climb(d) {
  const rope = async (x, storey) => {
    await d.walk(x, { tolerance: 16 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && s.y === at(storey), 4000);
    await d.releaseAll();
    return up;
  };
  const y = async () => (await d.state()).y;
  const floors = [
    async () => (await d.travel(1320)) && rope(1340, 1),
    async () => (await d.travel(190, { jumps: [430] })) && rope(170, 2),
    async () => (await d.travel(1320, { jumps: [545] })) && rope(1340, 3),
    async () => (await d.travel(190, { jumps: [1000, 640] })) && rope(170, 4),
    async () => {
      await d.walk(435, { tolerance: 14 });
      await d.waitMover('ferry', (x) => x < 470);
      await d.walk(525, { tolerance: 20 });
      await d.waitMover('ferry', (x) => x > 760);
      return (await d.travel(1320)) && rope(1340, 5);
    },
    async () => {
      await d.travel(215);
      await d.walk(170, { tolerance: 20 });
      return d.until((s) => s.y === at(6) && s.onGround, 14000);
    },
    async () => (await d.travel(1320, { jumps: [545, 705] })) && rope(1340, 7),
    async () => (await d.travel(190, { jumps: [990, 570] })) && rope(170, 8),
    async () => d.travel(1215, { jumps: [590] }), // the flag stops the player here
  ];
  let slips = 0;
  const split = [];
  let last = Date.now();
  for (let storey = 0; storey < floors.length; storey++) {
    if (storey) {
      split.push(((Date.now() - last) / 1000).toFixed(1));
      last = Date.now();
      if (storey === floors.length - 1) console.log(`      seconds per storey: ${split.join(' ')}`);
    }
    for (let tries = 0; tries < 3; tries++) {
      const phase = (await d.hook(() => window.__coinChase.race.state()))?.phase;
      if (phase !== 'running') return { storey, slips };
      if (await floors[storey]()) break;
      slips++;
      const now = await y();
      console.log(`      storey ${storey} again: at y ${now.toFixed(0)}`);
      storey = Math.max(0, Math.round((1730 - now) / 170));
    }
  }
  return { storey: floors.length, slips };
}

async function race(d) {
  const state = () => d.hook(() => window.__coinChase.race.state());
  const clock = () => d.hook(() => window.__coinChase.desert().clockMs);
  const start = async () => {
    await d.go('?level=race:cube&score=100');
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.poll(async () => (await state()).phase === 'running', 4000);
  };
  await start();
  await d.shot('17-race-bottom');
  const place = (await d.session()).worldIndex;
  const thief = await d.page.evaluate(async (index) => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { cubeRace } = await import('/src/levels/cubeRace.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.race;
    const times = [];
    for (let i = 0; i < 200; i++) {
      const r = new Runner(cubeRace.race.racers[0].path, thiefSpeed(cubeRace.race, index), R.thief);
      let ms = 0;
      while (!r.finished && ms < 300000) {
        r.update(1000 / 60);
        ms += 1000 / 60;
      }
      times.push(ms / 1000);
    }
    return { fastest: Math.min(...times), mean: times.reduce((a, b) => a + b) / times.length };
  }, place);
  const began = await clock();
  const { storey, slips } = await climb(d);
  await d.press('right'); // on to the flag
  await d.poll(async () => (await state())?.phase === 'over', 3000);
  const seconds = ((await clock()) - began) / 1000;
  await d.releaseAll();
  await d.wait(600);
  await d.shot('18-race-top');
  const over = await state();
  const lives = (await d.state()).lives;
  check('the thief race can be won with real keys at the thief\'s true speed', over.phase === 'over' && over.banner?.good !== false && lives === FULL, `reached part ${storey}, ${slips} slips, lives ${lives}`);
  console.log(`      bot ${seconds.toFixed(1)} s; thief at world position ${place}: fastest ${thief.fastest.toFixed(1)} s, mean ${thief.mean.toFixed(1)} s`);
  check('the thief needs at least 50% longer than the clean climb', place === 4 && slips === 0 && thief.fastest >= seconds * 1.5, `${((thief.fastest / seconds - 1) * 100).toFixed(0)}% longer at the thief's fastest`);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const story = await d.poll(async () => (await d.menu())?.storyId === 'world:cube:end', 4000);
  await d.wait(3200);
  await d.shot('19-story-end');
  await d.page.keyboard.press('Enter');
  const nextWorld = await d.hook(async () => {
    const { CONFIG } = await import('/src/config.ts');
    const { getLevel } = await import('/src/levels/index.ts');
    const order = CONFIG.worlds.defaultOrder;
    const id = order[order.indexOf('cube') + 1];
    return { id, registered: !!getLevel(`world:${id}`) };
  });
  const next = await d.poll(async () => {
    const m = await d.menu();
    return nextWorld.registered && m?.storyId === `world:${nextWorld.id}:start`;
  }, 5000);
  const m = await d.menu();
  check('winning plays the end story and hands over to what comes next', story && next, `${m?.storyId ?? m?.scene}; ${nextWorld.id} ${nextWorld.registered ? 'registered' : 'not registered'}`);

  await start();
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(8));
  const lost = await d.poll(async () => (await state())?.phase === 'beat', 30000);
  const after = await d.state();
  check('standing still loses the race: a life and 10 points, then again', lost && after.lives === FULL - 1 && after.score === 90 && (await d.poll(async () => (await state())?.phase === 'countdown', 8000)), `lives ${after.lives}, score ${after.score}`);
}

/** The real way in: win the Falling race, then the Cube story and fly-over, watched and skipped. */
async function arrival(d) {
  const enter = async () => {
    await d.go('?level=race:falling&score=100');
    await d.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.wait(300);
    await d.hook(() => {
      const { finish: f } = window.__coinChase.levelInfo().race;
      window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
    });
    await d.poll(async () => (await d.hook(() => window.__coinChase.race.state())).phase === 'over', 6000);
    await d.wait(900);
    await d.page.keyboard.press('Enter');
    await d.poll(async () => (await d.menu())?.storyId === 'world:falling:end', 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:cube:start', 4000);
  };
  const peek = () => d.hook(() => window.__coinChase.peek());
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:cube' && !(await d.state()).peeking && (await d.menu()) === null, 4000);
  let story = await enter();
  const from = Date.now();
  await d.wait(5400);
  await d.shot('20-story-start');
  const flew = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(1500);
  await d.shot('21-flyover');
  const done = await d.poll(async () => (await peek()) === null && (await d.state())?.levelId === 'world:cube', 16000);
  const seconds = (Date.now() - from) / 1000;
  check('the story and fly-over play, in under 20 seconds together', story && flew && done && seconds < 20.5, `${seconds.toFixed(1)} s`);
  story = await enter();
  await d.wait(600);
  await d.page.keyboard.press('Enter');
  check('skipping the story goes straight to the level', story && (await inLevel()));
  story = await enter();
  const peeking = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(700);
  await d.page.keyboard.press('Enter');
  check('the fly-over can be skipped', story && peeking && (await inLevel()));
}

async function phone(d) {
  await d.go();
  await d.page.touchscreen.tap(422, 195); // any touch brings up the buttons
  await d.wait(500);
  await d.shot('22-phone-start');
  const boxes = await d.hook(() => window.__coinChase.layout());
  const size = (await d.info()).view;
  const scale = await d.page.locator('canvas').boundingBox().then((b) => b.width / size.width);
  const buttons = (boxes.buttons ?? []).filter((b) => b.visible);
  const overlap = buttons.flatMap((a, i) => buttons.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1).map((b) => `${a.name}/${b.name}`));
  check('phone: no buttons overlap, each at least 48 CSS px', buttons.length > 0 && overlap.length === 0 && buttons.every((b) => b.r * 2 * scale >= 47.9), `${buttons.map((b) => `${b.name} ${(b.r * 2 * scale).toFixed(0)}`).join(', ')} ${overlap.join(' ')}`);
  // The first third of the level: two rooms, the steps and the loose cubes.
  await walkParts(d, parts(d).slice(0, 5), 'phone by touch');
  await d.calm();
  const q = await d.room('stars');
  await d.teleport(q.rect.x - 40);
  await d.walk(q.rect.x + 78, { tolerance: 14 });
  await d.wait(700);
  await d.shot('23-phone-room');
  await forest(d, 'phone', { grove: '24-phone-grove', stash: '25-phone-stash' });
  const tapAt = async (x, y) => {
    const box = await d.page.locator('canvas').boundingBox();
    const k = box.width / size.width;
    await d.page.touchscreen.tap(box.x + x * k, box.y + y * k);
    await d.wait(400);
  };
  const pause = (await d.hook(() => window.__coinChase.layout())).buttons.find((b) => b.name === 'pause');
  await tapAt(pause.x, pause.y);
  const paused = (await d.state()).paused;
  await d.shot('26-phone-pause');
  await tapAt(size.width / 2, size.height / 2 - 6);
  check('phone: the pause menu opens and closes by touch', paused && !(await d.state()).paused);
}

module.exports = { open, route, budget, race, phone, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
    const run = async (name, fn) => {
      if (only && !only.includes(name)) return;
      console.log(`--- ${name}`);
      try {
        await fn();
      } catch (e) {
        check(`${name} ran to the end`, false, e.message.split('\n')[0]);
        if (process.env.DEBUG) console.log(e.stack);
      }
    };

    const desk = await open(browser, 'desktop', DESKTOP);
    const level = await desk.info();
    await run('data', () => data(desk));
    await run('effects', () => effects(desk));
    await run('forest', () => forest(desk, 'desktop', { grove: '24a-grove-house', stash: '25a-stash' }));
    await run('portals', () => portals(desk));
    await run('secrets', () => secrets(desk));
    await run('route', () => route(desk));
    await run('stuck', () => stuck(desk, level));
    await run('budget', () => budget(desk));
    await run('race', () => race(desk));
    await run('arrival', () => arrival(desk));
    await desk.context.close();

    const small = await open(browser, 'phone', PHONE, WORLD, true);
    await run('phone', () => phone(small));
    await small.context.close();

    await browser.close();
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
