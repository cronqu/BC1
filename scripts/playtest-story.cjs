/*
 * Browser playtest of the story scenes, the fly-over before a level, and sound.
 * Usage: node scripts/playtest-story.cjs [base URL] [stories,skip,intros,race,ends,sound,shots]
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const ONLY = (process.argv[3] || 'stories,skip,intros,race,ends,sound,shots,captions,calm').split(',');
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const SETTINGS = 'coin-chase-settings';
const STORIES = ['openingRace:won', 'openingRace:lost', 'world:ice:start', 'race:ice:start', 'world:ice:end'];
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, size = 'desktop', url = '/', { init, scale = 1 } = {}) {
  const context = await browser.newContext({ deviceScaleFactor: scale, ...SIZES[size] });
  await pinMaya(context);
  await context.addInitScript(() => window.sessionStorage.setItem('coin-chase-dev-break', 'off')); // get-ready break: playtest-break.cjs
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(BASE + url);

  const hook = (fn, arg) => page.evaluate(fn, arg);
  const menu = () => hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const state = () => hook(() => window.__coinChase?.getState() ?? null);
  const session = () => hook(() => window.__coinChase.session());
  const peek = () => hook(() => window.__coinChase?.peek() ?? null);
  const sound = () => hook(() => window.__coinChase.audio.state());
  const race = () => hook(() => window.__coinChase.race.state());
  const until = async (test, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test().catch(() => false)) return true;
      await page.waitForTimeout(40);
    }
    return false;
  };
  const scene = async (key, ms = 8000) => {
    if (!(await until(async () => (await menu())?.scene === key, ms))) {
      throw new Error(`no scene ${key}, at ${(await menu())?.scene ?? 'a level'}`);
    }
    await page.waitForTimeout(150);
    return menu();
  };
  const storyScene = async (id, ms = 8000) => {
    const ok = await until(async () => (await menu())?.storyId === id, ms);
    await page.waitForTimeout(120);
    return ok;
  };
  const playing = (levelId, ms = 8000) =>
    until(async () => (await state())?.levelId === levelId && !(await state()).peeking && (await menu()) === null, ms);
  const peeking = (ms = 8000) => until(async () => (await peek()) !== null, ms);
  const press = async (id) => {
    const now = await menu();
    const button = now.buttons.find((b) => b.id === id);
    if (!button) throw new Error(`no button "${id}" on ${now.scene}`);
    if (size === 'phone') await page.touchscreen.tap(button.x, button.y);
    else {
      for (let i = 0; i <= now.buttons.length && (await menu()).focus !== id; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(150);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  return { context, page, hook, menu, state, session, peek, sound, race, until, scene, storyScene, playing, peeking, press, shot };
}

/** What a player could lose or gain. Random parts (slide order, portal spot) are left out. */
async function gameFacts(t) {
  const { state: s } = await t.session();
  return JSON.stringify({
    score: s.score,
    lives: s.lives,
    entryScore: s.scoreAtWorldEntry,
    world: s.worldIndex,
    playTime: s.stats.playTimeMs,
    coins: s.stats.coinsCollected,
    lost: s.stats.livesLost,
    entered: s.progress.entered,
    collected: s.progress.collectedCoinIds,
    stash: s.progress.stashTaken,
    safe: s.progress.safeGround,
    race: s.progress.raceActive,
  });
}

/** The save in slot 1 without its time stamp and random parts. */
const savedGame = (t) =>
  t.hook(() => {
    const save = JSON.parse(window.localStorage.getItem('coin-chase-slot-0') || 'null');
    if (!save) return 'none';
    delete save.savedAt;
    delete save.state.slides;
    delete save.state.mansion.styleOrder; // shuffled for every new game
    if (save.state.progress.portal) delete save.state.progress.portal.spot;
    return JSON.stringify(save);
  });

// ----- Each story by itself -----

async function stories(browser) {
  await Promise.all(
    [...STORIES, 'world:desert:start'].map(async (id) => {
      const t = await open(browser, 'desktop', `/?scene=Story&story=${id}`);
      const now = await t.scene('Story');
      const started = Date.now() - now.elapsed;
      const ended = await t.until(async () => (await t.menu())?.scene === 'Title', 25_000);
      const took = (Date.now() - started) / 1000;
      check(
        `story ${id} plays and ends by itself`,
        now.storyId === id && ended && took >= now.length / 1000 - 0.5 && took < 15.5,
        `${(now.length / 1000).toFixed(1)} s long, ended after ${took.toFixed(1)} s`,
      );
      await t.context.close();
    }),
  );
}

async function skip(browser) {
  const url = '/?scene=Story&story=world:ice:start';
  let t = await open(browser, 'desktop', url);
  await t.scene('Story');
  await t.page.keyboard.press('k');
  await t.page.waitForTimeout(150);
  check('a stray key in the first moment does not skip a story', (await t.menu())?.scene === 'Story');
  await t.until(async () => (await t.menu()).elapsed > 1200);
  await t.page.keyboard.press('k');
  check('Skip works by key', await t.until(async () => (await t.menu())?.scene === 'Title', 1000));
  await t.page.goto(BASE + url);
  await t.scene('Story');
  await t.page.keyboard.press('Enter');
  check('Skip works at once on the focused button', await t.until(async () => (await t.menu())?.scene === 'Title', 900));
  await t.context.close();

  t = await open(browser, 'phone', url);
  let now = await t.scene('Story');
  const button = now.buttons.find((b) => b.id === 'skip');
  check('phone: the story Skip button is at least 48 CSS px', Math.min(button.w, button.h) >= 47.9, `${button.w.toFixed(0)}x${button.h.toFixed(0)}`);
  await t.page.touchscreen.tap(button.x, button.y);
  check('phone: tapping Skip skips at once', await t.until(async () => (await t.menu())?.scene === 'Title', 900));
  await t.page.goto(BASE + url);
  await t.scene('Story');
  await t.until(async () => (await t.menu()).elapsed > 1200);
  await t.page.touchscreen.tap(300, 250);
  check('phone: a tap anywhere skips after a moment', await t.until(async () => (await t.menu())?.scene === 'Title', 1000));
  await t.context.close();
}

// ----- World and opening intros: story, then the fly-over -----

/** Opening race done, a slide ridden, saved in slot 1, and Continue on the reveal about to be pressed. */
async function toWorldDoor(browser, size) {
  const t = await open(browser, size, '/?scene=Slides');
  await t.scene('Slides');
  await t.hook(() => {
    window.localStorage.clear();
    window.__coinChase.useSlot(0);
  });
  await t.press('slide-2');
  await t.until(async () => (await t.menu()).phase === 'reveal', 10_000);
  await t.page.waitForTimeout(200);
  // Slide values are shuffled, so give every run the same score to compare.
  await t.hook(() => window.__coinChase.setScore(10));
  await t.press('continue');
  await t.storyScene('world:ice:start');
  return t;
}

async function intros(browser) {
  // Watched all the way.
  let t = await toWorldDoor(browser, 'desktop');
  check('entering the Ice world for the first time starts its story', (await t.menu())?.storyId === 'world:ice:start');
  check('the story track plays', (await t.sound()).track === 'story', (await t.sound()).track);
  const storyFrom = Date.now() - (await t.menu()).elapsed;
  check('the fly-over follows the story', await t.peeking(16_000));
  let p = await t.peek();
  const peekFrom = Date.now() - p.elapsed;
  check(
    'the world fly-over has 3 to 5 stops, 6 to 9 seconds, and the world name',
    p.stops >= 3 && p.stops <= 5 && p.totalMs >= 6000 && p.totalMs <= 9000 && p.title === 'Frostfern Heights',
    `${p.stops} stops, ${(p.totalMs / 1000).toFixed(1)} s`,
  );
  check('the story track carries on over the fly-over', (await t.sound()).track === 'story');
  const start = await t.state();
  // Stand the hero on a helper and on "100 points" while the camera is away: neither counts yet.
  await t.hook(() => window.__coinChase.teleport(4700, 420));
  const captions = new Set();
  let farthest = 0;
  let steady = true;
  while ((p = await t.peek())) {
    if (p.caption) captions.add(p.caption);
    farthest = Math.max(farthest, p.camera.x);
    const s = await t.state();
    steady &&= s.lives === start.lives && s.score === start.score && !s.alerting && s.peeking;
    if (p.elapsed > p.totalMs - 1500) break;
    await t.page.waitForTimeout(120);
  }
  await t.hook((at) => window.__coinChase.teleport(at.x, at.y), { x: start.x, y: start.y });
  check('the camera flies across the level', farthest > 9000, `reached x ${farthest.toFixed(0)}`);
  check('it shows a caption at each stop', captions.size === 5, [...captions].join(' / '));
  check('nothing can hurt the hero or call the thief during it', steady);
  check('the level then starts', await t.playing('world:ice', 6000));
  const total = (Date.now() - storyFrom) / 1000;
  check('story and fly-over together stay under 20 seconds', total < 20.5, `${total.toFixed(1)} s, fly-over ${((Date.now() - peekFrom) / 1000).toFixed(1)} s`);
  const watched = await gameFacts(t);
  const watchedSave = await savedGame(t);
  await t.page.waitForTimeout(150);
  const at = await t.state();
  const camera = (await t.hook(() => window.__coinChase.elements())).camera;
  check('the camera ends on the hero', at.x > camera.x && at.x < camera.x + camera.width, `hero ${at.x.toFixed(0)}, camera ${camera.x.toFixed(0)}`);
  check('the level track takes over', (await t.sound()).track === 'ice', (await t.sound()).track);
  await t.page.keyboard.down('ArrowRight');
  await t.page.waitForTimeout(400);
  await t.page.keyboard.up('ArrowRight');
  check('the controls work straight away', (await t.state()).x > at.x + 30);

  // Reload inside the world: neither plays again.
  await t.page.goto(BASE);
  await t.scene('Title');
  await t.press('play');
  await t.scene('Slots');
  await t.press('continue-0');
  const direct = await t.playing('world:ice', 3000);
  check('after a reload inside the world there is no story and no fly-over', direct && (await t.peek()) === null);
  await t.context.close();

  // Skipped during the story, and skipped during the fly-over.
  t = await toWorldDoor(browser, 'desktop');
  await t.page.keyboard.press('Enter');
  check('one Skip on the story goes straight to the level', await t.playing('world:ice', 2000));
  check('skipping the story changes nothing in the game', (await gameFacts(t)) === watched, await gameFacts(t));
  check('skipping leaves the same save', (await savedGame(t)) === watchedSave);
  await t.context.close();

  t = await toWorldDoor(browser, 'desktop');
  await t.peeking(16_000);
  await t.until(async () => (await t.peek()).elapsed > 2500);
  await t.page.keyboard.press('Enter');
  check('Skip on the fly-over starts the level', await t.playing('world:ice', 1500));
  const skipped = await t.state();
  const cam = (await t.hook(() => window.__coinChase.elements())).camera;
  check('the camera is back on the hero after a skip', skipped.x > cam.x && skipped.x < cam.x + cam.width);
  check('skipping the fly-over changes nothing in the game', (await gameFacts(t)) === watched);
  check('skipping the fly-over leaves the same save', (await savedGame(t)) === watchedSave);
  await t.context.close();

  // Phone: the fly-over fits, and a tap skips it.
  t = await toWorldDoor(browser, 'phone');
  await t.until(async () => (await t.menu()).elapsed > 1500);
  // Let the story finish, so that the fly-over is reached.
  await t.peeking(16_000);
  await t.page.waitForTimeout(1500);
  p = await t.peek();
  check('phone: the fly-over Skip button is at least 48 CSS px and on screen', Math.min(p.skip.w, p.skip.h) >= 47.9 && p.skip.x + p.skip.w / 2 <= 844 && p.skip.y - p.skip.h / 2 >= 0, `${p.skip.w.toFixed(0)}x${p.skip.h.toFixed(0)}`);
  await t.shot('story-peek-phone');
  await t.page.touchscreen.tap(p.skip.x, p.skip.y);
  check('phone: tapping Skip on the fly-over starts the level', await t.playing('world:ice', 1500));
  await t.context.close();

  // The opening race: intro, fly-over, then the countdown.
  t = await open(browser, 'desktop', '/?scene=Intro');
  await t.scene('Intro');
  check('the intro plays the story track', (await t.sound()).track === 'story' || (await t.sound()).track === 'storyTense');
  await t.until(async () => (await t.menu()).elapsed > 3500);
  check('the music turns when the thief appears', (await t.sound()).track === 'storyTense', (await t.sound()).track);
  check('watching the intro leads to a fly-over of the race', await t.peeking(16_000));
  p = await t.peek();
  check('the race fly-over takes 3 to 4 seconds', p.totalMs >= 3000 && p.totalMs <= 4000, `${p.stops} stops, ${(p.totalMs / 1000).toFixed(1)} s`);
  await t.page.waitForTimeout(1500);
  check('the countdown waits for the fly-over', (await t.race()).countdown === '3' && (await t.race()).phase === 'countdown');
  check('then the race starts its countdown', await t.playing('openingRace', 5000));
  check('the opening race plays the town track', (await t.sound()).track === 'town', (await t.sound()).track);
  check('and it counts down to Go', await t.until(async () => (await t.race()).phase === 'running', 5000));
  await t.context.close();

  t = await open(browser, 'desktop', '/?scene=Intro');
  await t.scene('Intro');
  await t.page.keyboard.press('Enter');
  check('skipping the intro goes straight to the race', (await t.playing('openingRace', 1500)) && (await t.peek()) === null);
  await t.context.close();

  t = await open(browser, 'desktop', '/?level=world:ice');
  check('a development shortcut has no story or fly-over', (await t.playing('world:ice', 3000)) && (await t.peek()) === null);
  await t.page.goto(`${BASE}/?level=world:ice&peek=1`);
  check('"&peek=1" forces the fly-over', await t.peeking(3000));
  await t.context.close();
}

// ----- The thief race: called, lost, reloaded -----

async function toAlert(browser) {
  const t = await open(browser, 'desktop', '/?level=world:ice&score=99');
  await t.playing('world:ice');
  await t.hook(() => window.__coinChase.useSlot(0));
  await t.page.waitForTimeout(900);
  await t.hook(() => window.__coinChase.collectCoin(window.__coinChase.elements().coins[0].id));
  await t.storyScene('race:ice:start', 6000);
  return t;
}

async function raceStart(browser) {
  let t = await toAlert(browser);
  check('after the alert the race story plays', (await t.menu())?.storyId === 'race:ice:start');
  check('with the sneaky track', (await t.sound()).track === 'storyTense');
  check('then a fly-over of the tower', await t.peeking(12_000));
  const p = await t.peek();
  check('the tower fly-over takes 3 to 4 seconds', p.totalMs >= 3000 && p.totalMs <= 4000, `${p.stops} stops, ${(p.totalMs / 1000).toFixed(1)} s`);
  check('then the race counts down', (await t.playing('race:ice', 6000)) && (await t.race()).phase === 'countdown');
  check('the thief race plays the race track', (await t.sound()).track === 'race', (await t.sound()).track);
  const watched = await gameFacts(t);
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(40));
  await t.hook(() => window.__coinChase.race.skipCountdown());
  check('the thief wins this one', await t.until(async () => (await t.race())?.phase === 'beat', 9000));
  check('the losing jingle plays', (await t.sound()).jingles.includes('lose'));
  await t.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
  const again = await t.until(async () => (await t.race())?.phase === 'countdown', 6000);
  check('a lost race restarts with no story and no fly-over', again && (await t.menu()) === null && (await t.peek()) === null);

  await t.page.goto(BASE);
  await t.scene('Title');
  await t.press('play');
  await t.scene('Slots');
  await t.press('continue-0');
  const direct = await t.playing('race:ice', 3000);
  check('a reload in the middle of the race has no story and no fly-over', direct && (await t.peek()) === null);
  await t.context.close();

  t = await toAlert(browser);
  await t.page.keyboard.press('Enter');
  check('skipping the race story goes straight to the countdown', (await t.playing('race:ice', 2000)) && (await t.race()).phase === 'countdown');
  check('skipping it changes nothing in the game', (await gameFacts(t)) === watched, await gameFacts(t));
  await t.context.close();
}

// ----- Stories after a race -----

async function ends(browser) {
  for (const [label, speed, won] of [['won', 0.02, true], ['lost', 40, false]]) {
    const t = await open(browser, 'desktop', '/?level=openingRace');
    await t.playing('openingRace');
    await t.hook((v) => window.__coinChase.race.setSpeedMultiplier(v), speed);
    await t.hook(() => window.__coinChase.race.skipCountdown());
    if (won) {
      const roof = await t.hook(() => {
        const { race } = window.__coinChase.levelInfo();
        return race.finish.y + race.finish.h;
      });
      await t.page.waitForTimeout(300);
      await t.hook((y) => window.__coinChase.teleport(195, y), roof);
    }
    await t.until(async () => (await t.race())?.phase === 'over', 15_000);
    check(`opening race ${label}: the jingle plays`, (await t.sound()).jingles.includes(won ? 'win' : 'lose'));
    await t.page.waitForTimeout(900);
    await t.page.keyboard.press('Enter');
    check(`opening race ${label}: its end story plays`, await t.storyScene(`openingRace:${label}`, 3000));
    await t.page.keyboard.press('Enter');
    check(`opening race ${label}: then the slides`, !!(await t.scene('Slides', 3000)));
    await t.context.close();
  }

  const finish = async (watch) => {
    const t = await open(browser, 'desktop', '/?level=race:ice&score=100');
    await t.playing('race:ice');
    await t.hook(() => window.__coinChase.race.setSpeedMultiplier(0.02));
    await t.hook(() => window.__coinChase.race.skipCountdown());
    await t.page.waitForTimeout(300);
    await t.hook(() => {
      const { finish: f } = window.__coinChase.levelInfo().race;
      window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
    });
    await t.until(async () => (await t.race())?.phase === 'over', 6000);
    await t.page.waitForTimeout(900);
    await t.page.keyboard.press('Enter');
    const shown = await t.storyScene('world:ice:end', 3000);
    if (!watch) await t.page.keyboard.press('Enter');
    const onward = await t.storyScene('world:desert:start', watch ? 15_000 : 3000);
    // Play time differs from run to run by how long the race took.
    const facts = JSON.parse(await gameFacts(t));
    delete facts.playTime;
    await t.context.close();
    return { shown, onward, facts: JSON.stringify(facts) };
  };
  const watched = await finish(true);
  const skipped = await finish(false);
  check('winning the thief race plays the world end story', watched.shown && skipped.shown);
  check('after it the Desert start story follows', watched.onward && skipped.onward);
  check('watching or skipping it gives the same game', watched.facts === skipped.facts, watched.facts);
}

// ----- Sound -----

async function sound(browser) {
  let t = await open(browser, 'desktop');
  await t.scene('Title');
  await t.page.keyboard.press('ArrowRight');
  check('after the first key press sound is running', await t.until(async () => (await t.sound()).context === 'running', 3000), (await t.sound()).context);
  const first = await t.sound();
  await t.page.waitForTimeout(1500);
  const later = await t.sound();
  check('the title track is playing and notes keep being queued', later.track === 'title' && later.sounding === 'title' && later.scheduled > first.scheduled, `${later.scheduled} notes`);
  check('default volumes', later.musicVolume === 0.6 && later.effectsVolume === 0.8 && later.muted === false);

  await t.press('settings');
  const panel = await t.menu();
  check('the title has sound settings', ['music-down', 'music-up', 'effects-down', 'effects-up', 'mute'].every((id) => panel.buttons.some((b) => b.id === id)));
  await t.press('music-down');
  await t.press('effects-down');
  await t.press('effects-down');
  await t.press('mute');
  await t.shot('story-sound-title');
  const set = await t.sound();
  check('the settings change', set.musicVolume === 0.4 && set.effectsVolume === 0.4 && set.muted, `${set.musicVolume} ${set.effectsVolume} ${set.muted}`);
  const stored = await t.hook((k) => window.localStorage.getItem(k), SETTINGS);
  await t.page.reload();
  await t.scene('Title');
  const after = await t.sound();
  check('they persist across a reload, apart from the saves', after.musicVolume === 0.4 && after.effectsVolume === 0.4 && after.muted, stored);
  await t.press('settings');
  await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(150);
  check('Escape closes the settings panel', (await t.menu()).buttons.some((b) => b.id === 'play'));

  // Pause menu, by keyboard.
  await t.page.goto(`${BASE}/?level=world:ice`);
  await t.playing('world:ice');
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(600);
  check('jumping makes a sound', ((await t.sound()).effects.jump ?? 0) >= 1);
  await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(250);
  check('pausing lowers the music', (await t.sound()).paused);
  const key = async (code) => {
    await t.page.keyboard.press(code);
    await t.page.waitForTimeout(80);
  };
  await key('ArrowUp'); // wraps round to Settings, the last line of the pause menu
  await key('Enter');
  await key('Enter'); // the panel starts on "music up"
  await key('ArrowDown'); // effects up
  await key('ArrowDown'); // mute
  await key('Enter');
  const row = await t.sound();
  check('the pause menu settings work for sound by keyboard', row.musicVolume === 0.6 && !row.muted, `${row.musicVolume} ${row.muted}`);
  await t.shot('story-sound-pause');
  await t.page.keyboard.press('Escape'); // closes the panel
  await t.page.waitForTimeout(150);
  check('closing the panel leaves the game paused', (await t.sound()).paused && (await t.hook(() => window.__coinChase.settings().panel)) === null);
  await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(150);
  check('resuming brings the music back', !(await t.sound()).paused);
  await t.context.close();

  // Phone, by touch.
  t = await open(browser, 'phone');
  await t.scene('Title');
  await t.press('settings');
  const small = (await t.menu()).buttons.filter((b) => b.w < 55.9 || b.h < 55.9);
  check('phone: the settings buttons are at least 56 CSS px', small.length === 0, small.map((b) => `${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`).join());
  await t.press('music-up');
  check('phone: the title sound panel works by touch', (await t.sound()).musicVolume === 0.8);
  check('phone: a tap starts the sound', await t.until(async () => (await t.sound()).context === 'running', 3000));
  await t.shot('story-sound-title-phone');
  await t.page.goto(`${BASE}/?level=world:ice`);
  await t.playing('world:ice');
  const spot = async (x, y) => {
    const view = await t.hook(() => window.__coinChase.levelInfo().view);
    const box = await t.page.locator('canvas').boundingBox();
    const k = box.width / view.width;
    return { x: box.x + (view.width / 2 + x) * k, y: box.y + (view.height / 2 + y) * k, k };
  };
  const pause = await t.hook(() => window.__coinChase.levelInfo().buttons.find((b) => b.name === 'pause'));
  const view = await t.hook(() => window.__coinChase.levelInfo().view);
  let p = await spot(pause.x - view.width / 2, pause.y - view.height / 2);
  await t.page.touchscreen.tap(p.x, p.y);
  await t.page.waitForTimeout(300);
  await t.shot('story-sound-pause-phone');
  p = await spot(0, 219); // the Settings line of the pause menu
  await t.page.touchscreen.tap(p.x, p.y);
  await t.page.waitForTimeout(200);
  const inPause = (await t.hook(() => window.__coinChase.settings().panel))?.buttons ?? [];
  const tap = async (id) => {
    const at = inPause.find((q) => q.id === id);
    await t.page.touchscreen.tap(at.x, at.y);
    await t.page.waitForTimeout(150);
  };
  await t.shot('story-sound-settings-phone');
  await tap('music-up');
  const up = await t.sound();
  await tap('mute');
  check('phone: the pause menu settings work for sound by touch', up.musicVolume === 1 && (await t.sound()).muted, `${up.musicVolume}`);
  check('phone: their buttons are at least 56 CSS px', inPause.length > 0 && inPause.every((q) => q.w >= 55.9 && q.h >= 55.9) && 78 * p.k >= 55.9, `${(78 * p.k).toFixed(1)}`);
  await t.context.close();

  // No Web Audio at all.
  const before = errors.length;
  t = await open(browser, 'desktop', '/', {
    init: () => {
      delete window.AudioContext;
      delete window.webkitAudioContext;
    },
  });
  await t.scene('Title');
  await t.press('play');
  await t.scene('Slots');
  await t.press('new-0');
  await t.scene('Customize');
  await t.press('start');
  await t.scene('Intro');
  await t.press('skip');
  const on = await t.playing('openingRace', 5000);
  await t.until(async () => (await t.race()).phase === 'running', 6000);
  await t.page.keyboard.press('Space');
  await t.page.waitForTimeout(400);
  check('without Web Audio the game plays on in silence', on && (await t.sound()).context === 'none' && errors.length === before);
  await t.context.close();
}

// ----- Screenshots to look over -----

async function shots(browser) {
  const frames = {
    'openingRace:won': [3000, 6000], 'openingRace:lost': [3000, 6000], 'world:ice:start': [2400, 6800],
    'race:ice:start': [2800, 5700], 'world:ice:end': [3200, 6800],
  };
  await Promise.all(
    Object.entries(frames).map(async ([id, times]) => {
      const name = `story-${id.replace(/:/g, '-')}`;
      const t = await open(browser, 'desktop', `/?scene=Story&story=${id}`, { scale: 2 });
      await t.scene('Story');
      for (const [i, ms] of times.entries()) {
        await t.until(async () => (await t.menu()).elapsed >= ms, 20_000);
        await t.shot(`${name}-${i + 1}`);
      }
      await t.context.close();
      const phone = await open(browser, 'phone', `/?scene=Story&story=${id}`, { scale: 2 });
      await phone.scene('Story');
      await phone.until(async () => (await phone.menu()).elapsed >= times[0], 20_000);
      await phone.shot(`${name}-phone`);
      await phone.context.close();
    }),
  );
  for (const level of ['world:ice', 'openingRace', 'race:ice']) {
    const t = await open(browser, 'desktop', `/?level=${level}&peek=1`, { scale: 2 });
    await t.peeking();
    const { totalMs } = await t.peek();
    await t.until(async () => (await t.peek()).elapsed >= totalMs * (level === 'world:ice' ? 0.62 : 0.6), 10_000);
    await t.shot(`story-peek-${level.replace(':', '-')}`);
    await t.context.close();
  }
}

// ----- Every arrival caption has room on its panel -----

const WORLD_IDS = ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary', 'mansion'];
/** The panel is 480 wide in both scenes; this leaves a clear margin at each side. */
const ROOM = 420;
/** The flight's parts together (CONFIG.companion.flight). */
const FLIGHT_MS = 7800;

async function captions(browser) {
  /** Every caption a scene shows until it ends, with its width and type size. */
  const watch = async (t, key) => {
    const seen = new Map();
    for (;;) {
      const now = await t.menu().catch(() => null);
      if (now?.scene !== key) return [...seen.values()];
      seen.set(now.caption, { words: now.caption, width: now.captionWidth, size: now.captionSize });
      await t.page.waitForTimeout(200);
    }
  };
  const report = (where, list, at) => {
    const widest = list.reduce((a, b) => (b.width > a.width ? b : a), { width: 0 });
    const smaller = list.filter((c) => c.size < 27);
    check(
      `captions: ${where} all have room on the panel`,
      list.length >= at && widest.width <= ROOM,
      `${list.length} captions, widest ${widest.width.toFixed(0)} of ${ROOM} "${widest.words}"${smaller.length ? `; smaller type: ${smaller.map((c) => `"${c.words}" ${c.size}`).join(', ')}` : ''}`,
    );
  };
  await Promise.all(
    WORLD_IDS.map(async (world) => {
      const t = await open(browser, 'desktop', `/?scene=Story&story=world:${world}:start`);
      await t.scene('Story');
      report(`the arrival story in ${world}`, await watch(t, 'Story'), 2);
      await t.context.close();
    }),
  );
  for (const [i, to] of WORLD_IDS.entries()) {
    const size = to === 'mansion' ? 'phone' : 'desktop';
    const t = await open(browser, size, '/?level=practice', { scale: to === 'mansion' ? 2 : 1 });
    await t.until(async () => (await t.state()) !== null);
    await t.hook(([a, b]) => window.__coinChase.showFlight(a, b), [WORLD_IDS[(i + 7) % 8], to]);
    await t.scene('Flight');
    const shot = (async () => {
      if (to !== 'mansion') return;
      await t.until(async () => /^Here we are/.test((await t.menu())?.caption ?? ''), 12_000);
      await t.page.waitForTimeout(500);
      await t.shot('polish-caption-mansion-phone');
    })();
    const list = await watch(t, 'Flight');
    await shot;
    report(`the flight to ${to}`, list, 2);
    await t.context.close();
  }
}

// ----- Reduced motion: still pictures and still views -----

async function calm(browser) {
  const kinds = (list, of) => new Set(list.map((q) => JSON.stringify(of(q)))).size;
  for (const still of [true, false]) {
    const how = still ? 'reduced motion' : 'without it';
    const init = `window.localStorage.setItem('coin-chase-settings', '${JSON.stringify({ musicVolume: 0.6, effectsVolume: 0.8, muted: true, reducedMotion: still, easyMode: false })}')`;

    // The cheese's flight: five still pictures, or riders, clouds and wings on the move.
    const t = await open(browser, 'desktop', '/?level=practice', { init });
    await t.until(async () => (await t.state()) !== null);
    await t.hook(() => window.__coinChase.showFlight('ice', 'desert'));
    const first = await t.scene('Flight');
    const seen = [];
    let pictured = false;
    for (;;) {
      const now = await t.menu().catch(() => null);
      if (now?.scene !== 'Flight') break;
      seen.push(now);
      if (still && !pictured && now.phase === 'cruise' && now.drawn.riders.alpha === 1) {
        pictured = true;
        await t.shot('polish-flight-still');
      }
      await t.page.waitForTimeout(60);
    }
    const reached = Math.max(...seen.map((q) => q.elapsed));
    const places = kinds(seen, (q) => [q.drawn.riders.x, q.drawn.riders.y]);
    const wings = kinds(seen, (q) => q.drawn.wing);
    const clouds = kinds(seen, (q) => q.drawn.cloud);
    check(
      `${how}: in the flight, Maya and the hero ${still ? 'are shown in still pictures' : 'fly across'}`,
      still ? places >= 3 && places <= 5 && wings === 1 && clouds === 1 : places > 30 && wings > 5 && clouds > 30,
      `${places} places, ${wings} wing angles, ${clouds} cloud places, ${seen.length} looks`,
    );
    if (still) check(`${how}: each picture fades in`, seen.some((q) => q.drawn.riders.alpha < 1) && seen.some((q) => q.drawn.riders.alpha === 1));
    check(`${how}: the flight keeps its length and its captions`, first.length === FLIGHT_MS && reached > first.length - 600 && kinds(seen, (q) => q.caption) === 3, `${first.length} ms long, seen to ${reached.toFixed(0)} ms, ${[...new Set(seen.map((q) => q.caption))].join(' / ')}`);
    await t.context.close();

    // The fly-over before a world: still views with a quick fade between, or the camera's glide.
    const u = await open(browser, 'desktop', '/?level=world:desert&peek=1', { init });
    const peeked = await u.peeking(10_000);
    const views = [];
    while (peeked) {
      const now = await u.peek().catch(() => null);
      if (!now) break;
      views.push(now);
      await u.page.waitForTimeout(60);
    }
    const cameras = kinds(views, (q) => [Math.round(q.camera.x), Math.round(q.camera.y)]);
    const stops = views[0]?.stops ?? 0;
    check(
      `${how}: the fly-over ${still ? 'shows still views with a quick fade between' : 'glides as before, with no fade'}`,
      still ? cameras > 1 && cameras <= stops + 2 && views.some((q) => q.veil > 0.3) : cameras > 20 && views.every((q) => q.veil === 0),
      `${cameras} camera places for ${stops} stops in ${views.length} looks, veil up to ${Math.max(0, ...views.map((q) => q.veil)).toFixed(2)}`,
    );
    await u.context.close();
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const runs = { stories, skip, intros, race: raceStart, ends, sound, shots, captions, calm };
  try {
    for (const name of ONLY) {
      try {
        await runs[name](browser);
      } catch (error) {
        check(`${name} finished`, false, error.message.split('\n')[0]);
      }
    }
  } finally {
    await browser.close();
  }
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
