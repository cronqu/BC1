/* Browser playtest of the secrets (hidden mini games). Usage: node scripts/playtest-secrets.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const G = 420;
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, options, url = '/?level=test:world') {
  const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}${url}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(600);
  return { context, page };
}

async function player(page, context, touch) {
  const d = await driver(page, context, touch);
  const all = () => page.evaluate(() => window.__coinChase.secrets());
  const secret = async (id) => (await all()).find((s) => s.id === id);
  const session = () => page.evaluate(() => window.__coinChase.session().state);
  const toast = () => page.evaluate(() => window.__coinChase.messages().toast);
  const picture = (name) => page.screenshot({ path: path.join(SHOTS, `secret-${name}.png`) });
  const poll = async (id, test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (test(await secret(id))) return true;
      await d.wait(16);
    }
    return false;
  };
  const restart = async (level = 'test:world') => {
    await d.releaseAll();
    await page.evaluate((id) => window.__coinChase.newGame(id), level);
    await page.waitForFunction((id) => window.__coinChase.getState()?.levelId === id, level);
    await d.wait(1100);
  };

  /** Waits for the order to be played, then jumps into the chimes in that order. */
  const playChime = async (id) => {
    if (!(await poll(id, (s) => s.game.stage === 'answer', 8000))) return false;
    for (let guard = 0; guard < 6; guard++) {
      const s = await secret(id);
      if (s.game.stage !== 'answer') break;
      await bump(id, s.game.order[s.game.step]);
    }
    return (await secret(id)).finished;
  };

  /** Stands under one chime and jumps into it. */
  const bump = async (id, index) => {
    const s = await secret(id);
    // A bell is 18 px across and the hero wider still, so 20 px either side is under it. A finer stop
    // can take the walking bot so long that the answer time runs out.
    await d.walk(s.game.chimes[index].x, { tolerance: 20 });
    const before = `${s.game.step}/${s.game.misses}/${s.game.stage}`;
    await d.press('jump');
    await poll(id, (q) => `${q.game.step}/${q.game.misses}/${q.game.stage}` !== before, 1500);
    await d.release('jump');
    await d.until((q) => q.onGround, 2500);
    await d.wait(120);
  };

  /** Runs under the lowest coin until the shower is over, or `stopAt` coins have been paid. */
  const chase = async (id, stopAt = 99, onFirst) => {
    let pictured = false;
    const end = Date.now() + 30000;
    while (Date.now() < end) {
      const s = await secret(id);
      if (!s.playing || s.paid >= stopAt) break;
      const me = await d.state();
      const low = [...s.game.coins].sort((a, b) => b.y - a.y)[0];
      const dx = low ? low.x - me.x - me.vx * 0.1 : 0;
      await d.steer(Math.abs(dx) < 14 ? 0 : Math.sign(dx));
      if (!pictured && onFirst && low && low.y > s.y - 190) {
        pictured = true;
        await onFirst();
      }
      await d.wait(30);
    }
    await d.releaseAll();
  };

  /** Walks to each coin of a trail in turn, jumping for the high ones, until none are left. */
  const gather = async (id, stopAt = 99) => {
    const end = Date.now() + 12000;
    let jumping = 0;
    while (Date.now() < end) {
      const s = await secret(id);
      if (!s.playing || s.paid >= stopAt || !s.game.coins.length) break;
      const me = await d.state();
      const next = [...s.game.coins].sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
      const dx = next.x - me.x;
      await d.steer(Math.abs(dx) < 8 ? 0 : Math.sign(dx));
      if (next.y < me.y - 50 && Math.abs(dx) < 45 && me.onGround) {
        await d.press('jump');
        jumping = Date.now() + 350;
      } else if (Date.now() > jumping) await d.release('jump');
      await d.wait(16);
    }
    await d.releaseAll();
    await d.wait(150);
  };

  return { ...d, all, secret, session, toast, picture, poll, restart, playChime, bump, chase, gather };
}

async function kinds(d, page) {
  const list = await d.all();
  check('the test world has one secret of each kind', list.map((s) => s.kind).join() === 'chime,catch,trail', list.map((s) => s.kind).join());

  // ----- The clue -----
  await d.teleport(5130);
  const clue = await d.poll('test-chimes', (s) => s.twinkle && !s.playing, 4000);
  await d.wait(250);
  await d.picture('clue');
  check('chime: the clue twinkles before it is touched', clue);
  for (const [id, x] of [['test-shower', 5560], ['test-trail', 5990]]) {
    await d.teleport(x);
    const seen = await d.poll(id, (s) => s.twinkle && !s.playing, 4000);
    check(`${id}: the clue twinkles before it is touched`, seen);
  }

  // ----- Chime -----
  await d.teleport(5150);
  const start = await d.session();
  await d.walk(5320);
  check('chime: walking in starts the game', (await d.secret('test-chimes')).playing);
  await d.poll('test-chimes', (s) => s.game.lit !== null);
  await d.picture('chime');
  await d.poll('test-chimes', (s) => s.game.stage === 'answer', 8000);
  let s = await d.secret('test-chimes');
  const wrong = [0, 1, 2].find((i) => i !== s.game.order[0]);
  await d.bump('test-chimes', wrong);
  s = await d.secret('test-chimes');
  const after = await d.session();
  check(
    'chime: a wrong note plays the order again and costs nothing',
    s.playing && s.game.misses === 1 && s.game.step === 0 && s.paid === 0 && after.score === start.score && after.lives === start.lives,
    `stage ${s.game.stage}, misses ${s.game.misses}, lives ${after.lives}`,
  );
  const won = await d.playChime('test-chimes');
  await d.wait(250);
  await d.picture('found-toast');
  const toast = await d.toast();
  s = await d.secret('test-chimes');
  let now = await d.session();
  check('chime: the right order finishes it and pays exactly 5', won && s.paid === 5 && now.score === start.score + 5, `${start.score} to ${now.score}`);
  check('the toast names the secret', toast === 'Secret found! Gate chimes', toast);
  check('the find is kept once in the permanent list', now.stats.foundSecretIds.join() === 'test-chimes', now.stats.foundSecretIds.join());

  await d.wait(1500);
  await page.keyboard.press('Escape');
  await d.wait(300);
  await d.picture('pause-count');
  const line = await page.evaluate(() => window.__coinChase.secretsLine());
  check('the pause menu counts it', line?.text === 'Secrets 1 / 3', line?.text);
  await page.keyboard.press('Escape');
  await d.wait(300);

  await d.teleport(5150);
  await d.walk(5320);
  await d.press('jump');
  await d.wait(900);
  await d.release('jump');
  s = await d.secret('test-chimes');
  check('chime: a second play pays nothing more', !s.playing && (await d.session()).score === now.score && !s.twinkle);

  // ----- Catch -----
  await d.teleport(5560);
  const before = (await d.session()).score;
  await d.walk(5720);
  check('catch: touching the hidden object starts a shower', (await d.secret('test-shower')).playing);
  await d.chase('test-shower', 2);
  // Step out from under the rest and let the time run out.
  await d.walk(5540);
  await d.poll('test-shower', (q) => !q.playing, 14000);
  s = await d.secret('test-shower');
  now = await d.session();
  check(
    'catch: when time runs out, the coins caught stay and no life is lost',
    !s.playing && !s.finished && s.paid >= 2 && s.paid < 5 && now.score === before + s.paid && now.lives === 8,
    `paid ${s.paid}, lives ${now.lives}`,
  );
  await d.walk(5720);
  check('catch: it can be tried again', (await d.secret('test-shower')).playing);
  await d.chase('test-shower', 99, () => d.picture('catch'));
  s = await d.secret('test-shower');
  now = await d.session();
  check('catch: catching them all finishes it, 5 coins in all over both tries', s.finished && s.paid === 5 && now.score === before + 5, `${before} to ${now.score}`);
  await d.wait(1200);
  await d.walk(5560);
  await d.walk(5720);
  check('catch: a second play pays nothing more', !(await d.secret('test-shower')).playing && (await d.session()).score === now.score);

  // ----- Trail -----
  await d.teleport(5990);
  const base = (await d.session()).score;
  await d.walk(6060);
  check('trail: stepping on the star pad starts it', (await d.secret('test-trail')).playing);
  await d.wait(200);
  await d.picture('trail');
  await d.gather('test-trail', 2);
  await d.walk(6050);
  await d.poll('test-trail', (q) => !q.playing, 14000);
  s = await d.secret('test-trail');
  now = await d.session();
  check(
    'trail: when time runs out, the coins caught stay and no life is lost',
    !s.finished && s.paid >= 1 && s.paid < 5 && s.game.coins.length === 0 && now.score === base + s.paid && now.lives === 8,
    `paid ${s.paid}, lives ${now.lives}`,
  );
  const kept = s.paid;
  await d.walk(5930);
  await d.walk(6060);
  s = await d.secret('test-trail');
  check('trail: a new try shows only the coins not yet caught', s.playing && s.game.coins.length === 5 - kept, `${s.game.coins.length} shown`);
  await d.gather('test-trail');
  s = await d.secret('test-trail');
  now = await d.session();
  check('trail: collecting them all finishes it, 5 coins in all', s.finished && s.paid === 5 && now.score === base + 5, `${base} to ${now.score}`);
  await d.wait(1200);
  await d.walk(5930);
  await d.walk(6060);
  check('trail: a second play pays nothing more', !(await d.secret('test-trail')).playing && (await d.session()).score === now.score);
}

/** Being hurt, pausing, and reaching 100 points in the middle of a game. */
async function interruptions(d, page) {
  await d.restart();
  await d.teleport(5560);
  await d.walk(5720);
  await d.chase('test-shower', 1);
  let s = await d.secret('test-shower');
  const paid = s.paid;
  await d.teleport(5720, 700, 100); // below the level: a real fall
  await d.wait(900);
  s = await d.secret('test-shower');
  const now = await d.session();
  check(
    'being hurt ends the game cleanly and keeps what was caught',
    !s.playing && s.paid === paid && s.game.coins.length === 0 && now.lives === 7,
    `paid ${s.paid}, lives ${now.lives}`,
  );

  await d.restart();
  await d.teleport(5560);
  await d.walk(5720);
  await d.wait(900);
  await page.keyboard.press('Escape');
  await d.wait(200);
  const held = (await d.secret('test-shower')).game;
  await d.wait(1500);
  const still = (await d.secret('test-shower')).game;
  await page.keyboard.press('Escape');
  await d.wait(500);
  const moved = await d.secret('test-shower');
  check(
    'the pause menu holds the game still, and it carries on after',
    held.msLeft === still.msLeft && JSON.stringify(held.coins) === JSON.stringify(still.coins) && moved.playing && moved.game.msLeft < still.msLeft,
    `left ${held.msLeft.toFixed(0)} then ${still.msLeft.toFixed(0)} then ${moved.game.msLeft.toFixed(0)} ms`,
  );
  await d.teleport(5100);
  await d.wait(200);
  check('walking far away ends the game', !(await d.secret('test-shower')).playing);

  await d.restart();
  await d.teleport(5990);
  await page.evaluate(() => window.__coinChase.setScore(98));
  await d.walk(6060);
  await d.gather('test-trail', 2);
  let st = await d.state();
  s = await d.secret('test-trail');
  check('reaching 100 on a bonus coin does not cut the game short', st.score >= 100 && !st.alerting && s.playing, `score ${st.score}`);
  await d.gather('test-trail');
  const finished = (await d.secret('test-trail')).finished;
  const score = (await d.state()).score;
  const alerted = await d.until((q) => q.alerting || q.levelId !== 'test:world', 6000);
  check('the thief alert follows once the reward is paid', finished && score === 103 && alerted, `score ${score}, finished ${finished}`);
  await d.wait(3500);
}

async function gameOverAndSaving(d, page) {
  await d.restart();
  await page.evaluate(() => window.__coinChase.useSlot(0));
  await d.teleport(5150);
  await d.walk(5320);
  await d.playChime('test-chimes');
  await d.wait(1200);
  const had = await d.session();
  await page.evaluate(() => window.__coinChase.setLives(1));
  await d.teleport(5150, 700, 100);
  await page.waitForFunction(() => window.__coinChase.getState()?.lives === 8, null, { timeout: 8000 });
  await d.wait(900);
  let s = await d.secret('test-chimes');
  let now = await d.session();
  check(
    'game over gives the secret and its points back, and keeps the permanent count',
    had.progress.finishedSecretIds.length === 1 && !s.finished && s.paid === 0 && now.score === now.scoreAtWorldEntry && now.stats.foundSecretIds.join() === 'test-chimes',
    `score ${had.score} to ${now.score}, found ${now.stats.foundSecretIds.join()}`,
  );
  await d.teleport(5150);
  await d.walk(5320);
  await d.playChime('test-chimes');
  now = await d.session();
  check('finding it again adds no second entry', now.stats.foundSecretIds.length === 1 && now.progress.finishedSecretIds.length === 1);

  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.__coinChase);
  await d.wait(500);
  const loaded = await page.evaluate(() => {
    const ok = window.__coinChase.loadSlot(0);
    window.__coinChase.startLevel('test:world');
    const s = window.__coinChase.session().state;
    return { ok, finished: s.progress.finishedSecretIds, found: s.stats.foundSecretIds, coins: s.progress.secretCoins };
  });
  await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'test:world');
  await d.wait(600);
  s = await d.secret('test-chimes');
  check(
    'save and reload keeps both lists',
    loaded.ok && loaded.finished.join() === 'test-chimes' && loaded.found.join() === 'test-chimes' && s.finished && s.paid === 5,
    JSON.stringify(loaded),
  );
}

/** Both Ice secrets, from the main path and back, with real keys. */
async function ice(d) {
  await d.restart('world:ice');
  const level = await d.info();
  check('Ice has two secrets of different kinds', (await d.all()).map((s) => s.kind).sort().join() === 'catch,chime' && level.secrets.length === 2);

  // The snowfall: up onto the first step of the high route.
  await d.teleport(2915);
  await d.poll('ice-snowfall', (s) => s.twinkle, 4000);
  let t = Date.now();
  await d.walk(2938);
  const up = await d.hop(3010, 338);
  const there = (Date.now() - t) / 1000;
  let s = await d.secret('ice-snowfall');
  check('Ice: the snowfall ledge is reached from the main path and starts the game', up && s.playing, `${there.toFixed(1)} s`);
  await d.walk(3090, { stop: false, ms: 3000 });
  await d.until((q) => q.onGround && q.y === G, 2000);
  await d.chase('ice-snowfall', 99, () => d.picture('ice-1'));
  s = await d.secret('ice-snowfall');
  const played = await d.state();
  check('Ice: the snowfall can be caught in full', s.finished && s.paid === 3 && played.lives === 8, `paid ${s.paid}, lives ${played.lives}`);
  t = Date.now();
  await d.walk(3300, { stop: false });
  const back = (Date.now() - t) / 1000;
  const after = await d.state();
  check('Ice: back on the main path, a short detour and no life lost', after.y === G && after.lives === 8 && there + back < 10, `${(there + back).toFixed(1)} s there and back`);

  // The chimes: up to the ledge past the moving platform.
  await d.teleport(3940);
  await d.poll('ice-chimes', (q) => q.twinkle, 4000);
  t = Date.now();
  await d.walk(4000);
  const on = await d.hop(4095, 328);
  await d.walk(4165);
  const reach = (Date.now() - t) / 1000;
  check('Ice: the chime ledge is reached from the main path and starts the game', on && (await d.secret('ice-chimes')).playing, `${reach.toFixed(1)} s`);
  await d.poll('ice-chimes', (q) => q.game.lit !== null);
  await d.picture('ice-2');
  const won = await d.playChime('ice-chimes');
  s = await d.secret('ice-chimes');
  check('Ice: the chimes can be played to the end', won && s.paid === 3, `paid ${s.paid}`);
  t = Date.now();
  await d.walk(4350, { stop: false });
  await d.until((q) => q.onGround && q.y === G, 2000);
  const home = (Date.now() - t) / 1000;
  const end = await d.state();
  check('Ice: down again, a short detour and no life lost', end.y === G && end.lives === 8 && reach + home < 10, `${(reach + home).toFixed(1)} s there and back`);
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const d = await player(page, context, true);
  await d.wait(600);
  await d.teleport(5150);
  await d.walk(5320);
  check('phone: the chimes start by touch', (await d.secret('test-chimes')).playing);
  await d.poll('test-chimes', (s) => s.game.stage === 'answer', 8000);
  await d.picture('phone');
  const won = await d.playChime('test-chimes');
  await d.wait(200);
  await d.picture('phone-found');
  const data = await d.info();
  const boxes = (await page.evaluate(() => window.__coinChase.layout())).boxes;
  const toast = boxes.find((b) => b.name === 'toast');
  const fits = (b) => !!b && b.x >= 0 && b.y >= 0 && b.x + b.w <= data.view.picture.width && b.y + b.h <= data.view.height;
  check('phone: the chimes can be played by touch', won && (await d.session()).progress.secretCoins['test-chimes'] === 5);
  check('phone: the toast fits the screen', fits(toast), JSON.stringify(toast));
  await d.wait(1200);
  const box = await page.locator('canvas').boundingBox();
  const k = box.width / data.view.width;
  const pause = (await d.info()).buttons.find((b) => b.name === 'pause');
  await page.touchscreen.tap(box.x + pause.x * k, box.y + pause.y * k);
  await d.wait(400);
  await d.picture('phone-pause');
  const line = await page.evaluate(() => window.__coinChase.secretsLine());
  check('phone: the secrets count shows and fits in the pause menu', line?.text === 'Secrets 1 / 3' && fits(line), JSON.stringify(line));
  await context.close();
}

// The other playtests borrow the helpers that play each mini game.
module.exports = { player };

if (require.main === module) (async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    const { context, page } = await open(browser, 'desktop', { viewport: { width: 1280, height: 720 } });
    const d = await player(page, context, false);
    for (const part of [kinds, interruptions, gameOverAndSaving, ice]) {
      try {
        await part(d, page);
      } catch (e) {
        check(`${part.name} ran to the end`, false, e.message.split('\n')[0]);
      }
      await d.releaseAll();
    }
    await context.close();
    await phone(browser);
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
