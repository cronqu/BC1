/*
 * The whole game loop, joined together. Usage: node scripts/playtest-full.cjs [base URL] [main,rules,phone]
 *
 * main:  title to the Desert at desktop size with real keys only. The development hooks are
 *        used to READ state, never to move the player or change the score, lives or racers. The one
 *        exception: a very lucky entry score in the Ice world is lowered, so the stash checks mean something.
 *        Then, with shortcuts, the rest of the game: each later race, the Mansion, the victory scene and
 *        back to the title.
 * rules: losing, restarting, slots and coins, with development shortcuts.
 * phone: touch only, at phone size.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const menus = require('./playtest-menus.cjs');
const race = require('./playtest-race.cjs');
const { driver, mainParts } = require('./playtest-ice.cjs');
const { passBreak } = require('./playtest-break.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const ONLY = (process.argv[3] || 'main,rules,phone').split(',');
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const KEY = 'coin-chase-slot-';
const results = [];
const overlaps = new Set();
const hintsSeen = {};

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const note = (text) => console.log(`      ${text}`);
const seconds = (from) => `${((Date.now() - from) / 1000).toFixed(1)} s`;

/** A page at / with the menu helpers, the state readers and "full-" screenshots. */
async function start(browser, size) {
  const t = await menus.open(browser, size);
  const { page } = t;
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  // The get-ready break is played for real, with its times shortened (dev server only: src/game/devBreak.ts).
  await page.evaluate(() => window.sessionStorage.setItem('coin-chase-dev-break', '0.05'));
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const session = () => hook(() => window.__coinChase.session());
  const raceState = () => hook(() => window.__coinChase.race.state());
  const elements = () => hook(() => window.__coinChase.elements());
  const bubble = () => hook(() => window.__coinChase.actionPrompt());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `full-${size}-${name}.png`) });
  const until = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await page.waitForTimeout(30);
    }
    return false;
  };
  /** The level is running: any fly-over before it has ended. */
  const level = (id, ms = 8000) =>
    until(async () => (await hook(() => {
      const s = window.__coinChase?.getState();
      return s && !s.peeking && !window.__coinChaseMenus ? s.levelId : null;
    }).catch(() => null)) === id, ms);
  const storyId = () => hook(() => window.__coinChaseMenus?.().storyId ?? null).catch(() => null);
  const story = (id, ms = 8000) => until(async () => (await storyId()) === id, ms);
  /** Reload and take Continue on a slot, from the title. */
  const resume = async (slot = 0) => {
    await page.reload();
    await t.scene('Title');
    await t.press('play');
    await t.scene('Slots');
    await t.press(`continue-${slot}`);
  };
  return { ...t, hook, state, session, raceState, elements, bubble, shot, until, level, story, storyId, resume };
}

/** While something plays, notes any two HUD messages that overlap, and any that hides the player. */
function watch(t, label) {
  let on = true;
  const loop = (async () => {
    while (on) {
      const data = await t.page
        .evaluate(() => (window.__coinChase?.layout ? { ...window.__coinChase.layout(), hints: window.__coinChase.messages().hint } : null))
        .catch(() => null);
      if (data?.boxes) {
        if (data.hints) (hintsSeen[label] ??= new Set()).add(data.hints);
        const boxes = [...data.boxes];
        const { bar, countBox } = data.race ?? {};
        // The countdown's text box has generous space above and below the letters.
        if (countBox) boxes.push({ name: 'countdown', x: countBox.x, y: countBox.y + 24, w: countBox.w, h: countBox.h - 48, alpha: 1 });
        if (bar) boxes.push({ name: 'bar', ...bar, alpha: 1 });
        for (const [i, a] of boxes.entries()) {
          for (const b of boxes.slice(i + 1)) {
            if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlaps.add(`${label}: ${a.name} over ${b.name}`);
          }
          const p = data.player;
          const covers = p.x + 14 > a.x && p.x - 14 < a.x + a.w && p.bottom > a.y && p.top < a.y + a.h;
          // Fading happens on the next frame, so only a solid message seen twice running counts.
          if (covers && a.alpha === 1 && a.name !== 'bar') {
            a.covering = true;
          }
        }
        const solid = boxes.filter((b) => b.covering).map((b) => b.name);
        for (const name of solid) if (watch.last?.includes(name)) overlaps.add(`${label}: ${name} hides the player`);
        watch.last = solid;
      }
      await new Promise((r) => setTimeout(r, 90));
    }
  })();
  return async () => {
    on = false;
    await loop;
  };
}

const savedAt = async (t, slot) => JSON.parse((await t.stored(slot)) || '{}').savedAt ?? 0;

// ----- The main run: real keys only -----

async function mainRun(browser) {
  const t = await start(browser, 'desktop');
  const { page, info, scene, press, shot, state, session, raceState, until, level, story } = t;
  const d = await driver(page, t.context, false);
  const began = Date.now();

  await scene('Title');
  await shot('01-title');
  await press('play');
  await scene('Slots');
  await shot('02-slots');
  await press('new-0');
  await scene('Customize');
  await page.fill('#hero-name', 'Pip Tester');
  await page.evaluate(() => document.activeElement.blur());
  await shot('03-customize');
  await press('start');
  await scene('Intro');
  for (const [at, name] of [[5000, 'a'], [11500, 'b']]) {
    await page.waitForFunction((ms) => window.__coinChaseMenus().elapsed >= ms, at, { timeout: 20000 });
    await shot(`04-intro-${name}`);
  }
  check('the intro ends by itself, flies over the course and the opening race starts', await level('openingRace', 16000));

  // Opening race.
  let stop = watch(t, 'opening race');
  await page.waitForTimeout(400);
  await shot('05-race-countdown');
  await until(async () => (await raceState()).phase === 'running');
  let clock = Date.now();
  const bot = race.bot(page);
  const data = await page.evaluate(() => window.__coinChase.levelInfo());
  let failure = '';
  try {
    const steps = race.openingSteps(bot, (n) => data.spawn.y - n * 170);
    for (const [i, step] of steps.entries()) {
      await step();
      if (i === 0) await shot('06-race-storey-1');
      if (i === 3) await shot('06-race-storey-4');
    }
    await until(async () => (await raceState()).phase === 'over');
  } catch (e) {
    failure = e.message;
    await shot('06-race-stuck');
  }
  await bot.releaseAll();
  const openingTime = seconds(clock);
  await page.waitForTimeout(500);
  await shot('07-race-result');
  const result = await raceState();
  const won = result.order[0] === 'player';
  const racePoints = (await session()).state.score;
  check('the opening race can be finished with real keys', !failure && result.order.includes('player'), failure || `${openingTime}, ${result.order.join(' ')}`);
  note(`opening race: ${openingTime}; won: ${won}; score after it: ${racePoints} (${won ? 20 : 0} for the win, the rest race coins)`);
  await stop();
  await page.keyboard.press('Enter');

  // The end story plays itself out.
  check('the opening race end story plays', await story(`openingRace:${won ? 'won' : 'lost'}`, 3000));

  // Slides.
  await until(async () => (await t.info())?.scene === 'Slides', 16000);
  await scene('Slides');
  await shot('08-slides-pick');
  await press('slide-2');
  await page.waitForTimeout(1000);
  await shot('09-slides-ride');
  await page.waitForFunction(() => window.__coinChaseMenus().phase === 'reveal', null, { timeout: 10000 });
  await page.waitForTimeout(300);
  await shot('10-slides-reveal');
  const reveal = await info();
  const slide = reveal.shown[reveal.chosen];
  await press('continue');

  // Ice world, after its story and the fly-over, both watched.
  check('the Ice world story plays on the first visit', await story('world:ice:start', 3000));
  check('the Ice world follows the slides', await level('world:ice', 24000));
  clock = Date.now();
  stop = watch(t, 'ice world');
  await page.waitForTimeout(500);
  await shot('11-ice-arrival');
  const entry = (await session()).state;
  check(
    'the score on entering the world is the race score plus the slide',
    entry.score === racePoints + slide && entry.scoreAtWorldEntry === entry.score,
    `${racePoints} + ${slide} = ${entry.score}`,
  );
  note(`score on entering the Ice world: ${entry.score}, so ${Math.max(0, 100 - entry.score)} more coins call the thief`);

  // (a) Reload in the world. The stash is deep in the forest, so its own reload is in the rules section.
  await d.walk(440, { ms: 8000 });
  await page.waitForTimeout(700);
  const before = await state();
  if (before.alerting || before.levelId !== 'world:ice') {
    check('(a) save and resume in the world', false, `the alert came before the reload could be tried, score ${before.score}`);
  } else {
    const coinsBefore = before.coinsLeft;
    await t.resume();
    await level('world:ice');
    await page.waitForTimeout(700);
    const after = await state();
    await shot('12-ice-resumed');
    check(
      '(a) reload and Continue: same score, lives and world',
      after.levelId === 'world:ice' && after.score === before.score && after.lives === before.lives,
      `score ${before.score}/${after.score}, lives ${before.lives}/${after.lives}`,
    );
    check('(a) collected coins stay gone', after.coinsLeft === coinsBefore && after.collected === before.collected, `${after.collected} collected`);
    check('(a) the player is back near where they stood', Math.abs(after.x - before.x) <= 150, `x ${before.x.toFixed(0)} then ${after.x.toFixed(0)}`);
  }

  // (c) Save now, Quit to title, Continue.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const status = (await page.evaluate(() => window.__coinChase.menu())).status;
  await shot('13-pause-saved');
  check('(c) "Save now" shows a confirmation', status === 'Progress saved.', status);
  const held = await state();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await scene('Title');
  await press('play');
  const slots = await scene('Slots');
  await shot('14-slots-used');
  const words = slots.words.join(' | ');
  check(
    '(c) the slot shows hero, world, score, lives and date',
    words.includes('Pip Tester') && words.includes(`Score ${held.score}   Lives ${held.lives}`) && /\d{4}-\d\d-\d\d/.test(words) && /Ice|Frost/i.test(words),
    words,
  );
  await press('continue-0');
  check('(c) Continue returns to the world', (await level('world:ice')) && (await state()).score === held.score);
  await page.waitForTimeout(600);

  // (d) Hiding or closing the tab saves.
  let stamp = await savedAt(t, 0);
  await page.waitForTimeout(30);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  check('(d) "pagehide" saves the slot', (await savedAt(t, 0)) > stamp);
  stamp = await savedAt(t, 0);
  await page.waitForTimeout(30);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
  });
  check('(d) "visibilitychange" to hidden saves the slot', (await savedAt(t, 0)) > stamp);

  // On to 100 points: through the helpers, icicles and forest to the stash in the thief's house.
  // The alert can fire on the way. Its story then replaces the level, so there is nothing left to wait for.
  const calledAway = async () => {
    const now = await state();
    return !now || now.alerting || now.levelId !== 'world:ice' || !!(await t.storyId());
  };
  // The score on entry depends on the race coins and a random slide. Above 62, the walk alone could call
  // the thief before the stash, so the check would say nothing: only then, lower the score by shortcut.
  const MAX_ENTRY = 62;
  if (entry.score > MAX_ENTRY) {
    const lower = entry.score - MAX_ENTRY;
    // The thief's wait for Maya is kept: the walk on from here is played as a player would find it.
    await page.evaluate((by) => window.__coinChase.setScore(window.__coinChase.getState().score - by, { keepWait: true }), lower);
    note(`entry score ${entry.score} is over ${MAX_ENTRY}: taken down by ${lower} with a shortcut for the stash checks`);
  }
  const parts = mainParts(d, calledAway);
  const passed = [];
  let atForest = null;
  let beforeStash = null;
  let keyBubble = null;
  for (let tries = 0; tries < 30; tries++) {
    if (await calledAway()) break;
    const s = await state();
    const part = parts.find(([, todo]) => todo(s));
    if (!part) break;
    const [name, , run] = part;
    await run();
    const now = await state();
    if (!passed.includes(name)) passed.push(name);
    if (name === 'forest edge' && !atForest && now.x > 6560) atForest = now;
    if (name === 'house' && !(await calledAway()) && Math.abs(now.x - 7490) < 50) {
      beforeStash = now;
      await until(async () => (await t.bubble())?.id === 'stash', 1500);
      keyBubble = (await t.bubble())?.text ?? null;
      await shot('15-in-the-house');
      await d.tap('action');
      await until(async () => (await state())?.stashTaken || (await calledAway()), 1500);
    }
  }
  await d.releaseAll();
  await until(async () => (await state())?.alerting || (await state())?.levelId === 'race:ice', 1500);
  const at = await state();
  const alerted = at.alerting || at.levelId === 'race:ice';
  if (alerted) await shot('15-alert');
  const worldTime = seconds(clock);
  check(
    'the thief has not spotted the player on first passing x 6600',
    !!atForest && !atForest.alerting && atForest.levelId === 'world:ice' && atForest.score < 100,
    atForest ? `score ${atForest.score} at x ${atForest.x.toFixed(0)}` : `never got there: ${passed.join(', ')}`,
  );
  check(
    'the stash in the house is taken before, or as, the alert fires',
    !!beforeStash && !!at.stashTaken,
    beforeStash ? `score ${beforeStash.score} before the stash` : `the house was not reached: ${passed.join(', ')}`,
  );
  check('a bubble at the stash says what to do with keys', keyBubble === 'Press E to open the stash', keyBubble ?? 'no bubble');
  check('100 points can be reached with real keys and the alert fires', alerted && at.score >= 100, `score ${at.score}, x ${at.x.toFixed(0)}`);
  note(`Ice world: ${worldTime} (with the reload and pause checks) to ${at.score} points at x ${at.x.toFixed(0)} of 10900; lives ${at.lives}`);
  await stop();

  // Thief race, after the get-ready break, its story and the fly-over.
  check('the get-ready break comes first, and can be played through', !!(await passBreak(page, false, 'move')));
  check('the race story plays after the alert', await story('race:ice:start', 6000));
  check('the thief race starts', await level('race:ice', 20000));
  stop = watch(t, 'thief race');
  const first = await raceState();
  check('it starts with a countdown', first.phase === 'countdown', first.countdown);
  await shot('16-thief-countdown');

  // (b) Reload during the race.
  await until(async () => (await raceState()).phase === 'running');
  await page.waitForTimeout(1200);
  const racing = await state();
  await t.resume();
  await level('race:ice');
  const again = await raceState();
  const resumed = await state();
  check(
    '(b) reload during the race starts it again from the countdown, at no cost',
    again.phase === 'countdown' && resumed.lives === racing.lives && resumed.score === racing.score,
    `${again.phase}, lives ${resumed.lives}, score ${resumed.score}`,
  );

  await until(async () => (await raceState()).phase === 'running');
  clock = Date.now();
  const startState = await state();
  const climber = race.bot(page);
  const course = await page.evaluate(() => window.__coinChase.levelInfo());
  failure = '';
  try {
    const steps = race.iceSteps(climber, (n) => course.spawn.y - n * 170);
    for (const [i, step] of steps.entries()) {
      await step();
      if (i === 1) await shot('17-thief-storey-2');
      if (i === 5) await shot('17-thief-storey-6');
    }
    await until(async () => (await raceState()).phase === 'over');
  } catch (e) {
    failure = e.message;
    await shot('17-thief-stuck');
  }
  await climber.releaseAll();
  const thiefTime = seconds(clock);
  await page.waitForTimeout(500);
  await shot('18-thief-result');
  const end = await state();
  const over = await raceState();
  check('the thief race can be won with real keys', !failure && over?.order[0] === 'player', failure || `${thiefTime}, ${over?.order.join(' ')}`);
  note(`thief race: ${thiefTime}; lives lost in it: ${startState.lives - end.lives}`);
  await stop();
  const final = (await session()).state;
  const picked = startState.coinsLeft - end.coinsLeft;
  const lost = (startState.lives - end.lives) * 10;
  const expected = Math.max(0, startState.score + picked - lost - 100);
  check('the score is the old score less 100, never below 0', final.score === expected, `${startState.score} + ${picked} - ${lost} - 100 gives ${final.score}`);
  check('the world index moves to 1', final.worldIndex === 1);
  await page.keyboard.press('Enter');
  check('winning the thief race plays the world end story', await story('world:ice:end', 3000));
  // The end story plays itself out, then the Desert's start story and fly-over, both watched.
  check('then the Desert start story plays', await story('world:desert:start', 16000));
  const peeking = () => page.evaluate(() => window.__coinChase.getState()?.peeking === true).catch(() => false);
  check('then the Desert fly-over', await until(peeking, 24000));
  await page.waitForTimeout(1000);
  await shot('19-desert-flyover');
  await page.keyboard.press('Enter');
  check('a real key skips the fly-over and the Desert starts', await level('world:desert', 2000));
  await page.waitForTimeout(600);
  await shot('19-desert-arrival');
  const desert = (await session()).state;
  check(
    'the Desert is at position 1, with the score less 100 carried over',
    desert.worldIndex === 1 && desert.worldOrder[1] === 'desert' && desert.score === expected && desert.scoreAtWorldEntry === expected,
    `index ${desert.worldIndex}, score ${desert.score}/${expected}`,
  );
  const slot = JSON.parse((await t.stored(0)) || 'null')?.state;
  check(
    'the save slot holds that',
    slot?.worldIndex === 1 && slot.score === expected && slot.progress.entered && !slot.progress.raceActive,
    `index ${slot?.worldIndex}, score ${slot?.score}`,
  );
  const from = (await state()).x;
  await d.walk(from + 600, { jumps: [490] }); // one hop over the block in the camp
  await d.releaseAll();
  const walked = await state();
  await shot('19-desert-600');
  check('the hero can walk the first 600 px of the Desert with real keys', walked.levelId === 'world:desert' && walked.x >= from + 570, `x ${from.toFixed(0)} to ${walked.x.toFixed(0)}`);
  const { stats } = (await session()).state;
  check(
    'the stats are sensible',
    stats.playTimeMs > 30_000 && stats.playTimeMs < Date.now() - began && stats.coinsCollected > 20 && stats.livesLost === 8 - walked.lives,
    `time ${(stats.playTimeMs / 1000).toFixed(0)} s, coins ${stats.coinsCollected}, lives lost ${stats.livesLost}`,
  );
  note(`whole run: ${seconds(began)}`);
  await t.context.close();
  await laterWorlds(browser);
}

/**
 * The last five worlds, one hand-over at a time, then the Mansion and the ending. A real run does not get
 * that far here, so a shortcut starts each thief race, which is then won at the flag; in the Mansion the
 * hero is moved close to each thief. The elevator, the stash and every scene are used as a player would.
 */
async function laterWorlds(browser) {
  const t = await start(browser, 'desktop');
  const { page, scene, press, shot, session, raceState, until, level, story, hook } = t;

  /** Wins the thief race on screen at its flag, and returns the winner's banner. */
  const atFlag = async () => {
    await page.evaluate(() => window.__coinChase.race.skipCountdown());
    await until(async () => (await raceState())?.phase === 'running');
    await page.evaluate(() => {
      const { finish: f } = window.__coinChase.levelInfo().race;
      window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
    });
    await until(async () => (await raceState())?.phase === 'over');
    const banner = (await raceState())?.banner;
    await page.waitForTimeout(1500);
    return banner;
  };
  /** Starts a world's thief race and wins it, as far as its end story. */
  const winRace = async (world, slot) => {
    await page.goto(`${BASE}/?level=race:${world}`);
    await level(`race:${world}`);
    if (slot !== undefined) await page.evaluate((n) => window.__coinChase.useSlot(n), slot);
    await atFlag();
    await page.keyboard.press('Enter');
    return story(`world:${world}:end`, 5000);
  };

  // Each end story is left to play out, and the next world's start story follows it.
  for (const [world, next, index] of [['normal', 'falling', 3], ['falling', 'cube', 4], ['cube', 'ladder', 5], ['ladder', 'scary', 6], ['scary', 'mansion', 7]]) {
    // From the Scary race on, the game is kept in a slot, to the very end.
    const ended = await winRace(world, world === 'scary' ? 2 : undefined);
    const handed = await story(`world:${next}:start`, 20000);
    const { worldIndex } = (await session()).state;
    check(
      `winning the ${world} race hands over to the ${next} world's story`,
      ended && handed && worldIndex === index,
      `index ${worldIndex}, ${await t.storyId()}`,
    );
  }
  await mansion(t, atFlag);
}

/**
 * Maya hides up on the attic loft. The hero is put at the foot of the ladder beside it; the rest is real
 * keys: up the ladder, into her cover, and back and forth until the ride is over.
 */
async function meetMaya(t) {
  const { page, hook, shot, until } = t;
  const d = await driver(page, t.context, false);
  const dog = () => hook(() => window.__coinChase.companion());
  await hook(() => window.__coinChase.teleport(2480, 420));
  await page.waitForTimeout(600);
  const barked = await until(async () => (await dog()).woofs > 0, 6000);
  await d.press('up');
  await d.until((s) => !s.onLadder && s.onGround && s.y < 300, 6000);
  await d.release('up');
  const told = (await until(async () => (await t.bubble())?.id === 'maya', 2000)) ? (await t.bubble()).text : 'no bubble';
  await shot('19-maya-hiding');
  check('she barks from her hiding place, and a bubble says to look', barked && told === 'Woof! Who is hiding here? Walk in to find Maya!', told);
  await d.press('right');
  const found = await until(async () => (await dog()).riding, 3000);
  await d.releaseAll();
  check('walking into her cover with real keys finds Maya and starts the ride', found);
  const from = Date.now();
  await page.waitForTimeout(1500);
  await shot('19-maya-riding');
  // Down off the loft, then to and fro along the attic floor until she says goodbye.
  let key = 'right';
  await d.press(key);
  while ((await dog()).riding && Date.now() - from < 45000) {
    const { x } = await t.state();
    const turn = x > 3000 ? 'left' : x < 2000 ? 'right' : key;
    if (turn !== key) {
      await d.release(key);
      key = turn;
      await d.press(key);
    }
    await page.waitForTimeout(100);
  }
  await d.releaseAll();
  const done = await dog();
  check('the ride lasts its 20 seconds and ends kindly', done.phase === 'done' && Date.now() - from > 19000, `${((Date.now() - from) / 1000).toFixed(1)} s`);
  await page.waitForTimeout(1500);
  check('the hero is left standing, with no life lost to it', (await t.state()).onGround);
}

/** The Mansion, after its start story has begun: five floors, the stash, the race and the ending. */
async function mansion(t, atFlag) {
  const { page, scene, press, shot, session, state, until, level, story, hook } = t;
  const manor = () => hook(() => window.__coinChase.mansion());
  const saved = () => session().then((s) => s.state);
  const teleport = async (x) => {
    await hook((to) => window.__coinChase.teleport(to, 420), x);
    await page.waitForTimeout(500);
  };
  /** E at an elevator, and waits for the number pad. */
  const openPad = async () => {
    await page.keyboard.press('KeyE');
    const open = await until(async () => !!(await manor()).panel, 3000);
    await page.waitForTimeout(200);
    return open;
  };
  const clickPad = async (id) => {
    const button = (await manor()).panel.buttons.find((b) => b.id === id);
    if (!button) throw new Error(`no pad button "${id}"`);
    await page.mouse.click(button.x, button.y);
  };
  const floors = await hook(async () => {
    const { getLevel } = await import('/src/levels/index.ts');
    const { CONFIG } = await import('/src/config.ts');
    return Object.fromEntries(CONFIG.mansion.floorStyles.map((style) => [style, getLevel(`floor:${style}`).mansion]));
  });

  check('the story and the fly-over lead into the entrance hall', await level('world:mansion', 30000));
  const stop = watch(t, 'mansion');
  await page.waitForTimeout(600);
  await shot('19-mansion-hall');
  await teleport(300);
  const order = (await manor()).state.styleOrder;
  const numbers = [3, 88, 250, 999, 1000];

  for (const [i, style] of order.entries()) {
    const open = await openPad();
    for (const digit of String(numbers[i])) await page.keyboard.press(digit);
    await page.keyboard.press('Enter');
    const there = await level(`floor:${style}`, 8000);
    await page.waitForTimeout(900);
    let now = await manor();
    check(
      `floor ${numbers[i]} by the number pad is the ${style}, with the thief${i === 2 ? ' and their house' : ''}`,
      open && there && now.floor === style && now.floorPill === `Floor ${numbers[i]}` && now.thief?.phase === 'waiting' && now.setPiece === (i === 2),
      `${now.floor}, ${now.floorPill}, house ${now.setPiece}`,
    );
    if (style === 'attic') await meetMaya(t);
    await teleport(floors[style].thief.x - 150);
    const left = await until(async () => (await manor()).thief?.phase === 'gone', 14000);
    now = await manor();
    check(`${style}: the thief rides away and the floor counts as chased`, left && now.state.visits[i].chased);
    await shot(`19-mansion-${style}`);
    if (i === 2) {
      const before = (await saved()).score;
      await teleport(floors[style].setPiece.stash.x);
      await page.keyboard.press('KeyE');
      const taken = await until(async () => (await saved()).progress.stashTaken, 3000);
      await page.waitForTimeout(600);
      check('the stash in the house on the third floor is worth 50', taken && (await saved()).score === before + 50, `${before} to ${(await saved()).score}`);
    }
    await teleport(floors[style].elevators[1].x);
  }

  // The roof race: five floors and 100 coins.
  await hook(() => window.__coinChase.setScore(99));
  await openPad();
  let now = await manor();
  check('with five floors chased and 99 coins the race stays shut', !now.panel.buttons.some((b) => b.id === 'race') && now.panel.words.some((w) => w.includes('1 more coin')), now.panel.words.join(' | '));
  await page.keyboard.press('Escape');
  await until(async () => !(await manor()).panel, 3000);
  await hook(() => window.__coinChase.setScore(100));
  await openPad();
  now = await manor();
  check('at 100 coins the pad offers it', now.panel.buttons.some((b) => b.id === 'race'));
  await stop();
  await clickPad('race');
  check('the get-ready break comes before the roof race', !!(await passBreak(page, false, 'water')));
  check('the race story plays', await story('race:mansion:start', 5000));
  await page.waitForTimeout(1200);
  await page.keyboard.press('Enter'); // skips the story and the fly-over
  check('the roof race starts', await level('race:mansion', 20000));
  await shot('19-mansion-race');
  const before = await saved();
  const banner = await atFlag();
  check('winning it says the thief is caught', /^You caught /.test(banner?.title ?? '') && banner.subtitle === 'The coins are safe!', `${banner?.title} / ${banner?.subtitle}`);
  await shot('19-mansion-won');
  check('100 points come off and every world is finished', (await saved()).worldIndex === 8 && (await saved()).score === Math.max(0, before.score - 100), `${before.score} to ${(await saved()).score}`);
  await page.keyboard.press('Enter');
  check('the ending story plays', await story('world:mansion:end', 5000));

  // ----- The victory scene -----
  const victory = () => t.info();
  /** Presses Enter through the steps as far as this one, then leaves it standing. */
  const stepTo = async (id) => {
    const there = await until(async () => {
      const m = await victory();
      if (m?.step === id) return m.elapsed > 1800;
      await page.waitForTimeout(700);
      if ((await victory())?.step !== id) await page.keyboard.press('Enter');
      return false;
    }, 60000);
    return there ? victory() : null;
  };
  check('then the victory scene', await until(async () => (await victory())?.scene === 'VictoryScene', 16000));
  const stats = (await saved()).stats;
  const card = await stepTo('stats');
  await shot('19-victory-stats');
  check(
    'the victory scene shows the stats',
    !!card && ['Time played', 'Coins collected', 'Lives lost', `${stats.coinsCollected}`, `${stats.livesLost}`].every((w) => card.words.includes(w)),
    card?.words.join(' | '),
  );
  await stepTo('end');
  await shot('19-victory-end');
  await press('again');
  check('"Play again" goes to the title', !!(await scene('Title')));
  await press('play');
  const slots = await scene('Slots');
  await shot('19-slot-finished');
  check('the slot is kept and marked finished', slots.slots[2] === 'used' && slots.words.includes('All worlds finished'), slots.words.join(' | '));
  await press('continue-2');
  check('continuing it shows the ending again', (await scene('VictoryScene')).step === 'arrive');
  await stepTo('end');
  await press('title');
  check('"Back to title" works', !!(await scene('Title')));
  await t.context.close();
}

// ----- Rules, with shortcuts -----

async function rules(browser) {
  const t = await start(browser, 'desktop');
  const { page, scene, press, shot, state, session, raceState, elements, until, level, hook } = t;
  await scene('Title');

  const fresh = async () => {
    await hook(() => window.__coinChase.newGame('world:ice'));
    await level('world:ice');
    await page.waitForTimeout(900);
  };
  const takeStash = async () => {
    await hook(() => window.__coinChase.teleport(7480, 420));
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(400);
  };
  const collect = (n) =>
    hook((count) => {
      const ids = window.__coinChase.elements().coins.slice(0, count).map((c) => c.id);
      ids.forEach((id) => window.__coinChase.collectCoin(id));
    }, n);
  const speed = (m) => hook((v) => window.__coinChase.race.setSpeedMultiplier(v), m);
  const phase = async () => (await raceState())?.phase;
  const loseOnce = async () => {
    await speed(40);
    await hook(() => window.__coinChase.race.skipCountdown());
    await until(async () => (await phase()) === 'beat', 15000);
    await speed(0.02);
  };

  // Losing the thief race.
  await fresh();
  const entry = (await session()).state.scoreAtWorldEntry;
  const allCoins = (await state()).coinsLeft;
  await collect(3);
  await takeStash();
  await hook(() => window.__coinChase.setScore(100));
  check('the get-ready break comes before the thief race', !!(await passBreak(page, false, 'air')));
  await t.story('race:ice:start', 6000);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); // skip the story and the fly-over
  check('at 100 points the race follows', await level('race:ice'));
  const raceCoins = (await state()).coinsLeft;
  await collect(2);
  await hook(() => window.__coinChase.setScore(100));
  const lives = (await state()).lives;
  await loseOnce();
  let s = await state();
  check('losing the race costs 1 life and 10 points', s.lives === lives - 1 && s.score === 90, `lives ${s.lives}, score ${s.score}`);
  await shot('20-thief-beat');
  check('it restarts at the countdown with the score under 100', await until(async () => (await phase()) === 'countdown'));
  await page.waitForTimeout(300);
  check('race coins collected before stay gone after a loss', (await state()).coinsLeft === raceCoins - 2, `${raceCoins} then ${(await state()).coinsLeft}`);
  await hook(() => window.__coinChase.setLives(1));
  await loseOnce();
  await page.waitForTimeout(600);
  await shot('21-last-life');
  const restarted = await level('world:ice', 12000);
  await page.waitForTimeout(600);
  s = await state();
  check(
    'losing the race on the last life restarts the world with 8 lives, the entry score, coins and stash',
    restarted && s.lives === 8 && s.score === entry && s.coinsLeft === allCoins && !s.stashTaken && !s.raceActive,
    `lives ${s.lives}, score ${s.score}/${entry}, coins ${s.coinsLeft}/${allCoins}`,
  );

  // Losing every life in the world, with a reload while "Out of lives" shows.
  await fresh();
  await hook(() => window.__coinChase.useSlot(0));
  const entry2 = (await session()).state.scoreAtWorldEntry;
  await collect(3);
  await takeStash();
  await hook(() => window.__coinChase.setLives(1));
  await hook(() => window.__coinChase.teleport(2745, 440));
  check('falling on the last life shows "Out of lives"', await until(async () => (await state()).lives === 0));
  await page.waitForTimeout(300);
  await shot('22-out-of-lives');
  await t.resume();
  await level('world:ice');
  const fixed = await until(async () => (await state()).lives === 8, 9000);
  await page.waitForTimeout(600);
  s = await state();
  check(
    'even after a reload, the world restarts with 8 lives, the entry score, coins and stash',
    fixed && s.score === entry2 && s.collected === 0 && !s.stashTaken,
    `lives ${s.lives}, score ${s.score}/${entry2}, collected ${s.collected}`,
  );

  // Reload after taking the stash.
  await fresh();
  await hook(() => window.__coinChase.useSlot(0));
  await hook(() => window.__coinChase.setScore(20));
  await takeStash();
  const stashed = await state();
  await t.resume();
  await level('world:ice');
  await page.waitForTimeout(700);
  s = await state();
  await shot('23-stash-resumed');
  check(
    'after a reload the stash stays open, with the same score and lives, near the chest',
    stashed.stashTaken && s.stashTaken && s.score === stashed.score && s.lives === stashed.lives && Math.abs(s.x - stashed.x) <= 150,
    `score ${stashed.score}/${s.score}, x ${stashed.x.toFixed(0)}/${s.x.toFixed(0)}`,
  );

  // Coins come back only when they are needed, and never in view.
  await fresh();
  await hook(() => window.__coinChase.teleport(2000, 420));
  await page.waitForTimeout(1200);
  const total = (await elements()).coins.length;
  // One coin at a time with the score at 0: with the 50 stash, 50 coins left can still reach 100.
  const probe = (leave) =>
    hook((keep) => {
      const api = window.__coinChase;
      // Take the ones nearest the middle of the view first, so some returning coins would be in view.
      while (api.elements().coins.length > keep) {
        const { coins, camera } = api.elements();
        const centre = camera.x + camera.width / 2;
        const near = [...coins].sort((a, b) => Math.abs(a.x - centre) - Math.abs(b.x - centre))[0];
        api.setScore(0);
        api.collectCoin(near.id);
        // Stop as soon as coins have come back.
        if (api.elements().waiting.length > 0 || api.elements().coins.length >= coins.length) break;
      }
      return api.elements();
    }, leave);
  let e = await probe(49);
  check('no coins come back while 100 can still be reached', e.coins.length === 49 && e.waiting.length === 0, `${e.coins.length} left, ${e.waiting.length} waiting`);
  const kept = new Set(e.coins.map((c) => c.id));
  e = await probe(48);
  const view = e.camera;
  const inView = e.coins.filter((c) => !kept.has(c.id) && c.x > view.x - 80 && c.x < view.x + view.width + 80);
  check(
    'coins come back when 100 cannot be reached, and none appears in view',
    e.coins.length + e.waiting.length === total && e.waiting.length > 0 && inView.length === 0,
    `${e.coins.length} back or left, ${e.waiting.length} waiting out of sight, ${inView.length} in view`,
  );
  await hook(() => window.__coinChase.teleport(9000, 420));
  await page.waitForTimeout(1500);
  e = await elements();
  check('the waiting coins return once the player has moved away', e.waiting.length === 0 && e.coins.length === total, `${e.coins.length}/${total}`);

  // The intro's Skip button.
  await page.goto(`${BASE}/?scene=Intro`);
  await scene('Intro');
  await page.keyboard.press('k');
  await page.waitForTimeout(100);
  check('a stray key in the first second does not skip the intro', (await t.info())?.scene === 'Intro');
  await page.keyboard.press('Enter');
  check('Enter on the Skip button works at once', await until(async () => (await t.info()) === null, 700));

  // Slots are independent.
  await page.goto(BASE);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const create = async (slot, name) => {
    await scene('Title');
    await press('play');
    await scene('Slots');
    await press(`new-${slot}`);
    await scene('Customize');
    await page.fill('#hero-name', name);
    await page.evaluate(() => document.activeElement.blur());
    await press('start');
    await scene('Intro');
    await press('skip');
    await level('openingRace');
  };
  await create(0, 'One');
  // Leaving the page saves once more, so read the slot after that.
  await page.goto(BASE);
  const one = await t.stored(0);
  await create(1, 'Two');
  // Race coins survive a reload.
  await until(async () => (await phase()) === 'running');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1100);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400);
  const ran = await state();
  await t.resume(1);
  await level('openingRace');
  await page.waitForTimeout(500);
  s = await state();
  check(
    'coins from the opening race cannot be earned twice by reloading',
    ran.score > 0 && s.score === ran.score && s.coinsLeft === ran.coinsLeft,
    `score ${ran.score}/${s.score}, coins left ${ran.coinsLeft}/${s.coinsLeft}`,
  );
  await page.goto(BASE);
  await create(2, 'Three');
  const stored = await Promise.all([0, 1, 2].map((i) => t.stored(i)));
  const names = stored.map((v) => JSON.parse(v).state.hero.name);
  check('slots 2 and 3 work without touching slot 1', stored[0] === one && names.join() === 'One,Two,Three', names.join());

  // A damaged slot.
  await page.goto(BASE);
  await page.evaluate((k) => window.localStorage.setItem(`${k}1`, '{not a save'), KEY);
  await page.reload();
  await scene('Title');
  await press('play');
  const now = await scene('Slots');
  await shot('24-slots-damaged');
  check(
    'a damaged slot shows the friendly message and nothing is erased',
    now.slots.join() === 'used,unreadable,used' && now.words.some((w) => w.includes('could not be read')) && (await t.stored(1)) === '{not a save' && (await t.stored(0)) === one,
    now.slots.join(),
  );
  await t.context.close();
}

// ----- Phone, touch only -----

async function phone(browser) {
  const t = await start(browser, 'phone');
  const { page, scene, press, shot, state, raceState, until, level, hook } = t;
  const d = await driver(page, t.context, true);
  const css = async () => {
    const data = await hook(() => window.__coinChase.levelInfo());
    const box = await page.locator('canvas').boundingBox();
    return { data, box, k: box.width / data.view.width };
  };
  const smallest = async () => {
    const { data, k } = await css();
    return Math.min(...data.buttons.filter((b) => b.visible).map((b) => b.size * k));
  };
  const portrait = async (where, selector) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const shown = await page.isVisible(selector);
    await shot(`portrait-${where}`);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    check(`phone: portrait notice on ${where}, gone when turned back`, shown && !(await page.isVisible(selector)));
  };

  await scene('Title');
  await shot('01-title');
  await portrait('the title', '#menu-rotate-notice');
  await press('play');
  await scene('Slots');
  await shot('02-slots');
  await press('new-1');
  await scene('Customize');
  await shot('03-customize');
  await press('start');
  await scene('Intro');
  await shot('04-intro');
  await press('skip');
  check('phone: Title to the opening race by touch', await level('openingRace'));
  let stop = watch(t, 'phone opening race');
  await page.waitForTimeout(500);
  await shot('05-race-countdown');
  await until(async () => (await raceState()).phase === 'running');
  // The keyboard climbing bot taps too finely for touch, so use the walker from the Ice playtest.
  const ground = (await hook(() => window.__coinChase.levelInfo())).spawn.y;
  const ledge = async () => (await t.elements()).movers.find((m) => m.id === 'ledge1').x;
  const climb = async (x, top) => {
    await d.walk(x, { tolerance: 14 });
    await d.press('up');
    const up = await d.until((q) => q.onGround && !q.onLadder && Math.abs(q.y - top) < 2, 5000);
    await d.release('up');
    if (!up) throw new Error(`could not climb the rope at ${x}`);
  };
  let failure = '';
  try {
    await d.walk(1340, { jumps: [462, 792], stop: false });
    await climb(1340, ground - 170);
    await shot('06-race-ledge-1');
    await d.walk(170, { jumps: [575], stop: false });
    await climb(170, ground - 340);
    await shot('06-race-ledge-2');
    await d.walk(500, { tolerance: 16 });
    await until(async () => (await ledge()) > 700, 12000);
    await until(async () => (await ledge()) < 523, 12000);
    await d.walk(575, { tolerance: 30, ms: 2500 });
    await until(async () => (await ledge()) > 746, 12000);
    await d.walk(900, { stop: false });
    await climb(1330, ground - 510);
    await shot('06-race-ledge-3');
  } catch (e) {
    failure = e.message;
    await shot('06-race-stuck');
  }
  await d.releaseAll();
  const s = await state();
  check('phone: the first three ledges can be climbed by touch', !failure && s.y <= ground - 3 * 170 + 2, failure || `y ${s.y.toFixed(0)}`);
  check('phone: level buttons are at least 48 CSS px', (await smallest()) >= 48, (await smallest()).toFixed(1));
  await stop();

  // Shortcut from here on.
  await hook(() => window.__coinChase.startLevel('world:ice'));
  await level('world:ice');
  stop = watch(t, 'phone ice world');
  await page.waitForTimeout(500);
  await shot('07-ice-arrival');
  const one = await d.walk(880, { jumps: [480], stop: false });
  const two = await d.walk(1900, { jumps: [1590], stop: false });
  const after = await state();
  await shot('08-ice-second-section');
  check('phone: the first two sections of the Ice world by touch', one && two && after.lives === 8, `x ${after.x.toFixed(0)}, score ${after.score}`);
  await stop();

  // The stash's bubble, by touch: to the house by a shortcut, then the hand (Use) button. From no score, so
  // that the stash's 50 cannot call the thief in the middle of the pause menu checks below.
  await hook(() => window.__coinChase.setScore(0));
  await hook(() => window.__coinChase.teleport(7480, 420));
  await until(async () => (await t.bubble())?.id === 'stash', 3000);
  const told = (await t.bubble())?.text ?? 'no bubble';
  await shot('08-ice-stash-bubble');
  check('phone: a bubble at the stash says what to do by touch', told === 'Tap the hand button to open the stash', told);
  await d.tap('action');
  check('phone: and tapping the hand button opens it', await until(async () => (await state()).stashTaken, 2000));

  // Pause menu by touch.
  const tapButton = async (name) => {
    const { data: info, box, k } = await css();
    const b = info.buttons.find((q) => q.name === name);
    await page.touchscreen.tap(box.x + b.x * k, box.y + b.y * k);
    await page.waitForTimeout(350);
  };
  const tapItem = async (index) => {
    const { data: info, box, k } = await css();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + (info.view.height / 2 - 6 + index * 76) * k);
    await page.waitForTimeout(350);
  };
  await tapButton('pause');
  check('phone: the pause button opens the menu', (await state()).paused);
  check('phone: pause menu buttons are at least 48 CSS px', 68 * (await css()).k >= 48, (68 * (await css()).k).toFixed(1));
  await tapItem(1);
  await shot('09-pause');
  const status = (await hook(() => window.__coinChase.menu())).status;
  check('phone: "Save now" answers by touch', status === 'Progress saved.' || status === 'This game is not being saved.', status);
  await tapItem(0);
  check('phone: "Resume" by touch', !(await state()).paused);
  await portrait('a level', '#rotate-notice');
  await tapButton('pause');
  await tapItem(2);
  check('phone: "Quit to title" by touch', !!(await scene('Title')));
  for (const key of ['Slides', 'ComingSoon']) {
    await page.goto(`${BASE}/?scene=${key}`);
    await scene(key);
    await shot(`10-${key.toLowerCase()}`);
    await portrait(key, '#menu-rotate-notice');
  }
  await t.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, run] of [['main', mainRun], ['rules', rules], ['phone', phone]]) {
    if (!ONLY.includes(name)) continue;
    console.log(`--- ${name}`);
    try {
      await run(browser);
    } catch (e) {
      check(`${name} ran to the end`, false, e.message.split('\n').slice(0, 3).join(' '));
    }
  }
  await browser.close();
  for (const [where, hints] of Object.entries(hintsSeen)) note(`hints seen in ${where}: ${[...hints].join(' / ')}`);
  if (ONLY.includes('main')) {
    const seen = [...(hintsSeen['opening race'] ?? [])].join(' ');
    check('desktop: move, jump and climb hints appear in the opening race, naming keys', /Arrow keys/.test(seen) && /Space/.test(seen) && /Up and Down/.test(seen));
  }
  if (ONLY.includes('phone')) {
    const seen = [...(hintsSeen['phone opening race'] ?? [])].join(' ');
    check('phone: move, jump and climb hints appear in the opening race, naming the touch controls', /Use the pad to move/.test(seen) && /Tap the big button to jump/.test(seen) && /up or down on the pad/.test(seen));
  }
  check('no messages overlap each other or hide the player', overlaps.size === 0, [...overlaps].join(' | '));
  check('every menu button is at least 48 CSS px on the phone', menus.small.size === 0, [...menus.small].join(', '));
  check('no console or page errors', menus.errors.length === 0, menus.errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
