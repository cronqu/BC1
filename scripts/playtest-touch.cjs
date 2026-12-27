/* Browser playtest of the touch controls. Usage: node scripts/playtest-touch.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const PHONE = { width: 844, height: 390 };
const SIZES = [
  { tag: 'phone', viewport: PHONE },
  { tag: 'small phone', viewport: { width: 667, height: 375 } },
  { tag: 'tablet', viewport: { width: 1024, height: 768 } },
  { tag: 'wide', viewport: { width: 1280, height: 720 } },
];
/** The score pill, as HudScene draws it, in game pixels. */
const SCORE = { x: 14, y: 12, w: 286, h: 46 };
const SLACK = 8; // each side of a round button's touch area, in game pixels
const FIRST_HINT_MS = 2400; // the world name banner goes before the first hint shows
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, url, { viewport = PHONE, touch = true } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}${url}`);
  await page.waitForFunction(() => window.__coinChase);
  const cdp = touch ? await context.newCDPSession(page) : null;
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const state = () => hook(() => window.__coinChase.getState());
  const info = () => hook(() => window.__coinChase.levelInfo());
  const layout = () => hook(() => window.__coinChase.layout());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `touch-${name}.png`) });
  /** What the game sees as held, straight from the touch source. */
  const held = () =>
    hook(async () => {
      const { touchSource } = await import('/src/game/input/index.ts');
      return ['left', 'right', 'up', 'down', 'jump', 'action', 'pause'].filter((b) => touchSource.isHeld(b)).join('+');
    });
  const until = async (test, ms = 4000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await test()) return true;
      await wait(16);
    }
    return false;
  };

  /** Where things are on the page, in CSS pixels. `k` turns game pixels into CSS pixels. */
  const places = async () => {
    const [data, l] = [await info(), await layout()];
    const box = await page.locator('canvas').boundingBox();
    const k = box.width / data.view.width;
    const at = (b) => ({ ...b, x: box.x + b.x * k, y: box.y + b.y * k, r: b.r * k });
    return { k, box, view: data.view, pad: at(l.pad), ...Object.fromEntries(l.buttons.map((b) => [b.name, at(b)])) };
  };

  const fingers = new Map();
  const send = (type, list) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([id, p]) => ({ id, x: p.x, y: p.y })) });
  const down = async (id, p) => {
    fingers.set(id, p);
    await send('touchStart', [...fingers]);
  };
  const move = async (id, p) => {
    fingers.set(id, p);
    await send('touchMove', [...fingers]);
  };
  const up = async (id) => {
    const p = fingers.get(id);
    if (!p) return;
    fingers.delete(id);
    // A touchEnd lifts the fingers it lists and leaves the others down.
    await send('touchEnd', [[id, p]]);
  };
  const lift = async () => {
    for (const id of [...fingers.keys()]) await up(id);
  };
  const tap = async (p, ms = 80) => {
    await down(9, p);
    await wait(ms);
    await up(9);
  };
  const teleport = async (x, y, settle = 600) => {
    await lift();
    await hook(([a, b]) => window.__coinChase.teleport(a, b), [x, y]);
    await wait(settle);
  };
  const startLevel = async (id) => {
    await lift();
    await hook((v) => window.__coinChase.newGame(v), id);
    await page.waitForFunction((v) => window.__coinChase.getState()?.levelId === v, id);
    await wait(700);
  };
  return { context, page, hook, wait, state, info, layout, shot, held, until, places, down, move, up, lift, tap, teleport, startLevel };
}

async function ready(t) {
  await t.page.waitForFunction(() => window.__coinChase.getState() && window.__coinChase.layout()?.pad.r > 0);
  await t.wait(700);
}

/** A point this far from the middle of the pad, at a screen angle in degrees (0 is right, 90 is down). */
const around = (pad, far, degrees) => ({
  x: pad.x + far * Math.cos((degrees * Math.PI) / 180),
  y: pad.y + far * Math.sin((degrees * Math.PI) / 180),
});

/** A long bare stretch of the test world: no traps, helpers or hazards, whatever their timing. */
const CLEAR = 3300;

async function padChecks(browser) {
  const t = await open(browser, 'pad', '/?level=test:world');
  await ready(t);
  const level = await t.info();
  const ground = level.spawn.y;
  await t.teleport(CLEAR, ground);
  let at = await t.places();

  for (const name of ['left', 'right', 'up', 'down']) {
    await t.down(1, at[name]);
    await t.wait(120);
    const got = await t.held();
    check(`the ${name} arm presses ${name} and nothing else`, got === name, got || 'nothing');
    await t.up(1);
    await t.wait(60);
  }
  for (const [degrees, want] of [[-45, 'right+up'], [45, 'right+down'], [135, 'left+down'], [225, 'left+up']]) {
    await t.down(1, around(at.pad, at.pad.r * 0.8, degrees));
    await t.wait(100);
    const got = await t.held();
    check(`a diagonal presses two: ${want}`, got === want, got || 'nothing');
    await t.up(1);
  }
  await t.down(1, at.pad);
  await t.wait(100);
  check('the middle of the pad is a dead zone', (await t.held()) === '');
  await t.up(1);
  await t.down(1, { x: at.box.x + 8, y: at.pad.y });
  await t.wait(100);
  check('a thumb in the corner beside the pad counts', (await t.held()) === 'left', await t.held());
  await t.up(1);

  // Slide from one side to the other without lifting.
  await t.teleport(CLEAR, ground);
  await t.down(1, at.right);
  await t.wait(500);
  const going = await t.state();
  await t.move(1, around(at.pad, 4, 0));
  await t.move(1, at.left);
  await t.wait(600);
  const back = await t.state();
  check('sliding from right to left turns the player around', going.vx > 100 && back.vx < -100, `vx ${going.vx.toFixed(0)} then ${back.vx.toFixed(0)}`);
  await t.move(1, around(at.pad, at.pad.r + 30, 0));
  const walking = await t.until(async () => (await t.state()).vx > 100, 2000);
  const outside = await t.held();
  check('30 CSS px outside the drawn pad keeps the direction', walking && outside === 'right', `${outside}, vx ${(await t.state()).vx.toFixed(0)}`);
  await t.move(1, around(at.pad, at.pad.r * 2.4, -20));
  await t.wait(150);
  check('far beyond the pad nothing is held', (await t.held()) === '', await t.held());
  await t.move(1, at.right);
  await t.wait(150);
  check('coming back steers again', (await t.held()) === 'right');
  await t.up(1);
  const gone = await t.held();
  await t.wait(500);
  check('lifting stops', gone === '' && (await t.held()) === '' && Math.abs((await t.state()).vx) < 5);

  // Walk and jump with two thumbs.
  await t.teleport(CLEAR, ground);
  await t.down(1, at.right);
  await t.wait(200);
  await t.down(2, at.jump);
  const both = await t.until(async () => {
    const s = await t.state();
    return !s.onGround && s.vx > 150;
  }, 1500);
  await t.shot('phone-pressed');
  const two = await t.held();
  check('holding right and tapping jump jumps while moving', both && two === 'right+jump', two);
  await t.lift();
  await t.wait(900);

  const height = async (ms) => {
    await t.teleport(CLEAR, ground);
    await t.down(2, at.jump);
    const from = Date.now();
    let top = ground;
    let lifted = false;
    while (Date.now() - from < 1600) {
      if (!lifted && Date.now() - from >= ms) {
        await t.up(2);
        lifted = true;
      }
      const s = await t.state();
      top = Math.min(top, s.y);
      if (s.onGround && top < ground - 20) break;
    }
    await t.up(2);
    return ground - top;
  };
  const short = await height(0); // lifted at once
  const long = await height(700);
  check('holding jump longer jumps higher', long > short + 20, `${short.toFixed(0)} then ${long.toFixed(0)} px`);

  await t.teleport(CLEAR, ground);
  await t.down(2, at.jump);
  await t.move(2, { x: at.jump.x + at.jump.r * 1.3, y: at.jump.y - 6 });
  await t.wait(60);
  check('a thumb that rolls a little off jump keeps holding it', (await t.held()) === 'jump', await t.held());
  await t.lift();
  await t.wait(900);

  await t.teleport(CLEAR, ground);
  await t.down(1, at.up);
  let highest = ground;
  for (let i = 0; i < 12; i++) {
    highest = Math.min(highest, (await t.state()).y);
    await t.wait(40);
  }
  check('pad up on the ground does not jump', highest === ground, `y ${highest}`);
  await t.lift();

  // The use button: dim in the open, bright beside the stash.
  await t.startLevel('test:world');
  await t.teleport(CLEAR, ground);
  at = await t.places();
  check('away from the stash the use button shows, dim', at.action.visible && !at.action.enabled);
  await t.down(3, at.action);
  await t.wait(150);
  check('a tap on the dim button does nothing', (await t.held()) === '' && !(await t.state()).stashTaken, await t.held());
  // A finger already resting there does nothing when something comes into reach.
  const stash = level.stash;
  await t.hook((s) => window.__coinChase.teleport(s.x, s.y), stash);
  await t.wait(700);
  check('a finger resting from before does not open the stash', !(await t.state()).stashTaken);
  await t.up(3);
  await t.wait(100);
  const near = (await t.places()).action;
  check('beside the stash the use button is bright, in the same place', near.enabled && near.x === at.action.x && near.y === at.action.y);
  await t.shot('phone-use-bright');
  await t.tap(near);
  check('a tap opens the stash', await t.until(async () => (await t.state()).stashTaken, 1500));

  // Pause by touch.
  at = await t.places();
  await t.tap(at.pause);
  await t.wait(400);
  const paused = await t.places();
  check('the pause button pauses', (await t.state()).paused);
  check('the controls hide while paused', !paused.pad.visible && !paused.jump.visible && !paused.action.visible);
  const resume = { x: at.box.x + at.box.width / 2, y: at.box.y + (at.view.height / 2 - 6) * at.k };
  await t.page.touchscreen.tap(resume.x, resume.y);
  await t.wait(400);
  check('tapping Resume resumes, and the pad returns', !(await t.state()).paused && (await t.places()).pad.visible);

  // The time portal panel.
  await t.startLevel('test:world');
  const portal = await t.hook(() => window.__coinChase.portal());
  await t.teleport(portal.x, portal.y, 1100);
  await t.tap((await t.places()).action);
  const panelOpen = await t.until(async () => !!(await t.hook(() => window.__coinChase.portal())).panel, 1500);
  const covered = await t.places();
  check('the hand button opens the portal panel', panelOpen);
  check('the controls hide while the panel is open', !covered.pad.visible && !covered.jump.visible && !covered.action.visible);
  await t.wait(300);
  const panel = (await t.hook(() => window.__coinChase.portal())).panel;
  const close = panel?.buttons.find((b) => b.id === 'back');
  if (close) await t.page.touchscreen.tap(close.x, close.y);
  const closed = await t.until(async () => !(await t.hook(() => window.__coinChase.portal())).panel, 1500);
  await t.wait(200);
  check('the panel closes by tap', !!close && closed && (await t.places()).pad.visible);
  await t.context.close();
}

async function ladderChecks(browser) {
  const t = await open(browser, 'practice', '/?level=practice');
  await ready(t);
  await t.wait(FIRST_HINT_MS);
  const hint = await t.hook(() => window.__coinChase.messages().hint);
  check('the first hint speaks of the pad', hint === 'Use the pad to move' || hint.startsWith('Tap the big button'), hint);
  await t.shot('phone-practice');
  const level = await t.info();
  const ladder = level.ladders[0];
  await t.teleport(ladder.x, level.spawn.y, 800);
  // At the foot of a ladder its action bubble says it; the climbing hint waits until the hero is on it.
  const said = () => t.hook(() => window.__coinChase.actionPrompt()?.text ?? '');
  const hinted = await t.until(async () => (await said()) === 'Push up on the pad to climb', 3000);
  check('the climb bubble speaks of the pad', hinted, await said());
  const at = await t.places();
  await t.down(1, at.up);
  await t.wait(350);
  await t.shot('phone-ladder');
  const climbed = await t.until(async () => {
    const s = await t.state();
    return s.onGround && !s.onLadder && s.y === ladder.topY;
  }, 4000);
  await t.up(1);
  check('pad up climbs the ladder', climbed, `y ${(await t.state()).y}`);
  await t.wait(200);
  await t.down(1, at.down);
  const came = await t.until(async () => (await t.state()).y > ladder.topY + 60, 4000);
  await t.up(1);
  check('pad down climbs down', came, `y ${(await t.state()).y}`);
  await t.context.close();
}

const hits = (c, b) => {
  const dx = c.x - Math.max(b.x, Math.min(c.x, b.x + b.w));
  const dy = c.y - Math.max(b.y, Math.min(c.y, b.y + b.h));
  return Math.hypot(dx, dy) < c.r;
};

/** Every control against the score pill, the pause button, messages and the race bar, in game pixels. */
async function clashes(t) {
  const [data, l] = [await t.info(), await t.layout()];
  const pause = l.buttons.find((b) => b.name === 'pause');
  const controls = [{ name: 'pad', ...l.pad }, ...l.buttons.filter((b) => b.name === 'jump' || b.name === 'action')];
  const things = [
    { name: 'score', ...SCORE },
    { name: 'pause', x: pause.x - pause.r, y: pause.y - pause.r, w: pause.r * 2, h: pause.r * 2 },
    ...l.boxes,
    ...(l.race?.bar ? [{ name: 'race bar', ...l.race.bar }] : []),
  ];
  const list = [];
  for (const c of controls) {
    for (const b of things) if (hits(c, b)) list.push(`${c.name} over ${b.name}`);
    if (c.x - c.r < 0 || c.y - c.r < 0 || c.x + c.r > data.view.width || c.y + c.r > data.view.height) list.push(`${c.name} off screen`);
  }
  return { list, boxes: l.boxes.map((b) => b.name), bar: !!l.race?.bar };
}

async function sizeChecks(browser, { tag, viewport }) {
  const t = await open(browser, tag, '/?level=practice', { viewport });
  await ready(t);
  await t.until(async () => (await t.layout()).boxes.some((b) => b.name === 'hint'), 5000);
  const at = await t.places();
  const gap = Math.hypot(at.jump.x - at.action.x, at.jump.y - at.action.y) - at.jump.r - at.action.r - 2 * SLACK * at.k;
  const sizes = `pad ${(at.pad.r * 2).toFixed(0)}, jump ${(at.jump.r * 2).toFixed(0)}, use ${(at.action.r * 2).toFixed(0)}, gap ${gap.toFixed(1)}`;
  if (viewport.width < 900) {
    check(`${tag}: sizes in CSS px`, at.pad.r * 2 >= 120 && at.jump.r * 2 >= 68 && at.action.r * 2 >= 54 && gap >= 10, sizes);
    const smallest = Math.min(...['left', 'right', 'up', 'down', 'jump', 'action', 'pause'].map((n) => at[n].r * 2));
    check(`${tag}: every touch spot is at least 48 CSS px`, smallest >= 48, smallest.toFixed(1));
  } else check(`${tag}: the two right-hand buttons are apart`, gap >= 10, sizes);
  const corners =
    at.pad.x - at.pad.r < at.box.x + 40 && at.jump.x > at.box.x + at.box.width - 150 && at.box.y + at.box.height - at.jump.y - at.jump.r < 40;
  check(`${tag}: the controls sit near the corners`, corners);
  const practice = await clashes(t);
  check(`${tag}: nothing overlaps the score, pause or hint`, practice.boxes.includes('hint') && practice.list.length === 0, practice.list.join(', '));
  if (tag === 'small phone') await t.shot('small-phone');
  if (tag === 'tablet') await t.shot('tablet');

  await t.page.goto(`${BASE}/?level=race:ice&score=100`);
  await ready(t);
  await t.hook(() => window.__coinChase.race.skipCountdown());
  await t.until(async () => (await t.hook(() => window.__coinChase.race.state())).phase === 'running', 6000);
  await t.wait(600);
  const race = await clashes(t);
  check(`${tag}: nothing overlaps the race bar`, race.bar && (await t.places()).pad.visible && race.list.length === 0, race.list.join(', '));
  if (tag === 'phone') await t.shot('phone-race');
  await t.context.close();
}

async function others(browser) {
  let t = await open(browser, 'story', '/?scene=Story&story=world:ice:start');
  const menu = () => t.hook(() => window.__coinChaseMenus?.() ?? null);
  await t.until(async () => (await menu())?.scene === 'Story', 8000);
  await t.wait(200);
  const skip = (await menu()).buttons.find((b) => b.id === 'skip');
  await t.page.touchscreen.tap(skip.x, skip.y);
  check('tapping a story Skip button still works', await t.until(async () => (await menu())?.scene !== 'Story', 1500));
  await t.context.close();

  t = await open(browser, 'desktop', '/?level=practice', { viewport: { width: 1280, height: 720 }, touch: false });
  await t.page.waitForFunction(() => window.__coinChase.getState());
  await t.wait(700);
  const l = await t.layout();
  const shown = l.buttons.filter((b) => b.visible).map((b) => b.name);
  check('with no touch only the pause button shows', shown.join() === 'pause' && !l.pad.visible, shown.join());
  await t.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const run = async (name, fn) => {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return;
    console.log(`--- ${name}`);
    try {
      await fn();
    } catch (e) {
      check(`${name} ran to the end`, false, e.message.split('\n')[0]);
    }
  };
  await run('pad', () => padChecks(browser));
  await run('ladder', () => ladderChecks(browser));
  for (const size of SIZES) await run(size.tag, () => sizeChecks(browser, size));
  await run('others', () => others(browser));
  await browser.close();
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
