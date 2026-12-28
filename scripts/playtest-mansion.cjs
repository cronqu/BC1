/* Browser playtest of World 8, Thousandstep Manor: the entrance hall, five floors, the secrets and the race
   up the wall, through to the victory scene. Real keys (or touches) do the playing; teleports are only used
   to set up the "can anything trap you" checks and short walks back.
   Usage: node scripts/playtest-mansion.cjs [base URL]
   ONLY=journey,stuck,arrival,phone runs some parts. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const G = 420;
const DIP = 478;
const NUMBERS = [42, 7, 1000, 13, 500];
const at = (storey) => 1900 - storey * 170; // race ledges
const covers = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function open(browser, label, options, query = '?level=world:mansion') {
  const touch = !!options.hasTouch;
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  const load = async (q) => {
    await page.goto(`${BASE}/${q}`);
    await page.waitForFunction(() => window.__coinChase);
    await page.waitForTimeout(600);
  };
  await load(query);
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const session = () => hook(() => window.__coinChase.session().state);
  const manor = () => hook(() => window.__coinChase.mansion());
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const peek = () => hook(() => (window.__coinChase.getState() ? window.__coinChase.peek() : null));
  const powers = () => hook(() => window.__coinChase.powerUps());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `manorworld-${name}.png`) });
  const poll = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await d.wait(30);
    }
    return false;
  };
  const arrived = async (levelId) => {
    const there = await poll(async () => {
      const s = await d.state();
      if (s?.peeking) await page.keyboard.press('Enter');
      return !!s && s.levelId === levelId && s.onGround && !s.peeking;
    }, 12000);
    await d.wait(700);
    return there;
  };

  /**
   * Runs towards x with real input: jumps at the listed places, and again whenever something solid has
   * stopped the hero. Returns false if a life was lost or time ran out.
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
      if (s.lives < first.lives || s.levelId !== first.levelId) break;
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
  const climbUp = async (x, y) => {
    await d.walk(x, { tolerance: 10 });
    await d.press('up');
    const up = await d.until((s) => s.onGround && !s.onLadder && Math.abs(s.y - y) < 3, 5000);
    await d.releaseAll();
    await d.wait(150);
    return up;
  };
  const mover = async (id) => (await d.elements()).movers.find((m) => m.id === id);
  const waitMover = (id, test) => poll(async () => test(await mover(id)), 20000);

  /** Jumps on to a swing as it comes near, rides it across and jumps off. */
  const swingRide = async (id, from, near, far, to) => {
    for (let tries = 0; tries < 3; tries++) {
      await d.walk(from, { tolerance: 8 });
      // Catch it on its way in, so that it is still close when the jump comes down.
      await waitMover(id, (m) => m.x > near + 60);
      if (!(await waitMover(id, (m) => m.x < near))) return false;
      const m = await mover(id);
      await d.hop(m.x + 55, m.y);
      const q = await mover(id);
      const s = await d.state();
      if (s.onGround && s.y < G - 4 && s.x > q.x - 14 && s.x < q.x + q.w + 14) break;
    }
    if (!(await waitMover(id, (m) => m.x > far))) return false;
    return d.hop(to.x, to.y);
  };

  const action = async () => {
    await d.press('action');
    await d.wait(90);
    await d.release('action');
  };
  const openPad = async () => {
    await action();
    const open = await poll(async () => !!(await manor()).panel, 3000);
    await d.wait(150);
    return open;
  };
  const click = async (id) => {
    const b = (await manor()).panel?.buttons.find((q) => q.id === id);
    if (!b) throw new Error(`no pad button "${id}"`);
    if (touch) await page.touchscreen.tap(b.x, b.y);
    else await page.mouse.click(b.x, b.y);
    await d.wait(90);
  };
  const type = async (text) => {
    for (const digit of text) {
      if (touch) await click(digit);
      else {
        await page.keyboard.press(digit);
        await d.wait(40);
      }
    }
  };
  const goButton = async () => {
    if (touch) await click('go');
    else await page.keyboard.press('Enter');
    await d.wait(90);
  };
  const closePad = async () => {
    if (touch) await click('cancel');
    else await page.keyboard.press('Escape');
    await poll(async () => !(await manor()).panel, 2000);
  };

  /** Comes near the thief on foot and watches it go. */
  const chase = async (thiefX) => {
    const phases = [];
    let shout = '';
    const look = async () => {
      const m = await manor();
      const phase = m.thief?.phase;
      if (phase && phase !== 'waiting' && phases[phases.length - 1] !== phase) phases.push(phase);
      if (m.shout) shout = m.shout;
      return phase;
    };
    if ((await look()) === 'waiting') await travel(thiefX - 150);
    await poll(async () => (await look()) === 'gone', 12000);
    return { phases: phases.join(' '), shout };
  };

  return { ...d, page, context, hook, load, session, manor, menu, peek, powers, shot, poll, arrived, travel, climbUp, mover, waitMover, swingRide, action, openPad, click, type, goButton, closePad, chase, touch };
}

/** Each floor, played from its first elevator to its thief. Returns what worked, by name. */
const ROUTES = {
  async clockTower(d) {
    const out = {};
    await d.travel(650);
    out['ride the first pendulum'] = await d.swingRide('pendulum1', 705, 736, 862, { x: 1005, y: G });
    await d.travel(2150);
    await d.waitMover('clock-ferry', (m) => m.x < 2202);
    await d.walk(2255, { tolerance: 25 });
    await d.shot('floor-clockTower-ferry');
    await d.waitMover('clock-ferry', (m) => m.x > 2355);
    out['ride the gear ferry over the pit'] = await d.walk(2530, { tolerance: 25 });
    await d.travel(2640);
    out['ride the second pendulum'] = await d.swingRide('pendulum2', 2665, 2696, 2822, { x: 2975, y: G });
    return out;
  },
  async attic(d) {
    const out = {};
    await d.travel(740);
    const up = await d.climbUp(800, 260);
    await d.travel(920); // well short of the boards: the hero coasts a little, and a touched board gives way
    await d.shot('floor-attic-boards');
    out['climb the ladder and cross the cracking boards'] = up && (await d.travel(1530)) && Math.abs((await d.state()).y - 260) < 3;
    await d.travel(2420);
    const again = await d.climbUp(2480, 260);
    out['climb again and cross the second boards'] = again && (await d.travel(2880)) && Math.abs((await d.state()).y - 260) < 3;
    await d.travel(3050); // off the end of the loft, to the floor
    return out;
  },
  async basement(d) {
    const out = {};
    const lamp = async (id) => (await d.hook(() => window.__coinChase.dark())).lanterns.find((l) => l.id === id);
    await d.travel(860);
    out['a sleeping lantern wakes as you pass'] = (await lamp('sleepy'))?.lit === true;
    await d.shot('floor-basement-planks');
    out['run over the wobbly planks'] = (await d.travel(1130)) && Math.abs((await d.state()).y - G) < 3;
    await d.travel(2300);
    await d.waitMover('cellar-raft', (m) => m.x < 2352);
    await d.walk(2395, { tolerance: 22 });
    await d.waitMover('cellar-raft', (m) => m.x > 2455);
    out['ride the raft over the drain'] = (await d.walk(2610, { tolerance: 25 })) && Math.abs((await d.state()).y - G) < 3;
    return out;
  },
  async kitchen(d) {
    const out = {};
    await d.travel(690);
    const slippery = (await d.state()).surface === 'ice';
    await d.shot('floor-kitchen-mopped');
    out['cross the mopped floor and hop the cake'] = slippery && (await d.travel(1060));
    out['run over the biscuits'] = (await d.travel(1420)) && Math.abs((await d.state()).y - G) < 3;
    await d.travel(2200);
    await d.travel(2480);
    await d.travel(2940);
    return out;
  },
  async ballroom(d) {
    const out = {};
    await d.walk(590, { tolerance: 15 });
    await d.hop(685, 340);
    // Step up while the swing is away: close in, it catches the jump, and walking back off it drops to the floor.
    await d.waitMover('chandelier1', (m) => m.x > 880);
    await d.hop(775, 330);
    out['ride the first high swing'] = await d.swingRide('chandelier1', 790, 812, 975, { x: 1190, y: 312 });
    await d.shot('floor-ballroom-swing');
    await d.walk(1270, { tolerance: 14 });
    await d.press('right');
    await d.until((s) => s.y === G && s.onGround, 3000);
    await d.releaseAll();
    out['climb the rope to the gallery'] = await d.climbUp(1395, 240);
    await d.travel(1500);
    await d.travel(2350);
    await d.hop(2432, 340);
    await d.waitMover('chandelier2', (m) => m.x > 2630); // as before
    await d.hop(2525, 330);
    out['ride the second high swing'] = await d.swingRide('chandelier2', 2535, 2552, 2712, { x: 2895, y: 312 });
    return out;
  },
};

/** Answers the servant bells, as the owl bells are answered: jump into each in turn. */
async function bells(d) {
  const secret = async () => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === 'manor-bells');
  if ((await secret()).finished) return true;
  await d.teleport(330);
  await d.walk(450, { tolerance: 10 });
  await d.press('jump');
  await d.poll(async () => (await secret()).playing, 3000);
  await d.release('jump');
  await d.until((s) => s.onGround, 2000);
  await d.shot('secret-bells');
  await d.poll(async () => (await secret()).game.stage === 'answer', 9000);
  for (let guard = 0; guard < 8; guard++) {
    const q = await secret();
    if (q.game.stage !== 'answer') break;
    await d.walk(q.game.chimes[q.game.order[q.game.step]].x, { tolerance: 14 });
    const was = `${q.game.step}/${q.game.misses}`;
    await d.press('jump');
    await d.poll(async () => {
      const n = await secret();
      return `${n.game.step}/${n.game.misses}` !== was || n.game.stage !== 'answer';
    }, 1500);
    await d.release('jump');
    await d.until((s) => s.onGround, 2500);
    await d.wait(150);
  }
  await d.wait(1200);
  return (await secret()).finished;
}

/** Climbs the manor wall with real keys. Each part ends one storey higher. */
async function wall(d) {
  const ladder = (x, storey) => d.climbUp(x, at(storey));
  const parts = [
    async () => (await d.travel(1315)) && ladder(1340, 1),
    async () => (await d.travel(190, { jumps: [700] })) && ladder(170, 2),
    async () => (await d.travel(1315)) && ladder(1340, 3),
    async () => (await d.travel(190, { jumps: [965] })) && ladder(170, 4),
    async () => {
      await d.walk(435, { tolerance: 14 });
      await d.waitMover('cradle', (m) => m.x < 465);
      await d.walk(525, { tolerance: 22 });
      await d.waitMover('cradle', (m) => m.x > 765);
      return (await d.travel(1315)) && ladder(1340, 5);
    },
    async () => {
      await d.travel(240);
      await d.waitMover('lift', (m) => m.y > at(5) - 6);
      await d.walk(170, { tolerance: 20 });
      return d.until((s) => s.y === at(6) && s.onGround, 14000);
    },
    async () => (await d.travel(1315)) && ladder(1340, 7),
    async () => (await d.travel(190, { jumps: [960, 640] })) && ladder(170, 8),
    async () => (await d.travel(1315)) && ladder(1340, 9), // straight over the window box
    async () => d.travel(240), // the finish stops the player here
  ];
  let slips = 0;
  const split = [];
  let last = Date.now();
  for (let part = 0; part < parts.length; part++) {
    if (part) {
      split.push(((Date.now() - last) / 1000).toFixed(1));
      last = Date.now();
      if (part === parts.length - 1) console.log(`      seconds per part: ${split.join(' ')}`);
    }
    for (let tries = 0; tries < 3; tries++) {
      const phase = (await d.hook(() => window.__coinChase.race.state()))?.phase;
      if (phase !== 'running') return { part, slips };
      if (await parts[part]()) break;
      slips++;
      const now = (await d.state()).y;
      console.log(`      part ${part} again: at y ${now.toFixed(0)}`);
      part = Math.max(0, Math.round((1900 - now) / 170));
    }
  }
  return { part: parts.length, slips };
}

/** The whole world with keys: hall, five floors by number, secrets, gate, reloads, race and the ending. */
async function journey(browser, size = DESKTOP) {
  const d = await open(browser, 'journey', size);
  await d.hook(() => window.__coinChase.useSlot(1));
  await d.arrived('world:mansion');

  const data = await d.hook(async () => {
    const { validateLevel } = await import('/src/levels/validate.ts');
    const { getLevel } = await import('/src/levels/index.ts');
    const { CONFIG } = await import('/src/config.ts');
    const ids = ['world:mansion', ...['clockTower', 'attic', 'basement', 'kitchen', 'ballroom'].map((s) => `floor:${s}`), 'race:mansion'];
    const levels = ids.map((id) => ({ id, level: getLevel(id) }));
    return {
      problems: levels.flatMap(({ id, level }) => validateLevel(level).map((p) => `${id}: ${p}`)),
      coins: levels.map(({ level }) => level.coins.length),
      secretCoins: levels.flatMap(({ level }) => level.secrets ?? []).reduce((n, s) => n + (s.coins ?? s.path.length), 0),
      elevators: Object.fromEntries(levels.map(({ id, level }) => [id, level.mansion?.elevators ?? []])),
      thieves: Object.fromEntries(levels.map(({ id, level }) => [id, level.mansion?.thief?.x])),
      stashes: Object.fromEntries(levels.map(({ id, level }) => [id, level.mansion?.setPiece?.stash.x])),
      need: CONFIG.scoring?.coinsPerWorld ?? 100,
    };
  });
  check('all seven levels pass validate', data.problems.length === 0, data.problems.join('; '));
  const walking = data.coins.slice(0, 6).reduce((a, b) => a + b, 0);
  console.log(`      coins: hall and floors ${data.coins.slice(0, 6).join(' + ')} = ${walking}, race ${data.coins[6]}, secrets ${data.secretCoins}`);
  check('100 coins are there without the stash', walking + data.secretCoins >= 100, `${walking} lying about, ${data.secretCoins} from secrets`);

  // ----- The entrance hall -----
  let m = await d.manor();
  check('the hall: one elevator, no thief, no floor number', m.floor === null && m.thief === null && m.floorPill === '' && m.elevators.length === 1);
  await d.shot('lobby');
  check('the little bird is indoors', (await d.hook(() => window.__coinChase.cuckoo())) === false);
  await d.travel(830);
  await d.wait(700);
  check('walking up to the clock, the bird pops out', await d.hook(() => window.__coinChase.cuckoo()));
  await d.shot('lobby-cuckoo');
  m = await d.manor();
  check('the arrow keeps off the sign it used to cover', !!m.arrow && !m.arrow.onScreen && m.boards.some((b) => b.x < 160 && b.x + b.w > 0) && !m.boards.some((b) => covers(m.arrow.box, b)), `arrow y ${m.arrow?.y.toFixed(0)}`);
  await d.travel(1300);
  await d.wait(300);
  check('and goes back in again', (await d.hook(() => window.__coinChase.cuckoo())) === false);
  check('hall coins are collected on foot', (await d.session()).progress.collectedCoinIds.filter((c) => c.startsWith('manor:lobby:')).length >= 9);
  await d.travel(300);
  await d.walk(300, { tolerance: 20 });

  // The pad stops the clock that measures play time.
  check('the action button at the elevator opens the pad', await d.openPad());
  await d.shot('pad-hall');
  const before = (await d.session()).stats.playTimeMs;
  await d.wait(1800);
  const after = (await d.session()).stats.playTimeMs;
  check('the pad stops the play-time clock', after === before, `${before} then ${after}`);
  await d.closePad();
  await d.wait(900);
  check('and it runs again once the pad is shut', (await d.session()).stats.playTimeMs > after + 500);

  // ----- Five numbers, five floors -----
  const order = (await d.manor()).state.styleOrder;
  console.log(`      floors come in the order ${order.join(', ')}`);
  let from = 'world:mansion';
  for (let i = 0; i < NUMBERS.length; i++) {
    const [number, style] = [NUMBERS[i], order[i]];
    const id = `floor:${style}`;
    const door = data.elevators[from][i === 0 ? 0 : 1];
    await d.walk(door.x, { tolerance: 20 });
    await d.openPad();
    await d.type(String(number));
    await d.goButton();
    const there = await d.arrived(id);
    m = await d.manor();
    check(`floor ${number} is the ${style}`, there && m.floor === style && m.floorPill === `Floor ${number}` && m.state.visits.length === i + 1, `${m.floor}, ${m.floorPill}`);
    check(`floor ${number}: the thief waits; the house is ${i === 2 ? 'here' : 'not here'}`, m.thief?.phase === 'waiting' && m.setPiece === (i === 2));
    await d.shot(`floor-${style}`);
    const lives = (await d.state()).lives;
    const worked = await ROUTES[style](d);
    for (const [what, ok] of Object.entries(worked)) check(`${style}: ${what}`, ok);
    const result = await d.chase(data.thieves[id]);
    m = await d.manor();
    check(`${style}: the thief shouts, runs to the elevator and leaves`, result.phases.includes('gone') && result.shout.length > 0 && m.state.visits[i].chased, `${result.phases}, "${result.shout}"`);
    check(`${style}: played through with no life lost`, (await d.state()).lives === lives, `lives ${(await d.state()).lives}`);
    await d.shot(`floor-${style}-gone`);
    if (i === 2) {
      const score = (await d.session()).score;
      await d.teleport(data.stashes[id] - 180);
      await d.walk(data.stashes[id], { tolerance: 16 });
      await d.wait(500);
      await d.shot('house');
      await d.action();
      const taken = await d.poll(async () => (await d.session()).progress.stashTaken, 3000);
      await d.wait(600);
      check('the third floor has the house; its stash is worth 50', taken && (await d.session()).score === score + 50, `${score} to ${(await d.session()).score}`);
      await d.teleport(data.elevators[id][1].x - 90);
    }
    await d.travel(data.elevators[id][1].x - 5);
    await d.walk(data.elevators[id][1].x, { tolerance: 20 });
    from = id;
  }

  // ----- Secrets: two floors, two power-ups -----
  const known = async (style) => {
    const s = await d.session();
    const { floor } = s.mansion.visits.find((v) => v.style === style);
    if (s.mansion.currentStyle !== style) {
      await d.walk((await d.manor()).elevators[0].x, { tolerance: 20 });
      await d.openPad();
      await d.click(`known-${floor}`);
    }
    return d.arrived(`floor:${style}`);
  };
  /** Stands at this floor's first elevator. */
  const home = async () => {
    const [door] = (await d.manor()).elevators;
    await d.teleport(door.x);
  };
  await home();
  await known('kitchen');
  const trail = async () => (await d.hook(() => window.__coinChase.secrets())).find((q) => q.id === 'manor-crumbs');
  if (!(await trail()).finished) {
    await d.teleport(2150);
    await d.travel(2480);
    await d.wait(1200);
  }
  let q = await trail();
  check('the kitchen sugar trail is found and pays out', q.finished && q.paid === 4, `paid ${q.paid}`);
  await d.shot('secret-trail');
  await home();
  await known('ballroom');
  check('the ballroom servant bells are rung back and pay out', await bells(d));
  let p = await d.powers();
  check('the two secrets give cloud boots and quick gloves', p.active.includes('cloudBoots') && p.active.includes('quickClimb') && p.badges.length === 2, p.active.join());
  await home();
  await known('attic');
  p = await d.powers();
  check('both power-ups carry to another floor', p.active.includes('cloudBoots') && p.active.includes('quickClimb'), p.active.join());

  // ----- The sleeping portal -----
  await d.teleport(130);
  const portal = await d.hook(() => window.__coinChase.portal());
  check('the hidden time portal is asleep', portal.present && portal.asleep);
  await d.shot('portal');

  // ----- Coins stay taken -----
  let s = await d.session();
  const taken = s.progress.collectedCoinIds.filter((c) => c.startsWith('manor:attic:')).length;
  const left = (await d.elements()).coins.length;
  check('coins taken on a floor stay taken when you come back', taken > 5 && left === data.coins[2] - taken, `${taken} taken, ${left} left`);
  m = await d.manor();
  check('a chased floor has no thief left', m.thief === null);

  // ----- A reload on a floor -----
  s = await d.session();
  await d.load('');
  const resumed = await d.hook(() => window.__coinChase.resumeSlot(1));
  await d.arrived('floor:attic');
  const now = await d.session();
  const back = await d.state();
  check('after a reload: the same floor, safe ground, the same coins, lives and power-ups', resumed && back.levelId === 'floor:attic' && back.onGround && now.score === s.score && now.lives === s.lives && now.progress.collectedCoinIds.length === s.progress.collectedCoinIds.length && (await d.powers()).active.length === 2, `${back.levelId} at ${back.x.toFixed(0)}, score ${now.score}`);

  // ----- The gate -----
  console.log(`      score after the walk: ${now.score} with the stash, ${now.score - 50} without`);
  await d.teleport((await d.manor()).elevators[0].x);
  await d.hook(() => window.__coinChase.setScore(99));
  await d.openPad();
  m = await d.manor();
  check('five floors and 99 coins: the race stays shut, and the pad says why', !m.panel.buttons.some((b) => b.id === 'race') && m.panel.words.some((w) => w.includes('1 more coin')), m.panel.words.join(' | '));
  await d.shot('gate-closed');
  await d.closePad();
  await d.hook(() => window.__coinChase.setScore(100));
  await d.openPad();
  m = await d.manor();
  check('at 100 coins the race is offered', m.panel.buttons.some((b) => b.id === 'race'));
  await d.shot('gate-open');
  await d.click('race');
  const told = await d.poll(async () => (await d.menu())?.storyId === 'race:mansion:start', 5000);
  check('the race starts with its story', told);
  await d.wait(6000);
  await d.shot('story-race');
  // Let the story run out: skipping it would skip the fly-over too, as in every world.
  const flew = await d.poll(async () => (await d.peek()) !== null, 12000);
  await d.wait(900);
  await d.shot('flyover-race');
  check('and a fly-over', flew);
  const race = () => d.hook(() => window.__coinChase.race.state());
  const counting = async () => d.poll(async () => {
    if ((await d.peek()) !== null) await d.page.keyboard.press('Enter');
    return (await d.state())?.levelId === 'race:mansion' && (await race())?.phase === 'countdown';
  }, 16000);
  check('then the countdown', await counting());
  p = await d.powers();
  check('both power-ups come along into the race', p.active.includes('cloudBoots') && p.active.includes('quickClimb'), p.active.join());

  // ----- A reload during the race -----
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.wait(1200);
  await d.load('');
  await d.hook(() => window.__coinChase.resumeSlot(1));
  await d.wait(900);
  if ((await d.menu())?.storyId) await d.page.keyboard.press('Enter');
  check('after a reload during the race, the race starts again', (await counting()) && (await d.session()).progress.raceActive);

  // ----- Losing -----
  const start = await d.session();
  await d.hook(() => {
    window.__coinChase.race.setSpeedMultiplier(8);
    window.__coinChase.race.skipCountdown();
  });
  const lost = await d.poll(async () => (await d.session()).lives === start.lives - 1, 30000);
  await d.wait(600);
  await d.shot('race-lost');
  const again = await d.poll(async () => (await race())?.phase === 'countdown', 12000);
  check('standing still loses the race: a life and 10 coins, then again', lost && again && (await d.session()).score === start.score - 10, `lives ${(await d.session()).lives}, score ${(await d.session()).score}`);

  // ----- Winning, at the thief's true speed -----
  const thief = await d.hook(async () => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { mansionRace } = await import('/src/levels/mansionRace.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.race;
    const place = window.__coinChase.session().state.worldIndex;
    const times = [];
    for (let i = 0; i < 200; i++) {
      const r = new Runner(mansionRace.race.racers[0].path, thiefSpeed(mansionRace.race, place), R.thief);
      let ms = 0;
      while (!r.finished && ms < 400000) {
        r.update(1000 / 60);
        ms += 1000 / 60;
      }
      times.push(ms / 1000);
    }
    return { place, fastest: Math.min(...times), mean: times.reduce((a, b) => a + b) / times.length };
  });
  await d.hook(() => {
    window.__coinChase.race.setSpeedMultiplier(1);
    window.__coinChase.race.skipCountdown();
  });
  await d.poll(async () => (await race())?.phase === 'running', 6000);
  await d.shot('race-bottom');
  const clock = () => d.hook(() => window.__coinChase.desert().clockMs);
  const began = await clock();
  const { part, slips } = await wall(d);
  await d.press('left');
  await d.poll(async () => (await race())?.phase === 'over', 4000);
  const seconds = ((await clock()) - began) / 1000;
  await d.releaseAll();
  await d.wait(600);
  await d.shot('race-top');
  const over = await race();
  check('the race is won with real keys at the thief\'s true speed', over.phase === 'over' && over.banner?.good !== false, `reached part ${part}, ${slips} slips`);
  console.log(`      bot ${seconds.toFixed(1)} s; thief at world position ${thief.place}: fastest ${thief.fastest.toFixed(1)} s, mean ${thief.mean.toFixed(1)} s`);
  check('the thief at its fastest needs at least 50% longer than the clean climb', thief.place === 7 && thief.fastest >= seconds * 1.5, `${((thief.fastest / seconds - 1) * 100).toFixed(0)}% longer`);

  // ----- The ending -----
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const ending = await d.poll(async () => (await d.menu())?.storyId === 'world:mansion:end', 5000);
  await d.wait(3200);
  await d.shot('story-end');
  check('winning plays the ending story', ending);
  await d.page.keyboard.press('Enter');
  const victory = await d.poll(async () => (await d.menu())?.scene === 'VictoryScene', 6000);
  check('and then the victory scene', victory);
  const stats = (await d.session()).stats;
  let words = [];
  await d.poll(async () => {
    const menu = await d.menu();
    if (menu?.step === 'stats') {
      // Leave this one standing until its numbers are up: a key would move on.
      words = menu.words;
      return menu.elapsed > 2500;
    }
    await d.wait(400);
    await d.page.keyboard.press('Enter');
    return false;
  }, 90000);
  await d.shot('victory-stats');
  const minutes = Math.floor(stats.playTimeMs / 60000);
  check('the victory stats match the game', words.includes(`${stats.coinsCollected}`) && words.includes(`${stats.livesLost}`) && words.includes('Time played') && stats.livesLost === 1, `${words.join(' | ')}; ${minutes} min, ${stats.coinsCollected} coins, ${stats.livesLost} lost`);
  await d.context.close();
}

/** Nothing traps the player: every floor's far ends, every dip both ways and the one pit. */
async function stuck(browser) {
  const d = await open(browser, 'stuck', DESKTOP);
  const go = async (style) => {
    await d.releaseAll();
    await d.hook((s) => window.__coinChase.gotoFloor(s, 8, 0, 'real'), style);
    await d.arrived(`floor:${style}`);
    await d.hook((full) => window.__coinChase.setLives(full), FULL);
  };
  for (const [style, width, inward] of [['clockTower', 3500, 3300], ['attic', 3500, 3200], ['basement', 3300, 3050], ['kitchen', 3500, 3250], ['ballroom', 3400, 3150]]) {
    await go(style);
    // Behind the thief, past the second elevator.
    await d.hook((x) => window.__coinChase.teleport(x, 420), width - 30);
    await d.wait(400);
    check(`${style}: you can walk back from the far wall`, await d.travel(inward, { ms: 6000 }));
    await d.hook(() => window.__coinChase.teleport(30, 420));
    await d.wait(400);
    check(`${style}: and from behind the first elevator`, await d.travel(280, { ms: 6000 }));
  }
  for (const [style, name, x, left, right] of [
    ['clockTower', 'first gear dip', 860, 700, 1010],
    ['clockTower', 'second gear dip', 2820, 2660, 2970],
    ['basement', 'drain dip', 990, 850, 1130],
    ['basement', 'raft dip', 2420, 2300, 2620],
    ['kitchen', 'biscuit dip', 1255, 1100, 1410],
  ]) {
    for (const [dir, to] of [['forward', right], ['back', left]]) {
      await go(style);
      await d.teleport(x, DIP);
      // The raft pauses over the dip's left side: stand clear of it.
      const out = await d.travel(to, { ms: 12000 });
      const s = await d.state();
      check(`${style}: out of the ${name}, ${dir}`, out && s.lives === FULL && Math.abs(s.y - G) < 3, `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    }
  }
  await go('clockTower');
  await d.teleport(2120);
  await d.waitMover('clock-ferry', (m) => m.x > 2320);
  await d.hook(() => window.__coinChase.teleport(2250, 420));
  const fell = await d.until((s) => s.lives < FULL, 9000);
  await d.wait(1800);
  const s = await d.state();
  check('clockTower: the gear pit costs one life and puts you back on safe ground', fell && s.lives === FULL - 1 && s.onGround && (s.x < 2200 || s.x >= 2480), `x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);

  // The arrow and the sign boards, with each board near either edge of the screen, where the arrow waits.
  for (const style of [null, 'clockTower', 'attic', 'basement', 'kitchen', 'ballroom']) {
    await d.releaseAll();
    await d.hook((s) => window.__coinChase.gotoFloor(s, 8, 0, 'real'), style);
    const id = style ? `floor:${style}` : 'world:mansion';
    await d.arrived(id);
    const { signs, width } = await d.hook(async (levelId) => {
      const level = (await import('/src/levels/index.ts')).getLevel(levelId);
      return { signs: level.decor.filter((q) => q.text).map((q) => q.x), width: level.width };
    }, id);
    let near = 0;
    const hit = [];
    for (const sign of signs) {
      for (const offset of [-520, -470, -420, -370, -320, 320, 370, 420, 470, 520]) {
        const x = sign + offset;
        if (x < 40 || x > width - 40) continue;
        await d.teleport(x);
        const m = await d.manor();
        if (!m.arrow || m.arrow.onScreen) continue;
        near += m.boards.some((b) => b.x < 140 && b.x + b.w > 0) || m.boards.some((b) => b.x < 960 && b.x + b.w > 820) ? 1 : 0;
        if (m.boards.some((b) => covers(m.arrow.box, b))) hit.push(x);
      }
    }
    check(`${style ?? 'hall'}: the arrow never covers a sign`, near > 0 && hit.length === 0, `${near} views with a sign at an edge${hit.length ? `, covered at x ${hit.join(', ')}` : ''}`);
  }

  // The window box on the race: walking across, whatever it is doing, never drops a storey.
  await d.releaseAll();
  await d.load('?level=race:mansion');
  await d.hook(() => {
    window.__coinChase.race.setSpeedMultiplier(0.02);
    window.__coinChase.race.skipCountdown();
  });
  await d.wait(400);
  for (const delay of [0, 500, 1000, 1500, 2000, 2500]) {
    for (const [dir, from, to] of [['right', 420, 960], ['left', 960, 420]]) {
      await d.hook(([x, y]) => window.__coinChase.teleport(x, y), [from, at(8)]);
      await d.wait(400 + delay);
      let lowest = at(8);
      await d.press(dir);
      const across = await d.poll(async () => {
        const s = await d.state();
        lowest = Math.max(lowest, s.y);
        return dir === 'right' ? s.x >= to : s.x <= to;
      }, 8000);
      await d.releaseAll();
      await d.wait(200);
      const end = await d.state();
      check(`window box: walking ${dir} after ${delay} ms stays on storey 8`, across && lowest < at(8) + 30 && Math.abs(end.y - at(8)) < 3, `lowest ${(lowest - at(8)).toFixed(0)} px under the ledges`);
    }
  }
  await d.context.close();
}

/** The real way in: win the race before, then the story and the fly-over. */
async function arrival(browser) {
  const d = await open(browser, 'arrival', DESKTOP, '?level=race:scary&score=100&position=6');
  const enter = async () => {
    await d.load('?level=race:scary&score=100&position=6');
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
    await d.poll(async () => (await d.menu())?.storyId === 'world:scary:end', 4000);
    await d.wait(300);
    await d.page.keyboard.press('Enter');
    return d.poll(async () => (await d.menu())?.storyId === 'world:mansion:start', 5000);
  };
  const inLevel = () => d.poll(async () => (await d.state())?.levelId === 'world:mansion' && !(await d.state()).peeking && (await d.menu()) === null, 5000);
  let story = await enter();
  const from = Date.now();
  await d.wait(4200);
  await d.shot('story-start');
  const flew = await d.poll(async () => (await d.peek()) !== null, 16000);
  await d.wait(1500);
  await d.shot('flyover');
  const done = await d.poll(async () => (await d.peek()) === null && (await d.state())?.levelId === 'world:mansion', 16000);
  const seconds = (Date.now() - from) / 1000;
  check('the story and fly-over lead into the hall in under 20 seconds together', story && flew && done && seconds < 20.5, `${seconds.toFixed(1)} s`);
  story = await enter();
  await d.wait(600);
  await d.page.keyboard.press('Enter');
  await d.wait(600);
  if ((await d.peek()) !== null) await d.page.keyboard.press('Enter');
  check('both can be skipped', story && (await inLevel()));
  await d.context.close();
}

/** A phone: hall, pad, two floors and the start of the race, all by touch. */
async function phone(browser) {
  const d = await open(browser, 'phone', PHONE);
  await d.arrived('world:mansion');
  await d.shot('phone-lobby');
  await d.walk(300, { tolerance: 25 });
  check('phone: the hand button opens the pad', await d.openPad());
  await d.shot('phone-pad');
  const { panel } = await d.manor();
  check('phone: every pad button is at least 48 px and on screen', panel.buttons.every((b) => b.w >= 48 && b.h >= 48 && b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= 844 && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= 390));
  const order = (await d.manor()).state.styleOrder;
  await d.type('21');
  await d.goButton();
  const one = await d.arrived(`floor:${order[0]}`);
  await d.shot('phone-floor-one');
  const x0 = (await d.state()).x;
  await d.walk(x0 + 320, { tolerance: 30 });
  check('phone: floor one is reached and walked by touch', one && (await d.state()).x > x0 + 250);
  const [door] = (await d.manor()).elevators;
  await d.walk(door.x, { tolerance: 25 });
  await d.openPad();
  await d.type('22');
  await d.goButton();
  const two = await d.arrived(`floor:${order[1]}`);
  const x1 = (await d.state()).x;
  await d.walk(x1 + 320, { tolerance: 30 });
  await d.shot('phone-floor-two');
  check('phone: a second floor too', two && (await d.state()).x > x1 + 250);
  await d.hook(() => window.__coinChase.markFloorsChased(5));
  await d.hook(() => window.__coinChase.setScore(100));
  const [again] = (await d.manor()).elevators;
  await d.teleport(again.x);
  await d.openPad();
  await d.click('race');
  await d.poll(async () => (await d.menu())?.storyId === 'race:mansion:start', 5000);
  await d.wait(900);
  await d.page.keyboard.press('Enter');
  const started = await d.poll(async () => {
    if ((await d.peek()) !== null) await d.page.keyboard.press('Enter');
    return (await d.state())?.levelId === 'race:mansion' && (await d.hook(() => window.__coinChase.race.state()))?.phase === 'countdown';
  }, 16000);
  await d.wait(300);
  await d.shot('phone-race-start');
  check('phone: the race starts', started);
  await d.context.close();
}

module.exports = { journey, phone, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const parts = { journey, stuck, arrival, phone };
    const only = (process.env.ONLY || Object.keys(parts).join()).split(',');
    try {
      for (const name of only) {
        console.log(`--- ${name}`);
        try {
          await parts[name](browser);
        } catch (e) {
          check(`${name} ran to the end`, false, e.message.split('\n')[0]);
        }
        for (const context of browser.contexts()) await context.close();
      }
    } finally {
      await browser.close();
    }
    check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
}
