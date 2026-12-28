/* Browser playtest of the touch controls. Usage: node scripts/playtest-touch.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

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
  await pinMaya(context);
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
  // The controls are placed on the canvas; the HUD's boxes are measured from the picture's corner.
  const onPicture = (b) => ({ ...b, x: b.x - l.picture.x });
  const pause = onPicture(l.buttons.find((b) => b.name === 'pause'));
  const controls = [{ name: 'pad', ...l.pad }, ...l.buttons.filter((b) => b.name === 'jump' || b.name === 'action')];
  const things = [
    { name: 'score', ...SCORE },
    { name: 'pause', x: pause.x - pause.r, y: pause.y - pause.r, w: pause.r * 2, h: pause.r * 2 },
    ...l.boxes,
    ...(l.race?.bar ? [{ name: 'race bar', ...l.race.bar }] : []),
  ];
  const list = [];
  for (const c of controls) {
    for (const b of things) if (hits(onPicture(c), b)) list.push(`${c.name} over ${b.name}`);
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
  // With full side panels the controls sit beside the picture, low like the old corner layout; otherwise in the corners.
  const sides = at.pad.x - at.pad.r < at.box.x + 40 && at.jump.x > at.box.x + at.box.width - 150;
  if ((await t.layout()).picture.width < at.view.width && tag === 'phone') {
    const high = (at.pad.y - at.box.y) / at.box.height;
    check(`${tag}: the controls sit at the sides, low and clear of a notch`, sides && high > 0.72 && high <= 0.82, `pad ${(high * 100).toFixed(0)}% down`);
  } else {
    check(`${tag}: the controls sit near the corners`, sides && at.box.y + at.box.height - at.jump.y - at.jump.r < 40);
  }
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

// ----- The side panels -----

const MIN_PICTURE = 720;
/** Lets a test reach the game itself, to read where the HUD's own pieces are. */
const reachGame = (page) =>
  page.route('**/src/main.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\n;window.__panelsGame = game;` });
  });

async function openPanels(browser, label, url, options = {}) {
  const t = await open(browser, label, '/', options);
  await reachGame(t.page);
  await t.page.goto(`${BASE}${url}`);
  await t.page.waitForFunction(() => window.__coinChase?.getState() && window.__coinChase.layout()?.pad.r > 0 && window.__panelsGame);
  await t.wait(900);
  t.panelShot = async (name) => {
    await t.page.screenshot({ path: path.join(SHOTS, `panels-${name}.png`) });
  };
  return t;
}

/** The picture, the HUD's camera, the controls and every HUD piece, in game pixels. */
async function geometry(t) {
  const [data, l] = [await t.info(), await t.layout()];
  const pieces = await t.hook(() => {
    const hud = window.__panelsGame.scene.getScene('Hud');
    const list = [];
    const add = (o) => {
      if (!o.visible || o.type === 'Zone') return;
      if (o.type === 'Container') return o.list.forEach(add);
      if (o.type === 'Graphics' || !(o.width > 0)) return;
      const b = o.getBounds();
      list.push({ x: b.x, y: b.y, w: b.width, h: b.height });
    };
    hud.children.list.forEach(add);
    const shells = window.__panelsGame.scene.getScene('Pads').shells.map((s) => ({ x: s.x, w: s.width }));
    return { list, shells };
  });
  const canvas = await t.page.locator('canvas').boundingBox();
  return { view: data.view, picture: data.view.picture, hudView: l.hudView, l, k: canvas.width / data.view.width, ...pieces };
}

/** The pad as a whole (its four arms lie within it) and the three round buttons. */
const controlsOf = (l) => [{ name: 'pad', ...l.pad }, ...l.buttons.filter((b) => ['jump', 'action', 'pause'].includes(b.name))];
/** The panel width the rule asks for, from the sizes the game drew. */
function expectedPanel(g) {
  const { pad, buttons } = g.l;
  const [jump, use] = ['jump', 'action'].map((n) => buttons.find((b) => b.name === n));
  const need = Math.ceil(Math.max(pad.r * 2, jump.x - use.x + jump.r + use.r + SLACK * 2) + 24);
  return Math.max(0, Math.min(need, Math.floor((g.view.width - MIN_PICTURE) / 2)));
}

/** The picture, the HUD and the shells agree with each other, and no HUD piece is cut off by a panel. */
function agreement(tag, g) {
  const { picture, hudView, view } = g;
  const centred = Math.abs(picture.x * 2 + picture.width - view.width) < 0.5 && picture.height === view.height;
  const shells = picture.x === 0 ? g.shells.length === 0 : g.shells.length === 2 && g.shells.every((s) => s.w === picture.x) && g.shells[1].x === picture.x + picture.width;
  check(`${tag}: the picture is centred, the HUD keeps to it and the panels fill the rest`,
    centred && shells && hudView.x === picture.x && hudView.width === picture.width && picture.width >= MIN_PICTURE,
    `canvas ${view.width}, picture ${picture.x} + ${picture.width}, HUD ${hudView.x} + ${hudView.width}`);
  const off = g.list.filter((p) => p.x < -0.5 || p.x + p.w > picture.width + 0.5 || p.y + p.h > view.height + 0.5);
  check(`${tag}: no HUD piece lies on a panel`, g.list.length > 3 && off.length === 0, `${g.list.length} pieces, ${off.length} off the picture ${JSON.stringify(off.slice(0, 3))}`);
}

/** Each control's touch area (the drawn round and its slack) is beside the picture. */
function inPanels(tag, g) {
  const { picture, view } = g;
  const bad = controlsOf(g.l).filter((c) => {
    const r = c.r + SLACK;
    const left = c.x + r <= picture.x && c.x - r >= 0;
    const right = c.x - r >= picture.x + picture.width && c.x + r <= view.width;
    return !(left || right) || c.y - r < 0 || c.y + r > view.height;
  });
  check(`${tag}: the pad, jump, hand and pause touch areas lie inside the panels`, picture.x > 0 && bad.length === 0, bad.map((c) => `${c.name} ${c.x.toFixed(0)},${c.y.toFixed(0)}`).join(' '));
}

/** Watches for a while: is the hero's drawn box ever under a control's touch area? */
async function heroClear(t, ms = 700) {
  const bad = new Set();
  let seen = 0;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const l = await t.layout();
    const p = l.player;
    const hero = { x: l.picture.x + p.x - 14, y: p.top, w: 28, h: p.bottom - p.top };
    // Only what is in view counts: a hero below the view in a drop has no place on the screen.
    if (p.x > -14 && p.x < l.picture.width + 14 && p.bottom > 0 && p.top < 540) seen++;
    for (const c of controlsOf(l)) if (hits({ ...c, r: c.r + SLACK }, hero)) bad.add(c.name);
    await t.wait(50);
  }
  return { ok: bad.size === 0 && seen > 0, detail: `${[...bad].join(' ') || 'clear'}, ${seen} looks` };
}

async function walkToEnd(t) {
  const at = await t.places();
  await t.down(1, at.left);
  const result = await heroClear(t, 1500);
  await t.up(1);
  return result;
}

async function panelPhone(browser) {
  const t = await openPanels(browser, 'panels phone', '/?level=world:ice');
  let g = await geometry(t);
  agreement('844x390', g);
  inPanels('844x390', g);
  check('844x390: full panels, the picture at least 720 wide', g.picture.x === expectedPanel(g) && g.picture.width >= MIN_PICTURE && g.picture.x > 180, `panel ${g.picture.x}, picture ${g.picture.width}`);
  const css = (n) => controlsOf(g.l).find((c) => c.name === n).r * 2 * g.k;
  check('844x390: the controls keep their sizes', css('pad') >= 131.9 && css('jump') >= 71.9 && css('action') >= 55.9 && css('pause') >= 49.9, `pad ${css('pad').toFixed(0)}, jump ${css('jump').toFixed(0)}, use ${css('action').toFixed(0)}, pause ${css('pause').toFixed(0)}`);

  const clear = async (where) => {
    let r = await heroClear(t);
    check(`844x390: the hero is never under a control, ${where}`, r.ok, r.detail);
    r = await walkToEnd(t);
    check(`844x390: nor walking left from there, ${where}`, r.ok, r.detail);
  };
  const ice = await t.info();
  await t.teleport(ice.spawn.x, ice.spawn.y, 1200);
  await t.panelShot('phone-ice-start');
  await clear('at the start of Frostfern Heights');
  await t.teleport(40, ice.spawn.y, 1500);
  await clear('at the left end of the view');

  await t.startLevel('world:cube');
  const room = (await t.hook(() => window.__coinChase.cube()))[0].rect;
  await t.teleport(room.x + 60, room.y + room.h, 1500);
  await t.panelShot('phone-cube');
  await clear('in a Blockabout room');

  await t.hook(() => window.__coinChase.gotoFloor('kitchen', 8));
  await t.wait(1800);
  const floor = await t.info();
  await t.teleport(floor.spawn.x + 200, floor.spawn.y, 1200);
  await t.panelShot('phone-mansion');
  await clear('in a Thousandstep Manor room');

  await t.startLevel('world:ladder');
  const ladder = (await t.info()).ladders[0];
  await t.teleport(ladder.x, ladder.bottomY, 900);
  const at = await t.places();
  await t.down(1, at.up);
  await t.wait(500);
  const on = (await t.state()).onLadder;
  const r = await heroClear(t, 900);
  await t.up(1);
  check('844x390: the hero is never under a control, on a ladder in Rungtown', on && r.ok, `on the ladder ${on}, ${r.detail}`);

  await t.startLevel('world:falling');
  const drop = (await t.info()).drops[0];
  await t.teleport(drop.x + drop.w / 2, drop.y + 30, 200);
  const falling = await heroClear(t, 1800);
  const state = await t.hook(() => window.__coinChase.falling());
  check('844x390: the hero is never under a control, in a Tumblesky drop', falling.ok && state.scrollY > 0, `${falling.detail}, view ${state.scrollY.toFixed(0)}`);

  // Maya mode's countdown, then the pause menu.
  await t.startLevel('world:ice');
  await t.hook(() => window.__coinChase.startRide(20000));
  await t.wait(3000);
  g = await geometry(t);
  agreement('844x390 Maya mode', g);
  await t.panelShot('phone-maya');
  await t.tap((await t.places()).pause);
  await t.wait(500);
  g = await geometry(t);
  check('844x390: the pause button on the panel pauses', (await t.state()).paused);
  agreement('844x390 pause menu', g);
  await t.panelShot('phone-pause');
  const line = await t.hook(() => window.__coinChase.secretsLine());
  // The star sits to the left of the words.
  check('844x390 pause menu: the secrets line and its star are clear of the score pill', !!line && (line.x - 48 >= SCORE.x + SCORE.w || line.y >= SCORE.y + SCORE.h), JSON.stringify(line));
  const box = await t.page.locator('canvas').boundingBox();
  await t.page.touchscreen.tap(box.x + box.width / 2, box.y + (g.view.height / 2 - 6) * g.k);
  await t.wait(400);
  check('844x390: tapping Resume on the picture resumes', !(await t.state()).paused);

  // A race, and turning the phone while in it.
  await t.page.goto(`${BASE}/?level=race:ice&score=100`);
  await t.page.waitForFunction(() => window.__coinChase?.getState() && window.__coinChase.layout()?.pad.r > 0);
  await t.hook(() => window.__coinChase.race.skipCountdown());
  await t.wait(1500);
  await t.panelShot('phone-race');
  const before = await geometry(t);
  agreement('844x390 race', before);
  await t.page.setViewportSize({ width: 390, height: 844 });
  await t.wait(800);
  check('turned upright: the notice asks to turn the phone', await t.page.locator('#rotate-notice').isVisible());
  await t.page.setViewportSize(PHONE);
  await t.wait(1000);
  const after = await geometry(t);
  agreement('turned back', after);
  inPanels('turned back', after);
  check('turned back: the same layout as before, and playing on',
    JSON.stringify([after.picture, after.l.pad.x, after.l.pad.y]) === JSON.stringify([before.picture, before.l.pad.x, before.l.pad.y]) && !(await t.page.locator('#rotate-notice').isVisible()));
  await t.context.close();
}

async function panelSmall(browser, tag, viewport, name) {
  const t = await openPanels(browser, tag, '/?level=world:ice', { viewport });
  await t.wait(FIRST_HINT_MS);
  const g = await geometry(t);
  agreement(tag, g);
  const [pad, jump, use] = ['pad', 'jump', 'action'].map((n) => controlsOf(g.l).find((c) => c.name === n));
  check(`${tag}: the panels take only the spare width`, g.picture.x === expectedPanel(g), `panel ${g.picture.x}, picture ${g.picture.width}`);
  check(`${tag}: the controls keep their sizes and their corners`,
    pad.r * 2 * g.k >= 131.9 && jump.r * 2 * g.k >= 71.9 && use.r * 2 * g.k >= 55.9 && pad.x - pad.r === 18 && pad.y + pad.r === g.view.height - 18 && jump.y + jump.r === g.view.height - 18,
    `pad ${(pad.r * 2 * g.k).toFixed(0)}, jump ${(jump.r * 2 * g.k).toFixed(0)}, use ${(use.r * 2 * g.k).toFixed(0)}`);
  const pause = g.l.buttons.find((b) => b.name === 'pause');
  check(`${tag}: pause stays at the picture's top right`, pause.x + pause.r === g.picture.x + g.picture.width - 18 && pause.y - pause.r === 18);
  await t.panelShot(name);
  await t.context.close();
}

async function panelDesktop(browser) {
  const t = await openPanels(browser, 'panels desktop', '/?level=world:ice', { viewport: { width: 1280, height: 720 }, touch: false });
  await t.wait(FIRST_HINT_MS);
  const whole = (g) => g.picture.x === 0 && g.picture.width === g.view.width && g.hudView.x === 0 && g.hudView.width === g.view.width && g.shells.length === 0;
  let g = await geometry(t);
  check('1280x720 mouse: the camera shows the whole canvas, with no panels', whole(g), `picture ${g.picture.x} + ${g.picture.width} of ${g.view.width}`);
  const pause = g.l.buttons.find((b) => b.name === 'pause');
  const hint = g.l.boxes.find((b) => b.name === 'hint');
  check('1280x720 mouse: the HUD is where it was', pause.x === g.view.width - 34 && pause.y === 34 && pause.r === 20 && !!hint && Math.abs(hint.x + hint.w / 2 - g.view.width / 2) <= 1 && Math.abs(hint.y + hint.h / 2 - 92) <= 1, `pause ${pause.x},${pause.y}`);
  await t.panelShot('desktop');
  await t.page.setViewportSize({ width: 900, height: 700 });
  await t.wait(900);
  g = await geometry(t);
  check('a resized desktop window: still the whole canvas, the pause button moved with it', whole(g) && g.l.buttons.find((b) => b.name === 'pause').x === g.view.width - 34, `canvas ${g.view.width}`);
  await t.context.close();
}

/** The fly-over comes before the HUD: the panels are there already, and Skip is on the picture. */
async function panelPeek(browser) {
  const t = await open(browser, 'peek', '/', { viewport: PHONE });
  await reachGame(t.page);
  await t.page.goto(`${BASE}/?level=world:ice`);
  await t.page.waitForFunction(() => window.__coinChase?.layout() && window.__panelsGame);
  await t.wait(700);
  // As after the world's story: no HUD yet, and the level starts with its fly-over.
  await t.hook(() => {
    const game = window.__panelsGame;
    game.scene.stop('Hud');
    game.scene.getScene('Level').scene.restart({ levelId: 'world:ice', peek: true });
  });
  const flying = await t.until(async () => !!(await t.hook(() => window.__coinChase.peek())), 8000);
  await t.wait(500);
  const seen = await t.hook(() => {
    const game = window.__panelsGame;
    const cam = game.scene.getScene('Level').cameras.main;
    return { x: cam.x, width: cam.width, canvas: game.scale.width, shells: game.scene.getScene('Pads').shells.length, hud: game.scene.isActive('Hud') };
  });
  check('844x390 fly-over: the picture is inset between the panels before any control shows', flying && !seen.hud && seen.shells === 2 && seen.x > 180 && seen.x * 2 + seen.width === seen.canvas, JSON.stringify(seen));
  const peek = await t.hook(() => window.__coinChase.peek());
  if (peek) await t.page.touchscreen.tap(peek.skip.x, peek.skip.y);
  check('844x390 fly-over: tapping Skip on the picture ends it', !!peek && (await t.until(async () => !(await t.hook(() => window.__coinChase.peek())), 2000)));
  await t.context.close();
}

/** A laptop with a touch screen that reports no touch points until the first finger. */
async function panelLateTouch(browser) {
  const t = await open(browser, 'late touch', '/', { viewport: PHONE });
  await t.page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 0 }));
  await reachGame(t.page);
  await t.page.goto(`${BASE}/?level=world:ice`);
  await t.page.waitForFunction(() => window.__coinChase?.layout() && window.__panelsGame);
  await t.wait(900);
  let g = await geometry(t);
  check('before any touch: the whole canvas', g.picture.x === 0 && g.shells.length === 0, `picture ${g.picture.width}`);
  await t.page.touchscreen.tap(422, 195);
  await t.wait(600);
  g = await geometry(t);
  agreement('first touch mid-level', g);
  inPanels('first touch mid-level', g);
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
  await run('panels', () => panelPhone(browser));
  await run('panels small', () => panelSmall(browser, '667x375', { width: 667, height: 375 }, 'small-phone'));
  await run('panels tablet', () => panelSmall(browser, '1024x768', { width: 1024, height: 768 }, 'tablet'));
  await run('panels desktop', () => panelDesktop(browser));
  await run('panels late touch', () => panelLateTouch(browser));
  await run('panels fly-over', () => panelPeek(browser));
  await run('others', () => others(browser));
  await browser.close();
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
