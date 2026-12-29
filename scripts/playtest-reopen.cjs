/*
 * Closing the browser and opening it again. Usage: node scripts/playtest-reopen.cjs [base URL]
 *
 * Each size has its own browser profile: a new folder in PLAYTEST_PROFILES, or in the system's temporary folder.
 * The tab is closed as a player would close it (so the page gets its closing events), then the whole browser, which
 * is started again on that folder. The game is resumed with its own Continue button: desktop with keys, phone with touch. Development shortcuts set up the starting state only (the world,
 * score, lives, treats and the shortened break), and read the game's state.
 *
 * Not covered: a browser that is killed or crashes. The page then gets no closing event (nor does it when
 * Playwright closes a context with the tab still open), so the game is as of its last save.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const menus = require('./playtest-menus.cjs');
const { driver } = require('./playtest-ice.cjs');
const { passBreak, hammer } = require('./playtest-break.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const PROFILES = process.env.PLAYTEST_PROFILES || os.tmpdir();
const results = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** Starts a browser on the profile folder and opens the game, with the menu helpers. */
async function launch(profile, size) {
  // menus.open asks its "browser" for a context: here that is a whole browser with its storage in `profile`.
  const t = await menus.open({ newContext: (options) => chromium.launchPersistentContext(profile, options) }, size);
  const { page } = t;
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const game = () => hook(() => window.__coinChase.session().state);
  const menu = () => hook(() => window.__coinChaseMenus?.()?.scene ?? null);
  const level = (id) =>
    page.waitForFunction(
      (want) => {
        const s = window.__coinChase?.getState();
        return s && s.levelId === want && !s.peeking && !window.__coinChaseMenus;
      },
      id,
      { timeout: 20000 },
    );
  const toSlots = async () => {
    await t.scene('Title');
    await t.press('play');
    return t.scene('Slots');
  };
  const saved = async (slot) => JSON.parse((await t.stored(slot)) || 'null');
  return { ...t, hook, state, game, menu, level, toSlots, saved };
}

/** Closes the whole browser and starts it again on the same folder. Nothing but the folder carries over. */
async function reopen(t, profile, size, label) {
  await t.page.evaluate(() => window.sessionStorage.setItem('reopen-marker', '1'));
  const closedAt = Date.now();
  // Playwright's context.close() alone skips the page's closing events, which closing a real window does not.
  const tabClosed = t.page.waitForEvent('close');
  await t.page.close({ runBeforeUnload: true });
  await tabClosed;
  await t.context.close();
  const gone = await t.page.evaluate(() => 1).then(() => false, () => true);
  const next = await launch(profile, size);
  const marker = await next.page.evaluate(() => window.sessionStorage.getItem('reopen-marker'));
  check(`${label}: the browser was closed and started again`, gone && t.page.isClosed() && marker === null);
  return { ...next, closedAt };
}

/** A new game in a slot, through the menus, as far as the opening race. */
async function create(t, slot, name) {
  await t.toSlots();
  await t.press(`new-${slot}`);
  await t.scene('Customize');
  await t.page.fill('#hero-name', name);
  await t.page.evaluate(() => document.activeElement.blur());
  await t.press('start');
  await t.scene('Intro');
  await t.page.waitForFunction(() => window.__coinChaseMenus().elapsed > 1100);
  await t.press('skip');
  await t.level('openingRace');
}

/** Changes settings in the title screen's own panel. */
async function settings(t, ids) {
  await t.scene('Title');
  await t.press('settings');
  for (const id of ids) await t.press(id);
  await t.press('settings-done');
}

const SETTINGS = ['easyMode', 'reducedMotion', 'musicVolume', 'effectsVolume', 'muted'];
const settingsNow = async (t) => {
  const now = await t.hook(() => window.__coinChase.settings());
  return JSON.stringify(SETTINGS.map((key) => now[key]));
};
/** What a resumed game must bring back. */
const kept = (s) =>
  JSON.stringify([s.hero.name, s.worldIndex, s.worldOrder, s.score, s.lives, s.shop, s.progress.collectedCoinIds, s.easyMode, s.settings]);

async function run(size) {
  const touch = size === 'phone';
  const profile = fs.mkdtempSync(path.join(PROFILES, `coin-chase-${size}-`));
  console.log(`--- ${size} (profile ${profile})`);
  let t = await launch(profile, size);
  try {
    // Slot 2: its own hero and settings, left in the opening race.
    await settings(t, ['effects-down']);
    await create(t, 1, 'Bea');
    const otherSettings = await settingsNow(t);
    await t.page.goto(BASE);

    // (a) Slot 1: in the middle of the Ice world, with other settings.
    await settings(t, ['easy', 'motion', 'music-down', 'music-down', 'effects-down']);
    await create(t, 0, 'Abe');
    const otherSlot = await t.stored(1);
    await t.hook(() => window.__coinChase.startLevel('world:ice'));
    await t.level('world:ice');
    await t.hook(() => {
      window.__coinChase.setScore(37, { keepWait: true });
      window.__coinChase.setLives(5);
      window.__coinChase.setShop({ treats: 2 });
    });
    const d = await driver(t.page, t.context, touch);
    const startX = (await t.state()).x;
    await d.walk(440, { ms: 8000 });
    await t.page.waitForTimeout(700);
    const at = await t.state();
    const before = await t.game();
    const mine = await settingsNow(t);
    check(
      '(a) set up: walked into the world, coins collected, Easy mode and reduced motion on, volumes lowered',
      at.levelId === 'world:ice' && at.x > startX + 100 && at.collected > 0 && before.easyMode && before.settings.reducedMotion === true && mine !== otherSettings,
      `x ${startX.toFixed(0)} to ${at.x.toFixed(0)}, ${at.collected} coins, settings ${mine}`,
    );

    t = await reopen(t, profile, size, '(a)');
    const file = await t.saved(0);
    check('(a) closing the browser saved the game as it was left', file?.savedAt >= t.closedAt && kept(file.state) === kept(before), `saved ${file?.savedAt - t.closedAt} ms after the close began`);
    const slots = await t.toSlots();
    const words = slots.words.join(' | ');
    check(
      '(a) both slots show, each with its own hero',
      slots.slots.join() === 'used,used,empty' && words.includes('Abe') && words.includes('Bea') && words.includes(`Score ${before.score}   Lives ${before.lives}`),
      words,
    );
    await t.press('continue-0');
    await t.level('world:ice');
    await t.page.waitForTimeout(700);
    const after = await t.state();
    const resumed = await t.game();
    check(
      '(a) Continue: same slot, world, score and lives',
      (await t.hook(() => window.__coinChase.session().slot)) === 0 && after.levelId === at.levelId && resumed.worldIndex === before.worldIndex && after.score === before.score && after.lives === before.lives,
      `${after.levelId}, score ${before.score}/${after.score}, lives ${before.lives}/${after.lives}`,
    );
    const held = await t.hook(() => window.__coinChase.shop());
    check('(a) the treats held come back, and show', held.treats === 2 && !!held.hud && JSON.stringify(resumed.shop) === JSON.stringify(before.shop), JSON.stringify(held));
    const calm = await t.hook(() => window.__coinChase.settings().calm);
    const now = await settingsNow(t);
    check('(a) Easy mode, reduced motion and volumes come back', now === mine && calm, now);
    check('(a) collected coins stay gone', after.collected === at.collected && after.coinsLeft === at.coinsLeft, `${after.collected} collected, ${after.coinsLeft} left`);
    const ground = file.state.progress.safeGround;
    check(
      '(a) the hero starts at the last safe ground, near where they stood',
      !!ground && Math.abs(after.x - ground.x) <= 150 && Math.abs(after.x - at.x) <= 150,
      `stood ${at.x.toFixed(0)}, safe ground ${ground?.x.toFixed(0)}, resumed ${after.x.toFixed(0)}`,
    );

    // (c) The other slot, after another close.
    t = await reopen(t, profile, size, '(c)');
    const first = await t.stored(0);
    check('(c) playing slot 1 left slot 2 as it was', (await t.stored(1)) === otherSlot);
    await t.toSlots();
    await t.press('continue-1');
    await t.level('openingRace');
    const other = await t.game();
    const theirs = await settingsNow(t);
    check(
      '(c) slot 2 resumes its own game and settings, not slot 1\'s',
      other.hero.name === 'Bea' && !other.openingRaceDone && other.shop.treats === 0 && !other.easyMode && theirs === otherSettings,
      `${other.hero.name}, treats ${other.shop.treats}, settings ${theirs}`,
    );
    check('(c) playing slot 2 left slot 1 as it was', (await t.stored(0)) === first);

    // (b) Slot 3: the thief has called, so a get-ready break is owed.
    await t.page.goto(BASE);
    await create(t, 2, 'Cal');
    await t.hook(() => window.__coinChase.startLevel('world:ice'));
    await t.level('world:ice');
    await t.hook(() => window.__coinChase.setScore(100));
    await t.scene('Break', 12000);
    check('(b) set up: the break shows and is owed', (await t.game()).progress.breakOwed);

    t = await reopen(t, profile, size, '(b)');
    check('(b) the save still owes the break', (await t.saved(2))?.state.progress.breakOwed === true);
    const owed = async (name) => {
      await t.toSlots();
      await t.press('continue-2');
      await t.scene('Break');
      check(name, (await t.game()).progress.breakOwed);
    };
    await owed('(b) Continue returns to the break');
    await t.page.waitForTimeout(900);
    await hammer(t.page, touch);
    check(
      '(b) keys and taps all over the break do not reach the race',
      (await t.menu()) === 'Break' && (await t.game()).progress.breakOwed,
      await t.menu(),
    );
    // Close again from the break itself: there is no way round it that way either.
    t = await reopen(t, profile, size, '(b) again');
    await owed('(b) closing during the break and Continue returns to it again');

    // Now play it, shortened (dev server only: src/game/devBreak.ts), and the race follows.
    await t.page.evaluate(() => window.sessionStorage.setItem('coin-chase-dev-break', '0.05'));
    await t.page.reload();
    await owed('(b) reloading during the break returns to it');
    const passed = await passBreak(t.page, touch, 'move');
    // The race's story may play first: Enter or a tap skips it.
    for (let i = 0; i < 20 && (await t.menu()) !== null; i++) {
      await t.page.waitForTimeout(600);
      if (touch) await t.page.touchscreen.tap(300, 200);
      else await t.page.keyboard.press('Enter');
    }
    await t.level('race:ice');
    check('(b) after the break is played, the race starts', !!passed && !(await t.game()).progress.breakOwed);
  } finally {
    await t.context.close();
  }
}

(async () => {
  for (const size of ['desktop', 'phone']) {
    try {
      await run(size);
    } catch (e) {
      check(`${size} ran to the end`, false, e.message.split('\n').slice(0, 3).join(' '));
    }
  }
  check('no console or page errors', menus.errors.length === 0, menus.errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
