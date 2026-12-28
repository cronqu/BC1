/* Browser playtest of World 7, the Scary world, and its thief race.
   Usage: node scripts/playtest-scary.cjs [base URL]
   ONLY=data,effects,ghosts,... runs some parts. Real keys (or touches) do the playing. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
// What shows a rescue is under way: the bubble, or with reduced motion on the quick fade that stands in for it.
const rescue = async (d) => ((await d.hook(() => window.__coinChase.settings().calm)) ? 'fading' : 'bubble');
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const WORLD = '?level=world:scary';
const G = 420;
const T = 5700; // the old lookout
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
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `scaryworld-${name}.png`) });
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
   * Runs towards x with real input: jumps at the listed places, and again whenever something solid has
   * stopped them. Returns false if a life was lost or time ran out.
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
      const s = await d.state();
      if (s.lives < first.lives || s.alerting || s.levelId !== first.levelId) break;
      if ((target - s.x) * dir <= 0) {
        ok = true;
        break;
      }
      const listed = todo.length && (s.x - todo[0]) * dir >= -20;
      still = s.onGround && Math.abs(s.vx) < 35 ? still + 1 : 0;
      await d.steer(dir);
      if (s.onGround && (listed || still > 4) && Date.now() > jumpUntil) {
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

  const ghost = async (id) => (await hook(() => window.__coinChase.ghosts())).find((g) => g.id === id);
  const lamp = async (id) => (await hook(() => window.__coinChase.dark())).lanterns.find((l) => l.id === id);
  const mover = async (id) => (await d.elements()).movers.find((m) => m.id === id);
  const waitMover = (id, test) => poll(async () => test(await mover(id)), 20000);
  const trap = async (id) => (await d.elements()).traps.find((q) => q.id === id);

  /** Waits, in the game's own frames, until a ghost starts to fade (or is held faded by a lantern). */
  const faded = (id, ms = 20000) =>
    hook(
      ([id, ms]) =>
        new Promise((resolve) => {
          const end = performance.now() + ms;
          let was = null;
          const look = () => {
            const g = window.__coinChase.ghosts().find((q) => q.id === id);
            if (g.phase === 'held') return resolve(true);
            if (was !== null && was !== 'fading' && g.phase === 'fading') return resolve(true);
            was = g.phase;
            if (performance.now() > end) return resolve(false);
            requestAnimationFrame(look);
          };
          look();
        }),
      [id, ms],
    );

  /** Seconds before this ghost could glow again. */
  const spare = async (id) => {
    const g = await ghost(id);
    const data = (await d.info()).ghosts.find((q) => q.id === id);
    const tell = await hook(async () => (await import('/src/config.ts')).CONFIG.ghosts.tellMs);
    if (g.phase === 'held') return Infinity;
    const ms = { fading: g.msLeft + data.hiddenMs + tell, hidden: g.msLeft + tell, tell: g.msLeft, solid: 0 }[g.phase];
    return ms / 1000;
  };

  const spares = [];
  /** Past a ghost as a patient player does it: wait for the fade, then go. */
  const pass = async (id, go) => {
    const bumps = (await d.state()).bumps;
    await faded(id);
    await go();
    const left = await spare(id);
    spares.push({ id, left, bumped: (await d.state()).bumps > bumps });
  };

  const climbUp = async (x, y) => {
    await d.walk(x, { tolerance: 10 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && Math.abs(s.y - y) < 3, 4000);
    await d.releaseAll();
    await d.wait(150);
    return up;
  };
  const climbDown = async (x, y) => {
    await d.walk(x, { tolerance: 10 });
    await d.press('down');
    const down = await d.until((s) => !s.onLadder && s.onGround && Math.abs(s.y - y) < 3, 5000);
    await d.releaseAll();
    await d.wait(150);
    return down;
  };

  return { ...d, context, page, hook, session, menu, shot, go, poll, travel, ghost, lamp, mover, waitMover, trap, faded, spare, spares, pass, climbUp, climbDown };
}

/** Where a life lost is allowed to bring the player back. */
function safeProblem(level, s) {
  if (![...level.platforms, ...level.oneWay].some((p) => Math.abs(p.y - s.y) < 2 && s.x >= p.x && s.x <= p.x + p.w)) {
    return 'not on still ground';
  }
  if ((level.ghosts ?? []).some((g) => s.x > g.x - 30 && s.x < (g.toX ?? g.x) + 30 && Math.abs(g.y - s.y) < 60)) return 'on a ghost path';
  return '';
}

async function data(d) {
  const level = await d.info();
  const found = await d.page.evaluate(async () => {
    const v = await import('/src/levels/validate.ts');
    const l = await import('/src/levels/scary.ts');
    const r = await import('/src/levels/scaryRace.ts');
    const { ghostReaches } = await import('/src/game/level/ghostPlan.ts');
    const w = l.scaryWorld;
    // Every lantern counted as lit, as it is once the hero has stood there.
    const lit = { ...w, dark: { ...w.dark, lanterns: w.dark.lanterns.map((q) => ({ ...q, lit: true })) } };
    const unsafe = [];
    for (const lamp of w.dark.lanterns) {
      for (const g of w.ghosts) {
        for (const dx of [-30, 0, 30]) if (ghostReaches(lit, g, lamp.x + dx, lamp.y)) unsafe.push(`${g.id} at ${lamp.id}`);
      }
    }
    return { world: v.validateLevel(w), race: v.validateLevel(r.scaryRace), unsafe: [...new Set(unsafe)] };
  });
  check('the level and its race pass validate (start, stash, doors and portals are lit)', found.world.length + found.race.length === 0, [...found.world, ...found.race].join('; '));
  check('no ghost can ever reach a player waiting by any lantern', found.unsafe.length === 0, found.unsafe.join(', '));
  const h = level.houses[0];
  const isMain = (c) => c.id.startsWith('m');
  const total = level.coins.length;
  const main = level.coins.filter(isMain).length;
  const before = level.coins.filter((c) => c.x < h.x);
  const mainBefore = before.filter(isMain).length;
  const bonus = level.secrets.reduce((n, s) => n + (s.kind === 'trail' ? s.path.length : (s.coins ?? 5)), 0);
  console.log(`      coins: main ${main}, optional ${total - main}, total ${total}; before the house: main ${mainBefore}, all ${before.length}; secrets ${bonus}; size ${level.width} x ${level.height}`);
  check('at most 30 main coins and 40 in all before the house, secrets counted', mainBefore <= 30 && before.length + bonus <= 40, `${mainBefore}, ${before.length + bonus}`);
  check('coins and stash are worth at least 150', total + 50 >= 150, `${total + 50}`);
  check('3 portal spots and 2 secrets of different kinds with different power-ups', level.portalSpots.length === 3 && level.secrets.length === 2 && level.secrets[0].kind !== level.secrets[1].kind && level.secrets[0].powerUp !== level.secrets[1].powerUp, level.secrets.map((s) => `${s.kind}:${s.powerUp}`).join());
  const share = h.x / level.width;
  check('the house is 60 to 70% of the way, with the stash inside, and both secrets to its left', share > 0.6 && share < 0.7 && level.stash.x > h.x && level.stash.x < h.x + h.w && level.secrets.every((s) => s.x < h.x), `${(share * 100).toFixed(0)}%`);
  const buried = level.coins.filter((c) => [...level.platforms, ...level.oneWay].some((p) => c.x + 9 > p.x && c.x - 9 < p.x + p.w && c.y + 9 > p.y && c.y - 9 < p.y + p.h));
  check('no coin is inside a platform', buried.length === 0, buried.map((c) => c.id).join(' '));
  const nearPit = level.ghosts.filter((g) => level.pits.some((p) => (g.toX ?? g.x) > p.x - 120 && g.x < p.x + p.w + 120));
  check('no ghost drifts near a pit, so a bump cannot push anyone in', nearPit.length === 0, nearPit.map((g) => g.id).join());
  return level;
}

/** The dark, lanterns and ghosts in the real level. */
async function effects(d) {
  await d.go();
  const dark = () => d.hook(() => window.__coinChase.dark());
  let q = await dark();
  check('the dark is on in the real level, at the default or lighter', q.on && q.layers === 1 && q.darkness <= 0.72 && Math.abs(q.hero.radius - 190) < 2, `darkness ${q.darkness}, circle ${q.hero.radius.toFixed(0)}`);
  await d.shot('01-start');
  await d.tap('left'); // the first key press lets the sound start
  await d.wait(600);
  const tune = await d.hook(() => window.__coinChase.audio.state().track);
  check('the world plays its own tune', tune === 'scary', tune);

  // The shy ghost in the window.
  const shy = () => d.hook(() => ({ ...window.__coinChaseShyGhost }));
  await d.teleport(840);
  await d.wait(900);
  const waving = await shy();
  await d.shot('02-shy-ghost-waves');
  const lives = (await d.state()).lives;
  await d.travel(1120);
  await d.wait(600);
  const hiding = await shy();
  await d.shot('03-shy-ghost-hides');
  await d.travel(1500);
  check('surprise: a tiny ghost waves from a window, hides from the lantern, and does nothing else', waving.up && !hiding.up && hiding.hides >= 1 && (await d.state()).bumps === 0 && (await d.state()).lives === lives, `waved ${waving.waves}, hid ${hiding.hides}`);

  await d.go();
  const sleeping = await d.lamp('sleepy');
  await d.teleport(1330);
  await d.wait(500);
  await d.shot('04-lantern-asleep');
  await d.travel(1570);
  await d.wait(500);
  const woken = await d.lamp('sleepy');
  await d.shot('05-lantern-lit');
  check('a sleeping lantern lights as the player walks past, and stays lit', !sleeping.lit && woken.lit);

  // A bump by a glowing ghost costs coins, never a life.
  await d.go();
  await d.teleport(1900);
  await d.hook(() => window.__coinChase.setScore(30));
  await d.shot('06-first-ghost-faded');
  await d.poll(async () => (await d.ghost('first')).phase === 'solid', 15000);
  await d.shot('07-first-ghost-glowing');
  await d.press('right');
  const bumped = await d.until((s) => s.bumps > 0, 3500);
  await d.releaseAll();
  await d.wait(1200);
  const after = await d.state();
  check('a bump by a glowing ghost costs 10 coins and no life', bumped && after.lives === FULL && after.score === 20, `score ${after.score}, lives ${after.lives}`);

  // Waiting in the lantern light is always safe.
  await d.walk(1900, { tolerance: 16 });
  await d.wait(2200);
  const bumps = (await d.state()).bumps;
  await d.wait(8500);
  check('waiting by the lantern through a whole round is safe', (await d.state()).bumps === bumps && Math.abs((await d.state()).x - 1900) < 40);

  // A lantern that has to be reached makes a safe spot.
  await d.go();
  await d.teleport(4400);
  await d.faded('wake');
  await d.travel(4600);
  await d.walk(4600, { tolerance: 16 });
  const phases = new Set();
  for (let i = 0; i < 40; i++) {
    phases.add((await d.ghost('wake')).phase);
    await d.wait(100);
  }
  await d.shot('08-lantern-holds-ghost');
  check('once woken, a lantern holds its ghost faded and safe', (await d.lamp('wake')).lit && [...phases].join() === 'held' && (await d.state()).bumps === 0, [...phases].join());

  // The trap shows its warning in the dark.
  await d.go();
  await d.teleport(5080);
  await d.poll(async () => (await d.trap('puff')).phase === 'warn', 9000);
  await d.shot('09-puff-warning');
  check('the puff trap warns before it puffs', (await d.trap('puff')).phase !== 'idle');
}

/** Each ghost on its own: a patient player waits for the fade and walks through with time to spare. */
async function ghosts(d) {
  // [ghost, where to wait, where "past it" is, the way there]
  const list = [
    ['first', [1900, G], () => d.travel(2290)],
    ['left', [2800, G], () => d.travel(3080)],
    ['right', [3200, G], () => d.travel(3520)],
    ['stepper', [3780, 360], async () => {
      await d.hop(3960, 320);
      await d.hop(4135, 370);
    }],
    ['wake', [4400, G], () => d.travel(4790)],
    ['bridge', [8200, G], () => d.travel(8470)],
    ['sleepy', [9220, G], () => d.travel(9520)],
    ['quick', [9700, G], () => d.travel(10010)],
    ['slow', [10240, G], () => d.travel(10490)],
  ];
  d.spares.length = 0;
  for (const [id, [x, y], run] of list) {
    await d.go();
    await d.calm();
    await d.teleport(x, y);
    await d.pass(id, run);
    const r = d.spares.at(-1);
    const there = await d.state();
    check(`ghost "${id}" is passed with at least 0.8 s to spare`, !r.bumped && r.left >= 0.8 && there.lives === FULL && there.bumps === 0, `${r.left === Infinity ? 'held by the lantern' : `${r.left.toFixed(1)} s spare`}, bumps ${there.bumps}`);
  }
}

/** The main path, in parts that can be tried again. Each is [name, end x, how, picture]. */
function parts(d) {
  const x = async () => (await d.state()).x;
  const y = async () => (await d.state()).y;
  return [
    ['the home glade and the dark walk', 1400, () => d.travel(1400)],
    ['the sleeping lantern', 1660, () => d.travel(1660)],
    ['the first ghost', 2290, async () => {
      if ((await x()) < 1900) await d.walk(1900, { tolerance: 20 });
      await d.pass('first', () => d.travel(2290));
    }],
    ['under the moonbeam ledge', 2800, () => d.travel(2800)],
    ['two ghosts and the lantern between', 3520, async () => {
      if ((await x()) < 3060) await d.pass('left', () => d.travel(3080));
      await d.walk(3200, { tolerance: 20 });
      await d.pass('right', () => d.travel(3520));
    }],
    ['the stepping ledges', 4230, async () => {
      if ((await x()) < 3640) await d.walk(3650, { tolerance: 16 });
      if ((await y()) > 400) {
        if ((await x()) > 3700) await d.travel(3660);
        await d.hop(3775, 360);
      }
      await d.pass('stepper', async () => {
        await d.hop(3960, 320);
        await d.hop(4135, 370);
      });
      await d.travel(4250);
    }, '10-stepping-ledges'],
    ['the lantern that needs waking', 4790, async () => {
      if ((await x()) < 4380) await d.walk(4400, { tolerance: 20 });
      if ((await x()) < 4520) await d.pass('wake', () => d.travel(4790));
      else await d.travel(4790);
    }],
    ['the puff trap and the gap', 5550, async () => {
      if ((await x()) < 5080) await d.walk(5090, { tolerance: 20 });
      await d.poll(async () => (await d.trap('puff')).phase === 'on', 9000);
      await d.poll(async () => (await d.trap('puff')).phase === 'idle', 3000);
      await d.travel(5560, { jumps: [5360] });
    }],
    ['up the old lookout', 6300, async () => {
      if ((await y()) > 400) await d.climbUp(T + 34, 276);
      if ((await y()) > 200) await d.climbUp(T + 180, 132);
      await d.travel(6300);
    }, '11-lookout'],
    ['to the grove', 6850, () => d.travel(6850)],
    ['into the house', 7140, () => d.walk(7160, { tolerance: 20 })],
    ['past the house and the little hollow', 7820, () => d.travel(7830)],
    ['the creaky bridge', 8190, () => d.travel(8200), '12-creaky-bridge'],
    ['the ghost after the bridge', 8460, () => d.pass('bridge', () => d.travel(8470))],
    ['the floating ferry', 9180, async () => {
      if ((await x()) < 8720) await d.walk(8725, { tolerance: 14 });
      if ((await x()) < 8750) {
        if (!(await d.waitMover('ferry', (m) => m.x < 8753))) return;
        await d.walk(8800, { tolerance: 20 });
      }
      if (!(await d.waitMover('ferry', (m) => m.x > 8907))) return;
      await d.travel(9200);
    }, '13-ferry'],
    ['the sleepy ghost', 9510, () => d.pass('sleepy', () => d.travel(9520))],
    ['the quick ghost', 10000, async () => {
      await d.walk(9700, { tolerance: 20 });
      await d.pass('quick', () => d.travel(10010));
    }],
    ['the slow ghost', 10480, async () => {
      await d.walk(10240, { tolerance: 20 });
      await d.pass('slow', () => d.travel(10490));
    }, '14-ghosts-take-turns'],
    ['to the crooked tower', 10900, () => d.travel(10920)],
  ];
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
    if (pictures && picture) await d.shot(picture);
    check(`${label}: ${name}`, s.x >= end - 30, `x ${s.x.toFixed(0)}${tries > 1 || s.lives < FULL ? `, ${tries} tries, ${FULL - s.lives} lives lost` : ''}`);
  }
}

async function route(d) {
  await d.go();
  d.spares.length = 0;
  await walkParts(d, parts(d), 'route', true);
  const s = await d.state();
  const bumped = d.spares.filter((r) => r.bumped).map((r) => r.id);
  check('a patient run of the whole level is never bumped', s.bumps === 0 && bumped.length === 0, `bumps ${s.bumps} ${bumped.join()}; least spare ${Math.min(...d.spares.map((r) => r.left)).toFixed(1)} s`);
  await d.shot('15-far-end');
}

/** The tall part of the world: rails, both ways across, and the long fall the bubble catches. */
async function climb(d) {
  await d.go();
  await d.calm();
  await d.teleport(5600);
  const rescues = () => d.hook(() => window.__coinChase.getState().climb.rescues);
  const up = (await d.climbUp(T + 34, 276)) && (await d.climbUp(T + 180, 132));
  check('the lookout is climbed by its two ladders', up);
  await d.walk(T - 30, { tolerance: 14 });
  await d.press('left');
  await d.wait(900);
  await d.releaseAll();
  await d.wait(300);
  let s = await d.state();
  check('the rail stops a walk off the top', s.y === 132 && s.x > T - 80, `x ${s.x.toFixed(0)}`);
  await d.shot('16-lookout-top');
  const before = { score: s.score, lives: s.lives };
  await d.press('left');
  await d.press('jump');
  const sign = await rescue(d);
  const caught = await d.poll(async () => (await d.state()).climb[sign], 4000);
  await d.releaseAll();
  await d.wait(250);
  await d.shot('17-lookout-bubble');
  await d.until((t) => t.onGround && !t.climb.rescuing, 5000);
  await d.wait(300);
  s = await d.state();
  check('a jump over the rail is a long fall, caught by the bubble at no cost', caught && (await rescues()) === 1 && s.lives === before.lives && s.score >= before.score && s.y <= 276, `back at ${s.x.toFixed(0)},${s.y}, score ${before.score} to ${s.score}, lives ${s.lives}`);

  // Down the ladders again, without a rescue.
  if (s.y === 132) await d.climbDown(T + 180, 276);
  const down = await d.climbDown(T + 34, G);
  check('and the ladders lead back down, with no rescue on the way', down && (await rescues()) === 1 && (await d.state()).lives === FULL, `${(await d.state()).x.toFixed(0)},${(await d.state()).y}`);

  // Over the other way: up the stone steps from the far side.
  await d.teleport(6300);
  await d.travel(T + 300 - 20);
  s = await d.state();
  check('from the far side the stone steps lead back up onto the lookout', s.y === 132 && s.lives === FULL, `${s.x.toFixed(0)},${s.y}`);
  const off = (await d.climbDown(T + 180, 276)) && (await d.climbDown(T + 34, G));
  await d.travel(5600);
  check('and it can be crossed back to the start side', off && (await d.state()).x <= 5620 && (await d.state()).lives === FULL);
}

/** The coin budget: the stash is what usually reaches 100. */
async function budget(d) {
  const run = async (score) => {
    await d.go(`${WORLD}&score=${score}&lives=${FULL}`);
    await d.hook((n) => window.__coinChase.setScore(n), score);
  };
  /** Gives the player the main coins behind x, as if none had been missed. */
  const sweep = (to) =>
    d.hook(async (to) => {
      const { scaryWorld } = await import('/src/levels/scary.ts');
      for (const c of scaryWorld.coins) if (c.id.startsWith('m') && c.x <= to) window.__coinChase.collectCoin(c.id);
    }, to);

  await run(60);
  await d.teleport(6850);
  await sweep(6959);
  await d.travel(7060);
  await d.wait(200);
  const inside = await d.state();
  check('entering with 60 and every main coin so far, the score is under 100 before the stash', inside.score < 100 && !inside.alerting, `score ${inside.score}`);
  await d.walk(7160, { tolerance: 20 });
  await d.tap('action');
  const fired = await d.until((s) => s.alerting, 2000);
  const took = await d.state();
  check('entering with 60: the stash reaches 100 and calls the thief', fired && took.stashTaken && took.score >= 100, `score ${took.score}`);

  await run(0);
  await sweep(7300);
  await d.teleport(7160);
  await d.tap('action');
  await d.wait(400);
  const half = (await d.state()).score;
  await sweep(11100);
  const called = await d.until((s) => s.alerting, 2000);
  check('entering with 0: main coins and the stash reach 100', called, `${half} at the house, ${(await d.state()).score} in all`);
}

async function forest(d, tag, name) {
  await d.go();
  await d.teleport(6850);
  await d.wait(500);
  await d.shot(name.grove);
  await d.calm();
  const entered = await d.walk(7160, { tolerance: 20 });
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
  const on = await d.travel(7420);
  const there = await d.state();
  check(`${tag}: the player can leave the house and carry on`, on && there.lives === FULL && there.bumps === 0, `x ${there.x.toFixed(0)}, lives ${there.lives}`);
  const back = await d.travel(6860);
  const home = await d.state();
  check(`${tag}: and walk back out the way they came`, back && home.lives === FULL && home.bumps === 0, `x ${home.x.toFixed(0)}, lives ${home.lives}`);
}

/**
 * As World 7 of the usual order the portal is asleep (only the mansion comes after), so it is opened with
 * the world moved earlier (&position=2), as a trip through a portal can do.
 */
async function portals(d) {
  await d.go(`${WORLD}&portalSpot=1&score=70`);
  await d.teleport(7600, 478);
  await d.tap('action');
  await d.wait(500);
  const asleep = await d.hook(() => ({ portal: window.__coinChase.portal(), toast: window.__coinChase.messages().toast }));
  check('in the usual order the portal here is asleep, and says so kindly', asleep.portal.asleep && !asleep.portal.panelOpen && /asleep/.test(asleep.toast), asleep.toast);
  for (const n of [0, 1, 2]) {
    await d.go(`${WORLD}&portalSpot=${n}&score=70&position=2`);
    const p = await d.hook(() => window.__coinChase.portal());
    let ok = true;
    if (n === 0) ok = await d.walk(p.x, { tolerance: 16 }); // back from the start
    else if (n === 1) {
      await d.teleport(7460);
      ok = await d.walk(p.x, { tolerance: 16 });
    } else {
      await d.teleport(10520);
      ok = await d.hop(10530, 340);
      ok = (await d.hop(10610, 262)) && ok;
      ok = (await d.walk(p.x, { tolerance: 16 })) && ok;
    }
    await d.wait(900);
    await d.shot(`${18 + n}-portal-${n + 1}`);
    const s = await d.state();
    ok = ok && Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 3;
    await d.tap('action');
    await d.wait(500);
    const open = (await d.hook(() => window.__coinChase.portal())).panelOpen;
    check(`portal spot ${n + 1} (${p.x}, ${p.y}) is reached on foot and the portal opens there`, p.present && ok && open, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}, lives ${s.lives}`);
  }
}

/** Both mini games with real keys, then what their power-ups do, in the world and in the race. */
async function secrets(d) {
  await d.go();
  const secret = async (id) => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === id);
  const powers = () => d.hook(() => window.__coinChase.powerUps());
  const circle = () => d.hook(() => window.__coinChase.dark().hero.radius);

  // The moonbeam path: step on the star pad, then run along the coins.
  await d.teleport(2360);
  await d.walk(2375, { tolerance: 10 });
  const onPad = await d.hop(2465, 340);
  const started = await d.poll(async () => (await secret('scary-trail')).playing, 3000);
  await d.shot('21-secret-moonbeam');
  await d.travel(2730);
  await d.wait(1500);
  let q = await secret('scary-trail');
  check('the moonbeam path is reached, played and pays out', onPad && started && q.finished && q.paid === 4 && (await d.state()).lives === FULL, `paid ${q.paid}`);
  await d.wait(600);
  let p = await powers();
  const wide = await circle();
  await d.shot('22-big-lantern');
  check('it gives the big lantern: badge shown, and the circle of light half as wide again', p.active.includes('bigLantern') && p.badges.some((b) => b.id === 'bigLantern') && Math.abs(wide - 285) < 8, `circle ${wide.toFixed(0)}`);

  // The owl bells: ring them back in the same order.
  await d.teleport(6310);
  const up = await d.hop(6370, 340);
  await d.walk(6425, { tolerance: 14 });
  await d.press('jump');
  await d.poll(async () => (await secret('scary-chimes')).playing, 2000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.wait(300);
  await d.shot('23-secret-owl-bells');
  const answering = await d.poll(async () => (await secret('scary-chimes')).game.stage === 'answer', 9000);
  for (let guard = 0; guard < 8; guard++) {
    q = await secret('scary-chimes');
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 16 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret('scary-chimes');
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  await d.wait(900);
  q = await secret('scary-chimes');
  p = await powers();
  check('the owl bells are reached, played and pay out', up && answering && q.finished && q.paid === 3, `paid ${q.paid}`);
  check('they give the bubble shield: badge and bubble shown', p.active.includes('shield') && p.badges.some((b) => b.id === 'shield') && p.bubble.bubble);

  // Both carry into the race, the real way in.
  await d.hook(() => window.__coinChase.setScore(100));
  await d.poll(async () => (await d.menu())?.storyId === 'race:scary:start', 8000);
  await d.wait(800);
  await d.page.keyboard.press('Enter');
  await d.poll(async () => (await d.state())?.levelId === 'race:scary', 6000);
  await d.wait(600);
  if (await d.hook(() => window.__coinChase.peek())) await d.page.keyboard.press('Enter');
  await d.wait(900);
  p = await powers();
  const inRace = await circle();
  check('both power-ups come along into the race', p.active.includes('shield') && p.active.includes('bigLantern') && p.badges.length === 2 && p.bubble.bubble && Math.abs(inRace - 285) < 8, `${p.badges.map((b) => b.id).join()}, circle ${inRace.toFixed(0)}`);

  // The shield takes the first ghost bump.
  await d.go();
  await d.hook(() => window.__coinChase.grantPowerUp('shield'));
  await d.hook(() => window.__coinChase.setScore(30));
  await d.teleport(1900);
  await d.poll(async () => (await d.ghost('first')).phase === 'solid', 15000);
  await d.press('right');
  await d.until((s) => s.bumps > 0 || s.x > 2160, 3500);
  await d.wait(300);
  await d.releaseAll();
  await d.wait(600);
  const s = await d.state();
  check('the shield pops instead of the bump costing coins', s.score === 30 && s.lives === FULL && !(await powers()).active.includes('shield'), `score ${s.score}`);
}

/** Nothing traps the player: every dip has a way out, and every pit puts them back on safe ground. */
async function stuck(d, level) {
  await d.go();
  for (const [name, x, left, right] of [['hollow under the stepping ledges', 3950, 3640, 4260], ['little hollow', 7600, 7460, 7750], ['dip under the creaky bridge', 8005, 7860, 8160]]) {
    for (const dir of [1, -1]) {
      await d.go();
      await d.calm();
      await d.teleport(x, 478);
      const out = await d.travel(dir > 0 ? right : left, { ms: 9000 });
      const s = await d.state();
      check(`out of the ${name}, ${dir > 0 ? 'forward' : 'back'}`, out && s.lives === FULL && s.y === G, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    }
  }
  for (const [name, from, to] of [['the gap after the puff', 5320, 5425], ['the ferry gap', 8690, 8960]]) {
    await d.go();
    await d.calm();
    await d.teleport(from);
    if (name === 'the ferry gap') await d.waitMover('ferry', (m) => m.x < 8753);
    await d.teleport(to, G, 50);
    const fell = await d.until((s) => s.lives < FULL, 9000);
    await d.wait(1800);
    const s = await d.state();
    const problem = safeProblem(level, s);
    check(`${name}: one life lost, back on safe ground`, fell && s.lives === FULL - 1 && s.onGround && !problem, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)} ${problem}`);
  }
}

/** Climbs the crooked tower with real keys. */
async function tower(d) {
  const ladder = (x, storey) => d.climbUp(x, at(storey));
  const floors = [
    async () => (await d.travel(1320)) && ladder(1340, 1),
    async () => (await d.travel(190, { jumps: [690] })) && ladder(170, 2),
    async () => (await d.travel(1320)) && ladder(1340, 3),
    async () => (await d.travel(190, { jumps: [965] })) && ladder(170, 4),
    async () => {
      await d.walk(435, { tolerance: 14 });
      // Board and step off as the raft arrives, never as it leaves: a late step would be into the gap.
      await d.waitMover('raft', (m) => m.x > 600);
      await d.waitMover('raft', (m) => m.x < 470);
      await d.walk(525, { tolerance: 20 });
      await d.waitMover('raft', (m) => m.x < 700);
      await d.waitMover('raft', (m) => m.x > 760);
      return (await d.travel(1320)) && ladder(1340, 5);
    },
    async () => {
      await d.travel(240);
      await d.waitMover('lift', (m) => m.y < at(5) - 60);
      await d.waitMover('lift', (m) => m.y > at(5) - 6);
      await d.walk(170, { tolerance: 20 });
      return d.until((s) => s.y === at(6) && s.onGround, 14000);
    },
    async () => (await d.travel(1320)) && ladder(1340, 7),
    async () => (await d.travel(190, { jumps: [970, 650] })) && ladder(170, 8),
    async () => d.travel(1215), // the flag stops the player here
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
      const now = (await d.state()).y;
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
    await d.go('?level=race:scary&score=100');
    await d.hook(() => window.__coinChase.race.skipCountdown());
    await d.poll(async () => (await state()).phase === 'running', 4000);
  };

  // A long fall from the tower, over the rail, costs nothing.
  await start();
  await d.teleport(300, at(3), 700);
  await d.walk(130, { tolerance: 14 });
  await d.press('left');
  await d.wait(600);
  await d.releaseAll();
  await d.wait(300);
  let s = await d.state();
  check('race: the rail stops a walk off the side of the tower', Math.abs(s.y - at(3)) < 3 && s.x > 90, `x ${s.x.toFixed(0)}`);
  const before = { score: s.score, lives: s.lives };
  await d.press('left');
  await d.press('jump');
  const sign = await rescue(d);
  const caught = await d.poll(async () => (await d.state()).climb[sign], 5000);
  await d.releaseAll();
  await d.wait(250);
  await d.shot('24-race-bubble');
  await d.until((t) => t.onGround && !t.climb.rescuing, 6000);
  await d.wait(300);
  s = await d.state();
  check('race: a jump over the rail is a long fall, caught by the bubble at no cost', caught && s.lives === before.lives && s.score === before.score && Math.abs(s.y - at(3)) < 3, `back at ${s.x.toFixed(0)},${s.y}, lives ${s.lives}`);

  await start();
  await d.shot('25-race-bottom');
  const q = await d.hook(() => window.__coinChase.dark());
  const racers = q.lights.filter((l) => l.kind === 'racer').length;
  check('race: lighter than the walk, and the thief carries a lantern', q.on && q.darkness <= 0.62 && racers >= 1, `darkness ${q.darkness}, ${racers} racer lights`);
  const place = (await d.session()).worldIndex;
  const thief = await d.page.evaluate(async (index) => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { scaryRace } = await import('/src/levels/scaryRace.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.race;
    const times = [];
    for (let i = 0; i < 200; i++) {
      const r = new Runner(scaryRace.race.racers[0].path, thiefSpeed(scaryRace.race, index), R.thief);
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
  const { storey, slips } = await tower(d);
  await d.press('right'); // on to the flag
  await d.poll(async () => (await state())?.phase === 'over', 3000);
  const seconds = ((await clock()) - began) / 1000;
  await d.releaseAll();
  await d.wait(600);
  await d.shot('26-race-top');
  const over = await state();
  const lives = (await d.state()).lives;
  check('the thief race can be won with real keys at the thief\'s true speed', over.phase === 'over' && over.banner?.good !== false && lives === FULL, `reached part ${storey}, ${slips} slips, lives ${lives}`);
  console.log(`      bot ${seconds.toFixed(1)} s; thief at world position ${place}: fastest ${thief.fastest.toFixed(1)} s, mean ${thief.mean.toFixed(1)} s`);
  check('the thief needs at least 50% longer than the clean climb', place === 6 && slips === 0 && thief.fastest >= seconds * 1.5, `${((thief.fastest / seconds - 1) * 100).toFixed(0)}% longer at the thief's fastest`);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const story = await d.poll(async () => (await d.menu())?.storyId === 'world:scary:end', 4000);
  await d.wait(3200);
  await d.shot('27-story-end');
  await d.page.keyboard.press('Enter');
  const nextWorld = await d.hook(async () => {
    const { CONFIG } = await import('/src/config.ts');
    const { getLevel } = await import('/src/levels/index.ts');
    const order = CONFIG.worlds.defaultOrder;
    const id = order[order.indexOf('scary') + 1];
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
  await d.hook(() => window.__coinChase.race.setSpeedMultiplier(1));
}

/** The real way in: win the race before, then the story and fly-over, watched and skipped. */
async function arrival(d) {
  await d.go();
  // Win the race of the world before. If that world is not built yet, the Cube race is put in its place.
  const before = await d.hook(async () => {
    const { getLevel } = await import('/src/levels/index.ts');
    return getLevel('race:ladder') ? { query: '?level=race:ladder&score=100', id: 'ladder' } : { query: '?level=race:cube&score=100&position=5', id: 'cube' };
  });
  const enter = async () => {
    await d.go(before.query);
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
    await d.poll(async () => (await d.menu())?.storyId === `world:${before.id}:end`, 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:scary:start', 5000);
  };
  const peek = () => d.hook(() => window.__coinChase.peek());
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:scary' && !(await d.state()).peeking && (await d.menu()) === null, 4000);
  let story = await enter();
  console.log(`      entered from the ${before.id} race`);
  const from = Date.now();
  await d.wait(5400);
  await d.shot('28-story-start');
  const flew = await d.poll(async () => (await peek()) !== null, 16000);
  await d.wait(1500);
  await d.shot('29-flyover');
  const done = await d.poll(async () => (await peek()) === null && (await d.state())?.levelId === 'world:scary', 16000);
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

  await d.go('?level=world:scary&score=100');
  const called = await d.poll(async () => (await d.menu())?.storyId === 'race:scary:start', 8000);
  await d.wait(3000);
  await d.shot('30-story-race');
  check('reaching 100 points plays the story before the race', called);
}

async function phone(d) {
  await d.go();
  await d.page.touchscreen.tap(422, 195); // any touch brings up the buttons
  await d.wait(500);
  await d.shot('31-phone-start');
  const boxes = await d.hook(() => window.__coinChase.layout());
  const size = (await d.info()).view;
  const scale = await d.page.locator('canvas').boundingBox().then((b) => b.width / size.width);
  const buttons = (boxes.buttons ?? []).filter((b) => b.visible);
  const overlap = buttons.flatMap((a, i) => buttons.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1).map((b) => `${a.name}/${b.name}`));
  check('phone: no buttons overlap, each at least 48 CSS px', buttons.length > 0 && overlap.length === 0 && buttons.every((b) => b.r * 2 * scale >= 47.9), `${buttons.map((b) => `${b.name} ${(b.r * 2 * scale).toFixed(0)}`).join(', ')} ${overlap.join(' ')}`);
  // The first third of the level.
  await walkParts(d, parts(d).slice(0, 5), 'phone by touch');
  await d.shot('32-phone-ghosts');
  await forest(d, 'phone', { grove: '33-phone-grove', stash: '34-phone-stash' });
  const tapAt = async (x, y) => {
    const box = await d.page.locator('canvas').boundingBox();
    const k = box.width / size.width;
    await d.page.touchscreen.tap(box.x + x * k, box.y + y * k);
    await d.wait(400);
  };
  const pause = (await d.hook(() => window.__coinChase.layout())).buttons.find((b) => b.name === 'pause');
  await tapAt(pause.x, pause.y);
  const paused = (await d.state()).paused;
  await d.shot('35-phone-pause');
  await tapAt(size.width / 2, size.height / 2 - 6);
  check('phone: the pause menu opens and closes by touch', paused && !(await d.state()).paused);
}

/** How long a frame takes where the most is going on. */
async function frames(d, label) {
  const median = async () => {
    const list = [];
    for (let i = 0; i < 3; i++) list.push(await d.hook(() => window.__coinChase.frameCost(90)));
    return list.sort((a, b) => a.work - b.work)[1];
  };
  await d.go();
  await d.calm();
  await d.teleport(10200);
  await d.wait(1200);
  const on = await median();
  await d.hook(() => window.__coinChase.setDark(false));
  const off = await median();
  await d.hook(() => window.__coinChase.setDark(true));
  await d.go('?level=world:ice');
  await d.teleport(3000);
  await d.wait(1200);
  const ice = await median();
  console.log(`      frame work at ${label} (headless, no graphics card): busiest Scary spot ${on.work.toFixed(1)} ms (p95 ${on.p95.toFixed(1)}), dark off ${off.work.toFixed(1)} ms; Ice world ${ice.work.toFixed(1)} ms`);
  check(`${label}: frames are measured, and the dark adds under 6 ms`, on.work - off.work < 6, `${(on.work - off.work).toFixed(1)} ms`);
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
      }
    };
    const d = await open(browser, 'desktop', DESKTOP);
    const level = await d.info();
    await run('data', () => data(d));
    await run('effects', () => effects(d));
    await run('ghosts', () => ghosts(d));
    await run('route', () => route(d));
    await run('climb', () => climb(d));
    await run('budget', () => budget(d));
    await run('house', () => forest(d, 'desktop', { grove: '36-grove', stash: '37-stash' }));
    await run('secrets', () => secrets(d));
    await run('portals', () => portals(d));
    await run('stuck', () => stuck(d, level));
    await run('race', () => race(d));
    await run('arrival', () => arrival(d));
    await run('frames', () => frames(d, '1280x720'));
    await d.context.close();
    await run('phone', async () => {
      const phonePage = await open(browser, 'phone', PHONE, WORLD, true);
      await phone(phonePage);
      await frames(phonePage, '844x390');
      await phonePage.context.close();
    });
    check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
    const failed = results.filter((r) => !r).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
