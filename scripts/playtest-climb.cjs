/*
 * Browser playtest of kinder play: safe climbs (rails and the rescue bubble) in the races, and bumps that
 * cost coins rather than a life. Usage: node scripts/playtest-climb.cjs [base URL]
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};

const STOREY = 170;

/**
 * The opening race has a real gap that drops two storeys or more: walk off it from a ledge. `x` is a safe place
 * to start and `edge` where the ledge ends; a swing crosses the gap, so wait for it to be away. The four-floor
 * thief towers have no gap deeper than one floor (checked below), so their long fall is a jump over a rail.
 */
const FALLS = {
  openingRace: { storey: 3, x: 870, edge: 805, dir: 'left', away: { swing1: 660, ledge1: 620 } },
};

/** The lowest rail on the right of a tower that is two floors up or more, with ledge enough to stand beside it. */
function highRail(data) {
  const fits = (r) => data.oneWay.some((p) => p.y === r.y && p.x <= r.x - 90 && p.x + p.w >= r.x);
  const rails = data.rails.filter((r) => r.x > 1400 && data.spawn.y - r.y >= 2 * STOREY && fits(r)).sort((a, b) => b.y - a.y);
  return rails[0];
}

async function open(browser, tag, query) {
  const context = await browser.newContext(SIZES[tag]);
  await pinMaya(context);
  const page = await context.newPage();
  await page.routeWebSocket(/.*/, () => {}); // no reloads while others edit
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  const cdp = tag === 'phone' ? await context.newCDPSession(page) : null;

  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const race = () => hook(() => window.__coinChase.race.state());
  const info = () => hook(() => window.__coinChase.levelInfo());
  const session = () => hook(() => window.__coinChase.session());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `climb-${tag}-${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const teleport = async (x, y, settle = 500) => {
    await hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await wait(settle);
  };
  const until = async (fn, ms = 4000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await fn()) return true;
      await wait(16);
    }
    return false;
  };

  const keys = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space' };
  const down = new Map();
  const spots = {};
  let finger = 1;
  const press = async (name) => {
    if (!cdp) return page.keyboard.down(keys[name]);
    if (!spots[name]) {
      const data = await info();
      const b = data.buttons.find((q) => q.name === name);
      const box = await page.locator('canvas').boundingBox();
      const k = box.width / data.view.width;
      spots[name] = { x: box.x + b.x * k, y: box.y + b.y * k };
    }
    down.set(name, { ...spots[name], id: finger++ });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
  };
  const release = async (name) => {
    if (!cdp) return page.keyboard.up(keys[name]);
    if (!down.delete(name)) return;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...down.values()] });
  };
  return { context, page, hook, state, race, info, session, shot, wait, teleport, until, press, release };
}

/**
 * Creeps off the end of the ledge, steers back so the fall goes into the gap, and waits for the bubble.
 * A child running off would fly on to the next ledge, which is no long fall at all.
 */
async function walkOff(t, plan, y) {
  const way = plan.dir === 'right' ? 1 : -1;
  const back = plan.dir === 'right' ? 'left' : 'right';
  const tap = async (ms) => {
    await t.press(plan.dir);
    await t.wait(ms);
    await t.release(plan.dir);
    await t.until(async () => {
      const s = await t.state();
      return s.vx === 0 || !s.onGround;
    }, 800);
  };
  // A platform that crosses the gap comes right up to the edge and would carry a waiting hero off with it,
  // so where there is one, stop and wait just out of its reach.
  const near = plan.away ? 60 : 40;
  await t.press(plan.dir);
  await t.until(async () => (plan.edge - (await t.state()).x) * way < near, 3000);
  await t.release(plan.dir);
  await t.until(async () => (await t.state()).vx === 0, 1000);
  if (plan.away) {
    // Creep up first, so only a few taps are left once the way is clear.
    for (let i = 0; i < 90; i++) {
      const s = await t.state();
      if (!s.onGround || (plan.edge - s.x) * way < 20) break;
      await tap(30);
    }
    // Clear means past its mark and not on its way back. The first one named crosses at the hero's height:
    // it must still be heading away, so its whole return trip is left for the fall.
    const gone = async () => {
      const movers = async () => (await t.hook(() => window.__coinChase.elements())).movers;
      const then = await movers();
      await t.wait(50);
      const now = await movers();
      return Object.entries(plan.away).every(([id, maxX], i) => {
        const [was, x] = [then, now].map((list) => list.find((m) => m.id === id).x);
        return x < maxX && (i === 0 ? x < was : x <= was);
      });
    };
    // Wait for the way to clear afresh, so there is all of that time for the last steps.
    await t.until(async () => !(await gone()), 20000);
    await t.until(gone, 20000);
  }
  if (plan.away) {
    // The way is clear only briefly, so go in one push; steering back afterwards keeps the fall in the gap.
    await t.press(plan.dir);
    await t.until(async () => {
      const s = await t.state();
      return !s.onGround && (s.x - plan.edge) * way >= (plan.clear ?? 0);
    }, 1500);
    await t.release(plan.dir);
  } else {
    for (let i = 0; i < 90 && (await t.state()).onGround; i++) await tap(30);
  }
  await t.press(back);
  await t.until(async () => (await t.state()).vx * way <= 0, 800);
  await t.release(back);
  return t.until(async () => (await t.state()).climb.rescuing, 4000);
}

/** Up against the rail, a jump over it: out of the tower and a long way down. */
async function overTheRail(t) {
  await t.press('right');
  await t.wait(700);
  await t.press('jump');
  const caught = await t.until(async () => (await t.state()).climb.rescuing, 9000); // a held jump glides in the Falling tower
  await t.release('jump');
  await t.release('right');
  return caught;
}

/** Stands on a high ledge, makes a long fall and waits to be floated back. */
async function fallAndReturn(t, id, ok, pictures) {
  const plan = FALLS[id];
  const data = await t.info();
  const rail = plan ? null : highRail(data);
  const y = plan ? data.spawn.y - plan.storey * STOREY : rail.y;
  await t.hook(() => window.__coinChase.setLives(8));
  await t.teleport(plan ? plan.x : rail.x - 90, y, 700);
  const before = await t.state();
  ok(
    'standing high up is remembered as the safe ledge',
    before.onGround && before.y === y && before.climb.best && before.climb.best.y === y,
    `y ${before.y}, best ${JSON.stringify(before.climb.best)}`,
  );
  const thiefBefore = (await t.race()).racers[0];

  const caught = plan ? await walkOff(t, plan, y) : await overTheRail(t);
  const started = Date.now(); // timed from the catch
  const at = await t.state();
  await t.wait(380);
  const mid = await t.state();
  const toast = (await t.hook(() => window.__coinChase.messages())).toast;
  if (pictures) await t.shot(pictures);
  const back = await t.until(async () => {
    const s = await t.state();
    return !s.climb.rescuing && s.onGround;
  }, 4000);
  const seconds = (Date.now() - started) / 1000;
  await t.wait(1900); // past the protection: nothing there should hurt
  const after = await t.state();
  ok(
    'a long fall is caught about one and a half storeys down, before the street',
    caught && at.climb.caughtAt.y > y + 255 && at.climb.caughtAt.y < y + 340,
    at.climb.caughtAt ? `caught ${(at.climb.caughtAt.y - y).toFixed(0)} px below the ledge` : 'not caught',
  );
  ok('a soft bubble carries the hero up and says so', mid.climb.bubble && !mid.climb.fading && toast === 'Saved! Floating back up.', toast);
  ok(
    'the hero is back on the same ledge within a few seconds',
    back && after.onGround && after.y === y && seconds < 3.5,
    `x ${after.x.toFixed(0)} y ${after.y}, ${seconds.toFixed(1)} s`,
  );
  ok('it costs no life and no points', after.lives === before.lives && after.score >= before.score, `lives ${after.lives}, score ${before.score} to ${after.score}`);
  ok('the rival keeps climbing meanwhile', (await t.race()).racers[0].path > thiefBefore.path, `${thiefBefore.path.toFixed(3)} to ${(await t.race()).racers[0].path.toFixed(3)}`);
}

/** The outer sides of the tower: walking is stopped by a rail; jumping over it is caught. */
async function rails(t, id, ok, pictures) {
  const data = await t.info();
  const rail = data.kind === 'thiefRace' ? highRail(data) : data.rails.filter((r) => r.x > 1400 && data.spawn.y - r.y >= 2 * STOREY).sort((a, b) => b.y - a.y)[0];
  await t.teleport(rail.x - 90, rail.y);
  await t.press('right');
  await t.wait(1100);
  if (pictures) await t.shot(pictures);
  const s = await t.state();
  await t.release('right');
  ok('a rail stops a walk off the side of the tower', s.y === rail.y && s.onGround && s.x < rail.x - 15 && s.x > rail.x - 45, `x ${s.x.toFixed(0)} by the rail at ${rail.x}`);

  const lives = s.lives;
  await t.press('right');
  await t.press('jump');
  const caught = await t.until(async () => (await t.state()).climb.rescuing, 9000); // jump held glides in the Falling tower
  await t.release('jump');
  await t.release('right');
  const back = await t.until(async () => {
    const q = await t.state();
    return !q.climb.rescuing && q.onGround && q.y === rail.y;
  }, 4000);
  const q = await t.state();
  ok('jumping over the rail is caught too', caught && back && q.lives === lives, `y ${q.y}, lives ${q.lives}`);
}

/** Places (every 20 px) where stepping through a gap in one floor would also miss the floor below it. */
async function gapsDeeperThanOneFloor(t) {
  const data = await t.info();
  const ledges = [...data.oneWay, ...(data.crumbling ?? []).map((c) => ({ ...c, crumbles: true }))];
  const floors = [];
  for (const y of [...data.oneWay.map((p) => p.y)].sort((a, b) => a - b)) if (!floors.some((f) => Math.abs(f - y) < 60)) floors.push(y);
  const at = (x, y) => ledges.some((p) => Math.abs(p.y - y) < 60 && x >= p.x - 14 && x <= p.x + p.w + 14);
  const deep = [];
  // The street pits are the hazard of the floor above the first, so only floors with two below them count.
  for (let i = 0; i + 2 < floors.length; i++) {
    for (let x = data.race.building.x + 40; x < data.race.building.x + data.race.building.w - 40; x += 20) {
      if (!at(x, floors[i]) && !at(x, floors[i + 1])) deep.push(`x ${x} under the floor at ${floors[i]}`);
    }
  }
  return deep;
}

async function raceClimb(browser, tag, id) {
  const name = id.replace('race:', '');
  const ok = (label, pass, detail) => check(`[${tag} ${name}] ${label}`, pass, detail);
  const t = await open(browser, tag, `?level=${id}&score=100`);
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(0.2));
  await t.hook(() => window.__coinChase.race.skipCountdown());
  await t.wait(400);
  await fallAndReturn(t, id, ok, `${name}-bubble`);
  await rails(t, id, ok, `${name}-rail`);
  if (!FALLS[id]) {
    const deep = await gapsDeeperThanOneFloor(t);
    ok('no gap in the tower drops more than one floor', deep.length === 0, deep.join('; ') || 'every gap has a floor under it');
  }

  if (id === 'race:cube') {
    // With less motion asked for, a quick fade instead of the float.
    await t.hook(() => window.__coinChase.forceReducedMotion(true));
    const rail = highRail(await t.info());
    const y = rail.y;
    await t.teleport(rail.x - 90, y, 500);
    const caught = await overTheRail(t);
    const s = await t.state();
    const back = await t.until(async () => {
      const q = await t.state();
      return !q.climb.rescuing && q.onGround && q.y === y;
    }, 2000);
    ok('with reduced motion it fades, with no bubble', caught && s.climb.fading && !s.climb.bubble && back);
    await t.hook(() => window.__coinChase.forceReducedMotion(false));
  }

  if (tag === 'phone') {
    const data = await t.info();
    const box = await t.page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    const sizes = data.buttons.filter((b) => b.visible).map((b) => b.size * k);
    ok('touch buttons are at least 48 CSS px', Math.min(...sizes) >= 48, Math.min(...sizes).toFixed(1));
  }
  await t.context.close();
}

/** The race can still be won and lost. */
async function winAndLose(browser, id) {
  const name = id.replace('race:', '');
  const ok = (label, pass, detail) => check(`[desktop ${name}] ${label}`, pass, detail);
  let t = await open(browser, 'desktop', `?level=${id}&score=100`);
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
  await t.hook(() => window.__coinChase.race.skipCountdown());
  const data = await t.info();
  const f = data.race.finish;
  const roof = f.y + f.h;
  const fromLeft = f.x > data.width / 2;
  await t.teleport(fromLeft ? f.x - 80 : f.x + f.w + 80, roof, 600);
  const dir = fromLeft ? 'right' : 'left';
  await t.press(dir);
  const over = await t.until(async () => (await t.race()).phase === 'over', 5000);
  await t.release(dir);
  await t.wait(400);
  const won = await t.race();
  ok('the race can still be won', over && won.order[0] === 'player', won.banner && won.banner.title);
  await t.context.close();

  // Standing still loses: a life and 10 points, as before.
  t = await open(browser, 'desktop', `?level=${id}&score=100`);
  const start = await t.state();
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(40));
  await t.hook(() => window.__coinChase.race.skipCountdown());
  const lost = await t.until(async () => (await t.race()).phase === 'beat', 15000);
  await t.wait(400);
  const s = await t.state();
  ok('standing still still loses the race, and a life', lost && s.lives === start.lives - 1 && s.score === start.score - 10, `lives ${s.lives}, score ${s.score}`);
  await t.context.close();
}

/** A helper takes some coins, not a life, and does not send the hero back. */
async function bumps(browser, tag) {
  const ok = (label, pass, detail) => check(`[${tag} bump] ${label}`, pass, detail);
  const t = await open(browser, tag, '?level=world:normal&score=47');
  await t.wait(600);
  await t.teleport(3700, (await t.info()).spawn.y, 300);
  const before = await t.state();
  await t.press('right');
  const hit = await t.until(async () => (await t.state()).bumps >= 1, 6000);
  await t.release('right');
  const at = await t.state();
  await t.wait(120);
  await t.shot('bump-coins');
  const toast = (await t.hook(() => window.__coinChase.messages())).toast;
  await t.wait(700);
  const s = await t.state();
  ok('walking into a helper costs no life', hit && s.lives === before.lives, `lives ${s.lives}`);
  ok('it costs 10 coins', s.score === before.score - 10 + (s.collected - before.collected), `${before.score} to ${s.score}`);
  ok('the hero hops back a little and stays nearby', s.onGround && s.x < at.x && at.x - s.x < 90 && s.y === before.y, `x ${at.x.toFixed(0)} to ${s.x.toFixed(0)}`);
  ok('a short banner says what happened', toast === 'Bumped! You dropped some coins.', toast);
  ok('the hero is protected for a moment', s.invulnerable);

  await t.wait(1600); // the protection runs out
  const had = (await t.state()).collected;
  await t.hook(() => window.__coinChase.setScore(4));
  const hits = (await t.state()).bumps;
  await t.press('right');
  const again = await t.until(async () => (await t.state()).bumps > hits, 8000);
  await t.release('right');
  await t.wait(500);
  const q = await t.state();
  ok('the score never goes below 0', again && q.score >= 0 && q.score <= q.collected - had && q.lives === before.lives, `score ${q.score}, ${q.collected - had} coins picked up meanwhile`);
  await t.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const id of Object.keys(FALLS)) await raceClimb(browser, 'desktop', id);
    await raceClimb(browser, 'phone', 'race:cube');
    for (const id of Object.keys(FALLS).filter((k) => k !== 'openingRace')) await winAndLose(browser, id);
    await bumps(browser, 'desktop');
    await bumps(browser, 'phone');
  } catch (e) {
    check('the playtest ran to the end', false, e.message);
  }
  await browser.close();
  check('no errors in the browser console', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
