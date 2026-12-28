/* Browser playtest of World 6, the Ladder world (Rungtown). Usage: node scripts/playtest-ladder.cjs [base URL]
   ONLY=data,effects,hop,route,... runs some parts. Real keys (or touches) do the playing. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const WORLD = '?level=world:ladder';
const G = 1650;
const at = (n) => G - n * 150; // world ledges
const up = (n) => 1730 - n * 170; // race ledges
const results = [];
const errors = [];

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
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `ladderworld-${name}.png`) });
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
  const calm = () =>
    hook((full) => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(full);
    }, FULL);
  /** Game time in ms: it stands still when the game does. */
  const clock = () => hook(() => window.__coinChase.desert().clockMs);
  const pass = async (ms) => {
    const end = (await clock()) + ms;
    await poll(async () => (await clock()) >= end, ms * 4 + 4000);
  };
  const ladder = (id) => hook((i) => window.__coinChase.ladders().find((l) => l.id === i), id);
  const teleport = (x, y, settle = 400) => d.teleport(x, y, settle);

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
      if (s.onGround && (listed || helper || still > 6) && Date.now() > jumpUntil) {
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

  /** Walks to a ladder, takes it and climbs until the feet are on the ledge at `y`. */
  const climbAt = async (x, y, { tolerance = 9, ms = 9000 } = {}) => {
    await d.walk(x, { tolerance, ms: 8000 });
    await d.press('up');
    const ok = await d.until((s) => s.y <= y + 1, ms);
    await d.release('up');
    await d.wait(150);
    return ok;
  };

  /** Waits for a sliding ladder to have just come to rest at a place, so the whole rest is ahead. */
  const freshRest = (id, where, spare = 2000) =>
    poll(async () => {
      const l = await ladder(id);
      return l.state === 'resting' && l.msToNext > spare && Object.entries(where).every(([k, v]) => Math.abs(l[k] - v) < 0.5);
    }, 30000);
  const freshOut = (id, spare) =>
    poll(async () => {
      const l = await ladder(id);
      return l.state === 'out' && l.msToNext > spare;
    }, 30000);
  /** Takes the ladder in reach with a press of Up, and lets go at once. */
  const grab = async (key = 'up') => {
    await d.press(key);
    const ok = await d.until((s) => s.onLadder, 1200);
    await d.release(key);
    return ok;
  };
  /** Holds Up until the feet reach `y`. */
  const climbUp = async (y, ms = 6000) => {
    await d.press('up');
    const ok = await d.until((s) => s.y <= y + 1, ms);
    await d.release('up');
    await d.wait(120);
    return ok;
  };
  /** Off a ladder to the side, onto a ledge. */
  const stepOff = async (dir, done) => {
    await d.steer(dir);
    const ok = await d.until((s) => !s.onLadder && s.onGround && done(s), 3000);
    await d.releaseAll();
    await d.wait(150);
    return ok;
  };

  /** One ride on a sliding ladder. `lazy` waits that long before each move, like a slow child. */
  const ride = async ({ id, from, to, board, top, off, done, lazy = 0, climbFirst = false }) => {
    if (Math.abs((await d.state()).x - board) > 10) await d.walk(board, { tolerance: 8, ms: 8000 });
    if (!(await freshRest(id, from))) return false;
    if (lazy) await pass(lazy);
    if (!(await grab())) return false;
    if (climbFirst && !(await climbUp(top))) return false;
    if (!(await freshRest(id, to))) return false;
    if (lazy) await pass(lazy);
    if (top !== undefined && !climbFirst && !(await climbUp(top))) return false;
    return stepOff(off, done);
  };

  return { ...d, context, page, hook, session, menu, shot, go, poll, calm, clock, pass, ladder, teleport, travel, climbAt, freshRest, freshOut, grab, climbUp, stepOff, ride };
}

// ----- The world's moving ladders, as rides -----

const RIDES = {
  slide: { id: 'slide', board: 2472, from: { x: 2472 }, to: { x: 2940 }, off: 1, done: (s) => s.x > 2920 && Math.abs(s.y - at(1)) < 2 },
  lift: { id: 'lift', board: 3476, from: { topY: at(2) }, to: { topY: at(3) }, top: at(3), off: 1, done: (s) => s.x > 3500 && Math.abs(s.y - at(3)) < 2 },
  chain1: { id: 'chain1', board: 5172, from: { x: 5172 }, to: { x: 5464 }, off: 1, done: (s) => s.x > 5450 && s.x < 5545 && Math.abs(s.y - at(5)) < 2 },
  chain2: { id: 'chain2', board: 5512, from: { x: 5512 }, to: { x: 5820 }, off: 1, done: (s) => s.x > 5800 && Math.abs(s.y - at(5)) < 2 },
  across: { id: 'across', board: 6272, from: { x: 6272 }, to: { x: 6616 }, top: at(6), off: 1, done: (s) => s.x > 6640 && Math.abs(s.y - at(6)) < 2 },
};

/** The roll: taken while it is freshly out; `lazy` waits first. */
const roll = async (d, lazy = 0) => {
  if (Math.abs((await d.state()).x - 4150) > 10) await d.walk(4150, { tolerance: 8, ms: 8000 });
  if (!(await d.freshOut('roll', 5000))) return false;
  if (lazy) await d.pass(lazy);
  const ok = await d.climbUp(at(4));
  return ok;
};

/** The rope swing: on from the near tower when it is close, ride in the middle of it, off at the far one. */
const swing = async (d) => {
  const plank = async () => (await d.elements()).movers.find((m) => m.id === 'swing');
  const onIt = async () => {
    const s = await d.state();
    return s.x > 9500 && s.x < 9900 && s.y > at(7) - 5;
  };
  if (!(await onIt())) {
    await d.walk(9465, { tolerance: 12, ms: 8000 });
    // Near its far left it is flush with the tower and nearly still.
    if (!(await d.poll(async () => (await plank()).x < 9503, 8000))) return false;
    await d.press('right');
    await d.until((s) => s.x > 9540, 2000);
    await d.release('right');
  }
  // Stay near the middle of the plank while it crosses.
  const arrived = await d.poll(async () => {
    const [p, s] = [await plank(), await d.state()];
    await d.steer(Math.abs(p.x + p.w / 2 - s.x) < 30 ? 0 : Math.sign(p.x + p.w / 2 - s.x));
    return p.x > 9744;
  }, 8000);
  await d.releaseAll();
  if (!arrived) return false;
  await d.travel(9960, { ms: 3000 });
  return (await d.state()).x >= 9900 && Math.abs((await d.state()).y - at(7)) < 3;
};

/** The main path, in parts that can be tried again. Each is [name, end x, how, picture]. */
function parts(d) {
  const x = async () => (await d.state()).x;
  const y = async () => (await d.state()).y;
  return [
    ['the street and the first ladder', 1600, async () => {
      if ((await y()) > at(1) + 2) {
        await d.travel(1070);
        await d.climbAt(1084, at(1));
      }
      await d.travel(1600);
    }],
    ['hopping from ladder to ladder', 2200, async () => {
      if ((await y()) > at(1) + 2) await d.climbAt(1736, at(1));
      await d.walk(1690, { tolerance: 10 });
      await hopAcross(d);
      // The last hop can land beyond 2200. Travel would then walk back, and coast up to the dip again.
      if ((await x()) < 2200) await d.travel(2200);
    }, 'hop'],
    ['the sliding ladder over the dip', 3060, async () => {
      if ((await y()) > at(1) + 2) await d.climbAt(2516, at(1));
      if ((await x()) < 2600) await d.ride(RIDES.slide);
      await d.travel(3060);
    }, 'slide'],
    ['the ladder that goes up and down', 3600, async () => {
      if ((await y()) > at(3) + 2) await d.ride(RIDES.lift);
      await d.travel(3600);
    }, 'lift'],
    ['the rolling ladder and the next one', 4420, async () => {
      if ((await y()) > at(4) + 2) await roll(d);
      if ((await y()) > at(5) + 2) await d.climbAt(4276, at(5));
      await d.travel(4420);
    }, 'roll'],
    ['two ladders that meet', 5900, async () => {
      if ((await y()) > at(5) + 2) {
        // Fell into a dip: back up the ladder.
        await d.climbAt((await x()) < 5450 ? 5216 : 5556, at(5));
      }
      if ((await x()) < 5200) {
        if ((await x()) < 5000) await d.travel(5100);
        await d.ride(RIDES.chain1);
      }
      if ((await x()) < 5700) await d.ride(RIDES.chain2);
      await d.travel(5900);
    }, 'chain'],
    ['the ladder up to the deck', 7040, async () => {
      if ((await y()) > at(6) + 2) {
        if ((await y()) > at(5) + 2) await d.climbAt(6316, at(5));
        await d.walk(6240, { tolerance: 12 });
        await d.ride(RIDES.across);
      }
      await d.travel(7040);
    }, 'across'],
    ['into the grove and the house', 7650, () => d.travel(7650)],
    ['past the house and the lookout', 8450, () => d.travel(8450)],
    ['cracking planks and a ladder between', 9260, async () => {
      if ((await y()) > at(6) + 2 && (await y()) < at(4)) await d.climbAt((await x()) < 8850 ? 8616 : 8936, at((await x()) < 8850 ? 6 : 6));
      if ((await x()) < 8840) await d.travel(8870);
      if ((await y()) > at(7) + 2) await d.climbAt(8880, at(7));
      await d.travel(9260);
    }, 'planks'],
    ['the prickles and the rope swing', 9960, async () => {
      if ((await x()) < 9400) await d.travel(9465, { jumps: [9295] });
      await swing(d);
    }, 'swing'],
    ['up to the rooftops', 10380, async () => {
      if ((await y()) > at(8) + 2) {
        await d.travel(10100);
        await d.climbAt(10130, at(8));
      }
      await d.climbAt(10276, at(9));
      await d.travel(10380);
    }],
    ['the far end', 11100, () => d.travel(11100, { jumps: [10505] })],
  ];
}

/** From the terrace's edge: onto the first tall ladder in mid-air, then hop to hop to the far terrace. */
async function hopAcross(d, log = []) {
  // Down to a comfortable height on the first tall ladder.
  await d.press('right');
  await d.press('up');
  await d.tap('jump'); // a short hop, so that the ladder is met part of the way up
  const first = await d.until((s) => s.onLadder && Math.abs(s.ladderX - 1810) < 2, 2500);
  await d.releaseAll();
  log.push(`first ${first}`);
  if (!first) return false;
  for (const next of [1920, 2030]) {
    await d.wait(200);
    // Down the ladder a little, so that the hop is caught.
    await d.press('down');
    await d.until((s) => s.y >= 1500, 2500);
    await d.release('down');
    await d.press('right');
    await d.press('jump');
    const caught = await d.until((s) => s.onLadder && Math.abs(s.ladderX - next) < 2, 2000);
    await d.releaseAll();
    log.push(`${next} ${caught}`);
    if (!caught) return false;
  }
  await d.wait(200);
  await d.press('right');
  await d.press('jump');
  const landed = await d.until((s) => s.onGround && s.x > 2100, 2500);
  await d.releaseAll();
  log.push(`terrace ${landed}`);
  return landed;
}

async function walkParts(d, list, label, pictures) {
  for (const [name, end, run, picture] of list) {
    await d.calm(); // the coin budget has its own check; here the thief must not be called half way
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
    check(`${label}: ${name}`, s.x >= end - 30 && s.lives === FULL, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}${tries > 1 ? `, ${tries} tries` : ''}${s.lives < FULL ? `, ${FULL - s.lives} lives lost` : ''}`);
    if (pictures && picture) await d.shot(`part-${picture}`);
  }
}

// ----- Sections -----

async function data(d) {
  const got = await d.page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const { ladderWorld } = await import('/src/levels/ladder.ts');
    const { ladderRace } = await import('/src/levels/ladderRace.ts');
    return { level: ladderWorld, problems: v.validateLevel(ladderWorld), race: v.validateLevel(ladderRace) };
  });
  const level = got.level;
  check('the world and the race pass validate', got.problems.length === 0 && got.race.length === 0, [...got.problems, ...got.race].join('; '));
  const h = level.houses[0];
  const isMain = (c) => c.id.startsWith('m');
  const main = level.coins.filter(isMain).length;
  const before = level.coins.filter((c) => c.x < h.x);
  const mainBefore = before.filter(isMain).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : (s.coins ?? 5)), 0);
  console.log(`      coins: main ${main}, optional ${level.coins.length - main}, total ${level.coins.length}; before the house: main ${mainBefore}, all ${before.length}; secrets ${bonus}; size ${level.width} x ${level.height}`);
  check('at most 30 main coins and 40 in all before the house, secrets counted', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('coins and stash are worth at least 150', level.coins.length + 50 >= 150, `${level.coins.length + 50}`);
  check('3 portal spots and 2 secrets of different kinds, two different power-ups', level.portalSpots.length === 3 && level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind && level.secrets[0].powerUp !== level.secrets[1].powerUp, level.secrets.map((s) => `${s.kind}:${s.powerUp}`).join());
  const share = h.x / level.width;
  check('the house is 60 to 70% of the way, with the stash inside, and both secrets to its left', share > 0.6 && share < 0.7 && level.stash.x > h.x && level.stash.x < h.x + h.w && level.secrets.every((s) => s.x < h.x), `${(share * 100).toFixed(0)}%`);
  const ledges = [...level.platforms, ...level.oneWay];
  const buried = level.coins.filter((c) => ledges.some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h));
  check('no coin is inside a platform', buried.length === 0, buried.map((c) => c.id).join(' '));
  // Spring shoes jump about 134 px instead of 116: no ledge may be in that band above another one nearby.
  const opened = ledges.flatMap((a) => ledges.filter((b) => a.y - b.y > 116 && a.y - b.y <= 135 && b.x < a.x + a.w + 210 && a.x < b.x + b.w + 210).map((b) => `${a.x},${a.y} to ${b.x},${b.y}`));
  check('spring shoes open no new way up: no ledge is just out of an ordinary jump', opened.length === 0, opened.join('; '));
  // Nor may a jump from the top of a ladder reach a storey of the tower above its own.
  const tower = await d.page.evaluate(async () => (await import('/src/levels/ladderRace.ts')).ladderRace);
  const skips = tower.ladders.flatMap((l) => tower.oneWay.filter((q) => l.topY - q.y > 2 && l.topY - q.y <= 135 && q.x < l.x + 200 && l.x - 200 < q.x + q.w).map((q) => `ladder ${l.x} (top ${l.topY}) to ${q.y}`));
  check('no ladder top in the tower is within a jump of the storey above', skips.length === 0, skips.join('; '));
  const rest = level.slidingLadders.every((l) => (l.pauseMs ?? 2200) >= 2500);
  check('every sliding ladder rests at least 2.5 s at each end', rest && level.retractingLadders.every((l) => l.outMs >= 5500 && l.warnMs >= 1800));
  return level;
}

/** The first ladder, the waking cat, the rolling ladder's warning, and views at three heights. */
async function effects(d) {
  await d.go();
  await d.calm();
  await d.shot('01-start');
  await d.travel(1060);
  await d.press('up');
  const climbing = await d.until((s) => s.onLadder, 3000);
  await d.wait(250);
  await d.shot('02-first-ladder');
  await d.until((s) => s.onGround && s.y <= at(1) + 1, 4000);
  await d.releaseAll();
  const s = await d.state();
  check('the first ladder is climbed by holding Up, and ends on the terrace', climbing && s.y <= at(1) + 1 && s.lives === FULL, `x ${s.x.toFixed(0)} y ${s.y}`);
  await d.walk(1150, { tolerance: 10 });
  await d.wait(500);
  await d.shot('03-cat-wakes');

  // Views at street, mid-town and rooftop height, to look hard at the background.
  await d.teleport(2250, at(1), 900);
  await d.shot('04-height-low');
  await d.teleport(5100, at(5), 900);
  await d.shot('05-height-middle');
  await d.teleport(10420, at(9), 900);
  await d.shot('06-height-high');

  // The rolling ladder: its warning, in a still picture and in motion.
  await d.go();
  await d.teleport(3900, at(3), 900);
  await d.shot('07-rolling-out');
  const warned = await d.poll(async () => (await d.ladder('roll')).state === 'warn', 30000);
  await d.wait(350);
  await d.shot('08-rolling-warning-1');
  const first = await d.ladder('roll');
  await d.wait(200);
  await d.shot('09-rolling-warning-2');
  const wobbles = [first.wobbling, (await d.ladder('roll')).wobbling];
  await d.poll(async () => (await d.ladder('roll')).state === 'away', 8000);
  await d.shot('10-rolled-up');
  check('the rolling ladder warns for at least 1.8 s before it goes', warned && wobbles.some(Boolean), `wobbling ${wobbles}`);

  // It waits while the hero is on it.
  await d.go();
  await d.teleport(4150, at(3), 500);
  await d.freshOut('roll', 3000);
  await d.grab();
  const held = await d.poll(async () => (await d.ladder('roll')).state === 'waiting', 15000);
  await d.wait(400);
  await d.shot('11-rolling-waits');
  const me = await d.state();
  check('it does not roll up while the hero is on it, and shows a sign', held && me.onLadder && (await d.ladder('roll')).sign === true);
  await d.climbUp(at(4));
  check('and the hero can climb on to the rest ledge', (await d.state()).y <= at(4) + 1 && (await d.state()).lives === FULL, `y ${(await d.state()).y}`);
}

/** Hopping between two fixed ladders with real keys. */
async function hop(d) {
  await d.go();
  await d.calm();
  await d.teleport(1690, at(1));
  const log = [];
  const ok = await hopAcross(d, log);
  await d.shot('12-hop');
  check('real keys hop from ladder to ladder across the dip and land on the far terrace', ok && (await d.state()).lives === FULL, log.join(', '));
  // Mid-hop, for a picture.
  await d.teleport(1690, at(1));
  await d.press('right');
  await d.press('up');
  await d.tap('jump');
  await d.wait(150);
  await d.shot('13-hop-midair');
  await d.releaseAll();
}

async function route(d) {
  await d.go();
  await walkParts(d, parts(d), 'route', true);
  await d.shot('14-far-end');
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
  /** Gives the player the main coins behind x, as if none had been missed. */
  const sweep = (to) =>
    d.hook(async (to) => {
      const { ladderWorld } = await import('/src/levels/ladder.ts');
      for (const c of ladderWorld.coins) if (c.id.startsWith('m') && c.x <= to) window.__coinChase.collectCoin(c.id);
    }, to);

  await run(60);
  await d.teleport(7440, at(6));
  await sweep(7499);
  await d.travel(7700);
  await d.wait(200);
  const inside = await d.state();
  check('entering with 60 and every main coin so far, the score is under 100 before the stash', inside.score < 100 && !inside.alerting, `score ${inside.score}`);
  await d.walk(7700, { tolerance: 20 });
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await run(0);
  await sweep(7780);
  await d.teleport(7700, at(6));
  await d.tap('action');
  await d.wait(400);
  const half = (await d.state()).score;
  await sweep(11200);
  const called = await d.until((s) => s.alerting, 2000);
  check('entering with 0: main coins and the stash reach 100', called, `${half} at the house, ${(await d.state()).score} in all`);
}

async function forest(d, tag, names) {
  await d.go();
  await d.teleport(7200, at(6));
  await d.wait(700);
  await d.shot(names.grove);
  await d.calm();
  const entered = await d.walk(7700, { tolerance: 20 });
  check(`${tag}: the house can be entered`, entered && (await d.state()).lives === FULL && (await d.state()).bumps === 0, `x ${(await d.state()).x.toFixed(0)}`);
  await d.calm();
  const before = (await d.state()).score;
  await d.tap('action');
  await d.wait(500);
  await d.shot(names.stash);
  const took = await d.state();
  check(`${tag}: the stash pays exactly 50`, took.stashTaken && took.score === before + 50, `${before} to ${took.score}`);
  const boxes = (await d.hook(() => window.__coinChase.layout())).boxes;
  const clash = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).map((b) => `${a.name}/${b.name}`));
  check(`${tag}: the stash message shows, with no panels overlapping`, boxes.length > 0 && clash.length === 0, `${boxes.map((b) => b.name).join()} ${clash.join()}`);
  await d.calm();
  const on = await d.travel(7860);
  const there = await d.state();
  check(`${tag}: the player can leave the house and carry on`, on && there.lives === FULL && there.bumps === 0, `x ${there.x.toFixed(0)}, lives ${there.lives}`);
  const back = await d.travel(7300);
  const home = await d.state();
  check(`${tag}: and walk back out the way they came`, back && home.lives === FULL && home.bumps === 0, `x ${home.x.toFixed(0)}, lives ${home.lives}`);
}

async function portals(d) {
  await d.go(`${WORLD}&portalSpot=0&score=70`);
  await d.teleport(80, at(0));
  await d.tap('action');
  await d.wait(600);
  const toast = (await d.hook(() => window.__coinChase.messages())).toast ?? '';
  check('at the default order the portal is asleep and says so, at no cost', /asleep/i.test(toast) && (await d.state()).score === 70, toast);
  const list = [
    // [from x, from y, how to walk there from the nearest safe ground]
    [420, at(0), async (p) => {
      // Run most of the way, then walk the last stretch: a run stops some way past its mark.
      await d.travel(p.x + 100);
      return d.walk(p.x, { tolerance: 16 });
    }],
    [2450, at(1), async (p) => {
      // Off the edge into the dip, then along to the far corner.
      await d.travel(2560);
      await d.wait(400);
      return d.walk(p.x, { tolerance: 16 });
    }],
    [8180, at(6), async (p) => {
      await d.climbAt(8288, at(7));
      return d.walk(p.x, { tolerance: 16 });
    }],
  ];
  for (const n of [0, 1, 2]) {
    await d.go(`${WORLD}&portalSpot=${n}&score=70`);
    const p = await d.hook(() => window.__coinChase.portal());
    // At the default order there is nowhere left to swap to after the Ladder world, so the portal sleeps.
    // The same world reached earlier in the order has it awake.
    await d.hook(() => {
      window.__coinChase.setWorldOrder(['ice', 'desert', 'normal', 'ladder', 'falling', 'cube', 'scary', 'mansion']);
      window.__coinChase.setWorldIndex(3);
    });
    const [x, y, walk] = list[n];
    await d.teleport(x, y);
    await walk(p);
    await d.wait(1000);
    await d.shot(`${15 + n}-portal-${n + 1}`);
    const s = await d.state();
    const there = Math.abs(s.x - p.x) < 32 && Math.abs(s.y - p.y) < 3;
    await d.tap('action');
    await d.wait(600);
    const open = (await d.hook(() => window.__coinChase.portal())).panelOpen;
    check(`portal spot ${n + 1} (${p.x}, ${p.y}) is reached on foot and the portal opens there`, p.present && there && open, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}, lives ${s.lives}`);
  }
}

/** Climbing and jumping measures. */
const climbRate = (d) =>
  d.hook(
    () =>
      new Promise((done) => {
        const read = () => ({ t: window.__coinChase.desert().clockMs, y: window.__coinChase.getState().y });
        let first = null;
        let last = null;
        const tick = () => {
          const now = read();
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
const measureJump = async (d) => {
  const start = (await d.state()).y;
  await d.hook(() => {
    window.__top = Infinity;
    const tick = () => {
      window.__top = Math.min(window.__top, window.__coinChase.getState().y);
      if (window.__top !== null) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await d.press('jump');
  await d.wait(900);
  await d.release('jump');
  return start - (await d.hook(() => window.__top));
};

async function secrets(d) {
  await d.go();
  const secret = async (id) => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === id);
  const powers = () => d.hook(() => window.__coinChase.powerUps());
  // Before any power-up: how high the hero jumps and how fast they climb.
  await d.teleport(420, at(0));
  const lowJump = await measureJump(d);
  await d.teleport(8880, at(6));
  await d.press('up');
  await d.until((s) => s.onLadder, 1000);
  const slow = await climbRate(d);
  await d.release('up');

  // The star pad on the balcony over the first terrace.
  await d.teleport(1200, at(1));
  await d.climbAt(1268, at(2));
  await d.calm();
  const score = (await d.state()).score;
  await d.walk(1345, { tolerance: 10 });
  const started = await d.poll(async () => (await secret('ladder-trail')).playing, 3000);
  await d.shot('18-secret-trail');
  for (const c of [{ x: 1385 }, { x: 1425, up: true }, { x: 1470, up: true }, { x: 1505 }]) {
    await d.walk(c.x, { tolerance: 10, ms: 3000 });
    if (c.up) {
      await d.tap('jump');
      await d.wait(700);
    }
  }
  const trail = await secret('ladder-trail');
  check('the balcony dash is found up its ladder and played with real keys', started && trail.finished && trail.paid === 4, `paid ${trail.paid}, score ${score} to ${(await d.state()).score}`);
  let p = await powers();
  check('it gives quick gloves, with a badge', p.active.includes('quickClimb') && p.badges.some((b) => b.id === 'quickClimb'), JSON.stringify(p.active));
  await d.shot('19-quick-gloves');

  // The bells on the high balcony.
  await d.teleport(4420, at(5));
  await d.climbAt(4548, at(6));
  await d.walk(4620, { tolerance: 14 });
  await d.press('jump');
  await d.poll(async () => (await secret('ladder-chimes')).playing, 2000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.wait(300);
  await d.shot('20-secret-bells');
  const answering = await d.poll(async () => (await secret('ladder-chimes')).game.stage === 'answer', 9000);
  let q;
  for (let guard = 0; guard < 8; guard++) {
    q = await secret('ladder-chimes');
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 14 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret('ladder-chimes');
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  q = await secret('ladder-chimes');
  check('the roof bells are reached and played to the end', answering && q.finished && q.paid === 3, `paid ${q.paid}`);
  await d.wait(600);
  p = await powers();
  check('they give spring shoes, with a badge, and the gloves stay', p.active.includes('spring') && p.active.includes('quickClimb') && p.badges.length === 2, JSON.stringify(p.active));
  await d.shot('21-both-badges');

  // Both work.
  await d.teleport(420, at(0));
  const highJump = await measureJump(d);
  await d.teleport(8880, at(6));
  await d.press('up');
  await d.until((s) => s.onLadder, 1000);
  const quick = await climbRate(d);
  await d.release('up');
  check('spring shoes jump higher and quick gloves climb faster', highJump > lowJump * 1.15 && quick > slow * 1.25, `jump ${lowJump.toFixed(0)} to ${highJump.toFixed(0)} px, climb ${slow.toFixed(0)} to ${quick.toFixed(0)} px/s`);

  // They last into the thief race.
  await d.teleport(420, at(0));
  await d.hook(() => window.__coinChase.setScore(99));
  await d.walk(660, { tolerance: 20 });
  const called = await d.until((t) => t.alerting, 4000);
  const story = await d.poll(async () => (await d.menu())?.storyId === 'race:ladder:start', 12000);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const racing = await d.poll(async () => (await d.state())?.levelId === 'race:ladder', 6000);
  await d.wait(900);
  p = await powers();
  check('both power-ups last into the thief race', called && story && racing && p.active.includes('spring') && p.active.includes('quickClimb'), `alert ${called}, story ${story}, race ${racing}, ${JSON.stringify(p.active)}`);
}

/** Nothing traps the player: out of every dip with real keys. */
async function stuck(d) {
  await d.go();
  const dips = [
    ['the hop-ladder dip', 1900, at(0), 2084, at(1)],
    ['the hop-ladder dip, back', 1780, at(0), 1736, at(1)],
    ['the sliding-ladder dip', 2700, at(0), 2516, at(1)],
    ['the first meeting-ladders dip', 5330, at(4), 5216, at(5)],
    ['the second meeting-ladders dip', 5680, at(4), 5556, at(5)],
    ['the dip under the deck ladder', 6450, at(4), 6316, at(5)],
    ['the first planks dip', 8720, at(5), 8616, at(6)],
    ['the second planks dip', 9100, at(5), 8936, at(6)],
  ];
  for (const [name, x, y, ladder, top] of dips) {
    await d.calm();
    await d.teleport(x, y);
    const up = await d.climbAt(ladder, top);
    const s = await d.state();
    check(`out of ${name} by its ladder`, up && s.lives === FULL && s.y <= top + 1, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
  }
}

/** A long fall is caught at no cost, and the hero comes back to the highest terrace they reached. */
async function falls(d) {
  const caught = async () => {
    const before = (await d.state()).climb.rescues;
    const ok = await d.poll(async () => (await d.state()).climb.rescues > before, 8000);
    await d.releaseAll(); // or the held key walks straight off again
    await d.until((s) => s.onGround && !s.climb.rescuing, 6000);
    await d.wait(300);
    return ok;
  };
  // The rooftops: down by way of a balcony, then off its far end.
  await d.go();
  await d.calm();
  await d.teleport(10380, at(9), 900);
  const best = (await d.state()).climb.best;
  // Down to the balcony below, then over its rail.
  await d.press('left');
  await d.until((s) => s.x < 10110 && s.onGround && s.y > at(9) + 100, 4000);
  const had = (await d.state()).score;
  await d.press('jump');
  let fell = await caught();
  await d.releaseAll();
  let s = await d.state();
  check('off the rooftops: caught at no cost, back on the rooftops', fell && s.lives === FULL && Math.abs(s.y - at(9)) < 2 && s.score >= had, `best ${best?.y}, now x ${s.x.toFixed(0)} y ${s.y}, lives ${s.lives}`);
  // The swing gap.
  await d.go();
  await d.calm();
  await d.teleport(9230, at(7), 900);
  await d.travel(9465, { jumps: [9295] });
  // Off the landing stage while the swing is away on the far side.
  await d.poll(async () => (await d.elements()).movers.find((m) => m.id === 'swing').x > 9700, 8000);
  await d.press('right');
  fell = await caught();
  await d.releaseAll();
  s = await d.state();
  await d.shot('22-caught');
  check('into the gap under the swing: caught at no cost, back on the tower', fell && s.lives === FULL && Math.abs(s.y - at(7)) < 2 && s.x > 9200 && s.x < 9500, `x ${s.x.toFixed(0)} y ${s.y}, lives ${s.lives}`);
  // Off the lift's terrace, two storeys down.
  await d.go();
  await d.calm();
  await d.teleport(3560, at(3), 900);
  await d.press('left');
  fell = await caught();
  await d.releaseAll();
  s = await d.state();
  check('off the third terrace: caught, back up there', fell && s.lives === FULL && Math.abs(s.y - at(3)) < 2, `x ${s.x.toFixed(0)} y ${s.y}, lives ${s.lives}`);

  // The race: the only two-storey drop is where cracking planks lie over a gap.
  await d.go('?level=race:ladder&score=100');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
  await d.calm();
  await d.teleport(460, up(3), 900);
  // Stand on the planks over the gap below until they give way, between the two hop-ladder tops
  // underneath (either would catch the hero early, which is a short harmless drop, not a rescue).
  await d.walk(650, { tolerance: 14 });
  fell = await caught();
  s = await d.state();
  check('in the race, through cracked planks and the gap below: caught, back where they were', fell && s.lives === FULL && Math.abs(s.y - up(3)) < 2, `x ${s.x.toFixed(0)} y ${s.y}, lives ${s.lives}`);
}

/** A patient child, waiting a whole second after it rests, still gets on and off every moving ladder. */
async function moving(d) {
  await d.go();
  const LAZY = 1000;
  const start = { slide: [2420, at(1)], lift: [3440, at(1)], chain1: [5100, at(5)], chain2: [5500, at(5)], across: [6230, at(5)] };
  for (const [name, spec] of Object.entries(RIDES)) {
    await d.calm();
    await d.teleport(...start[name], 600);
    const ok = await d.ride({ ...spec, lazy: LAZY });
    const s = await d.state();
    check(`${name}: waiting a second at each end, still on and off with real keys`, ok && s.lives === FULL, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
  }
  await d.calm();
  await d.teleport(4100, at(3), 600);
  const ok = await roll(d, LAZY);
  check('the rolling ladder: a second after it comes out, climbed to the rest ledge in time', ok && (await d.state()).lives === FULL, `y ${(await d.state()).y.toFixed(0)}`);

  // The race's two short cuts.
  await d.go('?level=race:ladder&score=100');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
  await d.teleport(760, up(3), 500);
  if (Math.abs((await d.state()).x - 800) > 10) await d.walk(800, { tolerance: 8 });
  const out = await d.freshOut('tower-roll', 4500);
  await d.pass(LAZY);
  const climbed = out && (await d.climbUp(up(4)));
  let s = await d.state();
  check('the race: the rolling short cut, a second late, still climbed', climbed && s.lives === FULL, `y ${s.y.toFixed(0)}`);
  await d.teleport(380, up(6), 500);
  const rode = await d.ride({ id: 'tower-slide', board: 420, from: { x: 420 }, to: { x: 980 }, top: up(7), off: 1, done: (t) => t.x > 990 && Math.abs(t.y - up(7)) < 2, lazy: LAZY });
  s = await d.state();
  check('the race: the sliding short cut, waiting a second at each end', rode && s.lives === FULL, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
}

/** Climbs the ladder tower with real keys (the ladders that stand still). */
async function climbTower(d) {
  const rise = (x, storey) => async () => d.climbAt(x, up(storey));
  const floors = [
    async () => (await d.travel(1260)) && rise(1280, 1)(),
    async () => (await d.travel(240, { jumps: [995] })) && rise(220, 2)(),
    // Over the tops of the two ladders, as stepping stones.
    async () => (await d.travel(1260, { jumps: [530, 705] })) && rise(1280, 3)(),
    async () => (await d.travel(220)) && rise(200, 4)(),
    async () => (await d.travel(1260)) && rise(1280, 5)(),
    async () => (await d.travel(220)) && rise(200, 6)(),
    async () => (await d.travel(1260)) && rise(1280, 7)(),
    async () => (await d.travel(240, { jumps: [720] })) && rise(220, 8)(),
    async () => d.travel(1215), // the flag stops the player here
  ];
  let slips = 0;
  const split = [];
  let last = await d.clock();
  for (let storey = 0; storey < floors.length; storey++) {
    if (storey) {
      const now = await d.clock();
      split.push(((now - last) / 1000).toFixed(1));
      last = now;
    }
    let ok = false;
    for (let tries = 0; tries < 3 && !ok; tries++) {
      const phase = (await d.hook(() => window.__coinChase.race.state()))?.phase;
      if (phase !== 'running') return { storey, slips, split };
      ok = await floors[storey]();
      if (!ok) {
        slips++;
        const s = await d.state();
        console.log(`      storey ${storey} again: at ${s.x.toFixed(0)},${s.y.toFixed(0)}`);
        storey = Math.min(floors.length - 1, Math.max(0, Math.round((1730 - s.y) / 170)));
      }
    }
  }
  return { storey: floors.length, slips, split };
}

async function race(d) {
  const state = () => d.hook(() => window.__coinChase.race.state());
  const start = async () => {
    await d.go('?level=race:ladder&score=100');
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.poll(async () => (await state()).phase === 'running', 4000);
  };
  await start();
  await d.shot('23-race-bottom');
  const place = (await d.session()).worldIndex;
  const thief = await d.page.evaluate(async (index) => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { ladderRace } = await import('/src/levels/ladderRace.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.race;
    const times = [];
    for (let i = 0; i < 200; i++) {
      const r = new Runner(ladderRace.race.racers[0].path, thiefSpeed(ladderRace.race, index), R.thief);
      let ms = 0;
      while (!r.finished && ms < 300000) {
        r.update(1000 / 60);
        ms += 1000 / 60;
      }
      times.push(ms / 1000);
    }
    return { fastest: Math.min(...times), mean: times.reduce((a, b) => a + b) / times.length };
  }, place);
  const began = await d.clock();
  const { storey, slips, split } = await climbTower(d);
  console.log(`      seconds per storey: ${split.join(' ')}`);
  await d.press('right'); // on to the flag
  await d.poll(async () => (await state())?.phase === 'over', 3000);
  const seconds = ((await d.clock()) - began) / 1000;
  await d.releaseAll();
  await d.wait(600);
  await d.shot('24-race-top');
  const over = await state();
  const lives = (await d.state()).lives;
  check('the thief race can be won with real keys at the thief\'s true speed', over.phase === 'over' && over.banner?.good !== false && lives === FULL, `reached part ${storey}, ${slips} slips, lives ${lives}`);
  console.log(`      bot ${seconds.toFixed(1)} s; thief at world position ${place}: fastest ${thief.fastest.toFixed(1)} s, mean ${thief.mean.toFixed(1)} s`);
  check('the thief needs at least 50% longer than the clean climb', slips === 0 && thief.fastest >= seconds * 1.5, `${((thief.fastest / seconds - 1) * 100).toFixed(0)}% longer at the thief's fastest`);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const story = await d.poll(async () => (await d.menu())?.storyId === 'world:ladder:end', 4000);
  await d.wait(3200);
  await d.shot('25-story-end');
  await d.page.keyboard.press('Enter');
  const nextWorld = await d.hook(async () => {
    const { CONFIG } = await import('/src/config.ts');
    const { getLevel } = await import('/src/levels/index.ts');
    const order = CONFIG.worlds.defaultOrder;
    const id = order[order.indexOf('ladder') + 1];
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

/** The real way in: win the Cube race, then the Ladder story and fly-over, watched and skipped. */
async function arrival(d) {
  const enter = async () => {
    await d.go('?level=race:cube&score=100');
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
    await d.poll(async () => (await d.menu())?.storyId === 'world:cube:end', 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:ladder:start', 4000);
  };
  const peek = () => d.hook(() => window.__coinChase.peek());
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:ladder' && !(await d.state()).peeking && (await d.menu()) === null, 4000);
  let story = await enter();
  const from = Date.now();
  await d.wait(5400);
  await d.shot('26-story-start');
  const flew = await d.poll(async () => (await peek()) !== null, 16000);
  const views = [];
  const until = Date.now() + 14000;
  let n = 0;
  while (Date.now() < until) {
    const p = await peek();
    if (!p) break;
    if (p.caption && !views.some((v) => v.caption === p.caption)) {
      await d.wait(900);
      const settled = await d.hook(() => window.__coinChase.falling().camera);
      views.push({ caption: p.caption, y: Math.round(settled.y ?? settled.scrollY) });
      await d.shot(`27-flyover-${++n}`);
    }
    await d.wait(60);
  }
  const done = await d.poll(async () => (await peek()) === null && (await d.state())?.levelId === 'world:ladder', 16000);
  const seconds = (Date.now() - from) / 1000;
  check('the story and fly-over play, in under 20 seconds together', story && flew && done && seconds < 20.5, `${seconds.toFixed(1)} s`);
  check('the fly-over stops at street level, mid-town and the rooftops, each higher than the last', views.length === 3 && views[1].y < views[0].y && views[2].y < views[1].y, views.map((v) => `${v.caption} (view top ${v.y})`).join('; '));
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
  await d.page.touchscreen.tap(422, 195);
  await d.wait(600);
  const layout = await d.hook(() => window.__coinChase.layout());
  const buttons = layout.buttons.filter((b) => b.visible);
  const canvas = await d.page.locator('canvas').boundingBox();
  const view = await d.info();
  const k = canvas.width / view.view.width;
  const small = buttons.filter((b) => b.r * 2 * k < 47.5);
  const overlap = buttons.flatMap((a, i) => buttons.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1).map((b) => `${a.name}/${b.name}`));
  check('phone: the buttons are at least 48 CSS px and do not overlap', buttons.length >= 3 && small.length === 0 && overlap.length === 0, `${buttons.map((b) => b.name).join()} ${overlap.join()}`);
  await d.shot('28-phone-start');
  // The first third: up to x 3600, with the first ladder, the hop dip, the sliding ladder and the lift.
  await walkParts(d, parts(d).slice(0, 4), 'phone, touch', false);
  await d.shot('29-phone-lift');
  await forest(d, 'phone, touch', { grove: '30-phone-grove', stash: '31-phone-stash' });
  await d.go();
  await d.page.touchscreen.tap(422, 195);
  await d.wait(400);
  const pause = (await d.hook(() => window.__coinChase.layout())).buttons.find((b) => b.name === 'pause');
  const box = await d.page.locator('canvas').boundingBox();
  const scale = box.width / (await d.info()).view.width;
  await d.page.touchscreen.tap(box.x + pause.x * scale, box.y + pause.y * scale);
  await d.wait(700);
  await d.shot('32-phone-pause');
  const boxes = (await d.hook(() => window.__coinChase.layout())).boxes;
  const clash = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).map((b) => `${a.name}/${b.name}`));
  const paused = (await d.state()).paused;
  check('phone: the pause menu opens from its button, with no panels overlapping', paused && clash.length === 0, `paused ${paused} ${clash.join()}`);
  const view2 = (await d.info()).view;
  await d.page.touchscreen.tap(box.x + (view2.width / 2) * scale, box.y + (view2.height / 2 - 6) * scale);
  await d.wait(600);
  check('phone: resume goes back to the game', !(await d.state()).paused);
}

module.exports = { open, route, budget, race, phone, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
    const want = (name) => !only.length || only.includes(name);
    const desktop = [
      ['data', data],
      ['effects', effects],
      ['hop', hop],
      ['route', route],
      ['budget', budget],
      ['forest', (d) => forest(d, 'desktop', { grove: '33-grove', stash: '34-stash' })],
      ['portals', portals],
      ['secrets', secrets],
      ['stuck', stuck],
      ['falls', falls],
      ['moving', moving],
      ['race', race],
      ['arrival', arrival],
    ];
    for (const [name, run] of desktop) {
      if (!want(name)) continue;
      console.log(`--- ${name}`);
      const d = await open(browser, name, DESKTOP);
      try {
        await run(d);
      } catch (e) {
        check(`${name} ran to its end`, false, e.message);
      }
      await d.context.close();
    }
    if (want('phone')) {
      console.log('--- phone');
      const d = await open(browser, 'phone', PHONE, WORLD, true);
      try {
        await phone(d);
      } catch (e) {
        check('phone ran to its end', false, e.message);
      }
      await d.context.close();
    }
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    await browser.close();
    const passed = results.filter(Boolean).length;
    console.log(`${passed} passed, ${results.length - passed} failed`);
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
}
