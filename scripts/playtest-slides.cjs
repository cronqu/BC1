/* Browser playtest of the eight waterslide shapes. Usage: node scripts/playtest-slides.cjs [base URL] */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pinMaya } = require('./pin-maya.cjs');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = path.join(__dirname, '..', 'playtest-shots');
const VALUES = [5, 10, 15, 20, 25, 30, 35, 40];
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
  portrait: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  narrow: { viewport: { width: 390, height: 844 } }, // a tall desktop window: the game at its smallest width
};
const START_SCORE = 12;
/** Shapes photographed part way down, and how far along the ride (ms). */
const RIDE_SHOTS = { spiral: 1000, loop: 1150, zigzag: 1200, drop: 900, humps: 1100, tunnel: 1550 };
const results = [];
const errors = [];

const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function open(browser, size) {
  const context = await browser.newContext({ deviceScaleFactor: 2, ...SIZES[size] });
  await pinMaya(context);
  // Edits elsewhere in the project must not reload the page half way through a ride.
  await context.routeWebSocket(/.*/, () => {});
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${size}: ${e.message}`));
  const info = () => page.evaluate(() => window.__coinChaseMenus?.() ?? null);
  /** A new game standing at the slides, with some points already. */
  const fresh = async () => {
    await page.goto(`${BASE}/?scene=Slides`);
    await page.waitForFunction(() => window.__coinChaseMenus?.().scene === 'Slides', null, { timeout: 15000 });
    await page.evaluate((score) => window.__coinChase.setScore(score), START_SCORE);
    await page.waitForTimeout(150);
    return info();
  };
  const reveal = async () => {
    await page.waitForFunction(() => window.__coinChaseMenus?.().phase === 'reveal', null, { timeout: 15000 });
    await page.waitForTimeout(150);
    return info();
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `slides-${size}-${name}.png`) });
  return { context, page, info, fresh, reveal, shot };
}

/** Watches a ride from inside the page, every frame: where the rider is, and how far that is from the slide drawn. */
const watchRide = (page, index) =>
  page.evaluate(async (i) => {
    const { planSlide, alongSlide, SLIDES } = await import('/src/game/art/slideArt.ts');
    const { CONFIG } = await import('/src/config.ts');
    const R = CONFIG.slides.ride;
    const plan = planSlide(i, { w: R.width[SLIDES[i].shape], h: R.trackHeight, track: R.trackWidth, pool: R.poolHeight });
    const line = Array.from({ length: 401 }, (_, n) => alongSlide(plan, n / 400));
    const canvas = document.querySelector('canvas');
    window.__ride = { seen: [], done: false, away: 0, reach: 0, first: null, last: null, maxMs: 0 };
    const ride = window.__ride;
    const step = () => {
      const m = window.__coinChaseMenus?.();
      if (!m || m.phase === 'reveal') {
        ride.done = true;
        return;
      }
      if (m.phase === 'ride' && m.rider) {
        const left = (canvas.width - plan.w) / 2;
        const [x, y] = [m.rider.x - left, m.rider.y - R.top];
        const near = line.reduce((best, p, n) => {
          const d = Math.hypot(p.x - x, p.y - y);
          return d < best[0] ? [d, n / 400] : best;
        }, [Infinity, 0]);
        ride.away = Math.max(ride.away, near[0]);
        ride.seen.push([Math.round(x), Math.round(y), +m.rider.alpha.toFixed(2)]);
        ride.maxMs = Math.max(ride.maxMs, m.rideMs);
      }
      requestAnimationFrame(step);
    };
    step();
    return { shape: plan.shape };
  }, index);

/** Picks every slide once with one kind of input, and checks the ride and the points. */
async function rides(browser, size, how) {
  const t = await open(browser, size);
  const { page, info, fresh, reveal, shot } = t;
  const wrong = { picked: [], points: [], values: [], path: [], length: [] };
  const lengths = [];
  const aways = [];
  for (let i = 0; i < 8; i++) {
    const before = await fresh();
    if (i === 0 && how !== 'mouse') await shot('pick');
    const { shape } = await watchRide(page, i);
    const b = before.buttons.find((x) => x.id === `slide-${i}`);
    if (how === 'keyboard') {
      for (let n = 0; n < i; n++) await page.keyboard.press('ArrowRight');
      const focus = (await info()).focus;
      if (focus !== `slide-${i}`) wrong.picked.push(`arrows reached ${focus}, not slide-${i}`);
      await page.keyboard.press('Enter');
    } else if (how === 'mouse') await page.mouse.click(b.x, b.y);
    else await page.touchscreen.tap(b.x, b.y);
    if (how !== 'mouse' && RIDE_SHOTS[shape]) {
      await page.waitForFunction((ms) => {
        const m = window.__coinChaseMenus?.();
        return m && (m.phase === 'reveal' || m.rideMs >= ms);
      }, RIDE_SHOTS[shape]);
      await shot(`ride-${shape}`);
    }
    const now = await reveal();
    const ride = await page.evaluate(() => window.__ride);
    const value = now.shown[i];
    if (now.chosen !== i) wrong.picked.push(`slide ${i + 1} gave ${now.chosen + 1}`);
    if (now.score !== START_SCORE + value || !now.words.includes(`+${value} points!`)) wrong.points.push(`slide ${i + 1}: ${now.score}`);
    if ([...now.shown].sort((a, c) => a - c).join() !== VALUES.join() || !VALUES.every((v) => now.words.includes(`${v}`))) wrong.values.push(i + 1);
    const ys = ride.seen.map((s) => s[1]);
    const moved = new Set(ride.seen.map((s) => `${s[0]},${s[1]}`)).size;
    // The tunnel's rider is centred in the pipe, so the feet are up to half a hero below the line.
    if (ride.away > (shape === 'tunnel' ? 40 : 14) || moved < 15 || Math.min(...ys) > 80 || Math.max(...ys) < 290) {
      wrong.path.push(`${shape}: ${ride.away.toFixed(0)} px away, ${moved} places, ${Math.min(...ys)} to ${Math.max(...ys)}`);
    }
    if (ride.maxMs > 2700 || ride.maxMs < 2200) wrong.length.push(`${shape}: ${ride.maxMs.toFixed(0)}`);
    lengths.push(ride.maxMs);
    aways.push(ride.away);
    if (i === 5 && how !== 'mouse') await shot('reveal');
  }
  const tag = `${size}, ${how}`;
  check(`${tag}: each of the eight slides can be picked`, wrong.picked.length === 0, wrong.picked.join('; '));
  check(`${tag}: every ride ends at the reveal and adds that slide's points`, wrong.points.length === 0, wrong.points.join('; '));
  check(`${tag}: the reveal shows all eight values`, wrong.values.length === 0, wrong.values.join());
  check(`${tag}: the rider follows the drawn slide from top to pool`, wrong.path.length === 0, wrong.path.join('; ') || `at most ${Math.max(...aways).toFixed(0)} px from the line`);
  check(`${tag}: every ride lasts about as long as before (2600 ms)`, wrong.length.length === 0, wrong.length.join('; ') || `${Math.min(...lengths).toFixed(0)} to ${Math.max(...lengths).toFixed(0)} ms seen`);
  await t.context.close();
}

/** The shapes themselves, and that they say nothing about the points. */
async function shapes(browser) {
  const t = await open(browser, 'desktop');
  const orders = new Set();
  const values = new Set();
  let leaked = 0;
  let ids = [];
  for (let i = 0; i < 5; i++) {
    const now = await t.fresh();
    ids = now.shapes;
    orders.add(now.shapes.join());
    values.add(await t.page.evaluate(() => window.__coinChase.session().state.slides.join()));
    if (now.shown.length || now.words.some((w) => Number(w) > 8)) leaked++;
    if (now.words.filter((w) => w === '?').length !== 8) leaked++;
  }
  check('eight different shape names', new Set(ids).size === 8 && ids.length === 8, ids.join());
  check('the shapes keep their places while the points are shuffled', orders.size === 1 && values.size > 1, `${values.size} different shuffles in 5 games`);
  check('nothing on the choice screen gives a value away', leaked === 0);

  // Compare the drawn outlines with the pool left out, in black and white, as a child who sees no colours would.
  const alike = await t.page.evaluate(async () => {
    const { planSlide, slideTexture, SLIDES, SLIDE_PAD } = await import('/src/game/art/slideArt.ts');
    const { CONFIG: C } = await import('/src/config.ts');
    const made = {};
    const scene = {
      textures: {
        exists: () => false,
        createCanvas: (key, w, h) => {
          const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
          made[key] = canvas;
          return { getContext: () => canvas.getContext('2d'), refresh() {} };
        },
      },
    };
    const S = C.slides;
    const masks = SLIDES.map((_, i) => {
      const plan = planSlide(i, { w: 102, h: S.trackHeight, track: S.trackWidth, pool: S.poolHeight });
      const canvas = made[slideTexture(scene, plan)];
      const tall = SLIDE_PAD + S.trackHeight - 14;
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, tall);
      return Array.from({ length: canvas.width * tall }, (_v, p) => data[p * 4 + 3] > 200);
    });
    const pairs = [];
    for (let a = 0; a < 8; a++) {
      for (let b = a + 1; b < 8; b++) {
        let both = 0;
        let either = 0;
        masks[a].forEach((on, p) => {
          both += on && masks[b][p] ? 1 : 0;
          either += on || masks[b][p] ? 1 : 0;
        });
        pairs.push({ pair: `${SLIDES[a].shape}/${SLIDES[b].shape}`, share: both / either });
      }
    }
    return pairs.sort((x, y) => y.share - x.share);
  });
  check('no two outlines share more than two thirds of their area', alike[0].share < 0.67, `most alike: ${alike.slice(0, 3).map((p) => `${p.pair} ${(p.share * 100).toFixed(0)}%`).join(', ')}`);

  // Pressing again during a ride changes nothing.
  const first = await t.fresh();
  await t.page.keyboard.press('Enter');
  await t.page.waitForFunction(() => window.__coinChaseMenus().phase === 'ride');
  await t.page.keyboard.press('Enter');
  await t.page.mouse.click(first.buttons[6].x, first.buttons[6].y);
  const after = await t.reveal();
  check('a second press during the ride is ignored', after.chosen === 0 && after.score === START_SCORE + after.shown[0], `slide ${after.chosen + 1}`);
  await t.context.close();
}

async function layout(browser) {
  for (const size of ['desktop', 'phone', 'narrow']) {
    const t = await open(browser, size);
    const now = await t.fresh();
    const { width, height } = SIZES[size].viewport;
    const all = now.buttons;
    const inside = all.every((b) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= width && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= height);
    const apart = all.every((b, i) => !i || b.x - b.w / 2 >= all[i - 1].x + all[i - 1].w / 2);
    check(`${size}: eight slides on screen, side by side`, all.length === 8 && inside && apart);
    if (size === 'phone') {
      const least = Math.min(...all.flatMap((b) => [b.w, b.h]));
      check('phone: every slide is at least 48 CSS px to tap', least >= 48, `${least.toFixed(0)} px`);
    }
    if (size === 'narrow') {
      await t.shot('pick');
      await t.page.mouse.click(all[3].x, all[3].y);
      await t.reveal();
      await t.shot('reveal');
    }
    await t.context.close();
  }
}

/** A phone held upright: the notice covers the scene and the ride waits. */
async function portrait(browser) {
  const t = await open(browser, 'portrait');
  await t.fresh();
  check('portrait phone: asks to be turned', await t.page.isVisible('#menu-rotate-notice'));
  await t.shot('pick');
  await t.page.setViewportSize(SIZES.phone.viewport);
  await t.page.waitForTimeout(500);
  const slide = (await t.info()).buttons[1];
  await t.page.touchscreen.tap(slide.x, slide.y);
  await t.page.waitForFunction(() => window.__coinChaseMenus().rideMs > 500);
  await t.page.setViewportSize(SIZES.portrait.viewport);
  await t.page.waitForTimeout(400);
  const held = (await t.info()).rideMs;
  await t.shot('ride');
  await t.page.waitForTimeout(600);
  const still = (await t.info()).rideMs;
  await t.page.setViewportSize(SIZES.phone.viewport);
  const end = await t.reveal();
  check('portrait phone: the ride waits and goes on when turned back', held === still && end.chosen === 1 && end.score === START_SCORE + end.shown[1], `${held.toFixed(0)} ms`);
  await t.page.setViewportSize(SIZES.portrait.viewport);
  await t.page.waitForTimeout(400);
  await t.shot('reveal');
  await t.context.close();
}

async function reducedMotion(browser) {
  const t = await open(browser, 'desktop');
  const wrong = [];
  for (const i of [1, 3, 7]) {
    await t.fresh();
    await t.page.evaluate(() => window.__coinChase.forceReducedMotion(true));
    await watchRide(t.page, i);
    const b = (await t.info()).buttons[i];
    await t.page.mouse.click(b.x, b.y);
    const now = await t.reveal();
    const ride = await t.page.evaluate(() => window.__ride);
    const places = new Set(ride.seen.map((s) => `${s[0]},${s[1]}`)).size;
    const faded = Math.min(...ride.seen.map((s) => s[2]));
    if (places > 2 || faded > 0.3 || now.chosen !== i || now.score !== START_SCORE + now.shown[i]) wrong.push(`slide ${i + 1}: ${places} places, alpha ${faded}`);
  }
  check('reduced motion: the hero fades from the top to the pool without travelling', wrong.length === 0, wrong.join('; '));
  await t.context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const runs = [
    ['shapes', shapes], ['layout', layout], ['keyboard', (b) => rides(b, 'desktop', 'keyboard')], ['mouse', (b) => rides(b, 'desktop', 'mouse')],
    ['touch', (b) => rides(b, 'phone', 'touch')], ['portrait', portrait], ['reduced motion', reducedMotion],
  ];
  for (const [name, run] of runs) {
    try {
      await run(browser);
    } catch (error) {
      check(`${name} ran to the end`, false, error.message.split('\n')[0]);
    }
  }
  await browser.close();
  check('no console or page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  console.log(`${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
