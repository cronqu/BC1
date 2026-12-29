/* Browser playtest of the two races. Usage: node scripts/playtest-race.cjs [base URL] [all|checks|runs|<tower id>] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
// Hearts at the start. 8, except when the settings playtest runs these checks with Easy mode on.
const FULL = Number(process.env.FULL_LIVES || 8);
const ONLY = process.argv[3] || 'all';
const SHOTS = path.join(__dirname, '..', 'playtest-shots', process.env.SHOTS_SUB || '');
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};

async function open(browser, tag, query) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...SIZES[tag] });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  await page.routeWebSocket(/.*/, () => {}); // no reload in the middle of a run if a file is edited elsewhere
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.race.state());
  const cdp = tag === 'phone' ? await context.newCDPSession(page) : null;
  return { context, page, ...helpers(page, tag, cdp) };
}

function helpers(page, tag, cdp) {
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const state = () => hook(() => window.__coinChase.getState());
  const race = () => hook(() => window.__coinChase.race.state());
  const info = () => hook(() => window.__coinChase.levelInfo());
  const session = () => hook(() => window.__coinChase.session());
  const scene = () => hook(() => window.__coinChaseMenus && window.__coinChaseMenus().scene);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `race-${tag}-${name}.png`) });
  const speed = (m) => hook((v) => window.__coinChase.race.setSpeedMultiplier(v), m);
  const skip = () => hook(() => window.__coinChase.race.skipCountdown());
  const teleport = async (x, y, settle = 300) => {
    await hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await page.waitForTimeout(settle);
  };
  const until = async (fn, ms = 4000, every = 16) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await fn()) return true;
      await page.waitForTimeout(every);
    }
    return false;
  };
  /** A point in game units as CSS pixels on the page. */
  const css = async (x, y) => {
    const data = await info();
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    return { x: box.x + x * k, y: box.y + y * k, k };
  };
  const down = new Map();
  let finger = 1;
  const keys = { left: 'ArrowLeft', right: 'ArrowRight' };
  const press = async (name) => {
    if (!cdp) return page.keyboard.down(keys[name]);
    const data = await info();
    const b = data.buttons.find((q) => q.name === name);
    const p = await css(b.x, b.y);
    down.set(name, { x: p.x, y: p.y, id: finger++ });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
  };
  const release = async (name) => {
    if (!cdp) return page.keyboard.up(keys[name]);
    down.delete(name);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...down.values()] });
  };
  const pressContinue = async () => {
    await page.waitForTimeout(900);
    if (!cdp) return page.keyboard.press('Enter');
    const box = (await hook(() => window.__coinChase.race.hud())).button;
    const p = await css(box.x, box.y);
    await page.touchscreen.tap(p.x, p.y);
  };
  return { hook, state, race, info, session, scene, shot, speed, skip, teleport, until, css, press, release, pressContinue };
}

// ----- A player that only uses the keyboard, or only the touch buttons -----

const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', jump: 'Space', action: 'KeyE' };

/** Real key presses. */
const keyboard = (page) => ({
  down: (name) => page.keyboard.down(KEYS[name]),
  up: (name) => page.keyboard.up(KEYS[name]),
});

/** Real fingers on the on-screen buttons, several at once. */
const fingers = (page, cdp) => {
  const held = new Map();
  const places = new Map();
  let next = 1;
  const place = async (name) => {
    if (!places.has(name)) {
      const data = await page.evaluate(() => window.__coinChase.levelInfo());
      const box = await page.locator('canvas').boundingBox();
      const k = box.width / data.view.width;
      for (const b of data.buttons) places.set(b.name, { x: box.x + b.x * k, y: box.y + b.y * k });
    }
    return places.get(name);
  };
  return {
    touch: true,
    down: async (name) => {
      held.set(name, { ...(await place(name)), id: next++ });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...held.values()] });
    },
    up: async (name) => {
      const point = held.get(name);
      held.delete(name);
      // A touchEnd lifts the fingers it lists and leaves the others down.
      if (point) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [point] });
    },
  };
};

function bot(page, io = keyboard(page)) {
  const P = { run: 230, accel: 1800, decel: 2200 };
  const held = new Set();
  /** Everything seen on the way, so a check can ask what a floor really made the player do. */
  const seen = [];
  const hold = async (name, on) => {
    if (on === held.has(name)) return;
    if (on) held.add(name);
    else held.delete(name);
    await (on ? io.down(name) : io.up(name));
  };
  const look = async () => {
    const v = await page.evaluate(() => {
      const game = window.__coinChase;
      const e = game.elements();
      return { s: game.getState(), e, r: game.race.state() };
    });
    const { s } = v;
    if (s) {
      seen.push({
        x: s.x, y: s.y, onGround: s.onGround, riding: s.riding, gliding: s.gliding, ladder: s.ladder,
        broken: v.e.crumbling.filter((c) => c.state !== 'solid').map((c) => c.id),
      });
    }
    return v;
  };
  // Let go before pressing: the four ways are one pad on a touch screen, and it follows one finger.
  const steer = async (dir) => {
    if (dir >= 0) await hold('left', false);
    if (dir <= 0) await hold('right', false);
    if (dir < 0) await hold('left', true);
    if (dir > 0) await hold('right', true);
  };
  const releaseAll = async () => {
    for (const name of [...held]) await hold(name, false);
  };
  /** Runs one step per few milliseconds until it returns true. */
  const loop = async (label, fn, ms = 15000) => {
    const end = Date.now() + ms;
    let v;
    while (Date.now() < end) {
      v = await look();
      if (v.r === null || v.r.phase === 'over') return v;
      if (await fn(v)) return v;
      await page.waitForTimeout(8);
    }
    throw new Error(`stuck at "${label}" (x ${v.s.x.toFixed(0)}, y ${v.s.y.toFixed(0)})`);
  };
  /** Walk to x and stop there. Far away: run and brake. Close: one timed tap, so slow polling cannot overshoot. */
  const to = async (x, tol = 12) => {
    // A finger is slower to lift than a key: near enough is wider, or it hunts to and fro.
    if (io.touch) tol = Math.max(tol, 22);
    for (let tries = 0; tries < 40; tries++) {
      const v = await loop(`brake before ${x}`, async ({ s }) => {
        const dx = x - s.x;
        const slide = (s.vx * s.vx) / (2 * P.decel * (s.surface === 'ice' ? 0.15 : 1));
        const closing = Math.sign(s.vx) === Math.sign(dx);
        if (Math.abs(dx) > 70 && !(closing && Math.abs(dx) <= slide + 40)) {
          await steer(Math.sign(dx));
          return false;
        }
        await steer(0);
        return s.onGround && Math.abs(s.vx) < 5;
      });
      const dx = x - v.s.x;
      if (v.r === null || v.r.phase === 'over' || Math.abs(dx) <= tol) return v;
      // Distance covered by holding a key for t seconds from rest, then sliding to a stop.
      const k = v.s.surface === 'ice' ? 920 : 1600;
      const name = dx > 0 ? 'right' : 'left';
      await hold(name, true);
      await page.waitForTimeout(Math.min(250, Math.sqrt(Math.min(Math.abs(dx), 80) / k) * 1000));
      await hold(name, false);
      await page.waitForTimeout(40);
    }
    throw new Error(`could not stop at ${x}`);
  };
  /** Run past x without stopping. */
  const run = (x) => {
    let dir = 0;
    return loop(`run ${x}`, async ({ s }) => {
      dir ||= Math.sign(x - s.x) || 1;
      await steer(dir);
      return (s.x - x) * dir >= 0;
    });
  };
  /** A running jump taken at `from`, holding the direction until landing. */
  const jump = async (from, landing) => {
    const dir = Math.sign(landing - from);
    await run(from);
    await steer(dir);
    await hold('jump', true);
    await loop('take off', async ({ s }) => !s.onGround, 1500);
    await loop('land', async ({ s }) => s.onGround);
    await hold('jump', false);
  };
  /** Standing: on the ground two looks running (one alone can be the moment of take off). */
  const landed = (label) => {
    let last = null;
    return loop(label, async ({ s }) => {
      const still = s.onGround && last !== null && Math.abs(s.y - last) < 0.5;
      last = s.onGround ? s.y : null;
      return still;
    });
  };
  /** A jump from where the player is that comes down on x: up steps and on to ledges. */
  const hop = async (x) => {
    await landed('stand before the hop');
    await steer(Math.sign(x - (await look()).s.x));
    await hold('jump', true);
    await loop('take off', async ({ s }) => !s.onGround, 1500);
    await loop(`hop to ${x}`, async ({ s }) => {
      // Let go early enough to stop over the spot.
      const dx = x - (s.x + s.vx * 0.06);
      await steer(Math.abs(dx) < 10 ? 0 : Math.sign(dx));
      return s.onGround;
    });
    await landed('land the hop');
    await steer(0);
    await hold('jump', false);
  };
  /** Make for the ladder or rope and take hold as it is reached, as a child would, then climb. */
  const climb = async (x, top) => {
    // The bot lets go this many seconds of travel before the ladder. On a busy machine its presses arrive late:
    // it then stops out of reach, and with the same timing did so again and again, losing seconds. So each miss
    // makes it step back and let go sooner.
    let lead = 0.08;
    let letGo = false;
    let back = 0;
    await loop(`take hold at ${x}`, async ({ s }) => {
      if (s.onLadder) return true;
      const off = x - s.x;
      if (letGo && s.onGround && Math.abs(s.vx) < 5 && Math.abs(off) > 20) {
        lead = Math.min(lead + 0.05, 0.25);
        back = -Math.sign(off);
        letGo = false;
      }
      if (back) {
        await hold('up', false);
        if ((s.x - x) * back < 40) {
          await steer(back);
          return false;
        }
        back = 0;
      }
      const dx = x - (s.x + s.vx * lead);
      const near = Math.abs(off) < 14 || Math.abs(dx) < 14;
      if (!near) await hold('up', false);
      await steer(near ? 0 : Math.sign(dx));
      if (near) {
        await hold('up', true);
        letGo = true;
      }
      return false;
    });
    await steer(0);
    await hold('up', true);
    await loop(`climb to ${top}`, async ({ s }) => s.onGround && !s.onLadder && Math.abs(s.y - top) < 2);
    await hold('up', false);
  };
  const platform = (v, id) => v.e.movers.find((m) => m.id === id);
  /** Waits for the platform to arrive at a place (not merely to be there already). */
  const arrival = (id, axis, value) => {
    let away = false;
    return loop(`wait for ${id}`, async (v) => {
      const d = Math.abs(platform(v, id)[axis] - value);
      if (d > 12) away = true;
      return away && d < 3;
    });
  };
  const at = (id, axis, value) => loop(`ride ${id}`, async (v) => Math.abs(platform(v, id)[axis] - value) < 3);
  /** Step onto a platform, following it if it has already set off. */
  const board = async (id) => {
    await loop(`board ${id}`, async (v) => {
      const p = platform(v, id);
      const gap = p.x + p.w / 2 - v.s.x;
      await steer(Math.abs(gap) < 18 ? 0 : Math.sign(gap));
      return v.s.riding === id && Math.abs(gap) < 30;
    });
    await steer(0);
  };
  /** A platform that slides between nearX and farX (its left edge). Wait at `wait`, leave for `off`. */
  const ferry = async (id, wait, nearX, farX, off) => {
    await to(wait, 10);
    await arrival(id, 'x', nearX);
    await board(id);
    await at(id, 'x', farX);
    await run(off);
  };
  const lift = async (id, wait, bottom, top, off) => {
    await to(wait, 10);
    await arrival(id, 'y', bottom);
    await board(id);
    await at(id, 'y', top);
    await run(off);
  };
  /** A swinging platform: step on when it reaches this side, step off at the other. */
  const swing = async (id, wait, near, far, off) => {
    await to(wait, 10);
    const centre = (v) => platform(v, id).x + platform(v, id).w / 2;
    let last = null;
    await loop(`wait for ${id}`, async (v) => {
      const c = centre(v);
      const coming = last !== null && Math.abs(c - near) <= Math.abs(last - near);
      last = c;
      return coming && Math.abs(c - near) < 24;
    });
    const dir = Math.sign(near - wait);
    // Well on to the middle: a rider still over the ledge's edge steps back on to it as the swing dips,
    // and would then walk off into the gap.
    await loop(`board ${id}`, async (v) => {
      const gap = centre(v) - v.s.x;
      await steer(Math.abs(gap) < 16 ? 0 : Math.sign(gap));
      return v.s.riding === id && (v.s.x - wait) * dir > 60 && Math.abs(gap) < 16;
    });
    await steer(0);
    await loop(`swing across on ${id}`, async (v) => Math.abs(centre(v) - far) < 8);
    await run(off);
  };
  /** Waits until a trap is resting. */
  const trap = async (stopAt, id) => {
    await to(stopAt, 10);
    await loop(`wait for ${id}`, async (v) => v.e.traps.find((t) => t.id === id).phase === 'idle');
  };
  /** A turning room: walk to the switch, use it, and wait for the room to settle. */
  const turn = async (id, x) => {
    await to(x, 14);
    const room = () => page.evaluate((key) => window.__coinChase.cube().find((q) => q.id === key), id);
    const before = (await room()).orientation;
    await hold('action', true);
    await page.waitForTimeout(80);
    await hold('action', false);
    await loop(`turn ${id}`, async ({ s }) => {
      const q = await room();
      return q.orientation !== before && !q.turning && s.onGround;
    }, 5000);
    return (await room()).orientation !== before;
  };
  /** A ladder that rolls or slides: wait by it until it is there, with time to get on, and climb. */
  const movingLadder = async (id, x, top) => {
    await to(x, 8);
    await loop(`wait for ${id}`, async () => {
      const l = (await page.evaluate(() => window.__coinChase.ladders())).find((q) => q.id === id);
      return !l.away && Math.abs(l.x - x) < 6 && l.msToNext > 1600;
    });
    await hold('up', true);
    await loop(`climb ${id} to ${top}`, async ({ s }) => s.onGround && !s.onLadder && Math.abs(s.y - top) < 2);
    await hold('up', false);
  };
  return { to, run, jump, hop, climb, ferry, lift, swing, trap, turn, movingLadder, releaseAll, seen };
}

const openingSteps = (b, y) => [
  async () => { await b.jump(462, 620); await b.jump(792, 990); await b.climb(1340, y(1)); },
  async () => { await b.jump(575, 400); await b.climb(170, y(2)); },
  async () => { await b.ferry('ledge1', 500, 520, 750, 900); await b.climb(1330, y(3)); },
  async () => { await b.swing('swing1', 845, 770, 610, 500); await b.climb(170, y(4)); },
  async () => { await b.jump(385, 570); await b.jump(1065, 1250); await b.climb(1340, y(5)); },
  async () => { await b.jump(848, 660); await b.lift('lift', 248, y(5), y(6), 280); },
  async () => { await b.swing('swing2', 535, 610, 770, 900); await b.climb(1340, y(7)); },
  async () => { await b.jump(910, 750); await b.run(185); },
];

// ----- The eight thief race towers: four floors each, then the roof -----

/** What a floor made the player do, read from everything the bot saw while on it. */
const rode = (id) => (seen) => seen.some((v) => v.riding === id);
const onLadder = (id) => (seen) => seen.some((v) => v.ladder === id);
const stoodAt = (y) => (seen) => seen.some((v) => v.onGround && Math.abs(v.y - y) < 2);
const overAir = (x1, x2) => (seen) => seen.some((v) => !v.onGround && v.x > x1 && v.x < x2);
const broke = (prefix) => (seen) => seen.some((v) => v.broken.some((id) => id.startsWith(prefix)));
const all = (...tests) => (seen) => tests.every((t) => t(seen));
/** A floor: its device in words, how to play it, and how to tell that the device was met. */
const floor = (device, play, met) => ({ device, play, met });

/** Two stone steps and a hop on to the ledge above, going left. */
const stairs = async (b) => {
  await b.to(462, 14);
  await b.hop(372);
  await b.hop(292);
  await b.hop(215);
};
/** The roof: a short gap, then the flag. */
const roof = (b) => async () => {
  await b.jump(585, 750);
  await b.run(1300);
};

const TOWERS = {
  ice: (b, y) => ({
    floors: [
      floor('icy street and a pit', async () => { await b.jump(1105, 1270); await b.climb(1350, y(1)); }, overAir(1120, 1230)),
      floor('icicles and snow steps', async () => { await b.trap(1010, 'ic1'); await b.trap(630, 'ic2'); await stairs(b); }, stoodAt(y(1) - 100)),
      floor('ice sled', async () => { await b.ferry('sled1', 525, 560, 790, 950); await b.climb(1340, y(3)); }, rode('sled1')),
      floor('breaking ice bridge', async () => { await b.run(600); await b.climb(170, y(4)); }, broke('c3')),
    ],
    roof: roof(b),
  }),
  desert: (b, y) => ({
    floors: [
      floor('quicksand', async () => { await b.jump(625, 800); await b.climb(1340, y(1)); }, overAir(650, 760)),
      floor('sandstorm and rocks', async () => { await b.jump(995, 830); await b.jump(595, 430); await b.climb(170, y(2)); }, all(overAir(900, 944), overAir(500, 544))),
      floor('flying rug', async () => { await b.ferry('rug', 420, 450, 790, 950); await b.climb(1340, y(3)); }, rode('rug')),
      floor('old planks and stone steps', async () => { await b.run(600); await stairs(b); }, all(broke('c3'), stoodAt(y(3) - 100))),
    ],
    roof: roof(b),
  }),
  normal: (b, y) => ({
    floors: [
      floor('crate stairs', async () => { await b.to(1055, 14); await b.hop(1135); await b.hop(1220); await b.hop(1305); }, stoodAt(y(0) - 100)),
      floor('bell swing', async () => { await b.swing('bellSwing', 848, 770, 610, 500); await b.climb(170, y(2)); }, rode('bellSwing')),
      floor('window hoist', async () => { await b.lift('hoist', 1195, y(2), y(3), 1150); }, rode('hoist')),
      floor('old boards and a jump', async () => { await b.jump(598, 420); await b.climb(170, y(4)); }, all(broke('b3'), overAir(470, 580))),
    ],
    roof: roof(b),
  }),
  falling: (b, y) => ({
    floors: [
      floor('rising cloud', async () => { await b.lift('riser', 1195, y(0), y(1), 1150); }, rode('riser')),
      floor('glide', async () => { await b.jump(712, 300); await b.climb(170, y(2)); }, (seen) => seen.some((v) => v.gliding && v.x > 350 && v.x < 700)),
      floor('breaking cloud pieces', async () => { await b.run(980); await b.climb(1340, y(3)); }, broke('s2')),
      floor('swinging cloud', async () => { await b.swing('swing1', 848, 770, 610, 500); await b.climb(170, y(4)); }, rode('swing1')),
    ],
    roof: roof(b),
  }),
  cube: (b, y) => ({
    floors: [
      floor('turning room', async () => { await b.turn('race-room', 748); await b.run(940); await b.climb(1340, y(1)); },
        (seen) => seen.some((v) => v.x > 620 && v.x < 880 && v.onGround)),
      floor('cubes and block stairs', async () => { await b.jump(1010, 850); await b.jump(760, 600); await stairs(b); }, stoodAt(y(1) - 100)),
      floor('toy ferry', async () => { await b.ferry('ferry', 430, 460, 770, 930); await b.climb(1340, y(3)); }, rode('ferry')),
      floor('loose cubes', async () => { await b.run(600); await b.climb(170, y(4)); }, broke('c3')),
    ],
    roof: roof(b),
  }),
  ladder: (b, y) => ({
    floors: [
      floor('ladder', async () => { await b.climb(1280, y(1)); }, onLadder('fixed')),
      floor('rolling ladder', async () => { await b.movingLadder('tower-roll', 440, y(2)); }, onLadder('tower-roll')),
      floor('cracking planks', async () => { await b.run(1180); await b.climb(1280, y(3)); }, broke('l2')),
      floor('sliding ladder', async () => { await b.movingLadder('tower-slide', 560, y(4)); }, onLadder('tower-slide')),
    ],
    roof: async () => { await b.run(1300); },
  }),
  scary: (b, y) => ({
    floors: [
      floor('mossy rocks', async () => { await b.jump(570, 730); await b.jump(850, 1010); await b.climb(1340, y(1)); }, all(overAir(618, 662), overAir(898, 942))),
      floor('floating raft', async () => { await b.ferry('raft', 925, 770, 460, 400); await b.climb(170, y(2)); }, rode('raft')),
      floor('rotten floorboards', async () => { await b.run(980); await b.climb(1340, y(3)); }, broke('s2')),
      floor('lantern and sleepy ghost', async () => { await b.run(600); await b.climb(170, y(4)); }, () => true),
    ],
    roof: async () => { await b.run(1300); },
  }),
  mansion: (b, y) => ({
    floors: [
      floor('house lift', async () => { await b.lift('lift', 1195, y(0), y(1), 1150); }, rode('lift')),
      floor('chimney pots', async () => { await b.jump(995, 830); await b.jump(655, 490); await b.climb(170, y(2)); }, all(overAir(898, 942), overAir(558, 602))),
      floor('window box', async () => { await b.run(900); await b.climb(1340, y(3)); }, rode('window-box')),
      floor("window cleaner's cradle", async () => { await b.ferry('cradle', 925, 770, 460, 400); await b.climb(170, y(4)); }, rode('cradle')),
    ],
    roof: async () => { await b.run(1300); },
  }),
};

/** Ledge heights of a tower: the street, then each floor up to the roof. */
const heights = (data) => (n) => (n === 0 ? data.spawn.y : data.race.finish.y + data.race.finish.h + (4 - n) * 170);

/** The ice tower's floors as steps, for playtest-full.cjs. `y` is unused: the tower's own heights are used. */
const iceSteps = (b) => {
  const at = (n) => 1050 - n * 170;
  const ice = TOWERS.ice(b, at);
  return [...ice.floors.map((f) => f.play), ice.roof];
};

/** The thief's time up a tower at its fastest: the latest place in the world order it can be run at. */
const thiefTime = (page, id) =>
  page.evaluate(async (key) => {
    const { Runner, thiefSpeed } = await import('/src/game/level/race/runner.ts');
    const { CONFIG } = await import('/src/config.ts');
    const { getLevel } = await import('/src/levels/index.ts');
    const race = getLevel(`race:${key}`).race;
    const place = CONFIG.worlds.defaultOrder.length - (key === 'mansion' ? 1 : 2);
    let fastest = Infinity;
    for (let i = 0; i < 200; i++) {
      const r = new Runner(race.racers[0].path, thiefSpeed(race, place), CONFIG.race.thief);
      let ms = 0;
      while (!r.finished && ms < 300000) {
        r.update(1000 / 60);
        ms += 1000 / 60;
      }
      fastest = Math.min(fastest, ms / 1000);
    }
    return { fastest };
  }, id);

/** One tower, street to flag, with real input, at the thief's true speed. */
async function tower(browser, tag, id) {
  const ok = (name, pass, detail) => check(`[${tag} ${id} tower] ${name}`, pass, detail);
  const t = await open(browser, tag, `?level=race:${id}&score=100`);
  const data = await t.info();
  const cdp = tag === 'phone' ? await t.context.newCDPSession(t.page) : null;
  const b = bot(t.page, cdp ? fingers(t.page, cdp) : keyboard(t.page));
  const y = heights(data);
  const plan = TOWERS[id](b, y);
  const lives = (await t.state()).lives;
  await t.until(async () => (await t.race()).phase === 'running', 6000);
  const clock = () => t.hook(() => window.__coinChase.desert().clockMs);
  const began = await clock();
  let failure = '';
  const times = [];
  const unmet = [];
  let ghostHeld = false;
  try {
    for (const [i, f] of plan.floors.entries()) {
      const from = b.seen.length;
      await f.play();
      const mine = b.seen.slice(from);
      const there = (await t.state()).y;
      if (Math.abs(there - y(i + 1)) > 2) throw new Error(`floor ${i + 1} (${f.device}) ended at y ${there.toFixed(0)}, not ${y(i + 1)}`);
      if (!f.met(mine)) unmet.push(`floor ${i + 1}: ${f.device}`);
      if (id === 'scary' && i === 3) {
        const [ghost, dark] = await t.hook(() => [window.__coinChase.ghosts(), window.__coinChase.dark()]);
        ghostHeld = ghost[0].held && dark.lanterns.find((l) => l.id === 'storey-3').lit;
      }
      times.push(((await clock()) - began) / 1000);
      if (tag === 'desktop' && i === 1) await t.shot(`${id}-tower-floor-3`);
    }
    await plan.roof();
    await t.until(async () => (await t.race()).phase === 'over', 4000);
  } catch (e) {
    failure = e.message;
    await t.shot(`${id}-tower-stuck`);
  }
  const seconds = ((await clock()) - began) / 1000;
  await b.releaseAll();
  const r = await t.race();
  const thief = await thiefTime(t.page, id);
  if (id === 'scary' && !ghostHeld) unmet.push('floor 4: lantern and sleepy ghost');
  console.log(`      ${tag} ${id}: floor times ${times.map((v) => v.toFixed(1)).join(', ')}; finished at ${seconds.toFixed(1)} s; thief at its fastest ${thief.fastest.toFixed(1)} s, ratio ${(thief.fastest / seconds).toFixed(2)}`);
  ok('climbed street to flag with real input, losing no life', !failure && r.order[0] === 'player' && (await t.state()).lives === lives, failure || `${seconds.toFixed(1)} s`);
  ok('every floor asks for its own device', !failure && unmet.length === 0, unmet.join('; ') || plan.floors.map((f) => f.device).join(', '));
  ok('the thief finishes later', !failure && !r.racers[0].finished, `thief ${(r.racers[0].path * 100).toFixed(0)}% of the way`);
  ok('the thief at its fastest is at least 50% slower than this clean run', !failure && thief.fastest >= seconds * 1.5, `${thief.fastest.toFixed(1)} s against ${seconds.toFixed(1)} s`);
  ok("the level's recorded clean time is honest", !failure && Math.abs(data.race.cleanSeconds - seconds) <= 8, `recorded ${data.race.cleanSeconds}, ran ${seconds.toFixed(1)}`);
  await t.context.close();
}

/** A jump over the rail from the second floor is a long fall: the bubble brings the climber back at no cost. */
async function rescue(browser, tag, id) {
  const ok = (name, pass, detail) => check(`[${tag} ${id} tower] ${name}`, pass, detail);
  const t = await open(browser, tag, `?level=race:${id}&score=100`);
  const cdp = tag === 'phone' ? await t.context.newCDPSession(t.page) : null;
  const io = cdp ? fingers(t.page, cdp) : keyboard(t.page);
  const y = heights(await t.info());
  await t.speed(0.02);
  await t.skip();
  await t.teleport(135, y(2), 900);
  const before = await t.state();
  await io.down('left');
  await io.down('jump');
  const caught = await t.until(async () => (await t.state()).climb.bubble, 5000);
  await io.up('jump');
  await io.up('left');
  await t.page.waitForTimeout(150);
  if (id === 'ice') await t.shot(`${id}-tower-bubble`);
  await t.until(async () => {
    const s = await t.state();
    return s.onGround && !s.climb.rescuing;
  }, 6000);
  await t.page.waitForTimeout(300);
  const s = await t.state();
  ok('a long fall is rescued, at no cost', caught && s.lives === before.lives && s.score === before.score && Math.abs(s.y - y(2)) < 3, `back at ${s.x.toFixed(0)},${s.y.toFixed(0)}, lives ${s.lives}`);
  await t.context.close();
}

async function fullRun(browser, label, query, steps, storeyOf, shots) {
  const { context, page, state, race, shot, session, until, info } = await open(browser, 'desktop', query);
  const b = bot(page);
  const data = await info();
  const startLives = (await state()).lives;
  await until(async () => (await race()).phase === 'running', 6000);
  const started = Date.now();
  const times = [];
  let failure = '';
  try {
    for (const [i, step] of steps(b, (n) => data.spawn.y - n * storeyOf).entries()) {
      await step();
      times.push(((Date.now() - started) / 1000).toFixed(1));
      if (shots.includes(i)) await shot(`${label}-run-storey-${i + 1}`);
    }
    await until(async () => (await race()).phase === 'over', 4000);
  } catch (e) {
    failure = e.message;
    await shot(`${label}-run-stuck`);
  }
  await b.releaseAll();
  const seconds = (Date.now() - started) / 1000;
  const r = await race();
  const sess = await session();
  await shot(`${label}-run-result`);
  console.log(`      ${label} section times (s): ${times.join(', ')}`);
  console.log(`      ${label} racers when done: ${r.racers.map((x) => `${x.character} ${(x.path * 100).toFixed(0)}%`).join(', ')}`);
  const finished = !failure && r.order.includes('player');
  // The opening race must beat at least the slowest rival; the thief race must beat the thief.
  const beaten = finished && (query.includes('openingRace') ? r.racers.some((x) => !x.finished) : r.order[0] === 'player');
  check(`${label}: a full climb with real key presses finishes in time`, beaten, failure || `${seconds.toFixed(1)} s, order ${r.order.join(' ')}`);
  check(`${label}: the full run lost no lives`, (await state()).lives === startLives, `lives ${(await state()).lives}, score ${sess.state.score}`);
  await context.close();
}

// ----- Checks -----

/** A race ends with a short story. Checks which one plays, then skips it. */
async function passStory(t, ok, id) {
  const now = () => t.hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus() : null));
  const shown = await t.until(async () => (await now())?.storyId === id, 3000);
  ok(`the end story ${id} plays`, shown, (await now())?.storyId);
  await t.page.waitForTimeout(300);
  await t.page.keyboard.press('Enter');
}

async function opening(browser, tag) {
  const ok = (name, pass, detail) => check(`[${tag} opening] ${name}`, pass, detail);
  let t = await open(browser, tag, '?level=openingRace');
  const first = await t.state();
  const r0 = await t.race();
  ok('the race starts with a countdown', r0.phase === 'countdown' && r0.countdown === '3', `${r0.phase} ${r0.countdown}`);
  await t.shot('opening-01-countdown');
  await t.page.keyboard.down('ArrowRight');
  await t.page.waitForTimeout(700);
  await t.page.keyboard.up('ArrowRight');
  const held = await t.state();
  const r1 = await t.race();
  ok('control is locked during the countdown', Math.abs(held.x - first.x) < 1, `x ${held.x.toFixed(0)}`);
  ok('racers wait at the start', r1.racers.every((r, i) => r.x === r0.racers[i].x));

  // Pausing holds the countdown.
  await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(200);
  const before = (await t.race()).countdown;
  await t.page.waitForTimeout(1300);
  const paused = await t.state();
  ok('pausing holds the countdown', paused.paused && (await t.race()).countdown === before, before);
  await t.page.keyboard.press('Escape');

  ok('"Go" starts the race', await t.until(async () => (await t.race()).phase === 'running', 5000));
  await t.page.waitForTimeout(1500);
  const r2 = await t.race();
  ok('racers move after "Go"', r2.racers.every((r, i) => r.x > r0.racers[i].x + 40));
  await t.shot('opening-02-running');
  await t.press('right');
  await t.page.waitForTimeout(400);
  await t.release('right');
  ok('control is back after "Go"', (await t.state()).x > held.x + 30);

  const boxes = await t.hook(() => window.__coinChase.race.hud());
  const data = await t.info();
  const bar = boxes.bar;
  const inView = bar.x >= 0 && bar.x + bar.w <= data.view.picture.width && bar.y >= 0 && bar.y + bar.h <= data.view.height;
  const clear = data.buttons.every((b) => {
    if (tag === 'desktop' && b.name !== 'pause') return true;
    const half = b.size / 2;
    const x = b.x - data.view.picture.x; // the bar is measured from the picture's corner
    return x + half <= bar.x || x - half >= bar.x + bar.w || b.y + half <= bar.y || b.y - half >= bar.y + bar.h;
  });
  ok('the progress bar is on screen and clear of the buttons', inView && clear);
  if (tag === 'phone') {
    const k = (await t.css(0, 0)).k;
    const sizes = data.buttons.filter((b) => b.visible).map((b) => b.size * k);
    ok('touch buttons are at least 48 CSS px', Math.min(...sizes) >= 48, Math.min(...sizes).toFixed(1));
  }

  // A fall costs only time.
  await t.teleport(400, data.spawn.y, 500);
  const safe = await t.state();
  await t.teleport(700, data.height + 200, 100);
  await t.shot('opening-03-tumble');
  await t.page.waitForTimeout(1200);
  const fallen = await t.state();
  ok(
    'a fall costs no life and no points',
    fallen.lives === safe.lives && fallen.score >= safe.score && fallen.onGround && fallen.y === data.spawn.y,
    `lives ${fallen.lives}, score ${safe.score} to ${fallen.score}`,
  );

  // Winning.
  await t.speed(0.02);
  const roof = data.race.finish.y + data.race.finish.h;
  await t.teleport(330, roof, 900);
  await t.shot('opening-04-near-finish');
  const scoreBefore = (await t.state()).score;
  await t.press('left');
  const finished = await t.until(async () => (await t.race()).phase === 'over', 4000);
  await t.release('left');
  await t.page.waitForTimeout(500);
  const won = await t.race();
  ok('finishing first wins', finished && won.order[0] === 'player' && won.banner.title === 'You won! +20 points', won.banner?.title);
  ok('winning gives exactly 20 points', (await t.state()).score - scoreBefore === 20, `${scoreBefore} to ${(await t.state()).score}`);
  const hud = await t.hook(() => window.__coinChase.race.hud());
  const k = (await t.css(0, 0)).k;
  ok('the Continue button is at least 48 CSS px', !!hud.button && Math.min(hud.button.w, hud.button.h) * k >= 48, `${(hud.button.h * k).toFixed(1)}`);
  await t.shot('opening-05-won');
  await t.pressContinue();
  await passStory(t, ok, 'openingRace:won');
  ok('Continue moves on to the slides', await t.until(async () => (await t.scene()) === 'Slides', 3000), await t.scene());
  await t.context.close();

  // Losing.
  t = await open(browser, tag, '?level=openingRace');
  await t.speed(40);
  await t.skip();
  const lost = await t.until(async () => (await t.race())?.phase === 'over', 15000);
  await t.page.waitForTimeout(500);
  const r3 = await t.race();
  ok('when every rival has finished the race ends, kindly', lost && r3.banner.title === 'So close! The chase goes on.', `${r3.banner?.title} ${r3.banner?.subtitle}`);
  ok('losing gives no points', (await t.state()).score === 0);
  await t.shot('opening-06-lost');
  await t.pressContinue();
  await passStory(t, ok, 'openingRace:lost');
  ok('the result moves on by itself or by Continue', (await t.until(async () => (await t.scene()) === 'Slides', 3000)), await t.scene());
  ok('the race is recorded as done', (await t.session()).state.openingRaceDone);
  await t.context.close();
}

async function thief(browser, tag) {
  const ok = (name, pass, detail) => check(`[${tag} ice] ${name}`, pass, detail);
  let t = await open(browser, tag, '?level=race:ice&score=100');
  ok('the thief race starts with a countdown', (await t.race()).phase === 'countdown');
  await t.shot('ice-01-countdown');
  await t.skip();
  const data = await t.info();
  const roof = data.race.finish.y + data.race.finish.h;

  // A hazard costs a life and the race carries on.
  await t.page.waitForTimeout(300);
  await t.speed(0.05);
  const icicle = data.traps.find((q) => q.id === 'ic1');
  const before = await t.state();
  await t.teleport(icicle.x - 120, icicle.floorY, 400);
  const safe = (await t.state()).safe;
  await t.teleport(icicle.x, icicle.floorY, 0);
  await t.until(async () => (await t.hook(() => window.__coinChase.elements())).traps[0].phase === 'warn', 6000);
  await t.shot('ice-02-icicle-warning');
  const hit = await t.until(async () => (await t.state()).lives < before.lives, 6000);
  await t.page.waitForTimeout(900);
  const after = await t.state();
  ok(
    'a hazard costs a life and the race continues',
    hit && after.lives === before.lives - 1 && (await t.race()).phase === 'running' && Math.abs(after.x - safe.x) < 3,
    `lives ${after.lives}, x ${after.x.toFixed(0)}`,
  );

  // Winning, with the score back at 100.
  await t.hook(() => window.__coinChase.setScore(100));
  await t.teleport(1180, roof, 600);
  await t.shot('ice-03-near-finish');
  const scoreBefore = (await t.state()).score;
  const coinsBefore = (await t.state()).coinsLeft;
  await t.press('right');
  const over = await t.until(async () => (await t.race())?.phase === 'over', 4000);
  await t.release('right');
  await t.page.waitForTimeout(500);
  const won = await t.race();
  const s = (await t.session()).state;
  const picked = coinsBefore - (await t.state()).coinsLeft;
  ok('reaching the top first wins', over && /^You beat/.test(won.banner.title) && won.banner.subtitle === 'World complete!', won.banner?.title);
  ok('the world is completed: 100 comes off the score', s.score === Math.max(0, scoreBefore + picked - 100), `${scoreBefore} + ${picked} to ${s.score}`);
  ok('the world index moves to 1', s.worldIndex === 1, `${s.worldIndex}`);
  await t.shot('ice-04-won');
  await t.pressContinue();
  await passStory(t, ok, 'world:ice:end');
  const story = () => t.hook(() => (window.__coinChaseMenus ? window.__coinChaseMenus().storyId : null));
  ok('the game moves on to the Desert', await t.until(async () => (await story()) === 'world:desert:start', 3000), `${await t.scene()} ${await story()}`);
  await t.context.close();

  // Losing.
  t = await open(browser, tag, '?level=race:ice&score=100');
  const start = await t.state();
  const counts = await t.hook(() => window.__coinChase.listenerCounts());
  await t.speed(40);
  await t.skip();
  const beaten = await t.until(async () => (await t.race())?.phase === 'beat', 8000);
  await t.page.waitForTimeout(500);
  await t.shot('ice-05-thief-first');
  const lost = await t.state();
  ok('the thief getting there first costs 1 life and 10 points', beaten && lost.lives === start.lives - 1 && lost.score === 90, `lives ${lost.lives}, score ${lost.score}`);
  await t.speed(1);
  const again = await t.until(async () => (await t.race())?.phase === 'countdown', 6000);
  const fresh = await t.state();
  ok('the race restarts from the countdown', again && fresh.lives === start.lives - 1 && fresh.score === 90 && fresh.raceActive);
  for (let i = 0; i < 3; i++) {
    await t.hook(() => window.__coinChase.startLevel('race:ice'));
    await t.page.waitForTimeout(500);
  }
  const later = await t.hook(() => window.__coinChase.listenerCounts());
  ok('restarts add no extra notices or listeners', later.notices === 1 && JSON.stringify(later) === JSON.stringify(counts), JSON.stringify(later));
  await t.context.close();

  // Losing the last life.
  t = await open(browser, tag, '?level=race:ice&score=100&lives=1');
  await t.speed(40);
  await t.skip();
  await t.until(async () => (await t.race())?.phase === 'beat', 8000);
  const flagged = await t.until(async () => (await t.hook(() => window.__coinChase.getState()))?.levelId === 'world:ice', 9000, 100);
  await t.page.waitForTimeout(800);
  const end = (await t.session()).state;
  const where = (await t.state())?.levelId;
  ok(
    'the last life gives the out-of-lives flow and leaves the race',
    flagged && end.lives === FULL && !end.progress.raceActive && where === 'world:ice',
    `${where}, lives ${end.lives}`,
  );
  await t.context.close();
}

/** Pictures up the height of each course, with the racers slowed to near the start. */
async function pictures(browser, tag, query, name, storeys) {
  const t = await open(browser, tag, query);
  const data = await t.info();
  await t.speed(0.02);
  await t.skip();
  await t.page.waitForTimeout(1200);
  for (const [n, x] of storeys) {
    await t.teleport(x, data.spawn.y - n * 170, 1100);
    await t.shot(`${name}-height-${n}`);
  }
  await t.context.close();
}

/**
 * Plays a thief tower from the street to the flag with real input, for each world's own playtest. `onFloor(n)`
 * is called as floor n (0 to 3) is about to start. Returns the floors climbed and what went wrong, if anything.
 */
async function climbTower(page, id, { io, onFloor } = {}) {
  const data = await page.evaluate(() => window.__coinChase.levelInfo());
  const b = bot(page, io ?? keyboard(page));
  const y = heights(data);
  const plan = TOWERS[id](b, y);
  let floor = 0;
  let failure = '';
  try {
    for (const f of plan.floors) {
      await onFloor?.(floor);
      await f.play();
      const there = await page.evaluate(() => window.__coinChase.getState().y);
      if (Math.abs(there - y(floor + 1)) > 2) throw new Error(`floor ${floor + 1} (${f.device}) ended at y ${there.toFixed(0)}, not ${y(floor + 1)}`);
      floor++;
    }
    await plan.roof();
  } catch (e) {
    failure = e.message;
  }
  await b.releaseAll();
  return { floor, failure };
}

module.exports = { helpers, fingers, bot, openingSteps, iceSteps, TOWERS, heights, climbTower, fullRun, thief, results, errors };

if (require.main === module) {
  (async () => {
    fs.mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch();
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (e) {
        check(`${label} ran to the end`, false, e.message);
      }
    };
    if (ONLY === 'all' || ONLY === 'checks') {
      for (const tag of Object.keys(SIZES)) {
        await step(`${tag} opening`, () => opening(browser, tag));
        await step(`${tag} ice`, () => thief(browser, tag));
        await step(`${tag} opening pictures`, () => pictures(browser, tag, '?level=openingRace', 'opening', [[0, 800], [1, 700], [2, 640], [3, 760], [4, 700], [5, 300], [6, 700], [7, 500]]));
        await step(`${tag} ice pictures`, () => pictures(browser, tag, '?level=race:ice&score=100', 'ice', [[0, 1050], [1, 800], [2, 520], [3, 700], [4, 800]]));
      }
    }
    if (ONLY !== 'checks') {
      if (ONLY === 'all' || ONLY === 'runs') {
        await step('opening run', () => fullRun(browser, 'opening', '?level=openingRace', openingSteps, 170, [0, 2, 5]));
      }
      for (const tag of Object.keys(SIZES)) {
        for (const id of Object.keys(TOWERS)) {
          if (ONLY !== 'all' && ONLY !== 'runs' && ONLY !== id) continue;
          await step(`${tag} ${id} tower`, () => tower(browser, tag, id));
          await step(`${tag} ${id} rescue`, () => rescue(browser, tag, id));
        }
      }
    }
    await browser.close();
    check('no console or page errors', errors.length === 0, errors.join(' | '));
    const failed = results.filter((ok) => !ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  })();
}
