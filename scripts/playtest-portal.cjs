/* Browser playtest of the time travel portal. Usage: node scripts/playtest-portal.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const results = [];
const errors = [];
const DEFAULT_ORDER = 'ice,desert,normal,falling,cube,ladder,scary,mansion';
const SWAPPED = 'ice,falling,normal,desert,cube,ladder,scary,mansion';
const NAMES = { falling: 'Tumblesky Cliffs' };

const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, label, options) {
  const context = await browser.newContext(options);
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  return { context, page };
}

function tools(page) {
  const portal = () => page.evaluate(() => window.__coinChase.portal());
  const session = () => page.evaluate(() => window.__coinChase.session().state);
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `portal-${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const until = async (read, test, ms = 4000) => {
    const end = Date.now() + ms;
    let value = await read();
    while (!test(value) && Date.now() < end) {
      await wait(30);
      value = await read();
    }
    return test(value) ? value : null;
  };
  const load = async (query) => {
    await page.goto(`${BASE}/${query}`);
    await page.waitForFunction(() => window.__coinChase?.getState());
    await wait(700);
  };
  const press = async (code) => {
    await page.keyboard.press(code);
    await wait(120);
  };
  const view = (name) => until(portal, (p) => p.panel && p.panel.view === name);
  const closed = () => until(portal, (p) => !p.panel && !p.panelOpen);
  /** Moves the keyboard focus to a button, then presses it. */
  const choose = async (id, key = 'Enter') => {
    for (let i = 0; i < 12; i++) {
      if ((await portal()).panel?.focus === id) return press(key);
      await press('Tab');
    }
    throw new Error(`no keyboard focus on "${id}"`);
  };
  const tapButton = async (id) => {
    await wait(150);
    const b = (await portal()).panel.buttons.find((q) => q.id === id);
    await page.touchscreen.tap(b.x, b.y);
    await wait(200);
  };
  const score = (n) => page.evaluate((v) => window.__coinChase.setScore(v), n);
  return { portal, session, shot, wait, until, load, press, view, closed, choose, tapButton, score };
}

/** Teleports beside the portal of the current level and opens the panel with the action key. */
async function openPanel(t, d) {
  const p = await t.portal();
  await d.teleport(p.x, p.y, 1100);
  await t.press('KeyE');
  return t.view('choices');
}

/** Each hiding spot of the Ice world, reached with real keys. */
async function spots(t, d) {
  const places = [
    { x: 75, y: 420, how: 'walked from the start', go: async () => d.walk(75) },
    {
      x: 9600, y: 200, how: 'teleported to the rope foot, then climbed and walked with real keys',
      go: async () => {
        await d.teleport(9370);
        await d.walk(9420, { tolerance: 16 });
        await d.press('up');
        await d.until((s) => s.onLadder && s.y <= 172, 4000);
        await d.release('up');
        await d.press('right');
        await d.until((s) => s.onGround && s.y === 200, 3000);
        await d.releaseAll();
        return d.walk(9600);
      },
    },
    { x: 8290, y: 478, how: 'teleported to 8140, then walked down into the hollow with real keys', go: async () => {
      await d.teleport(8140);
      return d.walk(8290);
    } },
  ];
  for (const [i, place] of places.entries()) {
    await t.load(`?level=world:ice&portalSpot=${i}`);
    let p = await t.portal();
    check(`spot ${i}: the portal is at that spot`, p.present && p.spot === i && p.x === place.x && p.y === place.y && p.mood === 'awake', `spot ${p.spot} at ${p.x},${p.y}`);
    // The clue, seen and heard from a few steps away.
    const near = i === 0 ? null : i === 1 ? [9420, 420] : [8140, 420];
    if (near) await d.teleport(near[0], near[1]);
    const clue = await t.until(t.portal, (q) => q.motes >= 4 && q.hum > 0, 5000);
    p = clue || (await t.portal());
    check(
      `spot ${i}: motes drift up and a soft hum is heard nearby`,
      clue && p.moteSprites <= 20 && (await t.effects()).portalHum > 0,
      `${p.motes} motes of at most ${p.moteSprites}, hum ${p.hum.toFixed(2)}`,
    );
    if (i === 0) {
      await t.wait(500);
      await t.shot('clue');
    }
    const arrived = await place.go();
    const s = await d.state();
    check(`spot ${i}: the player can get to it`, arrived && s.lives === 8 && Math.abs(s.y - place.y) < 3, `${place.how}; x ${s.x.toFixed(0)} y ${s.y.toFixed(0)}`);
    const closer = await t.until(t.portal, (q) => q.hum > 0.7, 2500);
    check(`spot ${i}: the hum grows close by`, closer, `hum ${(await t.portal()).hum.toFixed(2)}`);
    await t.wait(400);
    await t.shot(`spot-${i}`);
    await t.press('KeyE');
    check(`spot ${i}: the action key opens the panel`, await t.view('choices'));
    await t.press('Escape');
    const gone = await t.closed();
    await t.wait(300);
    check(`spot ${i}: Escape closes it without opening the pause menu`, gone && !(await d.state()).paused);
  }
}

async function hum(t, d) {
  await t.load('?level=world:ice&portalSpot=0');
  await d.teleport(800);
  await t.wait(1500);
  check('no hum far from the portal', (await t.portal()).hum === 0);
}

async function poor(t, d) {
  await t.load('?level=world:ice&portalSpot=0&score=30');
  check('with 30 points: the panel opens', await openPanel(t, d));
  let p = await t.portal();
  check('with 30 points: it says how many more are needed', p.panel.words.includes('You need 29 more points.'), p.panel.words.join(' / '));
  const offered = p.panel.buttons.map((b) => b.id).filter((id) => id !== 'back' && id !== 'shop');
  check(
    'the Mansion, Ice and the world due next are not offered',
    offered.join() === 'normal,falling,cube,ladder,scary' && p.choices.join() === offered.join(),
    offered.join(),
  );
  await t.choose('falling');
  await t.view('preview');
  p = await t.portal();
  const confirm = p.panel.buttons.find((b) => b.id === 'confirm');
  check('with 30 points: the choice can still be looked at, confirm is disabled', confirm?.disabled);
  await t.shot('short');
  // Try every way of pressing it.
  for (let i = 0; i < 4; i++) {
    await t.press('ArrowRight');
    await t.press('Enter');
    if ((await t.portal()).panel?.view !== 'preview') break;
  }
  await t.load('?level=world:ice&portalSpot=0&score=30');
  await openPanel(t, d);
  await t.choose('falling');
  await t.view('preview');
  const at = (await t.portal()).panel.buttons.find((b) => b.id === 'confirm');
  await d.page.mouse.click(at.x, at.y);
  await t.wait(300);
  const s = await t.session();
  check('with 30 points: nothing is charged', s.score === 30 && !s.progress.portal.used && s.worldOrder.join() === DEFAULT_ORDER, `score ${s.score}`);
}

async function swap(t, d) {
  await t.load('?level=world:ice&portalSpot=0&score=80');
  await d.page.evaluate(() => window.__coinChase.useSlot(0));
  await openPanel(t, d);
  await t.shot('panel-choices');

  const snap = () =>
    d.page.evaluate(() => {
      const e = window.__coinChase.elements();
      const s = window.__coinChase.getState();
      return JSON.stringify({ h: e.helpers, m: e.movers, tr: e.traps, c: e.crumbling, x: s.x, y: s.y, time: window.__coinChase.session().state.playTimeMs });
    });
  const a = await snap();
  await d.page.keyboard.down('ArrowRight');
  await t.wait(2500);
  await d.page.keyboard.up('ArrowRight');
  const b = await snap();
  check('the level is frozen while the panel is open', a === b && (await t.portal()).panelOpen, a === b ? 'helpers, movers, traps, player and play time unchanged over 2.5 s' : `${a} / ${b}`);

  // Arrow keys move between the worlds.
  await t.press('ArrowLeft'); // the arrow held during the freeze check moved it along
  const first = (await t.portal()).panel.focus;
  await t.press('ArrowRight');
  const second = (await t.portal()).panel.focus;
  check('arrow keys move the focus', first === 'normal' && second === 'falling', `${first} then ${second}`);
  await t.press('Space');
  await t.view('preview');
  let p = await t.portal();
  const order = p.panel.chips.map((c) => c.world).join();
  check('the preview shows the order of the spec example', order === SWAPPED, order);
  const tags = p.panel.chips.filter((c) => c.swapped).map((c) => c.world).join();
  check('the two that trade places are highlighted and the current world marked', tags === 'falling,desert' && p.panel.chips[0].tag.includes('You are here'), `${tags}; ${p.panel.chips[0].tag}`);
  await t.shot('panel-preview');
  await t.press('Escape');
  await t.view('choices');
  await t.choose('falling');
  await t.view('preview');
  await t.choose('back');
  check('Back returns to the choices', await t.view('choices'));
  let s = await t.session();
  check('Back charges nothing', s.score === 80 && !s.progress.portal.used && s.worldOrder.join() === DEFAULT_ORDER, `score ${s.score}`);
  await t.choose('falling');
  await t.view('preview');
  await t.choose('confirm');
  const done = await t.view('done');
  check('confirming shows a happy message naming the next world', done && done.panel.words.includes(`${NAMES.falling} comes next!`));
  await t.shot('panel-done');
  s = await t.session();
  check('confirming charges exactly 59', s.score === 21, `80 to ${s.score}`);
  check('the saved order changes', s.worldOrder.join() === SWAPPED && s.worldIndex === 0);
  check('the use sound played', ((await t.effects()).portalUse || 0) > 0);
  check('the panel then closes by itself', await t.closed());
  check('the player stays in the current world', (await d.state()).levelId === 'world:ice');
  await t.wait(700);
  p = await t.portal();
  check('the portal then reads as used', p.used && p.mood === 'used' && p.motes === 0);
  await t.shot('used');
  await t.press('KeyE');
  // A used portal still sells treats: it opens at the shop, says why, and offers no world.
  const reopened = await t.view('shop');
  const words = reopened?.panel.words.join(' / ') ?? '';
  const offers = reopened?.panel.buttons.map((b) => b.id).join() ?? '';
  s = await t.session();
  check('a second use is refused: only the shop opens, and says why', words.includes('once') && s.score === 21 && offers === 'buy-treat,buy-cheese,back', `${offers}; ${words}`);
  await t.press('Escape');
  await t.closed();

  // Save and reload.
  await d.page.goto(`${BASE}/`);
  await d.page.waitForFunction(() => window.__coinChase);
  await t.wait(900);
  const loaded = await d.page.evaluate(() => window.__coinChase.resumeSlot(0));
  await d.page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'world:ice');
  await t.wait(800);
  p = await t.portal();
  s = await t.session();
  check('a save and reload keeps the spot, the used flag and the order', loaded && p.spot === 0 && p.used && s.worldOrder.join() === SWAPPED && s.score === 21, `spot ${p.spot}, used ${p.used}, score ${s.score}`);

  // Game over takes it all back.
  await d.page.evaluate(() => window.__coinChase.setLives(1));
  await d.teleport(2790, 700, 100);
  const again = await t.until(t.session, (q) => q.lives === 8, 9000);
  await t.wait(900);
  s = await t.session();
  p = await t.portal();
  check(
    'game over after a swap: default order, entry score, portal ready at the same spot',
    again && s.worldOrder.join() === DEFAULT_ORDER && s.score === s.scoreAtWorldEntry && s.score === 0 && !p.used && p.spot === 0 && p.mood === 'awake',
    `score ${s.score}, entry ${s.scoreAtWorldEntry}, used ${p.used}`,
  );
}

async function asleep(t, d) {
  await t.load('?level=world:ice&portalSpot=0&score=80');
  await d.page.evaluate(() => window.__coinChase.setWorldIndex(6));
  await d.teleport(75, 420, 2500);
  let p = await t.portal();
  check('with no world to choose the portal is asleep', p.asleep && p.mood === 'asleep' && p.zzz && p.motes === 0 && p.hum === 0, JSON.stringify({ mood: p.mood, choices: p.choices }));
  await t.shot('asleep');
  await t.press('KeyE');
  p = (await t.view('shop')) ?? (await t.portal());
  const s = await t.session();
  const words = p.panel?.words.join(' / ') ?? '';
  check('a sleeping portal opens at the shop, says why and charges nothing', words.includes('asleep') && s.score === 80 && !s.progress.portal.used, words);
  await t.press('Escape');
  check('Escape closes the shop of a portal that cannot swap', await t.closed());
}

async function thief(t, d) {
  await t.load('?level=world:ice&portalSpot=0&score=80');
  await openPanel(t, d);
  await d.page.evaluate(() => window.__coinChase.setScore(100));
  const gone = await t.closed();
  const alerted = await d.until((s) => s.alerting, 2500);
  const s = await t.session();
  check('reaching 100 points closes the panel without charging, and the thief comes', gone && alerted && s.score === 100 && !s.progress.portal.used && s.worldOrder.join() === DEFAULT_ORDER, `score ${s.score}`);
  await t.load('?level=race:ice');
  const p = await t.portal();
  check('there is no portal once the race has begun', !p.present && !p.panelOpen);
}

const held = (d) => d.page.evaluate(() => window.__coinChase.shop());
const companion = (d) => d.page.evaluate(() => window.__coinChase.companion());

/** Stands at the portal and presses the action key: `view` is what the panel should open at. */
async function atPortal(t, d, view) {
  const p = await t.portal();
  await d.teleport(p.x, p.y, 900);
  await t.press('KeyE');
  return t.view(view);
}

/** Presses a button of the panel with the mouse, so a disabled one can be tried too. */
async function click(t, d, id) {
  await t.wait(150);
  const b = (await t.portal()).panel.buttons.find((q) => q.id === id);
  await d.page.mouse.click(b.x, b.y);
  await t.wait(250);
  return b;
}

async function shop(t, d) {
  const words = async () => (await t.portal()).panel?.words.join(' / ') ?? '';
  const button = async (id) => (await t.portal()).panel.buttons.find((b) => b.id === id);
  await t.load('?level=world:ice&portalSpot=0&score=90');
  await d.page.evaluate(() => window.__coinChase.useSlot(1));
  await openPanel(t, d);
  await t.choose('shop');
  check('the panel has a "Treats for Maya" button that opens the shop', await t.view('shop'), await words());
  let text = await words();
  check(
    'the shop sells a dog treat for 20 and a wheel of cheese for 100, and says what is missing',
    text.includes('Dog treat') && text.includes('Wheel of cheese') && text.includes('You have 90 coins.') && text.includes('You need 10 more coins.') && (await button('buy-cheese')).disabled,
    text,
  );
  await t.choose('buy-treat');
  let s = await t.session();
  let h = await held(d);
  check('a treat costs exactly 20 and is held, with its icon on the HUD', s.score === 70 && h.treats === 1 && h.hud?.treats === 1, `score ${s.score}, held ${h.treats}`);
  for (let i = 0; i < 3; i++) await t.choose('buy-treat');
  s = await t.session();
  h = await held(d);
  text = await words();
  check('four treats are the most: the shop says so kindly', s.score === 10 && h.treats === 4 && (await button('buy-treat')).disabled && text.includes("Maya's treat bag is full"), `score ${s.score}, held ${h.treats}; ${text}`);
  await click(t, d, 'buy-treat');
  s = await t.session();
  check('a fifth cannot be bought', s.score === 10 && (await held(d)).treats === 4, `score ${s.score}`);
  await t.press('Escape');
  check('Back from the shop returns to the worlds', await t.view('choices'));
  await t.press('Escape');
  await t.closed();
  await t.wait(400);
  await t.press('Escape');
  await t.wait(400);
  await t.shot('shop-paused');
  const bag = await d.page.evaluate(() => window.__coinChase.pauseLine());
  check('the pause menu lists what is held', bag === 'Saved for Maya: 4 dog treats.', bag);
  await d.page.goto(`${BASE}/`);
  await d.page.waitForFunction(() => window.__coinChase);
  await t.wait(900);
  await d.page.evaluate(() => window.__coinChase.resumeSlot(1));
  await d.page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'world:ice');
  await t.wait(800);
  h = await held(d);
  s = await t.session();
  check('a save and reload keeps what is held', h.treats === 4 && h.hud?.treats === 4 && s.score === 10, `held ${h.treats}, score ${s.score}`);

  // Not enough coins.
  await t.load('?level=world:ice&portalSpot=0&score=12');
  await openPanel(t, d);
  await t.choose('shop');
  await t.view('shop');
  await click(t, d, 'buy-treat');
  s = await t.session();
  text = await words();
  check('without the coins nothing is bought, and the shop says how many more', s.score === 12 && (await held(d)).treats === 0 && text.includes('You need 8 more coins.'), text);

  // The thief's call is waiting for Maya: no swapping, but a cheese can still be bought with the 100.
  await t.load('?level=world:ice&portalSpot=0');
  await d.page.evaluate(() => window.__coinChase.setScore(100, { keepWait: true }));
  const direct = await atPortal(t, d, 'shop');
  text = await words();
  check('with the call waiting the portal opens at the shop and says why there is no swap', direct && text.includes('the thief is waiting'), text);
  await click(t, d, 'buy-cheese');
  s = await t.session();
  h = await held(d);
  check('a cheese costs exactly 100 and is held, with its icon on the HUD', s.score === 0 && h.cheese && h.hud?.cheese, `score ${s.score}, cheese ${h.cheese}`);
  text = await words();
  check('only one cheese is held', (await button('buy-cheese')).disabled && text.includes('A cheese is ready'), text);
  await t.press('Escape');
  await t.closed();
  await t.wait(1500);
  check('with the score back under 100 no thief is called', !(await d.state()).alerting && (await d.state()).levelId === 'world:ice');

  // During a ride a treat adds its 5 seconds at once, and a cheese gives wings at once.
  await t.load('?level=world:ice&portalSpot=0&score=30');
  await d.page.evaluate(() => {
    window.__coinChase.startRide();
    window.__coinChase.setScore(130); // the ride holds the thief's call
  });
  await atPortal(t, d, 'shop');
  const before = (await companion(d)).msLeft;
  await click(t, d, 'buy-treat');
  const after = (await companion(d)).msLeft;
  check('a treat bought during a ride adds 5 s at once', Math.abs(after - before - 5000) < 100 && (await held(d)).treats === 0, `${before.toFixed(0)} to ${after.toFixed(0)} ms`);
  await click(t, d, 'buy-cheese');
  await t.press('Escape');
  await t.press('Escape');
  await t.closed();
  await t.wait(500);
  let c = await companion(d);
  s = await t.session();
  check('a cheese bought during a ride gives her wings at once', c.riding && c.wings && s.progress.companionWinged && s.score === 10, `wings ${c.wings}, score ${s.score}`);

  // After her run here a cheese would be wasted, so it is not sold. (With 100 or more the thief would be on the
  // way by then, so this is with less.)
  await t.load('?level=world:ice&portalSpot=0&score=90');
  await d.page.evaluate(() => window.__coinChase.startRide(1));
  await t.wait(1200);
  await atPortal(t, d, 'choices'); // the swap is still to be had, so the shop is a button away
  await t.choose('shop');
  await t.view('shop');
  await click(t, d, 'buy-cheese');
  s = await t.session();
  text = await words();
  check('after Maya was used the cheese is refused, kindly, and nothing is charged', s.score === 90 && !s.shop.cheese && text.includes('had her run'), text);

  // The Mansion: treats only.
  await t.load('?level=floor:attic&score=150');
  await atPortal(t, d, 'shop');
  const ids = (await t.portal()).panel?.buttons.map((b) => b.id).join();
  text = await words();
  check('in the Mansion the shop sells treats only', ids === 'buy-treat,back' && !text.includes('cheese'), `${ids}; ${text}`);
  await click(t, d, 'buy-treat');
  s = await t.session();
  check('and a treat can be bought there', s.score === 130 && s.shop.treats === 1, `score ${s.score}`);
}

/** The shop and the HUD's icons on two phone screens, by touch. */
async function phoneShop(t, d, size) {
  const words = async () => (await t.portal()).panel?.words.join(' / ') ?? '';
  const picture = (name) => d.page.screenshot({ path: path.join(SHOTS, name) });
  const small = size !== '844x390';
  const name = (base) => (small ? base.replace('.png', `-${size}.png`) : base);
  await t.load('?level=world:ice&portalSpot=0&score=80');
  await d.walk(75);
  await d.tap('action');
  await t.view('choices');
  await t.tapButton('shop');
  let p = await t.view('shop');
  const fits = (q) => {
    const { w, h } = q.panel.screen;
    return q.panel.buttons.every((b) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= h);
  };
  const smallest = (q) => Math.min(...q.panel.buttons.map((b) => Math.min(b.w, b.h)));
  check(`${size}: the shop opens by taps, fits, and every button is at least 48 px`, p && fits(p) && smallest(p) >= 48, p && `smallest ${smallest(p).toFixed(1)} px`);
  const had = (await t.session()).score; // walking here may pick up a coin
  await t.tapButton('buy-treat');
  await t.wait(300);
  let s = await t.session();
  check(`${size}: a treat is bought by tapping`, s.score === had - 20 && s.shop.treats === 1, `score ${had} to ${s.score}`);
  await picture(name('treats-shop-phone.png'));
  await t.tapButton('back');
  await t.view('choices');
  await t.tapButton('back');
  await t.closed();

  // Held treats and a cheese, with a world's two power-up badges beside them.
  await d.page.evaluate(() => {
    window.__coinChase.setShop({ treats: 4, cheese: true });
    window.__coinChase.grantPowerUp('magnet');
    window.__coinChase.grantPowerUp('shield');
  });
  await t.wait(3600); // the power-up's banner goes
  const boxes = () =>
    d.page.evaluate(() => {
      const c = window.__coinChase;
      const layout = c.layout();
      return {
        held: c.shop().hud, ride: c.companion().hud, badges: c.powerUps().badges, picture: layout.picture,
      };
    });
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  let b = await boxes();
  const inside = (q) => q.x >= 0 && q.y >= 0 && q.x + q.w <= b.picture.width && q.y + q.h <= b.picture.height;
  const score = { x: 14, y: 12, w: 286, h: 46 };
  check(
    `${size}: the held icons are inside the picture, clear of the score and the badges`,
    b.held && inside(b.held) && apart(b.held, score) && b.badges.length === 2 && b.badges.every((q) => apart(b.held, q)),
    JSON.stringify(b.held),
  );
  await picture(name('treats-hud-phone.png'));
  // A ride eats what is held; should anything be held during one all the same, the two must not meet.
  await d.page.evaluate(() => window.__coinChase.startRide());
  await t.wait(400);
  b = await boxes();
  check(`${size}: the held icons and the Maya mode badge do not meet`, b.held && b.ride && apart(b.held, b.ride), `${JSON.stringify(b.held)} ${JSON.stringify(b.ride)}`);
  await picture(name('treats-hud-ride-phone.png'));

  await t.load('?level=floor:attic&score=45');
  await atPortal(t, d, 'shop');
  p = await t.portal();
  check(`${size}: the Mansion's shop fits`, p.panel && fits(p) && smallest(p) >= 48, await words());
  await t.wait(200);
  await picture(name('treats-shop-mansion.png'));
}

async function phone(t, d) {
  await t.load('?level=world:ice&portalSpot=0&score=80');
  const arrived = await d.walk(75);
  await t.wait(500);
  await t.shot('phone-at-portal');
  await d.tap('action');
  const opened = await t.view('choices');
  check('phone: walk to the portal and tap the action button', arrived && opened);
  const fits = (p) => {
    const { w, h } = p.panel.screen;
    return p.panel.buttons.every((b) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= h);
  };
  const smallest = (p) => Math.min(...p.panel.buttons.map((b) => Math.min(b.w, b.h)));
  let p = await t.portal();
  check('phone: the choices fit and every button is at least 48 px', fits(p) && smallest(p) >= 48, `smallest ${smallest(p).toFixed(1)} px`);
  await t.shot('phone-choices');
  await t.tapButton('falling');
  await t.view('preview');
  p = await t.portal();
  check('phone: the preview fits and every button is at least 48 px', fits(p) && smallest(p) >= 48, `smallest ${smallest(p).toFixed(1)} px`);
  await t.shot('phone-panel');
  await t.tapButton('back');
  await t.view('choices');
  await t.tapButton('falling');
  await t.view('preview');
  // Walking here may pick up a coin, so compare with the score just before.
  const before59 = (await t.session()).score;
  await t.tapButton('confirm');
  await t.view('done');
  const s = await t.session();
  check('phone: a swap works by taps', s.score === before59 - 59 && s.worldOrder.join() === SWAPPED, `score ${before59} to ${s.score}`);
  await t.shot('phone-done');
  await t.tapButton('done');
  check('phone: the panel closes by tap', await t.closed());
  const before = (await d.state()).x;
  await d.press('right');
  const moved = await d.until((q) => q.x > before + 40, 2500);
  await d.releaseAll();
  check('phone: the player can move again afterwards', moved);
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const run = async (name, fn) => {
    console.log(`--- ${name}`);
    try {
      await fn();
    } catch (e) {
      check(`${name} ran to the end`, false, e.message);
    }
  };
  const setUp = async (label, options, touch) => {
    const { context, page } = await open(browser, label, options);
    const t = tools(page);
    t.effects = () => page.evaluate(() => window.__coinChase.audio.state().effects);
    await t.load('?level=world:ice');
    const d = await driver(page, context, touch);
    d.page = page;
    return { context, t, d };
  };

  const desk = await setUp('desktop', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }, false);
  await run('spots', () => spots(desk.t, desk.d));
  await run('hum', () => hum(desk.t, desk.d));
  await run('poor', () => poor(desk.t, desk.d));
  await run('swap', () => swap(desk.t, desk.d));
  await run('asleep', () => asleep(desk.t, desk.d));
  await run('thief', () => thief(desk.t, desk.d));
  await run('shop', () => shop(desk.t, desk.d));
  await desk.context.close();

  const small = await setUp('phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
  await run('phone', () => phone(small.t, small.d));
  await run('phone shop', () => phoneShop(small.t, small.d, '844x390'));
  await small.context.close();

  const least = await setUp('phone', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
  await run('small phone shop', () => phoneShop(least.t, least.d, '667x375'));
  await least.context.close();

  await browser.close();
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
