/* Browser playtest of the settings panel, Easy mode and reduced motion. Real keys and touches work the
   panel. Then, with both settings on, every world and its race is played at both window sizes: its effect,
   the road to 100 points (the route and coin checks of that world's own playtest), and a race won and lost.
   Usage: node scripts/playtest-settings.cjs [base URL]
   ONLY=panel,saved,sound,lives,easy,motion,ice,desert,normal,falling,cube,ladder,scary,mansion runs some parts.
   SIZE=desktop or SIZE=phone runs one window size of the world parts. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

// The world playtests read these as they are loaded: a full row of hearts is 12 with Easy mode on, and
// their pictures go to a folder of their own, so those of the normal runs are kept.
process.env.FULL_LIVES = '12';
process.env.SHOTS_SUB = 'settings-worlds';

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const SETTINGS = 'coin-chase-settings';
const BOTH = JSON.stringify({ musicVolume: 0.6, effectsVolume: 0.8, muted: false, reducedMotion: true, easyMode: true });
const results = [];
const errors = [];
const worldCounts = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
};

async function open(browser, size, query = '', extra = {}) {
  const context = await browser.newContext({ ...SIZES[size], ...extra });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  await page.routeWebSocket(/.*/, () => {});
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const load = async (q = '') => {
    await page.goto(`${BASE}/${q}`);
    await page.waitForFunction(() => window.__coinChase && (window.__coinChase.getState() || window.__coinChaseMenus?.()));
    await wait(900);
  };
  await load(query);
  const until = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await wait(40);
    }
    return false;
  };
  const menu = () => hook(() => window.__coinChaseMenus?.() ?? null);
  const settings = () => hook(() => window.__coinChase.settings());
  const state = () => hook(() => window.__coinChase.getState());
  const stored = () => hook((k) => JSON.parse(window.localStorage.getItem(k) ?? 'null'), SETTINGS);
  /** The open panel, on the title screen or over the pause menu. */
  const panel = async () => (await settings()).panel ?? (await menu());
  const key = async (code) => {
    await page.keyboard.press(code);
    await wait(90);
  };
  /** Presses one of the panel's (or the title's) buttons: a touch on a phone, Tab and Enter elsewhere. */
  const press = async (id) => {
    const now = await panel();
    const button = now.buttons.find((b) => b.id === id);
    if (!button) throw new Error(`no button "${id}"`);
    if (size === 'phone') await page.touchscreen.tap(button.x, button.y);
    else {
      for (let i = 0; i <= now.buttons.length && (await panel()).focus !== id; i++) await key('Tab');
      await key('Enter');
    }
    await wait(120);
  };
  /** A point given from the middle of the game's view, as a place on the page. */
  const spot = async (x, y) => {
    const view = await hook(() => window.__coinChase.levelInfo().view);
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / view.width;
    return { x: box.x + (view.width / 2 + x) * k, y: box.y + (view.height / 2 + y) * k, k, view };
  };
  const pauseOpen = () => hook(() => window.__coinChase.menu() !== null && window.__coinChase.audio.state().paused);
  /** From play: pause, then open the settings. */
  const openInPause = async () => {
    if (size === 'phone') {
      const { pause, view } = await hook(() => ({ pause: window.__coinChase.levelInfo().buttons.find((b) => b.name === 'pause'), view: window.__coinChase.levelInfo().view }));
      let p = await spot(pause.x - view.width / 2, pause.y - view.height / 2);
      await page.touchscreen.tap(p.x, p.y);
      await wait(300);
      p = await spot(0, 219); // the Settings line
      await page.touchscreen.tap(p.x, p.y);
    } else {
      await key('Escape');
      await wait(200);
      await key('ArrowUp'); // wraps round to Settings, the last line
      await key('Enter');
    }
    await wait(250);
  };
  /** From the panel over the pause menu, back to play. */
  const backToPlay = async () => {
    await press('settings-done');
    if (size === 'phone') {
      const p = await spot(0, -6); // Resume
      await page.touchscreen.tap(p.x, p.y);
    } else await key('Escape');
    await wait(300);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `settings-${size}-${name}.png`) });
  return { context, page, hook, wait, load, until, menu, settings, state, stored, panel, key, press, spot, pauseOpen, openInPause, backToPlay, shot };
}

const words = async (t) => (await t.panel()).words.join(' | ');

// ----- The panel -----

async function panelChecks(browser, size) {
  const t = await open(browser, size);
  const tag = size === 'phone' ? 'phone, by touch' : 'desktop, by keys';
  const title = await t.menu();
  check(`${tag}: the title has a Settings button`, title.buttons.some((b) => b.id === 'settings'));
  await t.press('settings');
  let p = await t.panel();
  // The grown-up check's own behaviour, a press that must be held, is in playtest-break.cjs.
  const ids = ['music-down', 'music-up', 'effects-down', 'effects-up', 'mute', 'easy', 'motion', 'grownup-check', 'settings-done'];
  check(`${tag}: one panel holds music, effects, mute, Easy mode, reduced motion and the grown-up check`, ids.every((id) => p.buttons.some((b) => b.id === id)), p.buttons.map((b) => b.id).join());
  const said = await words(t);
  check(`${tag}: its words are plain and do not judge`, /Easy mode: off/.test(said) && /More hearts and more time/.test(said) && /Reduced motion: off/.test(said) && !/beginner|too hard|baby/i.test(said), said);
  if (size === 'phone') {
    const small = p.buttons.filter((b) => b.w < 55.9 || b.h < 55.9);
    check('phone: every button on the panel is at least 56 CSS px', small.length === 0, p.buttons.map((b) => `${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`).join(', '));
  }
  check(`${tag}: every button is on the screen`, p.buttons.every((b) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= SIZES[size].viewport.width && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= SIZES[size].viewport.height));
  await t.shot('title-panel');

  await t.press('music-up');
  await t.press('effects-down');
  await t.press('effects-down');
  await t.press('mute');
  await t.press('easy');
  await t.press('motion');
  let s = await t.settings();
  check(`${tag}: every setting changes at once`, s.musicVolume === 0.8 && s.effectsVolume === 0.4 && s.muted && s.easyMode && s.calm, `${s.musicVolume} ${s.effectsVolume} muted ${s.muted} easy ${s.easyMode} calm ${s.calm}`);
  let audio = await t.hook(() => window.__coinChase.audio.state());
  check(`${tag}: and the sound takes it up at once`, audio.musicVolume === 0.8 && audio.effectsVolume === 0.4 && audio.muted);
  await t.press('music-down');
  await t.press('effects-up');
  s = await t.settings();
  check(`${tag}: the volumes go both ways`, s.musicVolume === 0.6 && s.effectsVolume === 0.6, `${s.musicVolume} ${s.effectsVolume}`);
  await t.shot('title-panel-changed');
  await t.press('settings-done');
  check(`${tag}: Done closes the panel`, (await t.menu()).buttons.some((b) => b.id === 'play'));
  await t.load('');
  await t.press('settings');
  const kept = await words(t);
  s = await t.settings();
  check(`${tag}: after a reload every change is still there`, s.musicVolume === 0.6 && s.effectsVolume === 0.6 && s.muted && s.easyMode && s.calm && /Easy mode: on/.test(kept) && /Reduced motion: on/.test(kept) && /Muted/.test(kept), JSON.stringify(await t.stored()));
  if (size === 'desktop') {
    // The arrows walk the panel, and Escape closes it.
    for (let i = 0; i < 9 && (await t.panel()).focus !== 'music-up'; i++) await t.key('Tab');
    const path_ = [];
    for (const code of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown']) {
      await t.key(code);
      path_.push((await t.panel()).focus);
    }
    check('desktop: the arrow keys reach every part of the panel', path_.join() === 'music-down,effects-down,effects-up,mute,grownup-check,motion,easy,motion,grownup-check,settings-done', path_.join());
    await t.key('Escape');
    check('desktop: Escape closes it', (await t.menu()).buttons.some((b) => b.id === 'play'));
  }
  await t.context.close();

  // Over the pause menu.
  const u = await open(browser, size, '?level=world:ice');
  check(`${tag}: a new game starts with 8 hearts`, (await u.state()).lives === 8);
  await u.openInPause();
  p = await u.panel();
  check(`${tag}: the pause menu opens the same panel`, (await u.settings()).panel !== null && ids.every((id) => p.buttons.some((b) => b.id === id)));
  if (size === 'phone') check('phone: its buttons are at least 56 CSS px there too', p.buttons.every((b) => b.w >= 55.9 && b.h >= 55.9));
  const before = await u.hook(() => ({ clock: window.__coinChase.desert().clockMs, x: window.__coinChase.getState().x, played: window.__coinChase.session().state.stats.playTimeMs }));
  await u.page.keyboard.down('ArrowRight');
  await u.wait(900);
  await u.page.keyboard.up('ArrowRight');
  const after = await u.hook(() => ({ clock: window.__coinChase.desert().clockMs, x: window.__coinChase.getState().x, played: window.__coinChase.session().state.stats.playTimeMs }));
  check(`${tag}: the game stays paused behind the panel`, after.clock === before.clock && after.x === before.x && after.played === before.played && (await u.pauseOpen()), `clock ${before.clock.toFixed(0)} to ${after.clock.toFixed(0)}, x ${before.x.toFixed(0)} to ${after.x.toFixed(0)}`);
  await u.press('music-up');
  await u.press('effects-down');
  await u.press('mute');
  await u.press('easy');
  await u.press('motion');
  s = await u.settings();
  check(`${tag}: every setting can be changed in the middle of a level`, s.musicVolume === 0.8 && s.effectsVolume === 0.6 && s.muted && s.easyMode && s.calm && (await u.state()).lives === 12, `lives ${(await u.state()).lives}`);
  await u.shot('pause-panel');
  await u.press('settings-done');
  check(`${tag}: Done goes back to the pause menu`, (await u.settings()).panel === null && (await u.pauseOpen()));
  await u.shot('pause-menu');
  if (size === 'phone') {
    const r = await u.spot(0, -6);
    await u.page.touchscreen.tap(r.x, r.y);
  } else await u.key('Escape');
  check(`${tag}: and play resumes`, await u.until(async () => !(await u.hook(() => window.__coinChase.audio.state().paused))));
  await u.shot('playing-easy');
  await u.load('?level=world:ice');
  s = await u.settings();
  check(`${tag}: the next game keeps them`, s.easyMode && s.calm && s.muted && s.musicVolume === 0.8 && (await u.state()).lives === 12);
  await u.context.close();
}

// ----- Saved with the game -----

async function saved(browser) {
  const t = await open(browser, 'desktop', '?level=world:ice');
  await t.hook(() => window.__coinChase.useSlot(1));
  await t.openInPause();
  await t.press('easy');
  await t.press('motion');
  await t.press('effects-down');
  await t.backToPlay();
  const text = await t.hook(() => window.localStorage.getItem('coin-chase-slot-1'));
  const data = JSON.parse(text);
  /** The object in the save that is the game itself. */
  const game = (node) => (node && typeof node === 'object' ? ('easyMode' in node ? node : Object.values(node).map(game).find(Boolean)) : undefined);
  const g = game(data);
  check('a change is saved with the game at once, in a version 6 save', g.version === 6 && g.easyMode === true && g.settings?.reducedMotion === true && g.settings?.effectsVolume === 0.6, JSON.stringify({ version: g.version, easy: g.easyMode, settings: g.settings }));

  // The device settings say something else; the saved game brings its own back.
  await t.hook((k) => window.localStorage.setItem(k, JSON.stringify({ musicVolume: 0.2, effectsVolume: 0.2, muted: false, reducedMotion: false, easyMode: false })), SETTINGS);
  await t.load('');
  const ok = await t.hook(() => window.__coinChase.resumeSlot(1));
  await t.wait(1200);
  let s = await t.settings();
  check('loading that game brings its settings back', ok && s.easyMode && s.calm && s.effectsVolume === 0.6 && s.musicVolume === 0.6, `easy ${s.easyMode}, calm ${s.calm}, music ${s.musicVolume}, effects ${s.effectsVolume}`);

  // A save from version 4, and one whose settings are damaged, must both still load.
  for (const [name, change] of [
    ['a save from version 4', (x, file) => { file.version = 4; x.version = 4; delete x.settings; x.easyMode = false; }],
    ['a save with damaged setting values', (x) => { x.settings = { musicVolume: 'loud', effectsVolume: -3, muted: 'yes', reducedMotion: 7 }; }],
  ]) {
    const copy = JSON.parse(text);
    const inner = game(copy);
    change(inner, copy);
    await t.hook(([v]) => {
      window.localStorage.setItem('coin-chase-slot-2', v);
      window.localStorage.setItem('coin-chase-settings', JSON.stringify({ musicVolume: 0.2, effectsVolume: 0.4, muted: false, reducedMotion: null, easyMode: false }));
    }, [JSON.stringify(copy)]);
    await t.load('');
    const loaded = await t.hook(() => window.__coinChase.resumeSlot(2));
    await t.wait(1200);
    s = await t.settings();
    const where = await t.state();
    check(`${name} still loads and plays`, loaded && where?.levelId === 'world:ice' && s.musicVolume >= 0 && s.musicVolume <= 1 && s.effectsVolume >= 0 && typeof s.muted === 'boolean', `${where?.levelId}, music ${s.musicVolume}, effects ${s.effectsVolume}`);
  }
  await t.context.close();
}

// ----- Sound -----

/** Every event of the game that should be heard makes its own sound, and each world has its own tune. */
async function sound(browser) {
  const t = await open(browser, 'desktop', '?level=world:ice&portalSpot=0');
  const audio = () => t.hook(() => window.__coinChase.audio.state());
  const heard = async (id, ms = 5000) => t.until(async () => ((await audio()).effects[id] ?? 0) > 0, ms);
  const level = () => t.hook(async () => (await import('/src/levels/ice.ts')).iceWorld);
  const goTo = async (x, y) => {
    await t.hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await t.wait(500);
  };
  await t.key('Space');
  check('sound starts after the first key press', await t.until(async () => (await audio()).context === 'running', 3000), (await audio()).context);
  check('jumping is heard', await heard('jump'));
  const ice = await level();
  await goTo(ice.coins[0].x, ice.coins[0].y + 20);
  check('picking up a coin is heard', await heard('coin'));
  await goTo(ice.stash.x, ice.stash.y);
  await t.key('KeyE');
  check('the stash has a sound of its own', await heard('stash'));
  const portal = await t.hook(() => window.__coinChase.portal());
  await t.hook(() => window.__coinChase.setScore(70));
  await goTo(portal.x, portal.y);
  await t.key('KeyE');
  check('the time portal is heard opening', await heard('portalOpen'), `portal at ${portal.x},${portal.y}`);
  await t.key('Escape');
  await t.wait(400);
  await t.hook(() => window.__coinChase.hurt());
  check('losing a life is heard', await heard('hurt'));
  await t.wait(2500);
  await t.hook(() => window.__coinChase.setScore(100));
  check('the thief spotting the player is heard', await heard('alert', 8000));

  // Races: the countdown, "go", and the winning and losing tunes.
  await t.load('?level=race:ice&score=100');
  await t.key('Shift');
  check('the countdown is heard', await heard('countdown', 6000));
  check('and the start of the race', await heard('go', 8000));
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(40));
  await t.until(async () => (await t.hook(() => window.__coinChase.race.state()))?.phase === 'beat', 8000);
  check('losing a race plays the losing tune', (await audio()).jingles.includes('lose'), (await audio()).jingles.join());
  await t.load('?level=race:ice&score=100');
  await t.key('Shift');
  await t.hook(() => window.__coinChase.race.skipCountdown());
  const finish = await t.hook(() => window.__coinChase.levelInfo().race.finish);
  await goTo(1180, finish.y + finish.h);
  await t.page.keyboard.down('ArrowRight');
  await t.until(async () => (await t.hook(() => window.__coinChase.race.state()))?.phase === 'over', 5000);
  await t.page.keyboard.up('ArrowRight');
  check('winning a race plays the winning tune', (await audio()).jingles.includes('win'), (await audio()).jingles.join());

  // Which tune each level plays.
  const tunes = {
    'world:ice': 'ice', 'world:desert': 'desert', 'world:normal': 'countryside', 'world:falling': 'sky', 'world:cube': 'cube',
    'world:ladder': 'ladder', 'world:scary': 'scary', 'world:mansion': 'mansion', 'race:ice': 'race', openingRace: 'town',
  };
  const got = {};
  for (const id of Object.keys(tunes)) {
    await t.load(`?level=${id}`);
    await t.key('Shift');
    await t.until(async () => (await audio()).track === tunes[id], 3000);
    got[id] = (await audio()).track;
  }
  const worlds = Object.keys(tunes).filter((id) => id.startsWith('world:'));
  check('each of the eight worlds has its own tune', worlds.every((id) => got[id] === tunes[id]) && new Set(worlds.map((id) => got[id])).size === 8, Object.entries(got).map(([k, v]) => `${k} ${v}`).join(', '));
  check('a thief race and the opening race play theirs', got['race:ice'] === 'race' && got.openingRace === 'town', `${got['race:ice']}, ${got.openingRace}`);
  await t.context.close();
}

// ----- Easy mode's hearts -----

async function lives(browser) {
  const t = await open(browser, 'desktop', '?level=world:ice');
  const hearts = async () => (await t.state()).lives;
  const easy = async (on) => {
    await t.openInPause();
    if ((await t.settings()).easyMode !== on) await t.press('easy');
    await t.backToPlay();
    return hearts();
  };
  check('normal mode: 8 hearts', (await hearts()) === 8);
  await t.hook(() => window.__coinChase.setLives(5));
  check('turning Easy mode on adds 4 hearts', (await easy(true)) === 9, `${await hearts()}`);
  check('turning it off lowers them to 8', (await easy(false)) === 8, `${await hearts()}`);
  check('turning it on again in the same world attempt adds none', (await easy(true)) === 8, `${await hearts()}`);
  await t.hook(() => window.__coinChase.setLives(3));
  check('turning it off with fewer than 8 leaves them', (await easy(false)) === 3, `${await hearts()}`);
  await easy(true);
  await t.hook(() => window.__coinChase.setLives(1));
  await t.hook(() => window.__coinChase.hurt());
  const restarted = await t.until(async () => (await t.state())?.levelId === 'world:ice' && (await hearts()) === 12, 12000);
  check('losing the last heart in Easy mode starts the world again with 12', restarted, `${await hearts()}`);
  await t.wait(800);
  await t.shot('restart-12-hearts');
  await t.context.close();
}

// ----- Easy mode in every world and race tower -----

/**
 * The helpers' speed, the racers' speeds and the traps' warning, level by level, so that nothing built after
 * Easy mode was is left at the usual pace. The other warnings (crumbling ground, sandstorms, ladders, ghosts,
 * quicksand, the falling view) each have one piece of code for every level, checked in its own world below.
 */
async function easyChecks(browser) {
  const t = await open(browser, 'desktop', '?level=practice');
  const C = await config(t.page);
  const levels = await t.hook(async () => {
    const { levelIds, getLevel } = await import('/src/levels/index.ts');
    return levelIds()
      .filter((id) => !id.startsWith('test'))
      .map((id) => {
        const l = getLevel(id);
        return { id, race: !!l.race, helpers: l.helpers?.length ?? 0, traps: l.traps?.length ?? 0 };
      });
  });
  const easy = (on) => t.hook((v) => window.__coinChase.changeSettings({ easyMode: v }), on);
  const at = (id) => t.load(`?level=${id}&score=${levels.find((l) => l.id === id).race ? 100 : 0}`);

  const races = levels.filter((l) => l.race);
  check('easy: there is a race for every world, and the opening one', races.length >= 9, races.map((l) => l.id).join(' '));
  for (const { id } of races) {
    await at(id);
    await t.hook(() => window.__coinChase.race.skipCountdown());
    const read = async (on) => {
      await easy(on);
      await t.wait(250);
      return t.hook(() => window.__coinChase.world().racerSpeeds);
    };
    const usual = await read(false);
    const slower = await read(true);
    const back = await read(false);
    const ratios = slower.map((r, i) => r.speed / usual[i].speed);
    check(
      `easy: ${id}: every racer runs slower, and as before once it is off`,
      usual.length > 0 && ratios.every((r) => Math.abs(r - C.race.easySpeedMultiplier) < 0.001) && back.every((r, i) => r.speed === usual[i].speed),
      slower.map((r, i) => `${r.key} ${usual[i].speed.toFixed(0)} to ${r.speed.toFixed(0)}`).join(', '),
    );
  }

  /** The fastest any helper is seen walking, in pixels per second of game time. */
  const pace = () =>
    t.hook(async () => {
      const read = () => ({ x: window.__coinChase.elements().helpers.map((h) => h.x), t: window.__coinChase.desert().clockMs });
      let best = 0;
      for (let i = 0; i < 6; i++) {
        const a = read();
        await new Promise((r) => setTimeout(r, 250));
        const b = read();
        if (b.t > a.t) best = Math.max(best, ...b.x.map((x, k) => Math.abs(x - a.x[k]) / ((b.t - a.t) / 1000)));
      }
      return best;
    });
  for (const { id } of levels.filter((l) => l.helpers && !l.race)) {
    await at(id);
    await t.wait(300);
    const usual = await pace();
    await easy(true);
    await t.wait(300);
    const slower = await pace();
    await easy(false);
    check(`easy: ${id}: the helpers walk more slowly`, usual > 0 && Math.abs(slower / usual - C.helper.easySpeedMultiplier) < 0.05, `${usual.toFixed(1)} to ${slower.toFixed(1)} px/s`);
  }

  for (const { id } of levels.filter((l) => l.traps)) {
    await at(id);
    await easy(true);
    const warned = await lasts(t.page, () => window.__coinChase.elements().traps[0].phase, 'warn');
    await easy(false);
    check(`easy: ${id}: a trap warns for longer`, near(warned, C.trap.warnMs * C.trap.easyWarnMultiplier), `${ms(warned)}, normal ${C.trap.warnMs}`);
  }
  console.log(`      levels looked at: ${levels.length}; with helpers ${levels.filter((l) => l.helpers).length}, with traps ${levels.filter((l) => l.traps).length}`);
  await t.context.close();
}

// ----- Reduced motion -----

async function motionChecks(browser) {
  let t = await open(browser, 'desktop', '', { reducedMotion: 'reduce' });
  let s = await t.settings();
  check('on by default when the device asks for reduced motion', s.calm === true && s.reducedMotion === null);
  await t.press('settings');
  check('and the panel says so', /Reduced motion: on/.test(await words(t)));
  await t.press('motion');
  await t.load('');
  s = await t.settings();
  check('the player\'s own choice wins over the device, also after a reload', s.calm === false && s.reducedMotion === false);
  await t.context.close();

  t = await open(browser, 'desktop', '', { reducedMotion: 'no-preference' });
  s = await t.settings();
  check('off by default when the device does not ask', s.calm === false && s.reducedMotion === null);
  await t.press('settings');
  await t.press('motion');
  await t.load('');
  s = await t.settings();
  check('and on once the player chooses it', s.calm === true && s.reducedMotion === true);
  await t.context.close();

  // The scenery, with the view moving.
  for (const world of ['ice', 'normal', 'desert']) {
    const look = async (calm) => {
      const u = await open(browser, 'desktop', `?level=world:${world}`);
      await u.hook((on) => window.__coinChase.changeSettings({ reducedMotion: on }), calm);
      await u.wait(600);
      const a = await u.hook(() => window.__coinChase.scenery());
      const x = (await u.state()).x;
      await u.hook((to) => window.__coinChase.teleport(to, 420), x + 1500);
      await u.wait(1200);
      const b = await u.hook(() => window.__coinChase.scenery());
      await u.shot(`${world}-${calm ? 'calm' : 'moving'}`);
      await u.context.close();
      const far = a.far.map((v, i) => (v !== null && b.far[i] !== null ? Math.abs(b.far[i] - v) : null)).filter((v) => v !== null);
      const flakes = a.flakes.map((f, i) => Math.hypot(b.flakes[i].x - f.x, b.flakes[i].y - f.y));
      return { mid: Math.abs(b.mid - a.mid), far: Math.max(0, ...far), farSeen: far.length, flakes: Math.max(0, ...flakes) };
    };
    const still = await look(true);
    const moving = await look(false);
    check(`${world}: with reduced motion the background stays put as the view moves`, still.mid < 0.5 && still.far < 0.5 && still.flakes < 0.5, `hills ${still.mid.toFixed(1)}, far pieces ${still.far.toFixed(1)} of ${still.farSeen}, snow ${still.flakes.toFixed(1)}`);
    check(`${world}: without it the background drifts as before`, moving.mid > 20, `hills ${moving.mid.toFixed(0)}, snow ${moving.flakes.toFixed(0)}`);
  }
}

// ----- Every world, with both settings on -----

/** A browser whose pages all start with Easy mode and reduced motion on. */
const withBoth = (browser) => ({
  newContext: async (options) => {
    const context = await browser.newContext(options);
    await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [SETTINGS, BOTH]);
    return context;
  },
  contexts: () => browser.contexts(),
});

/**
 * Game time, in ms, that something in the page stays in one state: waits for it to enter `phase` and
 * then to leave it. `read` is the source of a function run in the page every frame.
 */
const lasts = (page, read, phase, limit = 40000) =>
  page.evaluate(
    ([source, wanted, ms]) =>
      new Promise((done) => {
        const get = (0, eval)(source);
        const clock = () => window.__coinChase.desert().clockMs;
        const end = performance.now() + ms;
        let before = get();
        let from = null;
        const tick = () => {
          const now = get();
          if (now === wanted && before !== wanted) from = clock();
          else if (from !== null && now !== wanted) return done(clock() - from);
          before = now;
          if (performance.now() < end) requestAnimationFrame(tick);
          else done(null);
        };
        tick();
      }),
    [String(read), phase, limit],
  );

const config = (page) => page.evaluate(async () => (await import('/src/config.ts')).CONFIG);
const near = (got, want, slack = 120) => got !== null && Math.abs(got - want) <= slack;
const ms = (v) => (v === null ? 'never seen' : `${v.toFixed(0)} ms`);

/** Each world's own effect: it still works, and takes its Easy and calm form. */
const EFFECTS = {
  async ice(t, C) {
    const warned = await lasts(t.page, () => window.__coinChase.elements().traps[0].phase, 'warn');
    check('ice: the icicle warns, for longer', near(warned, C.trap.warnMs * C.trap.easyWarnMultiplier), `${ms(warned)}, normal ${C.trap.warnMs}`);
  },
  async desert(t, C) {
    const storm = await t.hook(async () => (await import('/src/levels/desert.ts')).desertWorld.storms[0]);
    const want = storm.warnMs * C.desert.storm.warnMultiplier * C.desert.storm.easyWarnMultiplier;
    const warned = await lasts(t.page, () => window.__coinChase.desert().storms[0].phase, 'warn');
    check('desert: the sandstorm warns, for longer', near(warned, want), `${ms(warned)}, normal ${storm.warnMs * C.desert.storm.warnMultiplier}`);
    const pool = await t.hook(async () => (await import('/src/levels/desert.ts')).desertWorld.quicksand[0]);
    await t.hook(([x, y]) => window.__coinChase.teleport(x, y), [pool.x + pool.w / 2, pool.y]);
    await t.page.waitForFunction(() => window.__coinChase.desert().quicksand.in);
    const rate = await t.hook(async () => {
      const read = () => ({ d: window.__coinChase.desert().quicksand.depth, t: window.__coinChase.desert().clockMs });
      const a = read();
      await new Promise((r) => setTimeout(r, 600));
      const b = read();
      return (b.d - a.d) / ((b.t - a.t) / 1000);
    });
    const normal = pool.depth / (C.desert.quicksand.sinkMs / 1000);
    check('desert: quicksand still pulls, more slowly', Math.abs(rate - normal / C.desert.quicksand.easySinkMultiplier) < normal * 0.08, `${rate.toFixed(1)} px/s, normal ${normal.toFixed(1)}`);
  },
  async normal(t, C) {
    const piece = await t.hook(() => window.__coinChase.elements().crumbling[0]);
    const read = `() => window.__coinChase.elements().crumbling.find((q) => q.id === '${piece.id}').state`;
    const timed = t.page.evaluate(
      (source) =>
        new Promise((done) => {
          const get = (0, eval)(source);
          const clock = () => window.__coinChase.desert().clockMs;
          let from = null;
          const tick = () => {
            if (from === null && get() === 'cracking') from = clock();
            if (from !== null && get() === 'broken') return done(clock() - from);
            requestAnimationFrame(tick);
          };
          tick();
        }),
      read,
    );
    await t.hook(([x, y]) => window.__coinChase.teleport(x, y), [piece.x + piece.w / 2, piece.y]);
    const held = await timed;
    check('countryside: old planks crack before they break, for longer', near(held, C.crumble.crackMs * C.crumble.easyCrackMultiplier), `${ms(held)}, normal ${C.crumble.crackMs}`);
    const speed = await t.hook(async () => {
      const read = () => ({ x: window.__coinChase.elements().helpers[0].x, t: window.__coinChase.desert().clockMs });
      let best = 0;
      for (let i = 0; i < 5; i++) {
        const a = read();
        await new Promise((r) => setTimeout(r, 300));
        const b = read();
        best = Math.max(best, Math.abs(b.x - a.x) / ((b.t - a.t) / 1000));
      }
      return best;
    });
    const route = await t.hook(async () => (await import('/src/levels/normal.ts')).normalWorld.helpers[0].speed ?? 1);
    check('countryside: the helpers walk more slowly', Math.abs(speed - C.helper.speed * route * C.helper.easySpeedMultiplier) < 4, `${speed.toFixed(1)} px/s, normal ${C.helper.speed * route}`);
  },
  async falling(t, C) {
    await t.hook(() => window.__coinChase.teleport(1000, 420));
    await t.wait(500);
    await t.page.keyboard.down('Space');
    await t.page.keyboard.down('ArrowRight');
    await t.page.waitForFunction(() => window.__coinChase.falling().drop !== null, null, { timeout: 8000 });
    const a = await t.hook(() => window.__coinChase.falling());
    await t.wait(700);
    const b = await t.hook(() => window.__coinChase.falling());
    await t.page.keyboard.up('ArrowRight');
    await t.page.keyboard.up('Space');
    const want = C.falling.scrollSpeed * C.falling.reducedMotionSpeedFactor * C.falling.easySpeedFactor;
    check('falling: the view scrolls down the drop, more slowly', Math.abs(a.speed - want) < 1 && b.camera.y > a.camera.y, `${a.speed.toFixed(1)} px/s, normal ${C.falling.scrollSpeed}; view ${a.camera.y.toFixed(0)} to ${b.camera.y.toFixed(0)}`);
  },
  async ladder(t, C) {
    await t.hook(() => window.__coinChase.teleport(3900, 1900 - 3 * 170));
    const data = await t.hook(async () => (await import('/src/levels/ladder.ts')).ladderWorld);
    const roll = JSON.stringify(data).match(/"warnMs":(\d+)/);
    const base = roll ? Number(roll[1]) : C.ladders.warnMs;
    const warned = await lasts(t.page, () => window.__coinChase.ladders().find((q) => q.id === 'roll').state, 'warn');
    check('ladder: the rolling ladder warns, for longer', near(warned, base * C.ladders.easyWarnMultiplier), `${ms(warned)}, normal ${base}`);
    await t.page.waitForFunction(() => window.__coinChase.ladders().find((q) => q.id === 'roll').state === 'warn', null, { timeout: 40000 });
    const wobbling = await t.hook(() => window.__coinChase.ladders().find((q) => q.id === 'roll').wobbling);
    check('ladder: and it warns without wobbling', wobbling === false);
  },
  async scary(t, C) {
    const id = await t.hook(() => window.__coinChase.ghosts()[0].id);
    const g = await t.hook(() => window.__coinChase.ghosts()[0]);
    await t.hook(([x]) => window.__coinChase.teleport(x - 400, 420), [g.x]);
    const told = await lasts(t.page, `() => window.__coinChase.ghosts().find((q) => q.id === '${id}').phase`, 'tell');
    check('scary: a ghost warns before turning solid, for longer', near(told, C.ghosts.tellMs * C.ghosts.easyTellMultiplier), `${ms(told)}, normal ${C.ghosts.tellMs}`);
    const dark = await t.hook(() => window.__coinChase.dark());
    check('scary: the dark and the circle of light are there', dark.on && dark.hero.radius > 150);
  },
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };
/** The phone's window, played with keys; touch is covered by the world's own phone stretch. */
const PHONE_KEYS = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE_TOUCH = { ...PHONE_KEYS, hasTouch: true, isMobile: true };

/** The cube's effect needs that world's own driver, which knows the way to a switch. */
async function cubeEffect(browser, size, view) {
  const w = require('./playtest-cube.cjs');
  const d = await w.open(withBoth(browser), size, view, '?level=world:cube', false);
  await settingsOn(`cube ${size}`, d.page);
  await d.walk(1800 + 52 * 2.5 - 24, { tolerance: 10 });
  await d.wait(900);
  await d.page.evaluate(() => {
    window.__faded = false;
    const tick = () => {
      if (window.__coinChase.cube().some((q) => q.fading)) window.__faded = true;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const first = () => d.page.evaluate(() => window.__coinChase.cube().find((q) => q.id === 'first'));
  const before = (await first()).orientation;
  const turned = await d.turnOnce('first');
  const after = await first();
  const faded = await d.page.evaluate(() => window.__faded);
  check('cube: a room turns with a quick fade, not a spin', turned && faded && after.orientation !== before && !after.turning, `orientation ${before} to ${after.orientation}, faded ${faded}`);
  await d.shot('effect');
  await d.context.close();
}

/** Runs one of a world playtest's functions; a crash is one failure, and the rest still run. */
const step = async (name, fn) => {
  console.log(`  - ${name}`);
  try {
    await fn();
  } catch (e) {
    check(`${name} ran to the end`, false, e.message.split('\n')[0]);
    if (process.env.DEBUG) console.log(e.stack);
  }
};

async function settingsOn(name, page) {
  const s = await page.evaluate(() => ({ ...window.__coinChase.settings(), lives: window.__coinChase.getState()?.lives }));
  check(`${name}: both settings are on`, s.easyMode && s.calm && s.lives === 12, `easy ${s.easyMode}, calm ${s.calm}, ${s.lives} hearts`);
}

async function effect(browser, name, size, query) {
  const t = await open(withBoth(browser), size, query);
  await settingsOn(`${name} ${size}`, t.page);
  await EFFECTS[name](t, await config(t.page));
  await t.shot(`effect-${name}`);
  await t.context.close();
}

async function runWorld(browser, name, size) {
  const forced = withBoth(browser);
  const view = size === 'desktop' ? DESKTOP : PHONE_KEYS;
  const query = `?level=world:${name}`;
  if (name === 'mansion') {
    const m = require('./playtest-mansion.cjs');
    await step('the whole Manor: hall, floors, secrets, race lost and won', () => m.journey(forced, view));
    if (size === 'phone') await step('by touch', () => m.phone(forced));
    return;
  }
  await step(`${name}: its effect`, () => (name === 'cube' ? cubeEffect(browser, size, view) : effect(browser, name, size, query)));
  if (name === 'ice') {
    const ice = require('./playtest-ice.cjs');
    const race = require('./playtest-race.cjs');
    const run = async (options, touch, fn) => {
      const desk = await ice.open(forced, size, options);
      const d = await ice.driver(desk.page, desk.context, touch);
      await fn(d, desk);
      await desk.context.close();
    };
    await step('ice: the route', () => run(view, false, (d) => ice.route(d)));
    await step('ice: 100 points', () => run(view, false, (d, desk) => ice.budget(d, desk.page)));
    await step('ice: race lost and won', () => race.thief(forced, size));
    await step('ice: a full climb', () => race.fullRun(forced, `ice-${size}`, '?level=race:ice&score=100', race.iceSteps, 170, []));
    if (size === 'phone') await step('ice: by touch', () => run(PHONE_TOUCH, true, (d) => ice.basics(d, 'phone')));
    return;
  }
  const w = require(`./playtest-${name}.cjs`);
  if (name === 'normal') {
    const d = await w.open(forced, size, undefined, false);
    await step('countryside: the road', () => w.mainRun(d));
    await step('countryside: 100 points', () => w.hundred(d));
    await step('countryside: race lost', () => w.race(d));
    await step('countryside: race climbed and won', () => w.climbRace(d));
    await d.close();
    if (size === 'phone') {
      const p = await w.open(forced, 'phone');
      await step('countryside: by touch', () => w.phone(p));
      await p.close();
    }
    return;
  }
  const d = await w.open(forced, size, view, query, false);
  await step(`${name}: the route`, () => w.route(d));
  await step(`${name}: 100 points`, () => w.budget(d));
  await step(`${name}: race won and lost`, () => w.race(d));
  await d.context.close();
  if (size === 'phone') {
    const p = await w.open(forced, size, PHONE_TOUCH, query, true);
    await step(`${name}: by touch`, () => w.phone(p));
    await p.context.close();
  }
}

/** The checks and page errors a part adds: its own, and those of the world playtests it calls. */
function tally(name) {
  const sources = [{ results, errors }];
  const modules = { ice: ['ice', 'race'] }[name] ?? [name];
  for (const m of modules) sources.push(require(`./playtest-${m}.cjs`));
  const from = sources.map((s) => [s.results.length, s.errors.length]);
  return () => {
    const got = sources.flatMap((s, i) => s.results.slice(from[i][0]));
    const bad = sources.flatMap((s, i) => s.errors.slice(from[i][1]));
    return { passed: got.filter(Boolean).length, failed: got.length - got.filter(Boolean).length, bad };
  };
}

const WORLDS = ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary', 'mansion'];

(async () => {
  fs.mkdirSync(path.join(SHOTS, process.env.SHOTS_SUB), { recursive: true });
  const browser = await chromium.launch();
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const sizes = process.env.SIZE ? [process.env.SIZE] : ['desktop', 'phone'];
  const want = (name) => !only || only.includes(name);
  const own = async (name, fn) => {
    if (!want(name)) return;
    console.log(`--- ${name}`);
    await step(name, fn);
    for (const context of browser.contexts()) await context.close();
  };
  await own('panel', async () => {
    for (const size of sizes) await panelChecks(browser, size);
  });
  await own('saved', () => saved(browser));
  await own('sound', () => sound(browser));
  await own('lives', () => lives(browser));
  await own('easy', () => easyChecks(browser));
  await own('motion', () => motionChecks(browser));
  let fromWorlds = { passed: 0, failed: 0 };
  for (const name of WORLDS) {
    if (!want(name)) continue;
    for (const size of sizes) {
      console.log(`--- ${name}, ${size}, Easy mode and reduced motion on`);
      const count = tally(name);
      await runWorld(browser, name, size);
      for (const context of browser.contexts()) await context.close();
      let { passed, failed, bad } = count();
      const clean = bad.length === 0;
      check(`${name} ${size}: no console or page errors`, clean, bad.slice(0, 3).join(' | '));
      passed += clean ? 1 : 0;
      failed += clean ? 0 : 1;
      worldCounts.push(`${name} ${size}: ${passed} passed, ${failed} failed`);
      console.log(`      ${worldCounts.at(-1)}`);
      fromWorlds = { passed: fromWorlds.passed + passed, failed: fromWorlds.failed + failed };
    }
  }
  await browser.close();
  check('no console or page errors in the settings checks', errors.length === 0, errors.slice(0, 5).join(' | '));

  // Every check: this script's and the world playtests'.
  const modules = ['ice', 'race', ...WORLDS.slice(1)].map((m) => require(`./playtest-${m}.cjs`));
  const all = [...results, ...modules.flatMap((m) => m.results)];
  const failed = all.filter((ok) => !ok).length;
  if (worldCounts.length) console.log(`\nWith both settings on:\n  ${worldCounts.join('\n  ')}`);
  console.log(`\n${all.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
