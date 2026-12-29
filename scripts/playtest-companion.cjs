/* Browser playtest of Maya mode and the "cinnamon" things in the eight real worlds. Usage: node scripts/playtest-companion.cjs [base URL]
   ONLY=ice,cube limits the worlds; PART=desktop or PART=phone runs one half. ONLY_WAITS=1 runs just the checks
   of the thief's wait for Maya (and the things), NO_WAITS=1 all but those. ONLY_NEW=1 runs just her hiding places,
   the dog treat's time and the cheese's flight, NO_NEW=1 all but those. */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { player } = require('./playtest-secrets.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const PROMPT = 'Woof! Who is hiding here? Walk in to find Maya!';
const RIDE_MS = 20000;
/** How far beyond her hiding place counts as walked past (CONFIG.companion.passPx). */
const PASS = 260;
/** The thief's wait for her (CONFIG.companion.waitHint). */
const WAIT_HINT = 'Woof! Maya is hiding up ahead. Follow her barks!';
const ATTIC_HINT = 'Woof! Maya is hiding in the attic. Listen for her barks!';
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/**
 * One row per world. `range`: the stretch the bot rides back and forth over. `pit`: where a ride walks off
 * into a gap, waiting first for `ferry` to be far away. `hazard`: somewhere harmful to ride into.
 * `things`: the two "cinnamon" things, with where their word is (pixels from the picture's middle).
 */
const WORLDS = [
  {
    name: 'ice', range: [6760, 8190], pit: { x: 8930, swing: 'swing1' }, hazard: { x: 10070, y: 420, stay: 'icicle4' }, phone: true,
    things: [['flag', 'cinnamonFlag', 30], ['sled', 'cinnamonSled', 2]],
  },
  {
    name: 'desert', range: [7420, 9080], pit: { x: 9170, ferry: 'ferry', past: 9370 }, hazard: { x: 7850, y: 420, to: 7980 },
    things: [['jar', 'cinnamonJar', 0], ['camel', 'cinnamonCamel', -15]],
  },
  {
    name: 'normal', range: [6660, 8040], pit: { x: 5750, ferry: 'raft2', past: 5912 },
    things: [['mailbox', 'cinnamonMailbox', 3], ['barrow', 'cinnamonBarrow', 6]],
  },
  {
    name: 'falling', range: [7800, 8310], hazard: { x: 9350, y: 4160, to: 9480 },
    things: [['kite', 'cinnamonKite', 0], ['airship', 'cinnamonAirship', 12]],
  },
  {
    name: 'cube', range: [6420, 7390], pit: { x: 4310, ferry: 'ferry', past: 4490 },
    things: [['blocks', 'cinnamonBlocks', 0], ['train', 'cinnamonTrain', -37]],
  },
  {
    name: 'ladder', phone: true, range: [7800, 8560], pit: { x: 9480, swing: 'swing' }, hazard: { x: 10500, y: 300, to: 10640 },
    things: [['watering-can', 'cinnamonWateringCan', -18], ['lunch-box', 'cinnamonLunchBox', -5]],
  },
  {
    name: 'scary', range: [7280, 8460], pit: { x: 5355 }, hazard: { x: 5150, y: 420, stay: 'puff' },
    things: [['bat-house', 'cinnamonBatHouse', 0], ['treat-bag', 'cinnamonTreatBag', -1]],
  },
  {
    name: 'mansion', level: 'floor:attic', range: [1900, 2920], phone: true,
    things: [['music-box', 'cinnamonMusicBox', -4, 'floor:ballroom'], ['mug', 'cinnamonMug', -9, 'floor:kitchen']],
  },
];

async function open(browser, label, options) {
  const context = await browser.newContext(options);
  await pinMaya(context);
  await context.addInitScript(() => window.sessionStorage.setItem('coin-chase-dev-break', 'off')); // get-ready break: playtest-break.cjs
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?level=practice`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  await page.waitForTimeout(500);
  const touch = !!options.hasTouch;
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  /** Everything the bot steers by, in one round trip. */
  const look = () =>
    hook(() => {
      const c = window.__coinChase;
      const s = c.getState();
      const state = c.session().state;
      const out = { s, m: c.companion(), score: state.score, lives: state.lives, taken: state.progress.collectedCoinIds.length };
      // A hidden mini game's coins count too: the ride can run straight through one.
      out.taken += Object.values(state.progress.secretCoins ?? {}).reduce((a, b) => a + b, 0);
      try {
        const e = c.elements();
        out.enemies = [...e.helpers, ...c.ghosts()].map((h) => ({ x: h.x, y: h.y }));
        out.movers = e.movers;
        out.traps = e.traps;
        out.clock = c.desert().clockMs;
        out.toast = c.messages().toast;
      } catch {
        out.enemies = null; // the level is changing
      }
      return out;
    });
  // This script is about her, so its score shortcuts keep the thief's wait for her as a player would find it.
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0, { keepWait: true });
      window.__coinChase.setLives(8);
    });
  const start = async (id) => {
    await d.releaseAll();
    await hook((i) => window.__coinChase.newGame(i), id);
    await page.waitForFunction((i) => window.__coinChase.getState()?.levelId === i && window.__coinChase.companion(), id);
    await d.wait(600);
    await calm();
  };
  const prompt = () => hook(() => window.__coinChase.actionPrompt());
  const picture = (name) => page.screenshot({ path: path.join(SHOTS, `companion-${name}${touch ? '-phone' : ''}.png`) });
  const poll = async (test, ms = 6000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await d.wait(30);
    }
    return false;
  };
  /** Waits for the next bark ("Woof!" at her cover) and returns what was heard, or null if she stays quiet. */
  const nextBark = async (ms = 6000) => {
    const before = (await look()).m.woofs;
    return (await poll(async () => (await look()).m.woofs > before, ms)) ? (await look()).m.bark : null;
  };
  return { ...d, page, hook, look, calm, start, prompt, picture, poll, nextBark, touch, label };
}

/** Each thing is in the level, and on the screen with its word when the hero stands beside it. */
async function things(t, w) {
  for (const [what, kind, word, level] of w.things) {
    await t.start(level ?? `world:${w.name}`);
    const info = await t.info();
    const found = info.decor.filter((q) => q.kind === kind);
    const thing = found[0];
    if (!thing) {
      check(`${t.label} ${w.name}: the ${what} is in the level`, false);
      continue;
    }
    // Stand just left of the word, or right of it where that is off the ledge.
    const ground = [...info.platforms, ...info.oneWay];
    const stands = (x) => ground.some((p) => p.y === thing.y && x >= p.x + 14 && x <= p.x + p.w - 14);
    const at = [thing.x + word - 55, thing.x + word + 55].find(stands) ?? thing.x + word;
    await t.teleport(at, thing.y, 3400); // long enough for the level's banner to go
    await t.calm();
    await t.wait(300);
    const s = await t.state();
    const cam = await t.hook(() => ({ x: window.__coinChase.elements().camera.x, y: window.__coinChase.falling().camera.y }));
    const x = thing.x + word - cam.x;
    const y = thing.y - cam.y;
    const view = info.view;
    check(
      `${t.label} ${w.name}: the ${what} is there once, its word on screen with the hero beside it`,
      found.length === 1 && x > 40 && x < view.picture.width - 40 && y > 40 && y <= view.height + 4 && Math.abs(s.x - thing.x - word) < 90,
      `screen ${x.toFixed(0)},${y.toFixed(0)}`,
    );
    await t.picture(`${w.name}-${what}`);
  }
}

/** From below the nook (or the foot of the attic's ladder) to sitting on Maya, by real input. */
async function mount(t, w, spot, { calm = true } = {}) {
  const riding = async () => (await t.look()).m.riding;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (w.name === 'mansion') {
      await t.teleport(2480, 420, 500);
      await t.press('up');
      await t.until((s) => !s.onLadder && s.y === spot.y && s.onGround, 6000);
      await t.release('up');
      await t.press('right');
      await t.poll(riding, 3000);
    } else {
      // A running jump from a little way off lands on the ledge.
      await t.teleport(spot.x - 135, spot.y + 92, 450);
      if (calm) await t.calm();
      await t.press('right');
      await t.press('jump');
      await t.poll(riding, 900);
    }
    await t.releaseAll();
    if (await riding()) return true;
    await t.wait(600);
  }
  return false;
}

/**
 * Rides back and forth over the range by real input, heading for the nearest enemy, until `done`. Keeps the
 * books: every pop must be worth exactly 10, and nothing may ever be taken.
 */
async function ride(t, w, books, done, ms = 60000) {
  const [lo, hi] = w.range;
  let dir = 1;
  let lastX = null;
  let stuckSince = 0;
  let jumping = 0;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const now = await t.look();
    note(books, now);
    if (!now.m?.riding || !now.enemies || done(now)) break;
    const { s } = now;
    if (s.x >= hi - 20) dir = -1;
    else if (s.x <= lo + 20) dir = 1;
    const near = now.enemies
      .filter((e) => e.x > lo - 30 && e.x < hi + 30 && Math.abs(e.y - s.y) < 200)
      .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    if (near && Math.abs(near.x - s.x) > 12) dir = Math.sign(near.x - s.x);
    await t.steer(dir);
    if (lastX !== null && Math.abs(s.x - lastX) < 3 && !jumping) stuckSince ||= Date.now();
    else stuckSince = 0;
    lastX = s.x;
    const above = near && near.y < s.y - 40; // a ghost or a helper up on something
    if (s.onGround && !jumping && ((stuckSince && Date.now() - stuckSince > 200) || above)) {
      await t.press('jump');
      jumping = Date.now() + 450;
    }
    if (jumping && Date.now() > jumping && s.onGround) {
      await t.release('jump');
      jumping = 0;
    }
    await t.wait(20);
  }
  await t.releaseAll();
}

function note(books, now) {
  const { m, score, taken, lives, clock } = now;
  if (!m) return;
  const last = books.last;
  // Play time inside the thief's house, where the ride's clock holds.
  if (last?.held && m.clockHeld) {
    books.indoors += clock - last.clock;
    books.ticked += last.msLeft - m.msLeft;
  }
  if (last) {
    const popped = m.popped - last.popped;
    const lying = taken - last.taken;
    if (popped > 0) books.pops.push(score - last.score - lying);
    if (score < last.score || lives < last.lives) books.lost.push(`score ${last.score}>${score}, lives ${last.lives}>${lives} at ${now.s?.x.toFixed(0)}`);
    if (score - last.score !== lying + 10 * popped) books.odd.push(`score +${score - last.score} for ${lying} coins and ${popped} pops`);
  }
  books.last = { popped: m.popped, score, taken, lives, clock, msLeft: m.msLeft, held: m.clockHeld };
}

/** A walk off the edge into a gap while riding: hero and dog come back, at no cost. */
async function pit(t, w, books) {
  if (!w.pit) return;
  const { x, ferry, past, swing } = w.pit;
  let back = false;
  let after;
  for (let attempt = 0; attempt < 4 && !back; attempt++) {
    const info = await t.info();
    const edgeY = info.platforms.find((p) => x >= p.x && x <= p.x + p.w)?.y ?? 420;
    await t.teleport(x, edgeY, 500);
    // Wait for the ferry (or the swing) to be out of the way.
    await t.poll(async () => {
      const q = (await t.look()).movers?.find((m) => m.id === (ferry ?? swing));
      return ferry ? q && q.x > past : !swing || (q && q.x > x + 140);
    }, 14000);
    await t.press('right');
    back = await t.poll(async () => /Maya carried you back!|Floating back up/.test((await t.look()).toast ?? ''), 3000);
    await t.release('right');
    await t.wait(1400);
    after = await t.look();
    note(books, after);
  }
  check(
    `${t.label} ${w.name}: a fall into a gap puts hero and dog back on safe ground at no cost`,
    back && after.s.onGround && after.m.riding && !books.lost.length,
    `toast "${after.toast}", now ${after.s.x.toFixed(0)},${after.s.y.toFixed(0)}, lives ${after.lives}`,
  );
}

/** Riding into spikes, or waiting under a trap until it goes off. */
async function hazard(t, w, books) {
  if (!w.hazard) return;
  const { x, y, to, stay } = w.hazard;
  await t.teleport(x - (stay ? 0 : 60), y, 400);
  note(books, await t.look());
  let met;
  if (stay) {
    met = await t.poll(async () => (await t.look()).traps?.find((q) => q.id === stay)?.phase === 'on', 9000);
    await t.wait(400);
  } else {
    await t.press('right');
    met = await t.until((s) => s.x >= to, 5000);
    await t.release('right');
  }
  const now = await t.look();
  note(books, now);
  check(`${t.label} ${w.name}: ${stay ? `the ${stay} going off` : 'riding over spikes'} costs nothing`, met && now.m.riding && !books.lost.length, `lives ${now.lives}, ${books.lost.join('; ')}`);
}

/** The Mansion: the ride goes through the elevator, its clock held while the pad is open. */
async function elevator(t, w, books) {
  await t.teleport(3390, 420, 700);
  note(books, await t.look());
  const panel = () => t.hook(() => window.__coinChase.mansion().panel);
  await t.tap('action');
  const opened = await t.poll(async () => !!(await panel()), 3000);
  const before = (await t.look()).m.msLeft;
  await t.wait(2000);
  const held = (await t.look()).m.msLeft;
  check(`${t.label} mansion: the elevator opens while riding, and the clock holds`, opened && Math.abs(before - held) < 1, `${Math.round(before)} then ${Math.round(held)}`);
  const click = async (id) => {
    const b = (await panel()).buttons.find((q) => q.id === id);
    const box = await t.page.locator('canvas').boundingBox();
    if (t.touch) await t.page.touchscreen.tap(box.x + b.x, box.y + b.y);
    else await t.page.mouse.click(box.x + b.x, box.y + b.y);
    await t.wait(150);
  };
  if (t.touch) {
    await click('7');
    await click('go');
  } else {
    await t.page.keyboard.press('7');
    await t.page.keyboard.press('Enter');
  }
  const moved = await t.poll(async () => {
    // The floors are shuffled, so the next one may be another attic: go by its number.
    const floor = await t.hook(() => window.__coinChase.session().state.mansion.currentFloor);
    return floor === 7 && (await t.look()).m?.riding;
  }, 15000);
  await t.wait(1500);
  const now = await t.look();
  check(`${t.label} mansion: the hero rides out on the next floor, the ride going on`, moved && now.m.riding && now.m.msLeft <= held && now.m.msLeft > held - 6000, `${now.s.levelId}, ${Math.round(now.m?.msLeft ?? 0)} ms left`);
  await t.picture('mansion-next-floor');
  books.last = null; // a new floor counts from nothing
}

const floorOf = (w, spot) => (w.name === 'mansion' ? 420 : spot.y + 92);

/** Somewhere to stand at x: the ledge or ground there nearest the walking line. Null over a gap. */
function footing(info, x, floor) {
  const under = [...info.platforms, ...info.oneWay].filter((p) => x >= p.x + 20 && x <= p.x + p.w - 20);
  return under.sort((a, b) => Math.abs(a.y - floor) - Math.abs(b.y - floor))[0]?.y ?? null;
}

/** She is out of sight behind her cover, and her barking leads there: louder from nearer, from her side. */
async function hiding(t, w, info) {
  const spot = info.companion;
  const floor = floorOf(w, spot);
  let now = await t.look();
  const { cover, dog } = now.m;
  check(`${t.label} ${w.name}: Maya waits at her spot`, now.m.phase === 'waiting' && dog && Math.abs(dog.x - spot.x) < 1 && Math.abs(dog.y - spot.y) < 1, `${spot.x},${spot.y}`);
  check(
    `${t.label} ${w.name}: she is out of sight, all of her behind the cover`,
    cover && cover.x <= spot.x - 50 && cover.x + cover.w >= spot.x + 50 && cover.y <= spot.y - 98 && cover.y + cover.h >= spot.y,
    JSON.stringify(cover),
  );

  /** Stands near x (the first footing from there) and waits for a bark. */
  const from = async (dx) => {
    for (let x = spot.x + dx; x !== spot.x + dx + Math.sign(-dx) * 600; x += Math.sign(-dx) * 40) {
      const y = footing(info, x, floor);
      if (y === null) continue;
      await t.teleport(x, y, 200);
      await t.calm();
      const bark = await t.nextBark();
      return { bark, x, shown: (await t.prompt())?.id };
    }
    return { bark: null };
  };
  const far = await from(w.name === 'mansion' ? -1600 : -1300);
  const mid = await from(-600);
  const near = await from(-240);
  const loud = [far, mid, near].map((h) => h.bark?.volume ?? 0);
  check(
    `${t.label} ${w.name}: she barks while the hero is in range, louder from nearer`,
    loud[0] > 0 && loud[1] > loud[0] + 0.1 && loud[2] > loud[1] + 0.05,
    loud.map((v) => v.toFixed(2)).join(' < '),
  );
  check(
    `${t.label} ${w.name}: the bark comes from her side, and no bubble names her from there`,
    [far, mid, near].every((h) => h.bark && h.bark.pan > 0 && h.shown !== 'maya'),
    [far, mid, near].map((h) => h.bark?.pan.toFixed(2)).join(', '),
  );
  const beyond = footing(info, spot.x + 500, floor);
  if (beyond !== null) {
    await t.teleport(spot.x + 500, beyond, 200);
    await t.calm();
    const right = await t.nextBark();
    check(`${t.label} ${w.name}: from past her it comes from the left`, right && right.pan < -0.5, `${right?.pan.toFixed(2)}`);
  }

  // In the attic she is up on the loft: the bubble is read at the top of the ladder.
  const at = w.name === 'mansion' ? { x: 2485, y: spot.y } : { x: spot.x - 90, y: floor };
  await t.teleport(at.x, at.y, 600);
  await t.calm();
  const shown = await t.poll(async () => (await t.prompt())?.text === PROMPT, 3000);
  check(`${t.label} ${w.name}: "${PROMPT}" shows at her cover`, shown, (await t.prompt())?.text ?? 'no bubble');
  await t.wait(2200); // banners and messages go
  await t.teleport(at.x, at.y, 300); // in case a helper bumped the hero meanwhile
  await t.nextBark();
  await t.wait(250);
  await t.picture(`${w.name}-hiding`);
}

async function world(t, w) {
  const id = w.level ?? `world:${w.name}`;
  await t.start(id);
  const info = await t.info();
  const spot = info.companion;
  const floor = floorOf(w, spot);
  await hiding(t, w, info);
  if (info.dark) {
    const { cover } = (await t.look()).m;
    check(`${t.label} ${w.name}: her "Woof!" is drawn above the dark, so it shows with the sound off`, cover.darkDepth !== null && cover.markDepth > cover.darkDepth, `mark at depth ${cover.markDepth}, the dark at ${cover.darkDepth}`);
  }

  await t.calm();
  const mounted = await mount(t, w, spot);
  const books = { pops: [], lost: [], odd: [], last: null, indoors: 0, ticked: 0 };
  let now = await t.look();
  note(books, now);
  const startClock = now.clock;
  const startLeft = now.m.msLeft;
  const woofs = now.m.woofs;
  const banner = await t.poll(async () => (await t.hook(() => window.__coinChase.messages().banner)) === 'Maya mode!', 1500);
  check(`${t.label} ${w.name}: touching her cover finds her and starts Maya mode, with the banner "Maya mode!"`, mounted && banner);
  await t.poll(async () => !(await t.look()).m.emerging, 1500);
  now = await t.look();
  check(
    `${t.label} ${w.name}: the countdown shows and the hero rides`,
    /^Maya mode (20|19) s$/.test(now.m.hud?.text ?? '') && now.m.seat > 0 && startLeft > RIDE_MS - 3000,
    `${now.m.hud?.text}, seat ${now.m.seat}`,
  );
  check(`${t.label} ${w.name}: no bubble for her while riding`, (await t.prompt())?.id !== 'maya');
  await t.wait(400);
  await t.picture(`${w.name}-riding`);

  // Pop something, then ride out the rest of the 20 seconds, all by real input.
  await ride(t, w, books, (q) => q.m.popped >= 2, 9000);
  now = await t.look();
  check(`${t.label} ${w.name}: enemies touched on Maya pop`, now.m.popped >= 1, `${now.m.popped} popped`);
  await t.picture(`${w.name}-popped`);
  let last = await t.look();
  const stop = Date.now() + 45000;
  while (last.m?.riding && Date.now() < stop) {
    await ride(t, w, books, (q) => ((last = q), false), 4000);
    last = await t.look();
    note(books, last);
  }
  const used = last.clock - startClock - books.indoors;
  if (books.indoors > 500) {
    check(`${t.label} ${w.name}: the ride's clock holds inside the thief's house`, books.ticked < 1, `${(books.indoors / 1000).toFixed(1)} s indoors`);
  }
  check(
    `${t.label} ${w.name}: the ride ends after 20 seconds of play`,
    last.m.phase === 'done' && Math.abs(used - startLeft) < 1500 && startLeft <= RIDE_MS,
    `${(used / 1000).toFixed(1)} s from ${(startLeft / 1000).toFixed(1)} s shown`,
  );
  check(`${t.label} ${w.name}: she says goodbye`, last.m.leaving && !last.m.riding && !last.m.hud && last.m.seat === 0);
  await t.wait(650);
  await t.picture(`${w.name}-goodbye`);
  await t.wait(1100);
  now = await t.look();
  note(books, now);
  check(`${t.label} ${w.name}: the hero ends on safe ground`, now.s.onGround && now.lives === 8, `${now.s.x.toFixed(0)},${now.s.y.toFixed(0)}`);
  check(`${t.label} ${w.name}: every pop was worth exactly 10 coins`, books.pops.length >= 1 && books.odd.length === 0, `pops paid ${books.pops.join(',')}; ${books.odd.join('; ')}`);
  check(`${t.label} ${w.name}: no coins and no life lost during the ride`, books.lost.length === 0, books.lost.join('; '));

  // Once a visit.
  await t.poll(async () => !(await t.look()).m.leaving, 8000);
  await t.calm();
  await t.teleport(spot.x, spot.y, 900);
  const quiet = await t.nextBark(4500);
  const again = await t.look();
  check(
    `${t.label} ${w.name}: found once, she does not hide or bark again in this visit`,
    again.m.phase === 'done' && !again.m.riding && !again.m.dog && !again.m.spot && quiet === null && again.m.woofs === woofs && (await t.prompt())?.id !== 'maya',
    `${woofs} woofs before, ${again.m.woofs} after`,
  );

  // A second ride, put on by the test hook, for the gaps, the harm and (in the Mansion) the elevator.
  if (!w.pit && !w.hazard && w.name !== 'mansion') return;
  const more = { pops: [], lost: [], odd: [], last: null, indoors: 0, ticked: 0 };
  const again20 = async () => {
    await t.calm();
    await t.hook((ms) => window.__coinChase.startRide(ms), RIDE_MS);
    await t.wait(200);
    more.last = null;
  };
  if (w.pit) {
    await again20();
    await pit(t, w, more);
  }
  if (w.hazard) {
    await again20();
    await hazard(t, w, more);
  }
  if (w.name === 'mansion') {
    await again20();
    await elevator(t, w, more);
  }
}

/** 100 points by popping: the ride keeps its full 20 seconds, then the thief spots the hero. */
async function alert(t, w) {
  const id = `world:${w.name}`;
  await t.start(id);
  const info = await t.info();
  await t.calm();
  const mounted = await mount(t, w, info.companion);
  await t.hook(() => window.__coinChase.setScore(80));
  const books = { pops: [], lost: [], odd: [], last: null, indoors: 0, ticked: 0 };
  let now = await t.look();
  note(books, now);
  const startClock = now.clock;
  const startLeft = now.m.msLeft;
  await ride(t, w, books, (q) => q.m.popped >= 2 && q.score >= 100, 12000);
  now = await t.look();
  const at100 = now.m.msLeft;
  check(`${t.label} ${w.name} alert: 100 points by pops during the ride`, mounted && now.score >= 100 && now.m.popped >= 1 && at100 > 3000, `score ${now.score}, ${now.m.popped} popped, ${(at100 / 1000).toFixed(1)} s left`);
  let early = false;
  let last = now;
  const stop = Date.now() + 45000;
  while (last.m?.riding && Date.now() < stop) {
    await ride(t, w, books, (q) => ((early ||= q.s.alerting), (last = q), false), 3000);
    last = await t.look();
    note(books, last);
    early ||= last.m?.riding && last.s.alerting;
  }
  const used = last.clock - startClock - books.indoors;
  check(
    `${t.label} ${w.name} alert: no call from the thief while riding, and the ride keeps its 20 seconds`,
    !early && Math.abs(used - startLeft) < 1500,
    `${(used / 1000).toFixed(1)} s ridden from ${(startLeft / 1000).toFixed(1)} s`,
  );
  const began = Date.now();
  const called = await t.poll(async () => (await t.state())?.alerting, 3000);
  check(`${t.label} ${w.name} alert: the thief's call comes right after`, called, `${Date.now() - began} ms after the last look`);
  await t.picture(`${w.name}-alert-after`);
  const raced = await t.poll(async () => (await t.hook(() => window.__coinChase.session().state.progress.raceActive)), 9000);
  check(`${t.label} ${w.name} alert: and the race follows`, raced);
}

// ----- The thief's call waits for Maya -----

/** A score over the target, with the wait for her left as it is. */
const over = (t) =>
  t.hook(() => {
    window.__coinChase.setLives(8);
    window.__coinChase.setScore(130, { keepWait: true });
  });
const wordsFor = (w) => (w.name === 'mansion' ? ATTIC_HINT : WAIT_HINT);
const hintNow = (t) => t.hook(() => window.__coinChase.messages().hint);

/** Watches for `ms`: true when neither the hint nor the thief's call shows in that time. */
async function quietFor(t, w, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await hintNow(t)) === wordsFor(w) || (await t.state()).alerting) return false;
    await t.wait(100);
  }
  return true;
}

/** Score over the target before she is reached: the hint, no call. Then found and ridden: the call follows. */
async function waitThenRide(t, w, name) {
  await t.start(w.level ?? `world:${w.name}`);
  const spot = (await t.info()).companion;
  await t.wait(600);
  await over(t);
  const said = await t.poll(async () => (await hintNow(t)) === wordsFor(w), 5000);
  const s = await t.look();
  check(`${name}: over 100 before Maya there is no call, and one hint says where she is`, said && !s.s.alerting && s.m.awaited && s.m.hinted, `"${await hintNow(t)}", score ${s.score}`);
  const found = await mount(t, w, spot, { calm: false });
  await t.wait(500);
  const on = await t.look();
  check(`${name}: found and ridden, the hint goes and there is still no call`, found && on.m.riding && !on.s.alerting && (await hintNow(t)) !== wordsFor(w) && on.score >= 100, `score ${on.score}, hint "${await hintNow(t)}"`);
  await t.hook(() => window.__coinChase.setRideTime(700));
  if (w.name === 'mansion') {
    await t.poll(async () => (await t.look()).m.phase === 'done', 6000);
    check(`${name}: after the ride there is no automatic call here, and the hint does not return`, await quietFor(t, w, 3000));
    return;
  }
  const called = await t.poll(async () => (await t.state()).alerting, 8000);
  const after = await t.look();
  check(`${name}: and the thief's call starts when the ride ends`, called && after.m?.phase === 'done', `phase ${after.m?.phase}`);
}

/**
 * Real input from just before her ledge, along the ground under it, to beyond the pass point. It jumps only
 * once clear of her cover, so she is never found. Returns where the hero was after every frame, and what was on.
 *
 * Every frame, not only when the bot looks: the thief's call stops the hero's body part way through a frame,
 * and the next frame puts him back where the last one drew him, a few pixels short of where the call was made
 * from. A later look reads that spot, and can say 259 for a call made beyond 260.
 */
async function walkPast(t, w, info) {
  const spot = info.companion;
  await t.teleport(spot.x - 60, floorOf(w, spot), 250);
  // Asked for from between frames, so it always runs after the game's own frame.
  await t.hook(() => {
    const frames = [];
    window.__passFrames = frames;
    const note = () => {
      if (window.__passFrames !== frames) return;
      const s = window.__coinChase.getState();
      const m = window.__coinChase.companion();
      if (s && m) frames.push({ x: s.x, alerting: s.alerting, passed: m.passed, phase: m.phase });
      requestAnimationFrame(note);
    };
    requestAnimationFrame(note);
  });
  await t.press('right');
  let jumping = 0;
  let lastX = null;
  let stuck = 0;
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    const now = await t.look();
    if (!now.enemies) break; // the level has closed for the thief
    const { s, m } = now;
    if (s.alerting || (w.name === 'mansion' && m.passed)) break;
    await t.press('right');
    const clear = s.x > spot.x + 90;
    const enemy = now.enemies.some((e) => e.x - s.x > 25 && e.x - s.x < 120 && Math.abs(e.y - s.y) < 40);
    const spikes = info.hazards.some((h) => h.x - s.x > 10 && h.x - s.x < 75 && Math.abs(h.y - s.y) < 40);
    stuck = lastX !== null && Math.abs(s.x - lastX) < 2 ? stuck || Date.now() : 0;
    lastX = s.x;
    if (clear && s.onGround && !jumping && (enemy || spikes || (stuck && Date.now() - stuck > 200))) {
      await t.press('jump');
      jumping = Date.now() + 450;
    }
    if (jumping && Date.now() > jumping && s.onGround) {
      await t.release('jump');
      jumping = 0;
    }
    await t.wait(20);
  }
  await t.releaseAll();
  return t.hook(() => {
    const frames = window.__passFrames;
    window.__passFrames = null;
    return frames;
  });
}

/** Walked past without touching her cover: the call starts once the hero is far enough beyond her. */
async function waitThenPass(t, w, name) {
  await t.start(w.level ?? `world:${w.name}`);
  const info = await t.info();
  const spot = info.companion;
  await t.wait(600);
  await over(t);
  await t.poll(async () => (await hintNow(t)) === wordsFor(w), 5000);
  const seen = await walkPast(t, w, info);
  // The first frame that shows the pass: everything before it is short of the point, and it is beyond it.
  const at = seen.findIndex((q) => q.passed || q.alerting);
  const before = seen.slice(0, Math.max(0, at));
  const called = seen[at] ?? {};
  const early = before.some((q) => q.x > spot.x + PASS);
  const last = seen.at(-1) ?? {};
  const done = w.name === 'mansion' ? last.passed && !last.alerting : last.passed && last.alerting;
  const beyond = (x) => (x - spot.x).toFixed(1);
  check(
    `${name}: walked past her, no call until ${PASS} px beyond, then ${w.name === 'mansion' ? 'the wait is over' : 'the thief calls'}`,
    before.length > 5 && !early && done && last.phase === 'waiting' && called.x > spot.x + PASS && called.x < spot.x + PASS + 160,
    `${before.length} frames before, the last ${beyond(before.at(-1)?.x)} px beyond her; called at ${beyond(called.x)}, at rest ${beyond(last.x)}, ${last.phase}`,
  );
}

/** A save and a reload in the middle of the wait: still waiting, and nothing said twice. */
async function waitThroughReload(t, w, name) {
  const id = w.level ?? `world:${w.name}`;
  await t.start(id);
  // A level started by the hook is not the game's current world: make it so, or Continue goes elsewhere.
  await t.hook((world) => {
    const c = window.__coinChase;
    c.setWorldIndex(c.world().worldOrder.indexOf(world));
    c.useSlot(0);
  }, w.name);
  await t.wait(600);
  await over(t);
  const said = await t.poll(async () => (await hintNow(t)) === wordsFor(w), 5000);
  await t.hook(() => window.dispatchEvent(new Event('pagehide')));
  await t.page.goto(`${BASE}/?level=practice`);
  await t.page.waitForFunction(() => window.__coinChase?.getState());
  await t.wait(400);
  await t.hook(() => window.__coinChase.resumeSlot(0));
  await t.page.waitForFunction((i) => window.__coinChase.getState()?.levelId === i && window.__coinChase.companion(), id);
  const quiet = await quietFor(t, w, 3500);
  const back = await t.look();
  check(`${name}: after a save and a reload it still waits, with no second hint`, said && quiet && back.m.awaited && back.m.hinted && back.score >= 100, `score ${back.score}, waiting ${back.m.awaited}`);
  if (w.name === 'mansion') return;
  const info = await t.info();
  const x = info.companion.x + PASS + 30;
  await t.teleport(x, footing(info, x, floorOf(w, info.companion)) ?? floorOf(w, info.companion), 50);
  check(`${name}: and the reloaded wait ends beyond her as before`, await t.poll(async () => (await t.state()).alerting, 3000));
}

/** Once she has been used in this visit, 100 points calls the thief at once. */
async function usedAlready(t, w, name) {
  await t.start(w.level ?? `world:${w.name}`);
  await t.hook(() => window.__coinChase.startRide(600));
  await t.poll(async () => {
    const { m } = await t.look();
    return m.phase === 'done' && !m.leaving;
  }, 8000);
  await t.wait(400);
  const began = Date.now();
  await over(t);
  if (w.name === 'mansion') {
    check(`${name}: with her already used there is no hint and no call`, await quietFor(t, w, 2500));
    return;
  }
  const called = await t.poll(async () => (await t.state()).alerting, 2500);
  check(`${name}: with her already used, 100 points calls the thief at once`, called && (await hintNow(t)) !== wordsFor(w), `${Date.now() - began} ms`);
}

async function waits(t, w) {
  const name = `${t.label} ${w.name} wait`;
  for (const step of [waitThenRide, waitThenPass, waitThroughReload, usedAlready]) {
    try {
      await step(t, w, name);
    } catch (e) {
      check(`${name}: ${step.name} ran to the end`, false, e.message.split('\n')[0]);
    }
    await t.releaseAll();
  }
}

/**
 * Everything a player can have on reaching her, from nothing, in the running game: both secrets played and the
 * stash opened by real input, and every coin up to her picked up by putting the hero on it.
 */
async function everything(browser, id) {
  const name = `desktop ${id} from nothing`;
  const context = await browser.newContext(DESKTOP);
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?level=practice`);
  await page.waitForFunction(() => window.__coinChase?.getState());
  const d = await player(page, context, false);
  await d.restart(`world:${id}`);
  // A level started by the hook comes with a slide's bonus: this check counts from nothing.
  await page.evaluate(() => window.__coinChase.setScore(0, { keepWait: true }));
  const info = await d.info();
  const spot = info.companion;
  const stats = async () => (await d.session()).stats.coinsCollected;
  const start = { score: (await d.state()).score, coins: await stats() };
  let most = 0;
  let called = false;
  const note = async () => {
    const s = await d.state();
    most = Math.max(most, s.score);
    called ||= s.alerting;
    if (s.lives < 6) await page.evaluate(() => window.__coinChase.setLives(8));
  };

  if (id === 'ice') {
    await d.teleport(2915);
    await d.walk(2938);
    await d.hop(3010, 338);
    await d.walk(3090, { stop: false, ms: 3000 });
    await d.until((q) => q.onGround && q.y === 420, 2000);
    await d.chase('ice-snowfall');
    await note();
    await d.teleport(3940);
    await d.walk(4000);
    await d.hop(4095, 328);
    await d.walk(4165);
    await d.playChime('ice-chimes');
  } else {
    await d.teleport(1270);
    await d.press('right');
    await d.poll('desert-trail', (q) => q.playing, 3000);
    await d.gather('desert-trail');
    await note();
    await d.teleport(3960);
    await d.hop(4040, 328);
    await d.walk(4095, { tolerance: 14 });
    await d.press('jump');
    await d.poll('desert-chimes', (q) => q.playing, 2000);
    await d.release('jump');
    await d.until((q) => q.onGround, 2000);
    await d.playChime('desert-chimes');
  }
  await note();
  const paid = (await d.all()).map((q) => q.paid);
  check(`${name}: both secrets are played to the end`, (await d.all()).every((q) => q.finished), `paid ${paid.join(' and ')}`);

  await d.teleport(info.stash.x, info.stash.y);
  await d.tap('action');
  await d.until((q) => q.stashTaken, 2000);
  await note();
  check(`${name}: the stash is opened before Maya`, (await d.state()).stashTaken && info.stash.x < spot.x);

  const reach = spot.x + 74; // CONFIG.companion.touchHalfWidth
  const left = async () => (await d.elements()).coins.filter((c) => c.x <= reach);
  for (let round = 0; round < 3; round++) {
    for (const coin of await left()) {
      await d.teleport(coin.x, coin.y + 24, 60);
      await note();
    }
    if (!(await left()).length) break;
  }
  await d.wait(1200);
  await note();
  const gathered = (await stats()) - start.coins;
  const state = await d.state();
  const look = await page.evaluate(() => window.__coinChase.companion());
  check(
    `${name}: every coin before her, both secrets and the stash stay under 100`,
    start.score === 0 && (await left()).length === 0 && gathered <= 89 && gathered >= 80 && most < 100 && !called && !state.alerting && look.phase === 'waiting' && !look.passed,
    `${gathered} gathered, score ${state.score}, highest ${most}, ${(await left()).length} left behind`,
  );
  await context.close();
}

/** Riding through a world's own mechanics, in the real worlds, by real input. */
async function mechanics(t) {
  // A hint on screen as the ride starts gives the banner its place, and comes back after it. (A fresh page:
  // each hint shows once.)
  await t.page.goto(`${BASE}/?level=world:ice`);
  await t.page.waitForFunction(() => window.__coinChase?.getState()?.levelId === 'world:ice' && window.__coinChase.companion());
  const messages = () => t.hook(() => window.__coinChase.messages());
  await t.poll(async () => !!(await messages()).hint, 8000);
  const hint = (await messages()).hint;
  await t.hook((ms) => window.__coinChase.startRide(ms), RIDE_MS);
  await t.poll(async () => (await messages()).banner === 'Maya mode!', 1500);
  const under = await messages();
  check(`${t.label} ice: a hint on screen gives way to the "Maya mode!" banner`, !!hint && under.banner === 'Maya mode!' && under.hint === '', `was "${hint}", with the banner "${under.hint}"`);
  const back = await t.poll(async () => (await messages()).hint === hint, 6000);
  check(`${t.label} ice: and comes back after it`, back, (await messages()).hint || 'no hint');

  const begin = async (id) => {
    await t.start(id);
    await t.hook((ms) => window.__coinChase.startRide(ms), RIDE_MS);
    await t.wait(200);
  };
  const cubes = () => t.hook(() => window.__coinChase.cube());
  const sameCost = (a, b) => b.lives >= a.lives && b.score >= a.score && b.m.riding;

  // The Cube world: a turning room.
  await begin('world:cube');
  const room = async () => (await cubes()).find((r) => r.id === 'first');
  const r0 = await room();
  const dial = r0.switches[0];
  await t.teleport(dial.x, dial.y + r0.cell / 2, 700);
  const before = await t.look();
  await t.tap('action');
  const turning = await t.poll(async () => (await room()).turning, 2000);
  const t0 = (await t.look()).m.msLeft;
  await t.wait(250);
  const mid = await t.look();
  await t.picture('cube-turning-ride');
  await t.poll(async () => !(await room()).turning, 4000);
  await t.until((s) => s.onGround, 4000);
  await t.wait(500);
  let after = await t.look();
  check(`${t.label} cube: a room turns with the rider on Maya`, turning && (await room()).orientation !== r0.orientation);
  check(`${t.label} cube: the ride's clock waits while it turns`, Math.abs(mid.m.msLeft - t0) < 1 && after.m.msLeft < t0, `${Math.round(t0)}, ${Math.round(mid.m.msLeft)}, then ${Math.round(after.m.msLeft)}`);
  const x0 = after.s.x;
  await t.press('right');
  await t.wait(600);
  await t.release('right');
  await t.wait(300);
  const there = await t.look();
  await t.press('left');
  await t.wait(600);
  await t.release('left');
  await t.wait(400);
  const moved = await t.look();
  check(
    `${t.label} cube: not stuck after the turn, nothing lost`,
    after.s.onGround && there.s.x > x0 + 40 && moved.s.x < there.s.x - 40 && sameCost(before, moved),
    `${x0.toFixed(0)} to ${there.s.x.toFixed(0)} and back to ${moved.s.x.toFixed(0)}, lives ${moved.lives}`,
  );

  // The Desert: quicksand, then a sandstorm.
  await begin('world:desert');
  await t.teleport(2760, 420, 500);
  let a = await t.look();
  await t.press('right');
  await t.until((s) => s.x >= 2860, 4000);
  await t.release('right');
  await t.wait(1800);
  const sunk = await t.look();
  await t.picture('desert-quicksand-ride');
  check(`${t.label} desert: quicksand does not pull Maya under`, sunk.s.y <= 421 && sameCost(a, sunk), `feet ${sunk.s.y.toFixed(1)}`);
  await t.press('right');
  const out = await t.until((s) => s.x >= 2970, 5000);
  await t.release('right');
  const gone = await t.look();
  check(`${t.label} desert: she walks out again, and the clock ran`, out && gone.m.msLeft < a.m.msLeft - 1500 && sameCost(a, gone), `x ${gone.s.x.toFixed(0)}, ${Math.round(a.m.msLeft - gone.m.msLeft)} ms used`);
  await t.teleport(3500, 420, 300);
  const windy = await t.poll(async () => (await t.hook(() => window.__coinChase.desert().storms))[0].phase === 'on', 12000);
  a = await t.look();
  await t.wait(1200);
  const held = await t.look();
  await t.picture('desert-storm-ride');
  check(`${t.label} desert: a sandstorm does not push her`, windy && Math.abs(held.s.x - a.s.x) < 2 && sameCost(a, held), `moved ${(held.s.x - a.s.x).toFixed(1)}`);

  // The Falling world: off a cliff and glide down the first drop.
  await begin('world:falling');
  await t.teleport(1040, 420, 600);
  a = await t.look();
  await t.press('right');
  await t.until((s) => s.x >= 1090, 3000);
  await t.press('jump');
  const glided = await t.until((s) => s.gliding && s.y > 520, 5000);
  const view = await t.hook(() => window.__coinChase.falling());
  await t.picture('falling-glide-ride');
  const landed = await t.until((s) => s.onGround && s.y >= 939, 15000);
  await t.releaseAll();
  await t.wait(600);
  after = await t.look();
  check(`${t.label} falling: she glides down the drop with the view following`, glided && view.drop === 'first', `drop ${view.drop}`);
  check(`${t.label} falling: lands at the bottom still riding, nothing lost, the clock running`, landed && sameCost(a, after) && after.m.msLeft < a.m.msLeft - 1000, `${after.s.x.toFixed(0)},${after.s.y.toFixed(0)}, lives ${after.lives}`);
  const x1 = after.s.x;
  await t.press('right');
  await t.wait(600);
  await t.release('right');
  check(`${t.label} falling: and runs on`, (await t.look()).s.x > x1 + 50);
}

/** Walks, or hops up, into the cover at `spot` with real keys. Resolves true once riding. */
async function walkInto(t, w, info, spot) {
  const riding = async () => (await t.look()).m.riding;
  if (w.name === 'mansion' && spot.y < floorOf(w, spot)) return mount(t, w, spot);
  // From the left, or from the right where there is nowhere within a jump to stand on the left.
  const left = footing(info, spot.x - 135, spot.y + 92);
  const side = left === null || left - spot.y > 110 ? 1 : -1;
  for (let attempt = 0; attempt < 5; attempt++) {
    const x = spot.x + side * 135;
    const y = footing(info, x, spot.y + 92) ?? spot.y;
    await t.teleport(x, y, 450);
    await t.calm();
    await t.press(side < 0 ? 'right' : 'left');
    if (y > spot.y) await t.press('jump');
    await t.until((s) => (s.x - spot.x) * side < -40, 2500);
    await t.releaseAll();
    await t.wait(150);
    if (await riding()) return true;
    await t.wait(600);
  }
  return false;
}

/** Every one of her places in turn: she is there and only there, and an empty cover does nothing. */
async function places(t, w) {
  const id = w.level ?? `world:${w.name}`;
  const count = w.name === 'mansion' ? 3 : 4;
  for (let i = 0; i < count; i++) {
    const name = `${t.label} ${w.name} place ${i}`;
    await t.hook((n) => window.__coinChase.setMayaPlace(n), i);
    await t.start(id);
    const info = await t.info();
    let { m } = await t.look();
    const spot = m.places[i];
    check(
      `${name}: she waits there, with a cover at each of the ${count} places`,
      m.places.length === count && m.place === i && m.covers === count && m.dog && Math.abs(m.dog.x - spot.x) < 1 && Math.abs(m.dog.y - spot.y) < 1,
      `${spot.x},${spot.y}, ${m.covers} covers`,
    );
    // An empty cover: walk into the next place along. Nothing happens there.
    const other = m.places[(i + 1) % count];
    await walkInto(t, w, info, other).then(() => {}, () => {});
    m = (await t.look()).m;
    check(`${name}: the cover at x ${other.x} is empty and does nothing`, m.phase === 'waiting' && !m.riding && (await t.prompt())?.id !== 'maya', `x ${(await t.state()).x.toFixed(0)}`);
    const found = await walkInto(t, w, info, spot);
    check(`${name}: walking into her cover finds her`, found, `${spot.x},${spot.y}`);
  }
  await t.hook(() => window.__coinChase.setMayaPlace(0));
}

/**
 * All the covers of one visit side by side, as a player meets them: one picture of the lot. She is behind the
 * first; the others are scenery, and nothing tells them apart but her bark.
 */
async function composite(t, w, file) {
  await t.hook(() => window.__coinChase.setMayaPlace(0));
  await t.start(`world:${w.name}`);
  const info = await t.info();
  const shots = [];
  for (const [i, spot] of (await t.look()).m.places.entries()) {
    const y = footing(info, spot.x - 150, spot.y + 92) ?? spot.y;
    await t.teleport(spot.x - 150, y, 3300); // the world's name goes
    await t.calm();
    await t.wait(300);
    const at = await t.hook(() => ({ x: window.__coinChase.elements().camera.x, y: window.__coinChase.falling().camera.y }));
    const k = t.page.viewportSize().height / info.view.height;
    const clip = { x: Math.max(0, (spot.x - at.x - 190) * k), y: Math.max(0, (spot.y - at.y - 190) * k), width: 380 * k, height: 240 * k };
    shots.push({ title: `x ${spot.x}${i === 0 ? ': she is here' : ': empty'}`, data: (await t.page.screenshot({ clip })).toString('base64') });
  }
  const page = await t.page.context().newPage();
  await page.setViewportSize({ width: 1040, height: 680 });
  const cells = shots.map((s) => `<figure><img src="data:image/png;base64,${s.data}"><figcaption>${s.title}</figcaption></figure>`).join('');
  await page.setContent(
    `<style>body{margin:0;padding:8px;background:#1d2433;display:grid;grid-template-columns:1fr 1fr;gap:8px;font:bold 16px sans-serif;color:#fff}figure{margin:0;text-align:center}img{width:100%;display:block;border-radius:8px}</style>${cells}`,
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, file), fullPage: true });
  await page.close();
}

/** Left to chance, the next visit is somewhere else; a saved visit is where it was. */
async function visits(t, w) {
  const id = 'world:ice';
  await t.hook(() => window.__coinChase.setMayaPlace(null));
  await t.start(id);
  const seen = [(await t.look()).m.place];
  for (let i = 0; i < 5; i++) {
    // The last life goes: the world starts again.
    await t.hook(() => window.__coinChase.setLives(1));
    await t.poll(async () => {
      const lives = await t.hook(() => window.__coinChase.session().state.lives);
      if (lives === 1) await t.hook(() => window.__coinChase.hurt()); // not while the hero still blinks
      return lives > 1;
    }, 12000);
    await t.wait(1200);
    seen.push((await t.look()).m.place);
  }
  check(
    `${t.label}: each new visit hides her somewhere else than the one before`,
    seen.every((p, i) => i === 0 || p !== seen[i - 1]) && new Set(seen).size >= 2,
    `places ${seen.join(', ')}`,
  );

  await t.hook(() => window.__coinChase.setMayaPlace(2));
  await t.start(id);
  await t.hook(() => {
    window.__coinChase.useSlot(0);
    window.dispatchEvent(new Event('pagehide'));
  });
  await t.page.goto(`${BASE}/?level=practice`); // the page's own place number is 0 again
  await t.page.waitForFunction(() => window.__coinChase?.getState());
  await t.wait(400);
  await t.hook(() => window.__coinChase.resumeSlot(0));
  await t.page.waitForFunction((i) => window.__coinChase.getState()?.levelId === i && window.__coinChase.companion(), id);
  await t.wait(600);
  const { m } = await t.look();
  check(`${t.label}: a save and a reload keep the place of the visit`, m.place === 2 && m.dog && Math.abs(m.dog.x - m.places[2].x) < 1, `place ${m.place}`);
}

/** One dog treat: the ride lasts 25 seconds of play. */
async function longer(t, w) {
  await t.hook(() => window.__coinChase.setMayaPlace(0));
  await t.start(`world:${w.name}`);
  const info = await t.info();
  await t.hook(() => window.__coinChase.setShop({ treats: 1 }));
  await mount(t, w, info.companion);
  await t.releaseAll();
  const from = await t.look();
  const held = await t.hook(() => window.__coinChase.shop());
  check(`${t.label}: a dog treat is eaten as the ride starts, and the countdown shows 25 s`, held.treats === 0 && /^Maya mode (25|24) s$/.test(from.m.hud?.text ?? ''), from.m.hud?.text);
  await t.poll(async () => !(await t.look()).m.riding, 45000);
  const to = await t.look();
  const used = to.clock - from.clock;
  check(`${t.label}: that ride lasts 5 seconds longer (measured in play time)`, from.m.msLeft > 23000 && Math.abs(used - from.m.msLeft) < 1200, `${(used / 1000).toFixed(1)} s of play from ${(from.m.msLeft / 1000).toFixed(1)} s left`);
}

/** The cheese: wings for the ride, then the flight and the next world, with the score carried whole. */
async function flight(t, w) {
  const menus = () => t.hook(() => window.__coinChaseMenus?.() ?? null);
  const scene = (key, ms = 10000) => t.poll(async () => (await menus())?.scene === key, ms);
  const session = () => t.hook(() => window.__coinChase.session().state);
  const press = async (id) => {
    const b = (await menus()).buttons.find((q) => q.id === id);
    await t.page.mouse.click(b.x, b.y);
  };
  const F = { takeoffMs: 2200, cruiseMs: 3200 }; // CONFIG.companion.flight

  /** From the current world's start: a ride with wings, held score `score`, to the last second of it. */
  const ride = async (score, shot) => {
    const info = await t.info();
    await t.hook(() => window.__coinChase.setShop({ cheese: true }));
    const mounted = await walkInto(t, w, info, (await t.look()).m.places[0]);
    await t.hook((n) => window.__coinChase.setScore(n, { keepWait: true }), score);
    await t.wait(900);
    const { m } = await t.look();
    const shop = await t.hook(() => window.__coinChase.shop());
    if (shot) {
      await t.press('right');
      await t.wait(250);
      await t.press('jump');
      await t.wait(260);
      await t.page.screenshot({ path: path.join(SHOTS, shot) });
      await t.releaseAll();
    }
    await t.until((s) => s.onGround, 4000);
    await t.wait(1500); // popped coins arrive
    return { mounted, winged: m.wings && !shop.cheese };
  };

  await t.hook(() => window.__coinChase.setMayaPlace(0));
  await t.start('world:ice');
  let r = await ride(130, 'maya-wings-ride.png');
  check(`${t.label}: with a cheese held, Maya has wings for the ride`, r.mounted && r.winged);
  let before = await t.look();
  check(`${t.label}: no thief is called during a winged ride, whatever the score`, before.score >= 100 && !before.s.alerting, `score ${before.score}`);
  const stats = (await session()).stats;
  await t.hook(() => window.__coinChase.setRideTime(600));
  before = await t.look();
  const flying = await scene('Flight', 6000);
  let s = await session();
  check(`${t.label}: as the ride ends she takes off and the flight scene plays`, flying, (await menus())?.scene ?? 'still in the level');
  check(
    `${t.label}: the world is finished with no race, and the score goes along whole`,
    s.worldIndex === 1 && s.score === before.score && s.scoreAtWorldEntry === s.score && !s.progress.raceActive && s.stats.livesLost === stats.livesLost && !s.shop.cheese,
    `world ${s.worldIndex}, score ${before.score} to ${s.score}`,
  );
  const began = Date.now();
  await t.poll(async () => {
    const q = await menus();
    return q?.phase === 'cruise' && q.elapsed > F.takeoffMs + 1000;
  }, 8000);
  await t.page.screenshot({ path: path.join(SHOTS, 'maya-flight.png') });
  const arrived = await scene('Story', 12000);
  check(`${t.label}: it lands by itself, and the next world's start story follows`, arrived && Date.now() - began > 4000, `${((Date.now() - began) / 1000).toFixed(1)} s more`);
  await t.wait(600);
  await press('skip');
  await t.page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'world:desert' && window.__coinChase.companion(), null, { timeout: 12000 });
  await t.wait(800);
  const next = await t.look();
  s = await session();
  check(`${t.label}: the desert starts with that score, and Maya waiting to be found`, next.score === before.score && next.m.phase === 'waiting' && next.m.covers === 4 && !next.s.alerting, `score ${next.score}`);

  // Once more, from the desert, skipping the flight by its button.
  r = await ride(60);
  await t.hook(() => window.__coinChase.setRideTime(600));
  await scene('Flight', 6000);
  await t.wait(1000);
  const at = Date.now();
  await press('skip');
  const skipped = await scene('Story', 4000);
  s = await session();
  check(`${t.label}: the flight can be skipped, straight to the next world's story`, r.winged && skipped && s.worldIndex === 2, `${Date.now() - at} ms, world ${s.worldIndex}`);
}

/** A cheese held, Maya passed without being found: the thief comes as usual and the cheese is kept. */
async function passedWithCheese(t, w) {
  await t.hook(() => window.__coinChase.setMayaPlace(1));
  await t.start('world:ice');
  const info = await t.info();
  const spot = (await t.look()).m.places[1];
  await t.hook(() => {
    window.__coinChase.setShop({ cheese: true });
    window.__coinChase.setScore(100, { keepWait: true });
  });
  await t.wait(1500);
  const waiting = !(await t.state()).alerting;
  const x = spot.x + PASS + 40;
  await t.teleport(x, footing(info, x, spot.y) ?? spot.y, 50);
  const called = await t.poll(async () => (await t.state()).alerting, 3000);
  const raced = await t.poll(async () => (await t.state())?.levelId === 'race:ice', 12000);
  const shop = await t.hook(() => window.__coinChase.shop());
  check(`${t.label}: passing her with a cheese held ends the wait and the race comes as usual`, waiting && called && raced && shop.cheese, `waited ${waiting}, cheese still held ${shop.cheese}`);
  await t.hook(() => window.__coinChase.setMayaPlace(0));
}

/** A cheese still held when the Mansion is reached turns back into its coins. */
async function refund(t) {
  const menus = () => t.hook(() => window.__coinChaseMenus?.() ?? null);
  await t.page.goto(`${BASE}/?level=race:scary`);
  await t.page.waitForFunction(() => window.__coinChase?.getState()?.levelId === 'race:scary');
  await t.hook(() => window.__coinChase.setShop({ cheese: true }));
  const score = (await t.hook(() => window.__coinChase.session().state)).score;
  await t.hook(() => window.__coinChase.race.skipCountdown());
  await t.wait(400);
  await t.hook(() => {
    const { finish: f } = window.__coinChase.levelInfo().race;
    window.__coinChase.teleport(f.x + f.w / 2, f.y + f.h);
  });
  await t.wait(2500);
  await t.tap('action');
  // Through the end story and the Mansion's start story, by their Skip buttons.
  let said = '';
  const end = Date.now() + 40000;
  while (Date.now() < end && !said) {
    const q = await menus();
    if (q?.scene === 'Story') {
      const b = q.buttons.find((i) => i.id === 'skip');
      if (b) await t.page.mouse.click(b.x, b.y);
    } else {
      const toast = await t.hook(() => window.__coinChase.getState()?.levelId?.includes('mansion') && window.__coinChase.messages().toast);
      if (toast) said = toast;
    }
    await t.wait(400);
  }
  const s = await t.hook(() => window.__coinChase.session().state);
  check(
    `${t.label}: a cheese carried into the Mansion turns back into 100 coins, and it says so`,
    said.includes('cheese') && !s.shop.cheese && s.worldOrder[s.worldIndex] === 'mansion' && s.score >= score && !s.progress.cheeseRefunded,
    `score ${score} before the race was won, ${s.score} now; "${said}"`,
  );
}

async function newThings(browser) {
  const t = await open(browser, 'desktop', DESKTOP);
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      check(`desktop ${name}: ran to the end`, false, e.message.split('\n')[0]);
    }
    await t.releaseAll();
  };
  const only = process.env.ONLY?.split(',');
  const ice = WORLDS[0];
  for (const w of WORLDS.filter((q) => !only || only.includes(q.name))) await step(`${w.name} places`, () => places(t, w));
  await step('the picture of the places', () => composite(t, ice, 'maya-places-ice.png'));
  await step('visits', () => visits(t, ice));
  await step('treat', () => longer(t, ice));
  await step('flight', () => flight(t, ice));
  await step('passed with a cheese', () => passedWithCheese(t, ice));
  await step('cheese into the Mansion', () => refund(t));
  await t.page.context().close();
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const only = process.env.ONLY?.split(',');
  const chosen = WORLDS.filter((w) => !only || only.includes(w.name));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, options] of [['desktop', DESKTOP], ['phone', PHONE]]) {
    if (process.env.ONLY_NEW || (process.env.PART && process.env.PART !== label)) continue;
    const t = await open(browser, label, options);
    for (const w of chosen) {
      try {
        if (!process.env.NO_THINGS) await things(t, w);
        if (process.env.ONLY_WAITS) {
          // just the waits below
        } else if (label === 'desktop' || w.phone) await world(t, w);
        else {
          // Every other hiding place gets its hunt and its picture on the phone too.
          await t.start(w.level ?? `world:${w.name}`);
          await hiding(t, w, await t.info());
        }
      } catch (e) {
        check(`${label} ${w.name}: ran to the end`, false, e.message.split('\n')[0]);
      }
      await t.releaseAll();
      if (!process.env.NO_WAITS) await waits(t, w);
    }
    if (label === 'desktop') {
      // 100 points during the ride, in three worlds; then riding through turning rooms, sand, storm and a drop.
      for (const w of chosen.filter((q) => !process.env.ONLY_WAITS && ['ice', 'desert', 'normal'].includes(q.name))) {
        try {
          await alert(t, w);
        } catch (e) {
          check(`${label} ${w.name} alert: ran to the end`, false, e.message.split('\n')[0]);
        }
        await t.releaseAll();
      }
      for (const w of chosen.filter((q) => !process.env.NO_WAITS && ['ice', 'desert'].includes(q.name))) {
        try {
          await everything(browser, w.name);
        } catch (e) {
          check(`desktop ${w.name} from nothing: ran to the end`, false, e.message.split('\n')[0]);
        }
      }
      if (!process.env.ONLY_WAITS && (!only || only.includes('mechanics'))) {
        try {
          await mechanics(t);
        } catch (e) {
          check(`${label} mechanics: ran to the end`, false, e.message.split('\n')[0]);
        }
        await t.releaseAll();
      }
    }
    await t.page.context().close();
  }
  if (!process.env.NO_NEW && !process.env.ONLY_WAITS && process.env.PART !== 'phone') await newThings(browser);
  await browser.close();
  check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main();
