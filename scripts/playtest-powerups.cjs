/* Browser playtest of the power-ups that secrets give. Usage: node scripts/playtest-powerups.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { player } = require('./playtest-secrets.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const ONLY = process.argv[3]; // optionally one world, for a quick run
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const f = (n) => Math.round(n * 100) / 100;

async function open(browser, label, options) {
  const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?level=world:ice`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(600);
  return { context, page };
}

async function tools(page, context, touch) {
  const d = await player(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const powers = () => hook(() => window.__coinChase.powerUps());
  const layout = () => hook(() => window.__coinChase.layout());
  const messages = () => hook(() => window.__coinChase.messages());
  const desert = () => hook(() => window.__coinChase.desert());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `powerups-${name}.png`) });
  const levelId = (id) => page.waitForFunction((v) => window.__coinChase.getState()?.levelId === v, id);

  /** Starts a level of the game in hand. */
  const enter = async (id) => {
    await d.releaseAll();
    await hook((v) => window.__coinChase.startLevel(v), id);
    await levelId(id);
    await d.wait(900);
  };
  /** A new game whose current world is this one. */
  const fresh = async (world, index) => {
    await d.releaseAll();
    await hook((v) => window.__coinChase.newGame(v), `world:${world}`);
    await hook((i) => window.__coinChase.setWorldIndex(i), index);
    await enter(`world:${world}`);
  };

  /** Plays one secret for real, from beside its trigger. */
  const win = async (id) => {
    const s = await d.secret(id);
    const beside = { catch: -45, chime: -55, trail: -35 }[s.kind];
    await d.teleport(s.x + beside, s.y, 500);
    await d.walk(s.x, { tolerance: 30 }); // a fine stop on ice takes too long
    if (!(await d.poll(id, (q) => q.playing || q.finished, 2000))) return false;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (s.kind === 'chime') await d.playChime(id);
      else if (s.kind === 'trail') await d.gather(id);
      else await d.chase(id); // straight after the coins: they are falling already
      await d.releaseAll();
      if ((await d.secret(id)).finished) return true;
      // A coin was missed. Another try, as a child would: go away, come back and step on again.
      await d.poll(id, (q) => !q.playing, 14000);
      await d.teleport(s.x - 420, 420, 500);
      await d.teleport(s.x + beside, s.y, 500);
      await d.walk(s.x, { tolerance: 30 }); // a fine stop on ice takes too long
    }
    return false;
  };

  /** Checks what is shown right after a win: the words, the badges and the list. */
  const gained = async (label, expected, words) => {
    await d.wait(350);
    const now = await powers();
    const said = (await messages()).power;
    check(
      `${label}: winning gives ${expected[expected.length - 1]}, with its banner and badge`,
      now.active.join() === expected.join() && now.badges.map((b) => b.id).join() === expected.join() && said.startsWith(words),
      `active ${now.active.join()}, "${said}"`,
    );
  };

  return { ...d, hook, powers, layout, messages, desert, shot, levelId, enter, fresh, win, gained };
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Badges against everything else the HUD shows now. */
async function clear(d, label) {
  const { badges } = await d.powers();
  const layout = await d.layout();
  const round = (b) => ({ x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 });
  const others = [
    ...layout.boxes,
    ...(layout.race.bar ? [{ name: 'race bar', ...layout.race.bar }] : []),
    // The badges are measured from the picture's corner; the controls are placed on the canvas.
    ...layout.buttons.filter((b) => b.visible).map((b) => ({ name: b.name, ...round(b), x: b.x - b.r - layout.picture.x })),
    ...(layout.pad ? [{ name: 'pad', ...round(layout.pad), x: layout.pad.x - layout.pad.r - layout.picture.x }] : []),
  ];
  const view = (await d.info()).view;
  const hit = badges.flatMap((badge) => others.filter((o) => overlap(badge, o)).map((o) => `${badge.id} on ${o.name}`));
  const inside = badges.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= view.picture.width && b.y + b.h <= view.height);
  check(`${label}: the badges are on screen and cover nothing`, badges.length > 0 && inside && hit.length === 0, hit.join() || `${badges.length} badges, ${others.length} others`);
}

// ----- Measurements -----

/** Runs right on ice and lets go: how far the hero slides. */
async function slide(d) {
  await d.teleport(950, 420, 600);
  await d.press('right');
  await d.until((q) => q.vx >= 225, 2000);
  await d.release('right');
  const from = (await d.state()).x;
  await d.until((q) => Math.abs(q.vx) < 1, 3000);
  return (await d.state()).x - from;
}

/** How fast the sand takes the hero, in pixels per second of game time. */
async function sinking(d, page) {
  await d.teleport(1160, 420, 100);
  await page.waitForFunction(() => window.__coinChase.desert().quicksand.depth > 1);
  const a = await d.desert();
  await page.waitForFunction((t) => window.__coinChase.desert().clockMs > t + 1400, a.clockMs);
  const b = await d.desert();
  return ((b.quicksand.depth - a.quicksand.depth) * 1000) / (b.clockMs - a.clockMs);
}

/** Stands in the open in the first storm while it blows: the push, and how far it carries the hero. */
async function blown(d, page) {
  // Set down during the warning, so the whole of the blow is seen. Open sand, with room to be pushed.
  await page.waitForFunction(() => window.__coinChase.desert().storms[0].phase === 'warn', null, { timeout: 15000 });
  await d.teleport(3640, 420, 300);
  const from = (await d.state()).x;
  await page.waitForFunction(() => window.__coinChase.desert().storms[0].phase === 'on', null, { timeout: 5000 });
  await d.wait(900);
  const push = (await d.desert()).push;
  const moved = (await d.state()).x - from;
  return { push, moved, sheltered: (await d.desert()).sheltered };
}

/** Holds jump on open ground: the height reached, in pixels. */
async function jumpHeight(d, page, x = 300) {
  await d.teleport(x, 420, 600);
  await page.evaluate(() => {
    window.__top = Infinity;
    const look = () => {
      window.__top = Math.min(window.__top, window.__coinChase.getState().y);
      if (window.__top !== -1) window.__raf = requestAnimationFrame(look);
    };
    look();
  });
  await d.press('jump');
  await d.wait(250);
  await d.until((q) => q.onGround, 3000);
  await d.release('jump');
  return page.evaluate(() => {
    cancelAnimationFrame(window.__raf);
    return 420 - window.__top;
  });
}

/** Glides down the first drop: the hero's fall speed and the view's scroll speed. */
async function glide(d, page, picture) {
  const drop = (await d.info()).drops[0];
  await d.releaseAll();
  await d.teleport(drop.x + drop.w / 2, drop.y + 40, 0);
  await d.press('jump');
  await d.wait(700);
  const vy = (await d.state()).vy;
  const falling = await page.evaluate(() => window.__coinChase.falling());
  if (picture) await d.shot(picture);
  await d.release('jump');
  await d.until((q) => q.onGround, 8000);
  return { vy, scroll: falling.speed, glider: falling.glider };
}

/** Stands on a crumbling plank: game milliseconds from the first crack to the break. */
async function holds(d, page) {
  await d.teleport(3300, 1600, 500);
  await page.evaluate(() => {
    window.__crumble = { from: null, to: null };
    const look = () => {
      const plank = window.__coinChase.elements().crumbling.find((p) => p.id === 'plank1');
      const now = window.__coinChase.desert().clockMs;
      if (plank.state === 'cracking' && window.__crumble.from === null) window.__crumble.from = now;
      if (plank.state === 'broken') window.__crumble.to = now;
      else requestAnimationFrame(look);
    };
    look();
  });
  await d.teleport(3530, 1600, 0);
  await page.waitForFunction(() => window.__crumble.to !== null, null, { timeout: 15000 });
  const ms = await page.evaluate(() => window.__crumble.to - window.__crumble.from);
  await d.teleport(3300, 1600, 200);
  return ms;
}

/** Stands 80 px short of a coin and does not move: which coins of the pair are still there. */
async function beside(d, x, y, ids) {
  await d.teleport(x, y, 900);
  const { coins } = await d.powers();
  return ids.filter((id) => coins.some((c) => c.id === id));
}

/** Falls out of the level and comes back: what it cost. */
async function fall(d) {
  const before = await d.state();
  const from = before.x;
  await d.teleport(from, 700 + (await d.info()).height - 540, 100);
  await d.wait(900);
  const after = await d.state();
  return { lives: before.lives - after.lives, score: before.score - after.score };
}

// ----- The worlds -----

const WORLDS = {
  async ice(d, page) {
    const slid = await slide(d);
    check('ice: without boots the hero slides a long way', slid > 55, `${f(slid)} px`);
    check('ice: the snowfall can be won for real', await d.win('ice-snowfall'));
    await d.gained('ice', ['grip'], 'Grip boots!');
    await d.shot('ice-banner');
    await d.wait(1500);
    await d.fresh('ice', 0);
    // A new game: the baseline is gone, and winning again gives it again.
    check('ice: a new game starts with none', (await d.powers()).active.length === 0);
    await d.win('ice-snowfall');
    const grip = await slide(d);
    check('ice: with grip boots the hero stops short', grip < 30 && grip < slid / 2, `${f(grip)} px against ${f(slid)} px`);

    check('ice: the chimes can be won for real', await d.win('ice-chimes'));
    await d.gained('ice', ['grip', 'shield'], 'Bubble shield!');
    await d.wait(3600);
    await d.teleport(700, 420, 500);
    await d.shot('ice-bubble');
    let now = await d.powers();
    check('ice: the bubble is around the hero', now.bubble.bubble && Math.abs(now.bubble.x - (await d.state()).x) < 8);
    await d.hook(() => window.__coinChase.setScore(30));
    const first = await fall(d);
    now = await d.powers();
    const said = (await d.messages()).toast;
    check(
      'ice: a fall with the bubble costs no life and no points, and the bubble pops',
      first.lives === 0 && first.score === 0 && !now.bubble.bubble && now.active.join() === 'grip' && now.spent.join() === 'shield' && said.startsWith('Pop!'),
      `lives -${first.lives}, score -${first.score}, "${said}"`,
    );
    await d.wait(2300);
    const second = await fall(d);
    check('ice: the next fall costs a life as usual', second.lives === 1 && second.score === 10, `lives -${second.lives}, score -${second.score}`);
  },

  async desert(d, page) {
    const sink = await sinking(d, page);
    check('desert: the star trail can be won for real', await d.win('desert-trail'));
    await d.gained('desert', ['sandShoes'], 'Sand shoes!');
    const shoes = await sinking(d, page);
    check('desert: with sand shoes the hero sinks at half speed', Math.abs(shoes / sink - 0.5) < 0.12, `${f(shoes)} against ${f(sink)} px/s`);
    await d.shot('desert-sand');

    const wind = await blown(d, page);
    check('desert: without goggles the storm pushes', wind.push < -100 && wind.moved < -60 && !wind.sheltered, `push ${f(wind.push)}, moved ${f(wind.moved)} px`);
    await d.wait(3200);
    check('desert: the camel bells can be won for real', await d.win('desert-chimes'));
    await d.gained('desert', ['sandShoes', 'goggles'], 'Storm goggles!');
    const still = await blown(d, page);
    check('desert: with goggles the storm does not move the hero', still.push === 0 && Math.abs(still.moved) < 2 && !still.sheltered, `push ${still.push}, moved ${f(still.moved)} px`);
    await d.shot('desert-storm');
  },

  async normal(d, page) {
    const low = await jumpHeight(d, page);
    check('normal: the cow bells can be won for real', await d.win('normal-cowbells'));
    await d.gained('normal', ['spring'], 'Spring shoes!');
    const high = await jumpHeight(d, page);
    check('normal: with spring shoes the jump is about 15% higher', Math.abs(high / low - 1.15) < 0.04, `${f(high)} against ${f(low)} px`);

    // The town wall is 140 px tall and needs its rope: the spring must not clear it.
    await d.teleport(9180, 420, 600);
    await d.press('right');
    await d.press('jump');
    await d.wait(1200);
    await d.releaseAll();
    await d.wait(600);
    const wall = await d.state();
    check('normal: the tall town wall is still too tall to jump', wall.y > 300 && wall.x < 9240, `x ${f(wall.x)}, y ${f(wall.y)}`);

    // Two coins at 360 and 410: only the first is within 110 px of a hero at 280.
    const pair = ['m0', 'm1'];
    const before = await beside(d, 280, 420, pair);
    check('normal: without the magnet a coin 80 px away stays', before.join() === 'm0,m1', before.join());
    check('normal: the meadow dash can be won for real', await d.win('normal-dash'));
    await d.gained('normal', ['spring', 'magnet'], 'Coin magnet!');
    const after = await beside(d, 280, 420, pair);
    check('normal: the magnet brings the near coin and leaves the far one', after.join() === 'm1', after.join());
    // Caught in flight, for the picture.
    await d.teleport(580, 420, 0);
    await d.wait(60);
    await d.shot('normal-magnet');
  },

  async falling(d, page) {
    const slow = await glide(d, page);
    const snap = await holds(d, page);
    check('falling: the feather dash can be won for real', await d.win('falling-trail'));
    await d.gained('falling', ['bigLeaf'], 'Big leaf!');
    const leaf = await glide(d, page, 'falling-leaf');
    check(
      'falling: the big leaf glides about a third slower, and the view slows with it',
      Math.abs(leaf.vy / slow.vy - 0.67) < 0.04 && Math.abs(leaf.scroll / slow.scroll - 0.67) < 0.01 && leaf.vy >= leaf.scroll && leaf.glider,
      `fall ${f(leaf.vy)} against ${f(slow.vy)}, view ${f(leaf.scroll)} against ${f(slow.scroll)} px/s`,
    );
    check('falling: the wind chimes can be won for real', await d.win('falling-chimes'));
    await d.gained('falling', ['bigLeaf', 'cloudBoots'], 'Cloud boots!');
    const long = await holds(d, page);
    check('falling: with cloud boots a plank holds twice as long', Math.abs(long / snap - 2) < 0.15, `${f(long)} against ${f(snap)} ms`);
  },

  async cube(d, page) {
    check('cube: the block shower can be won for real', await d.win('cube-catch'));
    await d.gained('cube', ['magnet'], 'Coin magnet!');
    await d.wait(900);
    const coin = (await d.powers()).coins.filter((c) => c.y >= 370 && c.y <= 400).sort((a, b) => a.x - b.x)[0];
    const left = await beside(d, coin.x - 85, 420, [coin.id]);
    check('cube: the magnet brings a coin from 85 px away', left.length === 0, `${coin.id} at ${coin.x}`);

    check('cube: the toy chimes can be won for real', await d.win('cube-chimes'));
    await d.gained('cube', ['magnet', 'shield'], 'Bubble shield!');
    // A helper bump: the bubble takes it, the next one costs coins and never a life.
    await d.wait(2200);
    await d.hook(() => window.__coinChase.setScore(30));
    const bump = async () => {
      const was = await d.state();
      const helper = (await d.elements()).helpers[0];
      await d.teleport(helper.x, helper.y, 0);
      await d.until((q) => q.bumps > was.bumps, 3000);
      const is = await d.state();
      await d.teleport(300, 420, 2600);
      return { bumps: is.bumps - was.bumps, lives: was.lives - is.lives, score: was.score - is.score };
    };
    const first = await bump();
    const now = await d.powers();
    // With the magnet on, the score may go up by a coin or two on the way: it must not go down.
    check('cube: a helper bump with the bubble costs nothing', first.bumps === 1 && first.lives === 0 && first.score <= 0 && now.spent.join() === 'shield', `lives -${first.lives}, score -${first.score}, spent ${now.spent.join()}`);
    const second = await bump();
    check('cube: the next bump costs coins and no life', second.bumps === 1 && second.lives === 0 && second.score > 0, `lives -${second.lives}, score -${second.score}`);
  },
};

/** Power-ups go into the thief race, and are gone once the world is won. */
async function race(d, page, world, index, expected) {
  await d.enter(`race:${world}`);
  let now = await d.powers();
  check(`${world} race: the power-ups come along`, now.active.join() === expected.join() && now.badges.length === expected.length, now.active.join());
  await clear(d, `${world} race`);
  if (world === 'ice') await d.shot('race-badges');
  await d.hook(() => window.__coinChase.race.skipCountdown());
  await d.wait(500);
  const finish = (await d.info()).race.finish;
  await d.teleport(finish.x + finish.w / 2, finish.y + finish.h, 100);
  await page.waitForFunction((i) => window.__coinChase.session().state.worldIndex === i + 1, index, { timeout: 8000 });
  now = await d.powers();
  check(`${world}: winning the world ends them`, now.active.length === 0 && now.spent.length === 0 && now.badges.length === 0 && !now.bubble.bubble, now.active.join());
  const next = ['ice', 'desert', 'normal', 'falling', 'cube'][index + 1];
  if (!next) return;
  await d.enter(`world:${next}`);
  now = await d.powers();
  check(`${next}: the next world starts with none`, now.active.length === 0 && now.badges.length === 0);
}

async function desktop(browser) {
  const { context, page } = await open(browser, 'desktop', { viewport: { width: 1280, height: 720 } });
  const d = await tools(page, context, false);
  const left = { ice: ['grip'], desert: ['sandShoes', 'goggles'], normal: ['spring', 'magnet'], falling: ['bigLeaf', 'cloudBoots'], cube: ['magnet'] };
  for (const [index, world] of Object.keys(WORLDS).entries()) {
    if (ONLY && ONLY !== world) continue;
    try {
      await d.fresh(world, index);
      check(`${world}: starts with no power-ups`, (await d.powers()).active.length === 0);
      await WORLDS[world](d, page);
      await d.releaseAll();
      await race(d, page, world, index, left[world]);
    } catch (e) {
      check(`${world} ran to the end`, false, e.message.split('\n')[0]);
      await d.releaseAll();
    }
  }
  if (!ONLY) await keeping(d, page);
  await context.close();
}

/** Saving, loading and game over. */
async function keeping(d, page) {
  await d.fresh('ice', 0);
  await d.hook(() => window.__coinChase.useSlot(0));
  await d.win('ice-snowfall');
  await d.win('ice-chimes');
  await d.wait(1200);
  await fall(d); // uses up the bubble
  await d.wait(1200);
  await d.teleport(700, 420, 400);
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChase);
  await d.wait(500);
  const loaded = await d.hook(() => window.__coinChase.loadSlot(0));
  await d.enter('world:ice');
  let now = await d.powers();
  check(
    'save and reload keeps the boots, and the bubble stays used up',
    loaded && now.active.join() === 'grip' && now.spent.join() === 'shield' && now.badges.length === 1 && !now.bubble.bubble,
    `active ${now.active.join()}, used ${now.spent.join()}`,
  );
  await d.hook(() => window.__coinChase.setLives(1));
  await d.teleport(700, 700, 100);
  await page.waitForFunction(() => window.__coinChase.getState()?.lives === 8, null, { timeout: 8000 });
  await d.wait(900);
  now = await d.powers();
  check('a game over clears them', now.active.length === 0 && now.spent.length === 0 && now.badges.length === 0, now.active.join());
  await d.hook(() => window.__coinChase.useSlot(1));
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const d = await tools(page, context, true);
  await d.fresh('ice', 0);
  check('phone: the chimes can be won by touch', await d.win('ice-chimes'));
  await d.gained('phone', ['shield'], 'Bubble shield!');
  await d.shot('phone-banner');
  const view = (await d.info()).view;
  const banner = (await d.layout()).boxes.find((b) => b.name === 'power');
  check('phone: the banner fits the screen', !!banner && banner.x >= 0 && banner.x + banner.w <= view.picture.width && banner.y + banner.h <= view.height, JSON.stringify(banner));
  await d.hook(() => window.__coinChase.grantPowerUp('grip'));
  await d.wait(3600);
  await d.teleport(950, 420, 600);
  await d.shot('phone-badges');
  await clear(d, 'phone');
  await d.enter('race:ice');
  await d.wait(600);
  await d.shot('phone-race');
  await clear(d, 'phone race');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    await desktop(browser);
    if (!ONLY) await phone(browser);
  } catch (e) {
    check('the run finished', false, e.stack);
  } finally {
    await browser.close();
  }
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
