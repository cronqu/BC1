/* Browser playtest of the Scary world's mechanics: the dark, lanterns and ghosts.
   Usage: node scripts/playtest-scaryfx.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { driver } = require('./playtest-ice.cjs');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const G = 420;
const results = [];
const errors = [];
const measured = [];

const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function open(browser, label, options, query) {
  const context = await browser.newContext(options);
  await pinMaya(context);
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  // No live reload, so an edit elsewhere cannot restart the page in the middle of a run.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`${BASE}/${query}`);
  await page.waitForFunction(() => window.__coinChase && window.__coinChase.getState());
  // Every message hint shown from now on.
  await page.evaluate(() => {
    window.__hints = [];
    const look = () => {
      const text = window.__coinChase.layout() && window.__coinChase.messages().hint;
      if (text && window.__hints.at(-1) !== text) window.__hints.push(text);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.waitForTimeout(700);
  return { context, page };
}

async function tools(page, context, touch) {
  const d = await driver(page, context, touch);
  const hook = (fn, arg) => page.evaluate(fn, arg);
  const dark = () => hook(() => window.__coinChase.dark());
  const ghosts = () => hook(() => window.__coinChase.ghosts());
  const ghost = async (id) => (await ghosts()).find((g) => g.id === id);
  const messages = () => hook(() => window.__coinChase.messages());
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `scary-${name}.png`) });
  const calm = () =>
    hook(() => {
      window.__coinChase.setScore(10);
      window.__coinChase.setLives(8);
    });
  /** Waits, in the game's own frames, until a ghost starts this phase. */
  const phaseStarts = (id, phase, ms = 20000) =>
    hook(
      ([id, phase, ms]) =>
        new Promise((resolve) => {
          const end = performance.now() + ms;
          let was = null;
          const look = () => {
            const g = window.__coinChase.ghosts().find((q) => q.id === id);
            if (was !== null && was !== phase && g.phase === phase) return resolve(true);
            was = g.phase;
            if (performance.now() > end) return resolve(false);
            requestAnimationFrame(look);
          };
          look();
        }),
      [id, phase, ms],
    );
  /** Where a world point is on the page, in CSS pixels. */
  const toPage = async (x, y) => {
    const [s, layout, info, box] = [
      await d.state(),
      await hook(() => window.__coinChase.layout()),
      await d.info(),
      await page.locator('canvas').boundingBox(),
    ];
    const k = box.width / info.view.width;
    return { x: box.x + (layout.picture.x + x - (s.x - layout.player.x)) * k, y: box.y + (y - (s.y - layout.player.bottom)) * k, k };
  };
  /** The average colour of a small square of the picture on screen. */
  const colourAt = async (at, size = 12) => {
    const png = await page.screenshot({ clip: { x: at.x - size / 2, y: at.y - size / 2, width: size, height: size } });
    return hook(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const g = canvas.getContext('2d');
      g.drawImage(image, 0, 0);
      const px = g.getImageData(0, 0, image.width, image.height).data;
      const sum = [0, 0, 0];
      for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += px[i + c];
      const [r, gr, b] = sum.map((v) => v / (px.length / 4));
      return { r, g: gr, b, light: 0.299 * r + 0.587 * gr + 0.114 * b };
    }, png.toString('base64'));
  };
  const setDark = async (on) => {
    await hook((v) => window.__coinChase.setDark(v), on);
    await d.wait(150);
  };
  /** A world point with the dark on and with it off. */
  const bothWays = async (x, y) => {
    const at = await toPage(x, y);
    const on = await colourAt(at);
    await setDark(false);
    const off = await colourAt(at);
    await setDark(true);
    return { on, off };
  };
  /** Waits until this hint has been shown; gives it back, or else all that were. */
  const hint = async (text, ms = 9000) => {
    const end = Date.now() + ms;
    let seen = [];
    while (Date.now() < end && !seen.includes(text)) {
      seen = await hook(() => window.__hints);
      await d.wait(60);
    }
    return seen.includes(text) ? text : seen.join(' | ');
  };
  return { ...d, hint, hook, dark, ghosts, ghost, messages, shot, calm, phaseStarts, toPage, colourAt, setDark, bothWays };
}

const n = (v, places = 0) => v.toFixed(places);

async function theDark(browser) {
  const { context, page } = await open(browser, 'dark', DESKTOP, '?level=test:scary');
  const t = await tools(page, context, false);
  const { state, dark, wait, shot, teleport, press, release, until, bothWays, toPage, colourAt, setDark, hook, calm } = t;
  await calm();

  // The first hint comes as soon as the level's name has gone.
  const first = await t.hint('Your lantern lights the way.');
  check('hint about the lantern at the start', first === 'Your lantern lights the way.', first);

  let d = await dark();
  check('the dark is on, never black', d.on && d.layers === 1 && d.darkness > 0.6 && d.darkness <= 0.8, `darkness ${d.darkness}`);
  check('the hero has a circle of light of radius 190', Math.abs(d.hero.radius - 190) < 1, `radius ${n(d.hero.radius)}`);
  await shot('start');

  // Far from every light: dim, blue-violet, and still something to see. The HUD keeps its colour.
  await teleport(600, G, 900);
  const sky = await bothWays(880, 200);
  check('away from lights the world is dimmed', sky.on.light < sky.off.light * 0.65, `${n(sky.on.light)} against ${n(sky.off.light)}`);
  check('but never black', sky.on.light > 25, n(sky.on.light));
  check('and blue-violet, not grey', sky.on.b > sky.on.r && sky.on.b > sky.on.g + 15, `${n(sky.on.r)} ${n(sky.on.g)} ${n(sky.on.b)}`);
  const near = await bothWays(600, 390 - 70);
  check('near the hero it is clear', near.on.light > near.off.light * 0.9, `${n(near.on.light)} against ${n(near.off.light)}`);
  const box = await page.locator('canvas').boundingBox();
  const k = box.height / 540;
  const pill = { x: box.x + 60 * k, y: box.y + 20 * k };
  const pillOn = await colourAt(pill, 6);
  await setDark(false);
  const pillOff = await colourAt(pill, 6);
  await setDark(true);
  check('the HUD is not dimmed', Math.abs(pillOn.light - pillOff.light) < 3 && pillOn.light > 180, `${n(pillOn.light)} / ${n(pillOff.light)}`);

  // Coins glow, so a trail shows the way.
  d = await dark();
  const coinLights = d.lights.filter((l) => l.kind === 'coin');
  check('every coin in view glows', coinLights.length >= 8, `${coinLights.length} glows`);
  const far = await bothWays(906, 396);
  check('a coin far from the hero shows up bright', far.on.light > sky.on.light * 1.8, `${n(far.on.light)} against ${n(sky.on.light)}`);

  // The light follows the hero smoothly.
  await teleport(380, G, 600);
  const samples = await (async () => {
    await press('right');
    const list = await hook(
      () =>
        new Promise((resolve) => {
          const out = [];
          const end = performance.now() + 700;
          const look = () => {
            const s = window.__coinChase.getState();
            out.push({ x: s.x, vx: s.vx, light: window.__coinChase.dark().hero.x });
            if (performance.now() < end) requestAnimationFrame(look);
            else resolve(out);
          };
          requestAnimationFrame(look);
        }),
    );
    await release('right');
    return list;
  })();
  const running = samples.filter((s) => s.vx > 220);
  const offsets = running.map((s) => s.light - s.x);
  const steps = samples.slice(1).map((s, i) => s.light - samples[i].light);
  check('the light follows the hero', running.length > 3 && Math.min(...offsets) > -5 && Math.max(...offsets) < 40,
    `offset ${n(Math.min(...offsets))} to ${n(Math.max(...offsets))} px while running`);
  check('and moves without jumping', Math.max(...steps.map(Math.abs)) < 45, `biggest step ${n(Math.max(...steps.map(Math.abs)))} px`);

  // How long before contact a hazard is clear inside the hero's own light, at full speed. Measured from the
  // running offset above and the reach at which the dark is thin enough (config readableDarkness).
  const speed = Math.max(...running.map((s) => s.vx));
  const lead = Math.min(...offsets);
  const notice = (d.readable + lead - 14) / speed;
  measured.push(`notice in the hero light: reach ${n(d.readable)} + offset ${n(lead)} - half hero 14 px at ${n(speed)} px/s = ${n(notice, 2)} s`);
  check('a hazard is clear in the hero light at least 0.6 s before contact', notice >= 0.6, `${n(notice, 2)} s`);

  // A lantern lights as the hero walks past, and stays lit.
  await teleport(600, G, 700);
  let lantern = (await dark()).lanterns.find((l) => l.id === 'walk');
  check('the second lantern starts unlit', lantern && !lantern.lit);
  await shot('lantern-before');
  await press('right');
  await until((s) => s.x > 700);
  await release('right');
  await wait(180);
  await shot('lantern-lighting');
  await wait(900);
  d = await dark();
  lantern = d.lanterns.find((l) => l.id === 'walk');
  const glow = d.lights.find((l) => l.kind === 'lantern' && Math.abs(l.x - 720) < 1);
  check('walking past lights it', lantern.lit && glow && glow.radius > 150, glow ? `light radius ${n(glow.radius)}` : 'no light');
  const second = await t.hint('Lanterns keep ghosts away.');
  check('hint about lanterns', second === 'Lanterns keep ghosts away.', second);
  await shot('lantern-lit');
  await teleport(300, G, 300);
  check('and it stays lit', (await dark()).lanterns.find((l) => l.id === 'walk').lit);

  // A trap warns outside the hero's light.
  await teleport(1560, G, 500);
  const warned = await hook(
    () =>
      new Promise((resolve) => {
        const end = performance.now() + 9000;
        const look = () => {
          const trap = window.__coinChase.elements().traps[0];
          if (trap.phase === 'warn') requestAnimationFrame(() => resolve(window.__coinChase.dark().lights.find((l) => l.kind === 'trap')));
          else if (performance.now() > end) resolve(null);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  check('a warning trap lights itself up', warned && warned.radius >= 100, warned ? `radius ${warned.radius}` : 'never warned');
  await shot('trap-warning');
  const hero = (await dark()).hero;
  check('the trap is seen in the hero light before it is reached', 1730 - hero.x <= (await dark()).readable + 20,
    `trap ${n(1730 - hero.x)} px from the middle of the light`);

  // Spikes and the sides of a gap have lights of their own, seen from far off.
  await teleport(1790, G, 700);
  d = await dark();
  check('spikes and both sides of the gap carry a light',
    d.lights.some((l) => l.kind === 'hazard') && [2140, 2240].every((x) => d.lights.some((l) => l.kind === 'edge' && l.x === x)));
  await shot('spikes-and-gap');
  await teleport(1500, G, 700);
  const spikes = await bothWays(1944, 414);
  check('spikes read clearly from far off', spikes.on.light > spikes.off.light * 0.8, `${n(spikes.on.light)} against ${n(spikes.off.light)}`);
  await teleport(1800, G, 700);
  const lip = await bothWays(2130, 423);
  check('so does the lip of the gap', lip.on.light > lip.off.light * 0.7, `${n(lip.on.light)} against ${n(lip.off.light)}`);

  // Falling in the gap costs a life as ever, and the light comes back with the hero.
  await calm();
  await teleport(2060, G, 600);
  const lives = (await state()).lives;
  await press('right');
  await until((s) => s.lives < lives, 4000);
  await release('right');
  await wait(150);
  await shot('hurt');
  await wait(1200);
  const back = await state();
  d = await dark();
  check('after losing a life the light is on the hero again', back.lives === lives - 1 && Math.abs(d.hero.x - back.x) < 40,
    `lives ${lives} to ${back.lives}, light ${n(d.hero.x - back.x)} px from the hero`);
  await shot('respawn');

  // The secret gives the big lantern, which widens the circle.
  await calm();
  await teleport(3000, G, 500);
  const before = (await dark()).hero.radius;
  await shot('small-light');
  await press('right');
  await until((s) => s.x > 3300, 6000);
  await release('right');
  await wait(900);
  const after = (await dark()).hero.radius;
  const active = await hook(() => window.__coinChase.powerUps().active);
  check('the secret gives the big lantern', active.includes('bigLantern'), active.join());
  check('which makes the circle about half as wide again', after / before > 1.45 && after / before < 1.55, `${n(before)} to ${n(after)}`);
  check('and says so', /Big lantern/.test((await t.messages()).power + (await t.messages()).banner + (await t.messages()).toast));
  await shot('big-lantern');

  // The thief's house and the stash are lit; so is each portal spot.
  await teleport(3400, G, 700);
  d = await dark();
  check('the house door, the stash and the portal have a light',
    ['door', 'stash', 'fixed', 'portal'].every((kind) => d.lights.some((l) => l.kind === kind)));
  await shot('house');

  // The thief alert reads over the dark.
  await hook(() => window.__coinChase.setScore(100));
  await teleport(3380, G, 100);
  await press('left');
  await wait(100);
  await release('left');
  await until((s) => s.alerting, 3000);
  await wait(500);
  await shot('alert');
  await context.close();
}

async function ghostRounds(browser) {
  const { context, page } = await open(browser, 'ghosts', DESKTOP, '?level=test:scary');
  const t = await tools(page, context, false);
  const { state, ghost, wait, shot, teleport, press, release, until, hook, calm, phaseStarts } = t;
  await calm();

  // Watched from out of reach: the round, the tell and how long it is.
  await teleport(1040, G, 500);
  const ghostHint = 'Ghosts can only bump you when they glow. Wait, then go!';
  const told = await t.hint(ghostHint);
  check('hint about ghosts', told === ghostHint, told);
  const times = await hook(
    () =>
      new Promise((resolve) => {
        const starts = [];
        let was = null;
        const end = performance.now() + 25000;
        const look = () => {
          const g = window.__coinChase.ghosts().find((q) => q.id === 'sheet');
          if (g.phase !== was) starts.push({ phase: g.phase, at: performance.now(), msLeft: g.msLeft, x: g.x });
          was = g.phase;
          const solids = starts.filter((s) => s.phase === 'solid').length;
          if (solids < 3 && performance.now() < end) requestAnimationFrame(look);
          else resolve(starts);
        };
        look();
      }),
  );
  const tells = times.flatMap((s, i) => (s.phase === 'tell' && times[i + 1]?.phase === 'solid' && i > 0 ? [times[i + 1].at - s.at] : []));
  check('a tell always comes before solid', times.every((s, i) => s.phase !== 'solid' || i === 0 || times[i - 1].phase === 'tell'),
    times.map((s) => s.phase).join(' '));
  check('and lasts at least 1.2 s on the clock', tells.length >= 2 && Math.min(...tells) >= 1200, tells.map((v) => `${n(v)} ms`).join(', '));
  check('it holds still while it warns', times.every((s, i) => s.phase !== 'solid' || i === 0 || Math.abs(s.x - times[i - 1].x) < 2));
  measured.push(`tell on the wall clock: ${tells.map((v) => n(v)).join(', ')} ms`);

  for (const phase of ['hidden', 'tell', 'solid', 'fading']) {
    await phaseStarts('sheet', phase);
    await wait(phase === 'tell' ? 900 : phase === 'solid' ? 500 : 150);
    await shot(`ghost-${phase}`);
  }

  // Walking through a faded ghost costs nothing.
  await calm();
  await phaseStarts('sheet', 'fading');
  await teleport(1100, G, 100);
  const was = await state();
  await press('right');
  await until((s) => s.x > (1300), 3000);
  await release('right');
  const now = await state();
  check('walking through a faded ghost costs nothing', now.x > 1300 && now.bumps === was.bumps && now.score >= was.score && now.lives === was.lives,
    `bumps ${now.bumps}, score ${was.score} to ${now.score}`);

  // A solid ghost bumps: coins, never a life, with the usual mercy time.
  await teleport(1040, G, 300);
  await hook(() => window.__coinChase.setScore(50));
  await phaseStarts('sheet', 'solid');
  const g = await ghost('sheet');
  const full = await state();
  await hook(([x]) => window.__coinChase.teleport(x, 420), [g.x]);
  await until((s) => s.bumps > full.bumps, 1500);
  const hit = await state();
  check('a solid ghost bumps the hero', hit.bumps === full.bumps + 1, `bumps ${hit.bumps}`);
  check('which costs coins and never a life', hit.score < full.score + 1 && hit.score < 50 && hit.lives === full.lives,
    `score ${full.score} to ${hit.score}, lives ${hit.lives}`);
  check('with the usual mercy time', hit.invulnerable);
  await shot('ghost-bump');

  // A lantern holds a ghost faded.
  await calm();
  await teleport(2800, G, 300);
  const safe = await state();
  const watch = await hook(
    () =>
      new Promise((resolve) => {
        const out = { held: 0, solidInLight: 0, solid: 0, frames: 0 };
        const light = window.__coinChase.dark().lanterns.find((l) => l.id === 'haven');
        const end = performance.now() + 14000;
        const look = () => {
          for (const g of window.__coinChase.ghosts().filter((q) => q.id === 'hat' || q.id === 'bow')) {
            const inLight = Math.hypot(g.x - light.x, g.y - 26 - light.y) < light.radius + 17;
            if (g.phase === 'held') out.held += 1;
            if (g.phase === 'solid') out.solid += 1;
            if (g.phase === 'solid' && inLight) out.solidInLight += 1;
          }
          out.frames += 1;
          if (performance.now() < end) requestAnimationFrame(look);
          else resolve(out);
        };
        look();
      }),
  );
  check('a ghost is never solid in lantern light', watch.held > 0 && watch.solid > 0 && watch.solidInLight === 0,
    `held for ${watch.held} of the frames, solid outside ${watch.solid}, solid inside ${watch.solidInLight}`);
  check('standing by a lantern is safe', (await state()).bumps === safe.bumps);
  await teleport(2730, G, 300);
  await phaseStarts('hat', 'held');
  await wait(900);
  await shot('ghost-held');
  const shy = await ghost('hat');
  const face = await t.toPage(shy.x, shy.y - 36);
  await page.screenshot({ path: path.join(SHOTS, 'scary-ghost-held-close.png'), clip: { x: face.x - 90, y: face.y - 80, width: 180, height: 160 } });

  // The portal, its motes and its choice panel, seen in the dark.
  const gate = (await t.dark()).lights.find((l) => l.kind === 'portal');
  await teleport(gate.x - 110, G, 1600);
  await shot('portal');
  check('the portal and its motes have lights', (await t.dark()).lights.filter((l) => l.kind === 'portal').length === 2);
  await press('right');
  await until((s) => s.x > gate.x - 10, 3000);
  await release('right');
  await page.keyboard.press('KeyE');
  await wait(900);
  await shot('portal-panel');
  await context.close();
}

async function flyOver(browser) {
  const { context, page } = await open(browser, 'peek', DESKTOP, '?level=test:scary&peek=1');
  const t = await tools(page, context, false);
  await t.wait(900);
  const s = await t.state();
  const d = await t.dark();
  check('the fly-over lifts the dark', s.peeking && d.darkness < 0.5, `peeking ${s.peeking}, darkness ${n(d.darkness, 2)}`);
  check('and lights what the camera looks at', d.lights.some((l) => l.kind === 'view' && l.radius >= 300));
  check('no ghost counts down during it', (await t.ghosts()).every((g) => g.phase === 'hidden'));
  await t.shot('flyover');
  await t.until((q) => !q.peeking, 30000);
  await t.wait(900);
  check('then the dark comes back', (await t.dark()).darkness > 0.6, n((await t.dark()).darkness, 2));
  await context.close();
}

async function phone(browser) {
  const { context, page } = await open(browser, 'phone', PHONE, '?level=test:scary');
  const t = await tools(page, context, true);
  const { state, dark, wait, shot, teleport, press, release, until, calm } = t;
  await calm();
  await teleport(560, G, 600);
  await press('right');
  await until((s) => s.x > 700, 4000);
  await release('right');
  await wait(1000);
  check('touch: walking past lights the lantern', (await dark()).lanterns.find((l) => l.id === 'walk').lit);
  await shot('phone-lantern');
  const y = (await state()).y;
  await press('jump');
  const jumped = await until((s) => s.y < y - 40, 1500);
  await release('jump');
  check('touch: the jump button works in the dark', jumped);
  await teleport(1070, G, 600);
  await t.phaseStarts('sheet', 'solid');
  await shot('phone-ghost');
  await teleport(1850, G, 700);
  await shot('phone-hazards');
  await context.close();
}

async function otherWorlds(browser) {
  const { context, page } = await open(browser, 'worlds', DESKTOP, '?level=world:ice');
  const t = await tools(page, context, false);
  for (const id of ['world:ice', 'world:desert', 'world:normal', 'world:falling', 'world:cube', 'race:ice']) {
    await t.hook((v) => window.__coinChase.startLevel(v), id);
    await page.waitForFunction((v) => window.__coinChase.getState()?.levelId === v, id);
    await t.wait(500);
    const d = await t.dark();
    const count = (await t.ghosts()).length;
    check(`${id} has no dark and no ghosts`, !d.on && d.layers === 0 && count === 0, `dark ${d.on}, pictures ${d.layers}, ghosts ${count}`);
  }
  await context.close();
}

/** No Scary race is built yet, so the opening race, which has rivals, is made dark in this page only. */
async function darkRace(browser) {
  const { context, page } = await open(browser, 'race', DESKTOP, '?level=test:scary');
  const t = await tools(page, context, false);
  await t.hook(async () => {
    const { getLevel } = await import('/src/levels/index.ts');
    getLevel('openingRace').dark = {};
    window.__coinChase.startLevel('openingRace');
  });
  await page.waitForFunction(() => window.__coinChase.getState()?.levelId === 'openingRace');
  await t.wait(5500);
  const d = await t.dark();
  const racers = (await t.hook(() => window.__coinChase.race.state())).racers.length;
  const held = d.lights.filter((l) => l.kind === 'racer');
  check('in a dark race, the thief and each rival carry a lantern', d.on && racers > 1 && held.length === racers,
    `${held.length} lanterns, ${racers} racers`);
  await t.shot('race');
  await context.close();
}

/** Time per frame with the dark, without it, and in a level that has none. */
async function frameTimes(browser) {
  for (const [label, options] of [['1280x720', DESKTOP], ['844x390', PHONE]]) {
    const { context, page } = await open(browser, `frames ${label}`, { ...options, deviceScaleFactor: 1 }, '?level=test:scary');
    const t = await tools(page, context, false);
    await t.teleport(600, G, 1200);
    const cost = () => t.hook(() => window.__coinChase.frameCost(90));
    const on = [];
    const off = [];
    for (let i = 0; i < 3; i++) {
      await t.setDark(true);
      on.push(await cost());
      await t.setDark(false);
      off.push(await cost());
    }
    await t.setDark(true);
    await t.hook(() => window.__coinChase.startLevel('world:ice'));
    await t.wait(1500);
    const ice = await cost();
    const mid = (list, key) => list.map((r) => r[key]).sort((a, b) => a - b)[1];
    measured.push(
      `frame ${label}: dark on ${n(mid(on, 'work'), 1)} ms (p95 ${n(mid(on, 'p95'), 1)}, gap ${n(mid(on, 'gap'), 1)}), ` +
        `dark off ${n(mid(off, 'work'), 1)} ms (p95 ${n(mid(off, 'p95'), 1)}, gap ${n(mid(off, 'gap'), 1)}), ` +
        `world:ice ${n(ice.work, 1)} ms (p95 ${n(ice.p95, 1)}), webgl ${ice.webgl}`,
    );
    check(`the dark costs little per frame at ${label}`, mid(on, 'work') - mid(off, 'work') < 8,
      `${n(mid(on, 'work'), 1)} against ${n(mid(off, 'work'), 1)} ms`);
    await context.close();
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const only = process.env.ONLY;
  try {
    for (const part of [theDark, ghostRounds, flyOver, phone, darkRace, otherWorlds, frameTimes]) {
      if (only && part.name !== only) continue;
      try {
        await part(browser);
      } catch (error) {
        check(`${part.name} ran to the end`, false, error.message);
      }
    }
  } finally {
    await browser.close();
  }
  check('no console errors', errors.length === 0, errors.slice(0, 4).join(' | '));
  for (const line of measured) console.log(`MEASURED  ${line}`);
  const passed = results.filter(Boolean).length;
  console.log(`${passed} passed, ${results.length - passed} failed`);
  process.exit(passed === results.length ? 0 : 1);
})();
