/* Browser playtest of Maya mode and the "cinnamon" things in the eight real worlds. Usage: node scripts/playtest-companion.cjs [base URL]
   ONLY=ice,cube limits the worlds; PART=desktop or PART=phone runs one half. */
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const PROMPT = 'Woof! Who is hiding here? Walk in to find Maya!';
const RIDE_MS = 20000;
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
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0);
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
async function mount(t, w, spot) {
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
      await t.calm();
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

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const only = process.env.ONLY?.split(',');
  const chosen = WORLDS.filter((w) => !only || only.includes(w.name));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [label, options] of [['desktop', DESKTOP], ['phone', PHONE]]) {
    if (process.env.PART && process.env.PART !== label) continue;
    const t = await open(browser, label, options);
    for (const w of chosen) {
      try {
        if (!process.env.NO_THINGS) await things(t, w);
        if (label === 'desktop' || w.phone) await world(t, w);
        else {
          // Every other hiding place gets its hunt and its picture on the phone too.
          await t.start(w.level ?? `world:${w.name}`);
          await hiding(t, w, await t.info());
        }
      } catch (e) {
        check(`${label} ${w.name}: ran to the end`, false, e.message.split('\n')[0]);
      }
    }
    if (label === 'desktop') {
      // 100 points during the ride, in three worlds; then riding through turning rooms, sand, storm and a drop.
      for (const w of chosen.filter((q) => ['ice', 'desert', 'normal'].includes(q.name))) {
        try {
          await alert(t, w);
        } catch (e) {
          check(`${label} ${w.name} alert: ran to the end`, false, e.message.split('\n')[0]);
        }
        await t.releaseAll();
      }
      if (!only || only.includes('mechanics')) {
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
  await browser.close();
  check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main();
