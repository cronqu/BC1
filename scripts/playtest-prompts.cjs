/* Browser playtest of the action bubbles ("Press E to pull the lever"). Usage: node scripts/playtest-prompts.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const DESKTOP = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const hits = (a, b) => a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;

async function open(browser, label, options, touch) {
  const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/?level=practice`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const bubble = () => hook(() => window.__coinChase.actionPrompt());
  const picture = (name) => page.screenshot({ path: path.join(SHOTS, `prompt-${name}.png`) });
  const waitFor = (test, arg, ms = 4000) =>
    page.waitForFunction(test, arg, { timeout: ms, polling: 'raf' }).then(() => true, () => false);
  const showing = (kind, ms) => waitFor((k) => window.__coinChase.actionPrompt()?.kind === k, kind, ms);
  const quiet = (ms) => waitFor(() => window.__coinChase.actionPrompt() === null, null, ms);
  const start = async (level) => {
    await d.releaseAll();
    await hook((id) => window.__coinChase.newGame(id), level);
    await page.waitForFunction((id) => window.__coinChase.getState()?.levelId === id, level);
    await d.wait(700);
    await calm();
  };
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(0);
      window.__coinChase.setLives(8);
    });
  const at = async (x, y, settle = 450) => {
    await d.teleport(x, y, settle);
    await calm();
  };

  /** Everything the bubble must be clear of, and a list of what it runs into. */
  const clashes = async () => {
    const { prompt, layout, arrow, player, view, ride } = await hook(() => ({
      ride: window.__coinChase.companion?.().hud ?? null,
      prompt: window.__coinChase.actionPrompt(),
      layout: window.__coinChase.layout(),
      arrow: window.__coinChase.mansion?.().arrow?.box ?? null,
      player: window.__coinChase.layout().player,
      view: window.__coinChase.levelInfo().view,
    }));
    if (!prompt) return ['no bubble'];
    const box = prompt.box;
    // The bubble is measured from the picture's corner; the controls are placed on the canvas.
    const round = (b) => ({ x: b.x - b.r - view.picture.x, y: b.y - b.r, w: b.r * 2, h: b.r * 2 });
    const others = [
      ['score', { x: 14, y: 12, w: 286, h: 46 }],
      ...layout.boxes.map((b) => [b.name, b]),
      ...layout.buttons.filter((b) => b.visible).map((b) => [`button ${b.name}`, round(b)]),
      ...(layout.pad?.visible ? [['pad', round(layout.pad)]] : []),
      ...(arrow ? [['arrow', arrow]] : []),
      ...(ride ? [['Maya countdown', ride]] : []),
      ['item', prompt.itemBox],
      ['hero', { x: player.x - 14, y: player.top, w: 28, h: player.bottom - player.top }],
    ];
    const bad = others.filter(([, b]) => hits(box, b)).map(([name]) => name);
    if (box.x < 0 || box.y < 0 || box.x + box.w > view.picture.width || box.y + box.h > view.height) bad.push('off screen');
    return bad;
  };

  /** Steps towards an item with short presses until its bubble is up and the hero has stopped, ice or not. */
  const walkUp = async (x, kind) => {
    const end = Date.now() + 20000;
    while (Date.now() < end) {
      if ((await bubble())?.kind === kind) {
        await d.wait(380);
        if ((await bubble())?.kind === kind) return true;
      }
      await d.press((await d.state()).x < x ? 'right' : 'left'); // back again after a slide past
      await d.wait(90);
      await d.releaseAll();
      await d.until((s) => Math.abs(s.vx) < 8, 2000);
    }
    return false;
  };

  return { ...d, page, label, hook, bubble, picture, showing, quiet, start, at, clashes, waitFor, walkUp };
}

/**
 * Walks up to an item three times from `side` (-1 left, 1 right) with real input: the bubble comes each
 * time with these words, goes on walking away, and is clear of everything.
 */
async function approaches(t, name, { x, y, kind, words, side = -1, from = 150, times = 3 }) {
  await t.at(x + side * from, y);
  const before = await t.bubble();
  check(`${t.label} ${name}: nothing shows from a distance`, before?.kind !== kind, before?.text ?? '');
  const seen = [];
  const gone = [];
  const trouble = new Set();
  for (let i = 0; i < times; i++) {
    const came = await t.walkUp(x, kind);
    const now = await t.bubble();
    seen.push(came && now?.kind === kind ? now.text : `nothing (${now?.text ?? 'none'})`);
    for (const c of await t.clashes()) trouble.add(c);
    if (i === 0) await t.picture(`${t.label}-${name}`);
    await t.press(side < 0 ? 'left' : 'right');
    gone.push(await t.waitFor((k) => window.__coinChase.actionPrompt()?.kind !== k, kind, 3000));
    await t.wait(250);
    await t.releaseAll();
    await t.wait(350);
  }
  check(`${t.label} ${name}: "${words}" on each of ${times} visits`, seen.every((s) => s === words), [...new Set(seen)].join(' | '));
  check(`${t.label} ${name}: gone each time the hero walks away`, gone.every(Boolean), gone.join());
  check(`${t.label} ${name}: on screen and clear of the HUD, buttons, item and hero`, trouble.size === 0, [...trouble].join(', '));
  // Stand by it again for what comes next.
  await t.walkUp(x, kind);
}

async function items(t, touch) {
  const words = (does) => (touch ? `Tap the hand button to ${does}` : `Press E to ${does}`);
  const up = touch ? 'Push up on the pad to climb' : 'Press Up to climb';
  const down = touch ? 'Push down on the pad to climb down' : 'Press Down to climb down';
  const press = async (ms = 250) => {
    await t.tap('action');
    await t.wait(ms);
  };
  const hint = () => t.hook(() => window.__coinChase.messages().hint);

  // ----- Lever -----
  await t.start('world:normal');
  await approaches(t, 'lever', { x: 4610, y: 420, kind: 'lever', words: words('pull the lever') });
  check(`${t.label} lever: the hint that said the same stays away`, !/lever/i.test(await hint()), await hint());
  await press();
  const open = await t.hook(() => window.__coinChase.levelInfo().bridgesOpen);
  check(`${t.label} lever: pulled, and the bubble goes`, open.includes('plankBridge') && (await t.quiet(1500)), open.join());
  await t.at(4440, 420);
  await t.at(4600, 420);
  check(`${t.label} lever: nothing to say once pulled`, (await t.bubble()) === null);

  // ----- Stash -----
  await t.start('world:ice');
  await approaches(t, 'stash', { x: 7490, y: 420, kind: 'stash', words: words('open the stash') });
  check(`${t.label} stash: no hint beside the bubble`, !/stash/i.test(await hint()), await hint());
  await press(400);
  const taken = await t.hook(() => window.__coinChase.getState().stashTaken);
  check(`${t.label} stash: opened, and the bubble goes`, taken && (await t.bubble()) === null, `taken ${taken}`);
  await approaches(t, 'stash-taken', { x: 7490, y: 420, kind: 'stashTaken', words: 'The stash is empty now' });

  // ----- What walking in does: the thief's house and the secrets. The same words for keys and touch. -----
  await t.start('world:desert');
  const visit = "Walk in to visit the thief's house";
  await approaches(t, 'house', { x: 7080, y: 420, kind: 'house', words: visit });
  await t.at(7200, 420);
  check(`${t.label} house: no door bubble indoors`, (await t.bubble())?.kind !== 'house', (await t.bubble())?.text ?? '');
  const start = 'Step here to start the secret';
  await approaches(t, 'secret-pad', { x: 1360, y: 420, kind: 'secretStart', words: start });
  await t.at(1360, 420, 600);
  const playing = await t.hook(() => window.__coinChase.secrets().find((s) => s.id === 'desert-trail').playing);
  check(`${t.label} secret pad: stepping on starts it, and the bubble goes`, playing && (await t.bubble()) === null, `playing ${playing}`);
  await t.start('world:desert');
  await t.hook(() => window.__coinChase.finishSecret('desert-trail'));
  await approaches(t, 'secret-done', { x: 1360, y: 420, kind: 'secretDone', words: 'This secret is done' });
  await t.start('world:cube');
  await t.at(3515, 420);
  check(`${t.label} coin shower: says where to start it`, (await t.showing('secretStart', 2000)) && (await t.bubble()).text === start, (await t.bubble())?.text ?? 'none');
  const near = await t.clashes();
  check(`${t.label} coin shower: clear of everything`, near.length === 0, near.join(', '));
  await t.picture(`${t.label}-secret-shower`);

  // ----- Time portal -----
  // The hiding spot is picked by chance. Take the one on plain ground in the quiet street: no ice, no drop.
  let gate;
  for (let i = 0; i < 40 && gate?.x !== 9064; i++) {
    await t.start('world:normal');
    gate = await t.hook(() => window.__coinChase.portal());
  }
  await approaches(t, 'portal', { x: gate.x, y: gate.y, kind: 'portal', words: words('use the portal or shop') });
  await press(500);
  const opened = await t.hook(() => window.__coinChase.portal().panelOpen);
  check(`${t.label} portal: the panel opens and the bubble goes`, opened && (await t.bubble()) === null, `panel ${opened}`);
  await t.page.keyboard.press('Escape');
  check(`${t.label} portal: back after the panel closes`, await t.showing('portal', 2000));
  // Escape counted as using the keys; a tap or a key puts the words right again.
  await t.hook(() => window.__coinChase.setWorldIndex(7));
  // Asleep for the swap, the portal still sells treats.
  const treats = 'buy treats for Maya';
  check(`${t.label} portal asleep: offers the treats`, (await t.showing('portalAsleep', 2000)) && [words(treats), `Press E to ${treats}`].includes((await t.bubble()).text), (await t.bubble())?.text);
  await approaches(t, 'portal-asleep', { x: gate.x, y: gate.y, kind: 'portalAsleep', words: words(treats) });
  await press(500);
  check(`${t.label} portal asleep: the shop opens`, await t.hook(() => window.__coinChase.portal().panelOpen));
  await t.page.keyboard.press('Escape');
  await t.wait(400);
  // Escape counted as using the keys: a step puts the words back for a touch run.
  await t.press('left');
  await t.wait(90);
  await t.releaseAll();

  // ----- Turning room -----
  await t.start('world:cube');
  const [room] = await t.hook(() => window.__coinChase.cube());
  const dials = room.dials ?? room.switches;
  const dial = [...dials].sort((a, b) => b.y - a.y)[0];
  const floor = dial.y + (room.cell ?? 48) / 2;
  await t.at(dial.x, floor, 700);
  const turned = await t.showing('turn', 2500);
  const said = (await t.bubble())?.text;
  check(`${t.label} turning room: "${words('turn the room')}"`, turned && said === words('turn the room'), `${said} at ${dial.x},${floor}`);
  const bad = await t.clashes();
  check(`${t.label} turning room: clear of everything`, bad.length === 0, bad.join(', '));
  await t.picture(`${t.label}-turn`);
  check(`${t.label} turning room: no hint beside the bubble`, !/turn the room/i.test(await hint()), await hint());
  for (let i = 0; i < 2; i++) {
    await t.at(dial.x - 400, 420);
    await t.quiet(1500);
    await t.at(dial.x, floor, 700);
    check(`${t.label} turning room: back on visit ${i + 2}`, await t.showing('turn', 2500));
  }
  await t.tap('action');
  check(`${t.label} turning room: gone while the room turns`, await t.quiet(600));

  // ----- Elevator -----
  await t.start('world:mansion');
  await approaches(t, 'elevator', { x: 300, y: 420, kind: 'elevator', words: words('use the elevator'), side: 1 });
  check(`${t.label} elevator: no hint beside the bubble`, !/elevator/i.test(await hint()), await hint());
  await press(500);
  const pad = await t.hook(() => window.__coinChase.mansion().panel);
  check(`${t.label} elevator: the number pad opens and the bubble goes`, !!pad && (await t.bubble()) === null);
  await t.page.keyboard.press('Escape');
  check(`${t.label} elevator: back after the pad closes`, await t.showing('elevator', 2000));

  // ----- Ladder and rope -----
  await t.start('world:normal');
  await approaches(t, 'ladder', { x: 2882, y: 420, kind: 'climbUp', words: up, from: 100 });
  check(`${t.label} ladder: no climbing hint beside the bubble`, !/climb/i.test(await hint()), await hint());
  await t.press('up');
  check(`${t.label} ladder: gone once climbing`, await t.quiet(1500));
  await t.waitFor(() => !window.__coinChase.getState().onLadder, null, 4000);
  await t.releaseAll();
  const top = await t.showing('climbDown', 2000);
  check(`${t.label} ladder: at the top it offers Down`, top && (await t.bubble()).text === down, (await t.bubble())?.text);
  await t.picture(`${t.label}-ladder-top`);
  await t.start('world:ice');
  await approaches(t, 'rope', { x: 9420, y: 420, kind: 'climbUp', words: up, from: 100 });
}

/** The things only checked on keys: the rest of the kinds, two at once, the dark, a race and input changes. */
async function extras(t) {
  // ----- A rolled-up ladder -----
  await t.start('world:ladder');
  const roll = async () => (await t.hook(() => window.__coinChase.ladders())).find((l) => l.id === 'roll');
  const one = await roll();
  await t.at(one.x, one.bottomY, 500);
  const awayCame = await t.waitFor(() => window.__coinChase.actionPrompt()?.kind === 'ladderAway', null, 14000);
  await t.wait(300);
  const why = await t.bubble();
  check('rolled-up ladder: says why', awayCame && why?.text === 'The ladder is rolled up. Wait!', why?.text);
  const words = await t.hook(() => window.__coinChase.messages().hint);
  check('rolled-up ladder: the hint saying the same is put away', !/rolls up/i.test(words), words);
  const bad = await t.clashes();
  check('rolled-up ladder: clear of everything', bad.length === 0, bad.join(', '));
  await t.picture('keys-ladder-away');
  check('rolled-up ladder: offers Up again when it is back', await t.showing('climbUp', 8000));

  // ----- Bells -----
  await t.start('world:ice');
  await t.at(4010, 328, 700);
  const near = await t.bubble();
  check('bells: the bubble names the jump', near?.kind === 'bells' && near.text === 'Press Space to ring a bell', near?.text ?? 'none');
  await t.picture('keys-bells');
  await t.at(3800, 420);
  check('bells: gone from a distance', (await t.bubble()) === null);
  await t.at(4165, 328, 100);
  const state = () => t.hook(() => window.__coinChase.secrets().find((s) => s.id === 'ice-chimes'));
  check('bells: quiet while they ring the tune', (await state()).playing && (await t.bubble()) === null);
  const turn = await t.showing('bellsTurn', 8000);
  await t.wait(250);
  check('bells: then says it is your turn', turn && (await t.bubble()).text === 'Your turn! Press Space to jump', (await t.bubble())?.text);
  const over = await t.clashes();
  check('bells: clear of everything', over.length === 0, over.join(', '));
  await t.picture('keys-bells-turn');
  await t.at(4127, 328, 400); // between two bells, so the jump rings neither
  await t.press('jump');
  let held = 0;
  let lost = 0;
  let highest = 9999;
  for (let i = 0; i < 12; i++) {
    await t.wait(50);
    highest = Math.min(highest, (await t.state()).y);
    if ((await t.bubble())?.kind === 'bellsTurn') held++;
    else lost++;
  }
  check('bells: stays through a whole jump', lost === 0 && highest < 260, `shown ${held}, missing ${lost}, feet rose to ${highest.toFixed(0)}`);
  await t.releaseAll();

  // ----- A coin shower that has ended underfoot -----
  await t.start('test:world');
  await t.at(5720, 420, 300);
  check('coin shower: no bubble, walking in starts it', (await t.bubble()) === null);
  const again = await t.showing('stepOff', 16000);
  await t.wait(200);
  check('coin shower over: says to step off and on again', again && (await t.bubble()).text === 'Step off, then step on again', (await t.bubble())?.text);
  await t.at(5560, 420, 500);
  check('coin shower: gone after stepping off', (await t.bubble()) === null);

  // ----- Two things close together, one of them added from outside (as the waiting dog will be) -----
  await t.start('world:normal');
  await t.hook(() => window.__coinChase.addPrompt(4680, 420, 'Touch the dog to ride!'));
  await t.at(4615, 420);
  check('two close: nearer the lever, the lever speaks', (await t.bubble())?.kind === 'lever', (await t.bubble())?.text ?? 'none');
  await t.at(4655, 420);
  const dog = await t.bubble();
  check('two close: nearer the other, it speaks (one bubble at a time)', dog?.id === 'dev-4680' && dog.text === 'Touch the dog to ride!', dog?.text ?? 'none');
  const clash = await t.clashes();
  check('a registered item: clear of everything', clash.length === 0, clash.join(', '));
  await t.picture('keys-registered');
  await t.at(4400, 420);
  check('a registered item: gone from a distance', (await t.bubble()) === null);
  await t.start('world:normal');
  await t.at(4680, 420);
  check('a registered item: forgotten when the level starts again', (await t.bubble()) === null, (await t.bubble())?.text ?? '');

  // ----- Held still -----
  await t.at(4600, 420);
  check('hurt: there is a bubble first', await t.showing('lever', 2000));
  await t.hook(() => window.__coinChase.hurt());
  check('hurt: no bubble while the hero cannot act', await t.quiet(300));
  await t.hook(() => window.__coinChase.startLevel('race:ice'));
  await t.page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'race:ice');
  await t.wait(600);
  const ladders = await t.hook(() => [...window.__coinChase.levelInfo().ladders, ...(window.__coinChase.levelInfo().ropes ?? [])]);
  if (ladders.length) {
    const foot = [...ladders].sort((a, b) => b.bottomY - a.bottomY)[0];
    await t.at(foot.x, foot.bottomY, 300);
    check('race countdown: no bubble', (await t.bubble()) === null, (await t.bubble())?.text ?? '');
    await t.hook(() => window.__coinChase.race.skipCountdown());
    await t.at(foot.x, foot.bottomY, 300);
    check('race: the ladder says how to climb', await t.showing('climbUp', 2500), (await t.bubble())?.text ?? 'none');
    await t.picture('keys-race');
  }

  // ----- Riding Maya: the hero sits higher and the HUD has a countdown -----
  await t.start('world:normal');
  await t.hook(() => window.__coinChase.startRide());
  await t.at(4600, 420, 700);
  const rider = await t.showing('lever', 2500);
  await t.wait(250);
  const riding = await t.hook(() => window.__coinChase.companion());
  const squeeze = await t.clashes();
  check('riding Maya: the bubble is clear of rider and countdown', rider && Boolean(riding.hud) && squeeze.length === 0, squeeze.join(', ') || riding.hud?.text);
  await t.picture('keys-riding');

  // ----- The dark -----
  await t.start('world:scary');
  for (const [name, x, y, kind] of [['stash', 7160, 420, 'stash'], ['bells', 6330, 340, 'bells']]) {
    await t.at(x, y, 900);
    const came = await t.showing(kind, 2500);
    await t.wait(250);
    const dark = await t.hook(() => window.__coinChase.dark());
    check(`dark level ${name}: the bubble shows`, came && dark.on !== false, (await t.bubble())?.text ?? 'none');
    const bad = await t.clashes();
    check(`dark level ${name}: clear of everything`, bad.length === 0, bad.join(', '));
    await t.picture(`keys-dark-${name}`);
  }

  // ----- The Mansion's floors: the edge arrow points at the thief -----
  await t.hook(() => window.__coinChase.gotoFloor('clockTower'));
  await t.page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'floor:clockTower');
  await t.wait(1500);
  const lift = (await t.hook(() => window.__coinChase.mansion().elevators))[0];
  await t.at(lift.x, lift.y, 900);
  const came = await t.showing('elevator', 2500);
  await t.wait(250);
  const arrow = await t.hook(() => window.__coinChase.mansion().arrow);
  check('mansion floor: the elevator speaks while the arrow is out', came && !!arrow, `arrow ${arrow?.target} on screen ${arrow?.onScreen}`);
  const crowd = await t.clashes();
  check('mansion floor: clear of the arrow, the floor number and the rest', crowd.length === 0, crowd.join(', '));
  await t.picture('keys-mansion-floor');

  // ----- The words follow whatever was last used -----
  const phone = await open(t.page.context().browser(), 'mixed', PHONE, true);
  await phone.start('world:normal');
  await phone.at(4600, 420);
  await phone.showing('lever', 2000);
  const first = (await phone.bubble())?.text;
  check('touch screen: starts with the touch words', first === 'Tap the hand button to pull the lever', first);
  await phone.page.keyboard.press('KeyA');
  await phone.wait(350);
  const keyed = (await phone.bubble())?.text;
  check('then a key: the words name the key', keyed === 'Press E to pull the lever', keyed);
  await phone.tap('jump');
  await phone.wait(900);
  const tapped = (await phone.bubble())?.text;
  check('then a tap: the words name the button', tapped === 'Tap the hand button to pull the lever', tapped);
  await phone.page.context().close();
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    const keys = await open(browser, 'keys', DESKTOP, false);
    await items(keys, false);
    await extras(keys);
    await keys.page.context().close();
    const touch = await open(browser, 'touch', PHONE, true);
    await items(touch, true);
    await touch.page.context().close();
  } catch (e) {
    check('the run finished', false, e.stack);
  }
  await browser.close();
  check('no console errors', errors.length === 0, errors.slice(0, 5).join(' / '));
  console.log(`\n${results.filter(Boolean).length} of ${results.length} checks passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
}

main();
