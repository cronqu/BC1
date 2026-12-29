/*
 * Browser playtest of the victory scene and the final stats.
 * Usage: node scripts/playtest-victory.cjs [base URL] [keys,touch,real,handover]
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const ONLY = (process.argv[3] || 'keys,touch,real,handover').split(',');
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const SLOT = 'coin-chase-slot-0';
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const STEPS = ['arrive', 'sorry', 'marnie', 'fennick', 'dot', 'bashir', 'wren', 'bun', 'cheer', 'stats', 'credits', 'end'];
const FOLK = STEPS.slice(2, 7);
const SAMPLE = { playTimeMs: 5_432_000, coinsCollected: 912, livesLost: 4 };
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** The time label the game should show, worked out here on its own. */
const timeLabel = (ms) => {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  if (m === 0) return `${s} second${s === 1 ? '' : 's'}`;
  return m < 60 ? `${m} min ${s % 60} s` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

async function open(browser, size, url = '/') {
  const context = await browser.newContext(SIZES[size]);
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(BASE + url);

  const hook = (fn, arg) => page.evaluate(fn, arg);
  const menu = () => hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const session = () => hook(() => window.__coinChase.session());
  const sound = () => hook(() => window.__coinChase.audio.state());
  const state = () => hook(() => window.__coinChase?.getState() ?? null);
  const stored = () => hook((k) => JSON.parse(window.localStorage.getItem(k) ?? 'null'), SLOT);
  const until = async (test, ms = 10000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await page.waitForTimeout(40);
    }
    return false;
  };
  const scene = async (key, ms = 10000) => {
    if (!(await until(async () => (await menu())?.scene === key, ms))) {
      throw new Error(`no scene ${key}, at ${(await menu())?.scene ?? 'a level'}`);
    }
    await page.waitForTimeout(150);
    return menu();
  };
  /** Waits for the victory scene to have been in this step for a while. */
  const at = async (id, elapsed = 600) => {
    const ok = await until(async () => {
      const m = await menu();
      return m?.scene === 'VictoryScene' && m.step === id && m.elapsed >= elapsed;
    }, 12000);
    if (!ok) throw new Error(`never reached step ${id}, at ${JSON.stringify((await menu())?.step)}`);
    return menu();
  };
  const button = async (id) => {
    const found = (await menu()).buttons.find((b) => b.id === id);
    if (!found) throw new Error(`no button "${id}" on ${(await menu()).scene}`);
    return found;
  };
  /** Phone: tap it. Desktop: move the keyboard focus to it and press Enter. */
  const press = async (id) => {
    const b = await button(id);
    if (size === 'phone') await page.touchscreen.tap(b.x, b.y);
    else {
      for (let i = 0; i < 12 && (await menu()).focus !== id; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(200);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `victory-${size}-${name}.png`) });
  return { context, page, hook, menu, session, sound, state, stored, until, scene, at, button, press, shot };
}

const wordsShow = (words, stats) =>
  [timeLabel(stats.playTimeMs), `${stats.coinsCollected}`, `${stats.livesLost}`].every((w) => words.includes(w)) &&
  ['Time played', 'Coins collected', 'Lives lost'].every((w) => words.includes(w));

/**
 * Goes through every step. `onward(index)` is the input that leaves a step; each must move on by
 * exactly one. Returns what was seen at each step.
 */
async function walkThrough(t, size, onward) {
  const seen = [];
  for (let i = 0; i < STEPS.length; i++) {
    const id = STEPS[i];
    const story = i < 9;
    const m = await t.at(id, story ? 2300 : 1100);
    seen.push(m);
    await t.shot(`${String(i + 1).padStart(2, '0')}-${id}`);
    if (size === 'phone') {
      const small = m.buttons.filter((b) => b.w < 47.9 || b.h < 47.9);
      check(`phone: buttons on "${id}" are at least 48 px`, m.buttons.length > 0 && small.length === 0, m.buttons.map((b) => `${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`).join(', '));
    }
    if (id === 'end') break;
    const how = await onward(i);
    await t.page.waitForTimeout(250);
    const after = await t.menu();
    check(`${size}: ${how} moves "${id}" on by one step`, after.index === i + 1 && after.step === STEPS[i + 1], `now ${after.step}`);
  }
  return seen;
}

async function keys(browser) {
  const t = await open(browser, 'desktop', '/?scene=VictoryScene');
  const { page, menu, session, until, at, press, scene, stored, hook } = t;
  const first = await scene('VictoryScene');
  check('the shortcut opens the victory scene at its start', first.step === 'arrive' && first.count === STEPS.length, `${first.step}, ${first.count} steps`);
  const { state } = await session();
  check('with sample stats in a finished game', state.worldIndex === 8 && state.stats.coinsCollected === SAMPLE.coinsCollected && state.stats.playTimeMs === SAMPLE.playTimeMs);
  await hook(() => window.__coinChase.useSlot(0));

  // An untouched step moves on by itself.
  check('a story step moves on by itself', await until(async () => (await menu()).step === 'sorry', 9000));
  await page.reload();
  await scene('VictoryScene');
  await hook(() => window.__coinChase.useSlot(0));

  // One press never skips two steps.
  await at('arrive', 600);
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('quick presses move on only one step', (await menu()).step === 'sorry', (await menu()).step);
  await page.reload();
  await scene('VictoryScene');
  await hook(() => window.__coinChase.useSlot(0));

  const next = async (i) => {
    if (i === 3) {
      await page.mouse.click(300, 420);
      return 'a click';
    }
    if (i === 4) {
      const b = await t.button('next');
      await page.mouse.click(b.x, b.y);
      return 'clicking "Next"';
    }
    const key = i % 2 ? 'Enter' : 'Space';
    await page.keyboard.press(key);
    return key;
  };
  const seen = await walkThrough(t, 'desktop', next);
  const by = (id) => seen[STEPS.indexOf(id)];

  check('the music is the victory tune', (await t.sound()).track === 'victory', (await t.sound()).track);
  check('each townsperson gets their coins back in turn', FOLK.every((id, i) => by(id).given === i + 1), FOLK.map((id) => by(id).given).join(','));
  const captions = STEPS.slice(0, 9).map((id) => by(id).caption);
  check('every story step says something different', captions.every(Boolean) && new Set(captions).size === 9, captions.join(' | '));
  check('the thief helps: says sorry and offers to hand the coins back', by('sorry').caption.includes('help give them back'), by('sorry').caption);
  check('the stats panel shows the session\'s time, coins and lives lost', wordsShow(by('stats').words, state.stats), by('stats').words.join(' | '));
  check('the score is not shown as coins collected', !by('stats').words.includes(`${state.score}`) || state.score === 0);
  check(
    'the credits name the game, Phaser and thank the player',
    ['Coin Chase', 'Made with Phaser', 'Thank you for playing!'].every((w) => by('credits').words.includes(w)),
    by('credits').words.join(' | '),
  );
  const ids = by('end').buttons.map((b) => b.id).join();
  check('the last step offers "Play again" and "Back to title"', ids === 'again,title', ids);

  // Tapping the scenery on the last step does nothing.
  await page.mouse.click(120, 600);
  await page.waitForTimeout(300);
  check('a click beside the last buttons stays put', (await menu()).step === 'end');

  // A change of window size redraws the same step.
  await page.setViewportSize({ width: 960, height: 720 });
  await page.waitForTimeout(400);
  await t.shot('13-narrow-window');
  check('a resize keeps the step', (await menu())?.step === 'end' && (await menu()).buttons.length === 2);
  await page.setViewportSize(SIZES.desktop.viewport);
  await page.waitForTimeout(400);

  await at('end', 1200);
  await press('again');
  check('"Play again" goes to the title', !!(await scene('Title')));
  const save = await stored();
  check('the finished slot is kept, with its stats', save?.state.worldIndex === 8 && save.state.stats.coinsCollected === SAMPLE.coinsCollected, JSON.stringify(save?.state.stats));
  await press('play');
  const slots = await scene('Slots');
  check('and marked finished on the slot screen', slots.slots[0] === 'used' && slots.words.includes('All worlds finished'), slots.words.join(' | '));
  await t.shot('14-slot-finished');

  // Continue the finished slot, then reload in the middle of the scene.
  await press('continue-0');
  check('continuing a finished game shows the ending again', (await scene('VictoryScene')).step === 'arrive');
  for (const id of ['arrive', 'sorry', 'marnie']) {
    await at(id);
    await page.keyboard.press('Space');
  }
  await at('fennick', 1500);
  await page.goto(BASE);
  check('a reload during the scene comes back to the title', !!(await scene('Title')));
  await press('play');
  await scene('Slots');
  await press('continue-0');
  const again = await scene('VictoryScene');
  check('and "Continue" starts the ending from its beginning', again.step === 'arrive' && again.given === 0, again.step);
  check('the stats are unchanged by watching', JSON.stringify((await session()).state.stats) === JSON.stringify(save.state.stats));

  // With motion turned down the scene still plays through.
  await hook(() => window.__coinChase.forceReducedMotion(true));
  for (const id of STEPS.slice(0, 8)) {
    await at(id);
    await page.keyboard.press('Space');
  }
  await at('cheer', 1500);
  await t.shot('15-cheer-reduced-motion');
  for (const id of STEPS.slice(8, 11)) {
    await at(id);
    await page.keyboard.press('Space');
  }
  await at('end', 100);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  check('mashing keys does not leave the last step at once', (await menu()).scene === 'VictoryScene');
  await at('end', 1200);
  await press('title');
  check('"Back to title" goes to the title', !!(await scene('Title')));
  check('and the slot is still there', (await stored())?.state.worldIndex === 8);
  await t.context.close();
}

async function touch(browser) {
  const t = await open(browser, 'phone', '/?scene=VictoryScene');
  const { page, scene, at, press, stored, hook } = t;
  await scene('VictoryScene');
  await hook(() => window.__coinChase.useSlot(0));
  const { state } = await t.session();
  const next = async (i) => {
    if (i === 1 || i === 5 || i === 9) {
      const b = await t.button('next');
      await page.touchscreen.tap(b.x, b.y);
      return 'tapping "Next"';
    }
    await page.touchscreen.tap(420, 230);
    return 'a tap';
  };
  const seen = await walkThrough(t, 'phone', next);
  check('phone: the stats match the session', wordsShow(seen[9].words, state.stats), seen[9].words.join(' | '));
  await at('end', 1200);
  await page.touchscreen.tap(420, 370);
  await page.waitForTimeout(250);
  check('phone: a tap beside the last buttons stays put', (await t.menu()).step === 'end');
  await press('again');
  check('phone: "Play again" goes to the title', !!(await scene('Title')));
  check('phone: the finished slot is kept', (await stored())?.state.worldIndex === 8);
  await t.context.close();
}

/** Stats earned by really playing, then read back on the stats panel from the saved slot. */
async function real(browser) {
  const t = await open(browser, 'desktop');
  const { page, hook, state, session, until, scene, at, press, menu } = t;
  await scene('Title');
  await page.waitForTimeout(1200);
  await hook(() => window.__coinChase.newGame('world:ice'));
  await hook(() => window.__coinChase.useSlot(0));
  await until(async () => (await state())?.levelId === 'world:ice');
  const stats = async () => (await session()).state.stats;
  check('time in menus is not counted', (await stats()).playTimeMs < 1500, `${(await stats()).playTimeMs} ms just after starting`);

  const ids = await hook(() => window.__coinChase.elements().coins.slice(0, 3).map((c) => c.id));
  for (const id of ids) await hook((i) => window.__coinChase.collectCoin(i), id);
  await hook(() => window.__coinChase.hurt());
  check('time runs while a level is played', await until(async () => (await stats()).playTimeMs >= 3000, 15000));

  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const paused = (await stats()).playTimeMs;
  await page.waitForTimeout(2000);
  check('time stands still while paused', (await state()).paused && (await stats()).playTimeMs === paused, `${paused} then ${(await stats()).playTimeMs}`);
  await page.keyboard.press('Escape');

  const earned = await stats();
  check('coins and the lost life were counted', earned.coinsCollected >= 3 && earned.livesLost === 1, JSON.stringify(earned));
  await hook(() => window.__coinChase.setWorldIndex(8));
  await page.goto(BASE); // leaving the page saves
  await scene('Title');
  await press('play');
  await scene('Slots');
  await press('continue-0');
  await scene('VictoryScene');
  const shown = (await session()).state.stats;
  check('the saved stats come back', shown.coinsCollected === earned.coinsCollected && shown.livesLost === 1 && shown.playTimeMs >= earned.playTimeMs - 1000, JSON.stringify(shown));
  for (const id of STEPS.slice(0, 9)) {
    await at(id);
    await page.keyboard.press('Space');
  }
  await at('stats', 800);
  check('the stats panel matches them', wordsShow((await menu()).words, shown), (await menu()).words.join(' | '));
  await page.waitForTimeout(1500);
  check('time does not run during the ending', (await stats()).playTimeMs === shown.playTimeMs);
  await t.shot('16-real-stats');
  await t.context.close();
}

/** The real way in: the last race of a game is won, its story ends, and the ending starts. */
async function handover(browser) {
  // The Scary race, moved to the end of the world order, so that winning it finishes the game.
  const t = await open(browser, 'desktop', '/?level=race:scary&position=7');
  const { page, hook, state, session, until, scene, menu } = t;
  const race = () => hook(() => window.__coinChase.race.state());
  await until(async () => (await state())?.levelId === 'race:scary');
  await hook(() => window.__coinChase.race.skipCountdown());
  await until(async () => (await race())?.phase === 'running');
  await hook(() => {
    const { finish: f } = window.__coinChase.levelInfo().race;
    window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
  });
  await until(async () => (await race())?.phase === 'over');
  check('winning the last race finishes the game', (await session()).state.worldIndex === 8);
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await until(async () => (await menu())?.scene === 'Story');
  await page.waitForTimeout(1300);
  await page.keyboard.press('Space');
  const first = await scene('VictoryScene', 15000);
  check('the end story hands over to the victory scene', first.step === 'arrive', first.step);
  check('with no level or HUD left running', (await state()) === null || (await hook(() => window.__coinChase.layout())) === null);
  await t.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const run of [keys, touch, real, handover]) if (ONLY.includes(run.name)) await run(browser);
  } catch (error) {
    check('the run finished', false, error.stack);
  }
  await browser.close();
  check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`\n${results.filter(Boolean).length} of ${results.length} checks passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
