/* Browser playtest of the menus and opening scenes. Usage: node scripts/playtest-menus.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const KEY = 'coin-chase-slot-';
const VALUES = [5, 10, 15, 20, 25, 30, 35, 40];
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
const results = [];
const errors = [];
const small = new Set();

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, size, url = '/', init) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...SIZES[size] });
  await pinMaya(context);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  await page.goto(BASE + url);

  const info = () => page.evaluate(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const scene = async (key, timeout = 8000) => {
    await page.waitForFunction((k) => window.__coinChaseMenus && window.__coinChaseMenus().scene === k, key, { timeout });
    await page.waitForTimeout(250);
    const now = await info();
    if (size === 'phone') {
      for (const b of now.buttons) if (b.w < 47.9 || b.h < 47.9) small.add(`${key}:${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`);
    }
    return now;
  };
  /** Phone: tap it. Desktop: move the keyboard focus to it and press Enter. */
  const press = async (id) => {
    const now = await info();
    const button = now.buttons.find((b) => b.id === id);
    if (!button) throw new Error(`${size}: no button "${id}" on ${now.scene}`);
    if (size === 'phone') {
      await page.touchscreen.tap(button.x, button.y);
    } else {
      for (let i = 0; i <= now.buttons.length && (await info()).focus !== id; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(200);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `menu-${size}-${name}.png`) });
  /** The part of the game after the intro: a level, or "to be continued". */
  const afterIntro = async () => {
    await page.waitForFunction(() => !window.__coinChaseMenus || window.__coinChaseMenus().scene === 'ComingSoon', null, {
      timeout: 8000,
    });
    await page.waitForTimeout(800);
    return (await info())?.scene ?? 'Level';
  };
  const stored = (slot) => page.evaluate((k) => window.localStorage.getItem(k), KEY + slot);
  return { context, page, info, scene, press, shot, afterIntro, stored };
}

async function newGameAndSave(browser, size) {
  const t = await open(browser, size);
  const { page, info, scene, press, shot } = t;
  await scene('Title');
  await page.waitForTimeout(700);
  await shot('01-title');
  await press('play');
  let now = await scene('Slots');
  check(`${size}: three empty slots`, now.slots.join() === 'empty,empty,empty', now.slots.join());
  check(`${size}: the slot screen explains where progress is kept`, now.words.some((w) => w.includes('this browser only')));
  await shot('02-slots-empty');
  await page.keyboard.press('Escape');
  await scene('Title');
  await press('play');
  await scene('Slots');

  await press('new-0');
  now = await scene('Customize');
  await shot('03-customize');
  const changed = [];
  for (const field of ['skinTone', 'hairStyle', 'hairColour', 'outfitColour', 'accessory']) {
    const before = (await info()).look[field];
    await press(`${field}-next`);
    const next = (await info()).look[field];
    await press(`${field}-prev`);
    const back = (await info()).look[field];
    await press(`${field}-next`);
    if (next !== before && back === before) changed.push(field);
  }
  check(`${size}: every option changes both ways`, changed.length === 5, changed.join());
  await press('surprise');
  now = await info();
  check(`${size}: Surprise me fills in a name`, (await page.inputValue('#hero-name')) === now.look.name && now.look.name !== '');
  await shot('04-customize-surprise');

  // Letters that double as game controls (a, d, e, s, w) and a space must all type.
  const typed = 'Ada Weds';
  await page.fill('#hero-name', '');
  await page.evaluate(() => document.activeElement.blur());
  if (size === 'phone') {
    const box = await page.locator('#hero-name').boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    for (let i = 0; i < 20 && (await info()).focus !== 'name'; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  }
  await page.keyboard.type(`${typed} and more`);
  const value = await page.inputValue('#hero-name');
  check(`${size}: the name box takes 12 characters`, value === 'Ada Weds and', value);
  await page.fill('#hero-name', typed);
  await page.evaluate(() => document.activeElement.blur());
  const box = await page.locator('#hero-name').boundingBox();
  check(`${size}: name box is big enough to tap`, box.height >= 47.9, `${box.height.toFixed(0)}px`);
  await shot('05-customize-named');

  await press('start');
  await scene('Intro');
  check(`${size}: name box removed after leaving`, (await page.locator('#hero-name').count()) === 0);
  for (const [at, label] of [[1500, 'a'], [5200, 'b'], [7600, 'c'], [11200, 'd']]) {
    await page.waitForFunction((ms) => window.__coinChaseMenus().elapsed >= ms, at, { timeout: 20000 });
    await shot(`06-intro-${label}`);
  }
  // Let this one run to the end by itself.
  const end = await t.afterIntro();
  check(`${size}: intro ends by itself`, true, end);
  await shot('07-after-intro');

  const saved = JSON.parse((await t.stored(0)) || 'null');
  check(`${size}: the game is saved in slot 1`, saved?.state.hero.name === typed);

  // Reload, then continue.
  await page.goto(BASE);
  await scene('Title');
  await press('play');
  now = await scene('Slots');
  check(`${size}: after reload the slot shows the hero`, now.slots[0] === 'used' && now.words.includes(typed), now.slots.join());
  await shot('08-slots-used');
  await press('erase-0');
  now = await info();
  check(`${size}: Erase asks first`, now.buttons.some((b) => b.id === 'confirm-yes') && (await t.stored(0)) !== null);
  await shot('09-erase-confirm');
  await press('confirm-no');
  check(`${size}: Keep it keeps the save`, (await t.stored(0)) !== null);
  await press('continue-0');
  const resumed = await t.afterIntro();
  check(`${size}: Continue resumes the game`, true, resumed);

  // Damaged and newer-version saves.
  await page.evaluate((k) => {
    window.localStorage.setItem(`${k}1`, '{this is not a save');
    window.localStorage.setItem(`${k}2`, JSON.stringify({ version: 99, savedAt: 1, state: {} }));
  }, KEY);
  await page.goto(BASE);
  await scene('Title');
  await press('play');
  now = await scene('Slots');
  check(`${size}: bad saves are reported`, now.slots.join() === 'used,unreadable,unreadable', now.slots.join());
  check(`${size}: friendly message shown`, now.words.some((w) => w.includes('could not be read. Your other saves are safe.')));
  await shot('10-slots-damaged');
  await press('replace-1');
  check(`${size}: replacing asks first`, (await info()).buttons.some((b) => b.id === 'confirm-yes'));
  await shot('11-replace-confirm');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check(`${size}: the damaged save is left alone`, (await t.stored(1)) === '{this is not a save');
  await press('erase-0');
  await press('confirm-yes');
  now = await info();
  check(`${size}: Erase removes only that save`, (await t.stored(0)) === null && (await t.stored(1)) !== null && now.slots[0] === 'empty');
  await t.context.close();
}

async function skipIntro(browser, size) {
  const t = await open(browser, size, '/?scene=Intro');
  await t.scene('Intro');
  await t.page.waitForFunction(() => window.__coinChaseMenus().elapsed > 1100);
  await t.press('skip');
  check(`${size}: Skip button skips the intro`, true, await t.afterIntro());

  await t.page.goto(`${BASE}/?scene=Intro`);
  await t.scene('Intro');
  await t.page.waitForFunction(() => window.__coinChaseMenus().elapsed > 1100);
  if (size === 'phone') await t.page.touchscreen.tap(300, 200);
  else await t.page.keyboard.press('k');
  check(`${size}: any ${size === 'phone' ? 'tap' : 'key'} skips the intro`, true, await t.afterIntro());
  await t.context.close();
}

async function slides(browser, size) {
  const t = await open(browser, size, '/?scene=Slides');
  const { page, info, scene, press, shot } = t;
  let now = await scene('Slides');
  const leaked = now.words.filter((w) => VALUES.includes(Number(w)) && Number(w) > 8);
  check(`${size}: slide values hidden before the pick`, now.shown.length === 0 && leaked.length === 0 && now.score === 0);
  if (size === 'desktop') {
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  }
  await shot('12-slides-pick');
  if (size === 'desktop') await page.keyboard.press('Enter');
  else await press('slide-5');
  await page.waitForTimeout(1100);
  await shot('13-slides-ride');
  await page.waitForFunction(() => window.__coinChaseMenus().phase === 'reveal', null, { timeout: 10000 });
  await page.waitForTimeout(250);
  now = await info();
  const value = now.shown[now.chosen];
  check(`${size}: the chosen slide is the one ridden`, now.chosen === (size === 'desktop' ? 3 : 5), `slide ${now.chosen + 1}`);
  check(`${size}: the score gains exactly that slide`, now.score === value && now.words.includes(`+${value} points!`), `+${value}`);
  check(`${size}: all 8 values revealed once`, [...now.shown].sort((a, b) => a - b).join() === VALUES.join(), now.shown.join());
  await scene('Slides');
  await shot('14-slides-reveal');
  await press('continue');
  // The first visit to the world starts with its story.
  now = await scene('Story');
  check(`${size}: Continue leads to the Ice world story`, now.storyId === 'world:ice:start', now.storyId);
  await press('skip');
  check(`${size}: skipping the story moves on`, true, await t.afterIntro());
  await t.context.close();
}

async function comingSoon(browser, size) {
  const t = await open(browser, size, '/?scene=ComingSoon');
  await t.scene('ComingSoon');
  await t.shot('15-coming-soon');
  await t.press('title');
  await t.scene('Title');
  check(`${size}: Back to title works`, true);
  await t.context.close();
}

async function blockedStorage(browser, size) {
  const t = await open(browser, size, '/', () => {
    Storage.prototype.setItem = () => {
      throw new Error('blocked');
    };
  });
  await t.scene('Title');
  await t.press('play');
  const now = await t.scene('Slots');
  check(`${size}: blocked storage is explained`, now.blocked && now.words.some((w) => w.includes('progress will not be kept')));
  await t.shot('16-slots-blocked');
  await t.press('new-0');
  const custom = await t.scene('Customize');
  check(`${size}: a game without saving has no slot`, custom.slot === null);
  await t.press('start');
  await t.scene('Intro');
  await t.page.waitForTimeout(1100);
  await t.press('skip');
  check(`${size}: the game still starts`, true, await t.afterIntro());
  await t.context.close();
}

async function turning(browser) {
  const t = await open(browser, 'phone', '/?scene=Customize');
  await t.scene('Customize');
  await t.press('hairStyle-next');
  const look = (await t.info()).look.hairStyle;
  await t.page.setViewportSize({ width: 390, height: 844 });
  await t.page.waitForTimeout(500);
  check('portrait phone asks to be turned', await t.page.isVisible('#menu-rotate-notice'));
  await t.shot('19-portrait');
  await t.page.setViewportSize({ width: 667, height: 375 });
  await t.page.waitForTimeout(600);
  const now = await t.info();
  check(
    'turning back keeps the choices and lays out again',
    !(await t.page.isVisible('#menu-rotate-notice')) && now.look.hairStyle === look && (await t.page.locator('#hero-name').count()) === 1,
  );
  await t.shot('20-customize-small-phone');
  await t.context.close();
}

/** A screen that redraws itself (a resize, a choice tapped) keeps nothing of what it drew before. */
async function redraws(browser) {
  const t = await open(browser, 'desktop', '/?scene=Customize');
  await t.scene('Customize');
  const count = () =>
    t.page.evaluate(() => {
      const o = window.__coinChase.objects();
      return { textures: o.textures, updaters: o.scenes.Customize.updaters, objects: o.scenes.Customize.objects };
    });
  const round = async () => {
    for (let i = 0; i < 6; i++) {
      await t.press('hairStyle-next');
      await t.page.setViewportSize({ width: i % 2 ? 1280 : 1200, height: 720 });
      await t.page.waitForTimeout(250);
    }
    return count();
  };
  const first = await round(); // every hair style has now been painted once, and is kept
  await round();
  const last = await round();
  check(
    'redrawing a screen over and over leaves no textures or per-frame listeners behind',
    last.textures <= first.textures + 2 && last.updaters === first.updaters && last.objects === first.objects,
    `textures ${first.textures} then ${last.textures}, listeners ${first.updaters} then ${last.updaters}, objects ${first.objects} then ${last.objects}`,
  );
  await t.context.close();
}

async function artSheets(browser) {
  const t = await open(browser, 'desktop');
  await t.scene('Title');
  const looks = await t.page.evaluate(async () => {
    const { HERO_OPTIONS: o } = await import('/src/game/art/heroArt.ts');
    const at = (list, i) => list[i % list.length].value;
    return o.hairStyle.flatMap((hair, h) =>
      o.accessory.map((extra, a) => ({
        name: 'x',
        hairStyle: hair.value,
        accessory: extra.value,
        skinTone: at(o.skinTone, h * 3 + a),
        hairColour: at(o.hairColour, h + a * 3),
        outfitColour: at(o.outfitColour, h * 5 + a),
      })),
    );
  });
  await t.page.evaluate((list) => window.__coinChaseSheet(list), looks);
  await t.page.waitForTimeout(400);
  await t.shot('17-sheet-heroes');
  await t.page.reload();
  await t.scene('Title');
  await t.page.evaluate(() => window.__coinChaseSheet([]));
  await t.page.waitForTimeout(400);
  await t.shot('18-sheet-characters');
  await t.context.close();
}

module.exports = { open, errors, small };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    try {
      for (const size of Object.keys(SIZES)) {
        for (const run of [newGameAndSave, skipIntro, slides, comingSoon, blockedStorage]) {
          try {
            await run(browser, size);
          } catch (error) {
            check(`${size}: ${run.name} finished`, false, error.message.split('\n')[0]);
          }
        }
      }
      await turning(browser);
      await redraws(browser);
      await artSheets(browser);
    } finally {
      await browser.close();
    }
    check('every button is at least 48 CSS px on the phone', small.size === 0, [...small].join(', '));
    check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    console.log(`${results.filter(Boolean).length}/${results.length} passed`);
    process.exit(results.every(Boolean) ? 0 : 1);
  })();
}
