/**
 * The Scary world, Glimmer Hollow: a moonlit hollow of crooked, cosy houses, silly pumpkins and sleepy owls.
 * Spooky and funny, never frightening. The moon is pale blue behind everything; windows and lanterns are peach.
 * The level dims this picture and lets warm light into it, so shapes keep firm edges, a bright moonlit rim on the
 * upper right and clear steps in value. No gold and no hazard red.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, random, roundRect, type C } from './canvas';
import { archDoor, DEEP, LAYER_H, LAYER_W, land, lantern, mist, put, ridgeY, roomy, WHITE, type Landmark, type Painter } from './sceneryKit';
import { edge, mix } from './style';

type Pts = [number, number][];

export const NIGHT = 0x1d1b4a;
export const MOONLIT = 0xcfd8ff;
/** Light in windows and lanterns: peach, well away from coin gold. */
export const EMBER = 0xff9c62;
/** From deep shade to the brightest leaf. */
export const MOSS = [0x17404e, 0x2a7264, 0x62b070, 0xc8e898] as const;
/** Leaves of the twisty trees. */
export const DUSKLEAF = [0x2c2560, 0x5a3f8c, 0x8a62b4, 0xc8a8e4] as const;
export const PUMPKIN = 0xc8693f;
export const WALLS = [0x8f78b0, 0x6f86b8, 0xb0849a, 0x6a98a0] as const;
export const HATS = [0x4f4290, 0x2f6480, 0x84467a, 0x3f4f94] as const;
export const GLOWCAP = [0x5fdcc8, 0xe08cc0, 0x9a8cf0] as const;
export const BARK = { dark: 0x33274e, light: 0x9a80a8 };

function line(c: C, points: Pts, colour: number, w: number, alpha = 1): void {
  c.strokeStyle = css(colour, alpha);
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

const across = (c: C, x: number, w: number, colour: number): CanvasGradient =>
  gradient(c, x, 0, x + w, 0, [[0, mix(colour, NIGHT, 0.58)], [0.55, colour], [1, mix(colour, MOONLIT, 0.45)]]);

/** The big sleepy moon: pale blue, with a snoozing smile among its craters. */
export function paintMoon(c: C, x: number, y: number, r: number): void {
  glow(c, x, y, r * 4.2, 0x8f9cf4, 0.42);
  glow(c, x, y, r * 1.9, 0xd4dcff, 0.6);
  const g = c.createRadialGradient(x + r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, css(0xfbfcff));
  g.addColorStop(0.6, css(0xe0e6fc));
  g.addColorStop(1, css(0xb0b8ec));
  circle(c, x, y, r, g);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  for (const [dx, dy, q] of [[-0.62, -0.42, 0.17], [-0.28, -0.7, 0.1], [0.62, 0.42, 0.15], [0.5, -0.62, 0.12], [-0.7, 0.34, 0.12], [0.1, 0.78, 0.14], [0.82, -0.12, 0.09]] as const) {
    circle(c, x + dx * r, y + dy * r, q * r, css(0xa9b2e8, 0.6));
    circle(c, x + (dx + 0.03) * r, y + (dy + 0.03) * r, q * r * 0.8, css(0xd0d8f8, 0.75));
  }
  c.restore();
  c.strokeStyle = css(0x7f88cc, 0.85);
  c.lineCap = 'round';
  c.lineWidth = r * 0.05;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(x + s * r * 0.3, y - r * 0.1, r * 0.13, 0.25, Math.PI - 0.25);
    c.stroke();
    ellipse(c, x + s * r * 0.5, y + r * 0.18, r * 0.12, r * 0.07, css(0xe4a8d0, 0.45));
  }
  c.beginPath();
  c.arc(x, y + r * 0.14, r * 0.2, 0.4, Math.PI - 0.4);
  c.stroke();
}

/** A round window with a thick frame and a crossing bar, so it can never be taken for a coin. */
export function roundWindow(c: C, x: number, y: number, r: number, on = true, frame = 0x33265c): void {
  if (on) {
    c.save();
    c.globalCompositeOperation = 'screen';
    glow(c, x, y, r * 3.2, 0xff7a48, 0.5);
    c.restore();
  }
  circle(c, x + r * 0.08, y - r * 0.08, r * 1.36, css(mix(frame, MOONLIT, 0.34)));
  circle(c, x, y, r * 1.28, css(frame));
  circle(c, x, y, r, on ? gradient(c, 0, y - r, 0, y + r, [[0, 0xffdcc0], [0.5, 0xffa872], [1, 0xe06a58]]) : css(mix(frame, 0x5a78b8, 0.45)));
  c.fillStyle = css(frame);
  c.fillRect(x - r * 0.11, y - r, r * 0.22, r * 2);
  c.fillRect(x - r, y - r * 0.02, r * 2, r * 0.22);
}

/** A bent pointed hat of a roof. (x, y) is the middle of the eaves. */
export function hatRoof(c: C, x: number, y: number, half: number, rise: number, colour: number, bend: number): void {
  // Up the left slope to a neck, over into a drooping tip, and down the right slope.
  const b = bend * rise;
  const slope = (): void => {
    c.quadraticCurveTo(x + half * 0.42 + b * 0.05, y - rise * 0.3, x + half, y);
  };
  const neck: [number, number] = [x + half * 0.13 + b * 0.2, y - rise * 0.7];
  c.beginPath();
  c.moveTo(x - half, y);
  c.quadraticCurveTo(x - half * 0.36, y - rise * 0.28, x - half * 0.12 + b * 0.04, y - rise * 0.76);
  c.quadraticCurveTo(x + b * 0.1, y - rise * 1.12, x + b * 0.62, y - rise * 0.92);
  c.quadraticCurveTo(x + b * 0.68, y - rise * 0.86, x + b * 0.56, y - rise * 0.85);
  c.quadraticCurveTo(x + b * 0.34, y - rise * 0.9, neck[0], neck[1]);
  slope();
  c.quadraticCurveTo(x, y + half * 0.2, x - half, y);
  c.closePath();
  c.fillStyle = across(c, x - half, half * 2, colour);
  c.fill();
  c.save();
  c.clip();
  // Rows of shingles that follow the droop of the eaves.
  c.strokeStyle = css(mix(colour, NIGHT, 0.7), 0.5);
  const s = Math.max(4, half * 0.17);
  c.lineWidth = Math.max(0.8, s * 0.13);
  for (let row = 0, py = y - rise; py < y + half * 0.1; py += s * 0.8, row++) {
    c.beginPath();
    for (let px = x - half - s + (row % 2) * s * 0.5; px < x + half + s; px += s) {
      const dip = (1 - ((px - x) / half) ** 2) * half * 0.09;
      c.moveTo(px, py + dip);
      c.arc(px + s / 2, py + dip, s / 2, Math.PI, 0, true);
    }
    c.stroke();
  }
  c.restore();
  // Moonlight along the right-hand slope.
  c.strokeStyle = css(MOONLIT, 0.75);
  c.lineWidth = Math.max(1, half * 0.035);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(neck[0], neck[1]);
  slope();
  c.stroke();
}

export interface CrookedLook { wall: number; roof: number; lean: number; door?: boolean; bend?: number; dark?: boolean }

/** A crooked timber house, wider at the top, with round windows and a bent hat for a roof. x is the middle of the foot. */
export function crookedHouse(c: C, x: number, base: number, w: number, h: number, look: CrookedLook, seed: number): void {
  const rand = random(seed);
  const { wall, roof, lean } = look;
  const top = base - h;
  const dx = lean * h;
  const [l0, r0, l1, r1] = [x - w * 0.42, x + w * 0.42, x + dx - w * 0.52, x + dx + w * 0.5];
  const at = (t: number, u: number): [number, number] => [(l0 + (r0 - l0) * u) * (1 - t) + (l1 + (r1 - l1) * u) * t, base - h * t];
  // A crooked chimney behind the roof.
  const side = rand() > 0.5 ? 1 : -1;
  const [cx, cy] = [x + dx + side * w * 0.3, top - w * 0.26];
  path(c, [[cx - w * 0.06, cy + w * 0.3], [cx - w * 0.07 + side * 2, cy - w * 0.12], [cx + w * 0.07 + side * 2, cy - w * 0.12], [cx + w * 0.06, cy + w * 0.3]]);
  c.fillStyle = across(c, cx - w * 0.07, w * 0.14, mix(wall, 0x8a5a78, 0.5));
  c.fill();
  c.fillStyle = css(mix(wall, MOONLIT, 0.3));
  c.fillRect(cx - w * 0.095 + side * 2, cy - w * 0.16, w * 0.19, w * 0.06);
  path(c, [[l0, base], [l1, top], [r1, top], [r0, base]]);
  c.fillStyle = across(c, x - w * 0.5, w, wall);
  c.fill();
  c.save();
  c.clip();
  // Boards, some of them patched.
  const n = Math.max(4, Math.round(w / 9));
  for (let i = 0; i <= n; i++) line(c, [at(0, i / n), at(1, i / n)], NIGHT, Math.max(0.8, w * 0.012), 0.34);
  for (let i = 0; i < n; i++) {
    const [px, py] = at(0.1 + rand() * 0.8, (i + 0.5) / n);
    c.fillStyle = css(i % 2 ? MOONLIT : NIGHT, 0.14);
    c.fillRect(px - w / n / 2, py, w / n, h * 0.12);
  }
  c.fillStyle = gradient(c, 0, top, 0, top + h * 0.34, [[0, NIGHT, 0.62], [1, NIGHT, 0]]);
  c.fillRect(x - w * 2, top, w * 4, h * 0.34);
  c.restore();
  // Dark posts and a beam that was never quite straight.
  const post = mix(wall, NIGHT, 0.62);
  line(c, [at(0, 0), at(1, 0)], post, w * 0.055);
  line(c, [at(0, 1), at(1, 1)], mix(post, MOONLIT, 0.35), w * 0.045);
  if (h > w * 0.95) line(c, [at(0.5, -0.02), at(0.54, 1.02)], post, w * 0.05);
  const r = w * 0.11;
  const spots: [number, number][] = h > w * 0.95 ? [[0.76, 0.28], [0.72, 0.72], [0.26, 0.24]] : [[0.58, 0.26], [0.62, 0.74]];
  if (!look.door) spots.push(h > w * 0.95 ? [0.24, 0.72] : [0.58, 0.5]);
  spots.slice(0, h > w * 0.95 || look.door ? 4 : 2).forEach(([t, u], i) => {
    const [px, py] = at(t, u);
    roundWindow(c, px, py, r * (i % 2 ? 0.88 : 1), look.dark ? i % 2 === 0 : (seed + i) % 5 !== 0);
  });
  if (look.door) {
    const [px] = at(0, h > w * 0.95 ? 0.68 : 0.5);
    archDoor(c, px, base, w * 0.25, Math.min(h * 0.62, w * 0.46), EMBER, 0x33265c);
  }
  hatRoof(c, x + dx - w * 0.01, top + w * 0.05, w * 0.72, w * 0.86, roof, look.bend ?? (lean > 0 ? 1 : -1) * 0.5);
}

/** A lumpy pumpkin. face: 0 plain, 1 to 4 four silly faces. Lit ones glow peach from inside. */
export function pumpkin(c: C, x: number, base: number, w: number, face = 0, on = false): void {
  const h = w * 0.72;
  const cy = base - h * 0.5;
  if (on) glow(c, x, cy, w * 1.05, 0xff7a48, 0.45);
  for (const [dx, k, tone] of [[-0.31, 0.24, 0.42], [0.31, 0.24, -0.12], [-0.16, 0.25, 0.2], [0.17, 0.25, -0.04], [0, 0.24, 0.04]] as const) {
    c.beginPath();
    c.ellipse(x + dx * w, cy + Math.abs(dx) * h * 0.1, k * w, h * (0.5 - Math.abs(dx) * 0.16), 0, 0, Math.PI * 2);
    const colour = tone > 0 ? mix(PUMPKIN, NIGHT, tone) : mix(PUMPKIN, 0xffc8a8, -tone * 2.4);
    c.fillStyle = gradient(c, 0, cy - h / 2, 0, cy + h / 2, [[0, mix(colour, 0xffd0b0, 0.34)], [0.4, colour], [1, mix(colour, 0x5a2050, 0.5)]]);
    c.fill();
    c.strokeStyle = css(mix(PUMPKIN, 0x4a1c48, 0.7), 0.75);
    c.lineWidth = Math.max(0.8, w * 0.022);
    c.stroke();
  }
  // Moonlight on the shoulder.
  c.strokeStyle = css(0xffe4e0, 0.7);
  c.lineWidth = Math.max(1, w * 0.03);
  c.lineCap = 'round';
  c.beginPath();
  c.ellipse(x + w * 0.24, cy, w * 0.21, h * 0.36, 0, -1.25, -0.35);
  c.stroke();
  // A curly green stalk.
  c.strokeStyle = css(0x2f6a5a);
  c.lineWidth = Math.max(1.6, w * 0.085);
  c.beginPath();
  c.moveTo(x, base - h * 0.95);
  c.quadraticCurveTo(x - w * 0.01, base - h * 1.14, x + w * 0.1, base - h * 1.24);
  c.stroke();
  c.lineWidth = Math.max(1, w * 0.03);
  c.beginPath();
  c.arc(x - w * 0.1, base - h * 1.02, w * 0.065, 0.2, Math.PI * 1.7);
  c.stroke();
  if (!face) return;
  const ink = on ? 0xffe0c4 : 0x43204a;
  const feature = (): void => {
    c.fillStyle = css(ink);
    c.fill();
    if (!on) return;
    c.strokeStyle = css(0x8a3a48, 0.8);
    c.lineWidth = Math.max(0.8, w * 0.02);
    c.stroke();
  };
  const eye = (ex: number, ey: number, rx: number, ry: number): void => {
    c.beginPath();
    c.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    feature();
  };
  // Eyes of two sizes, looking two ways: always more silly than scary.
  const big = face % 2 ? -1 : 1;
  eye(x + big * w * 0.17, cy - h * 0.1, w * 0.095, w * 0.115);
  eye(x - big * w * 0.17, cy - h * 0.08, w * 0.065, face === 3 ? w * 0.02 : w * 0.075);
  if (!on) for (const [ex, q] of [[x + big * w * 0.19, 0.036], [x - big * w * 0.15, 0.024]] as const) if (face !== 3 || q > 0.03) circle(c, ex, cy - h * 0.15, w * q, css(0xfdf4f8));
  const my = cy + h * 0.16;
  if (face === 4) {
    c.beginPath();
    c.ellipse(x + w * 0.02, my + h * 0.05, w * 0.075, w * 0.095, 0, 0, Math.PI * 2);
    feature();
    return;
  }
  // A wide grin with one or two square teeth.
  c.beginPath();
  c.moveTo(x - w * 0.27, my - h * 0.02);
  c.quadraticCurveTo(x, my + h * 0.12, x + w * 0.27, my - h * 0.03);
  c.quadraticCurveTo(x + w * 0.02, my + h * 0.42, x - w * 0.27, my - h * 0.02);
  feature();
  c.fillStyle = css(mix(PUMPKIN, 0xffc8a8, 0.2));
  c.fillRect(x - w * 0.09, my + h * 0.045, w * 0.075, h * 0.09);
  if (face === 2) c.fillRect(x + w * 0.06, my + h * 0.16, w * 0.07, h * 0.07);
}

/** A round owl, eyes half shut. (x, y) is where its feet hold on. */
export function owl(c: C, x: number, y: number, s: number, colour: number, awake = false): void {
  c.beginPath();
  c.ellipse(x, y - s * 0.62, s * 0.46, s * 0.62, 0, 0, Math.PI * 2);
  c.fillStyle = across(c, x - s * 0.46, s * 0.92, colour);
  c.fill();
  // Round ear tufts.
  for (const d of [-1, 1]) {
    path(c, [[x + d * s * 0.12, y - s * 1.14], [x + d * s * 0.44, y - s * 1.42], [x + d * s * 0.42, y - s * 0.92]]);
    c.fill();
  }
  ellipse(c, x, y - s * 0.42, s * 0.29, s * 0.36, css(mix(colour, 0xf4e8f8, 0.62)));
  c.strokeStyle = css(mix(colour, NIGHT, 0.3), 0.7);
  c.lineWidth = Math.max(0.8, s * 0.045);
  for (const [dx, dy] of [[-0.12, 0.52], [0.1, 0.52], [0, 0.38], [-0.12, 0.26], [0.12, 0.26]]) {
    c.beginPath();
    c.arc(x + dx * s, y - dy * s, s * 0.07, 0.2, Math.PI - 0.2);
    c.stroke();
  }
  for (const d of [-1, 1]) {
    circle(c, x + d * s * 0.2, y - s * 0.9, s * 0.235, css(mix(colour, NIGHT, 0.42)));
    circle(c, x + d * s * 0.2, y - s * 0.9, s * 0.19, css(0xfbf6ff));
    circle(c, x + d * s * 0.17, y - s * 0.87, s * 0.095, css(0x241c4c));
    if (awake) continue;
    // Heavy eyelids.
    c.beginPath();
    c.arc(x + d * s * 0.2, y - s * 0.9, s * 0.2, Math.PI * 0.96, Math.PI * 2.04);
    c.closePath();
    c.fillStyle = css(mix(colour, MOONLIT, 0.22));
    c.fill();
  }
  path(c, [[x - s * 0.07, y - s * 0.8], [x + s * 0.07, y - s * 0.8], [x, y - s * 0.62]]);
  c.fillStyle = css(0xe89a80);
  c.fill();
  c.fillStyle = css(mix(colour, NIGHT, 0.3));
  c.beginPath();
  c.ellipse(x - s * 0.37, y - s * 0.44, s * 0.14, s * 0.36, 0.24, 0, Math.PI * 2);
  c.ellipse(x + s * 0.37, y - s * 0.44, s * 0.14, s * 0.36, -0.24, 0, Math.PI * 2);
  c.fill();
}

/** A friendly bat with a smile. (x, y) is its middle. */
export function bat(c: C, x: number, y: number, s: number, colour: number, lift = 0.4, face = true): void {
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + d * s * 0.16, y - s * 0.1);
    c.quadraticCurveTo(x + d * s * 0.6, y - s * (0.3 + lift), x + d * s * 1.15, y - s * lift);
    c.quadraticCurveTo(x + d * s * 0.98, y + s * (0.2 - lift * 0.5), x + d * s * 0.76, y - s * (lift * 0.4 - 0.16));
    c.quadraticCurveTo(x + d * s * 0.6, y + s * 0.34, x + d * s * 0.42, y + s * 0.12);
    c.quadraticCurveTo(x + d * s * 0.3, y + s * 0.4, x + d * s * 0.1, y + s * 0.24);
    c.closePath();
    c.fillStyle = css(d < 0 ? mix(colour, NIGHT, 0.3) : mix(colour, MOONLIT, 0.2));
    c.fill();
  }
  circle(c, x, y, s * 0.3, css(colour));
  for (const d of [-1, 1]) {
    path(c, [[x + d * s * 0.05, y - s * 0.24], [x + d * s * 0.27, y - s * 0.5], [x + d * s * 0.28, y - s * 0.12]]);
    c.fill();
  }
  if (!face) return;
  for (const d of [-1, 1]) {
    circle(c, x + d * s * 0.12, y - s * 0.05, s * 0.085, css(0xfbf6ff));
    circle(c, x + d * s * 0.1, y - s * 0.04, s * 0.045, css(0x1d1b4a));
    ellipse(c, x + d * s * 0.21, y + s * 0.08, s * 0.05, s * 0.032, css(0xf0a0c0, 0.8));
  }
  c.strokeStyle = css(0xfbf6ff, 0.9);
  c.lineWidth = Math.max(0.8, s * 0.04);
  c.beginPath();
  c.arc(x, y + s * 0.05, s * 0.09, 0.3, Math.PI - 0.3);
  c.stroke();
}

/** A toadstool that gives off its own light. x is the foot. */
export function glowCap(c: C, x: number, base: number, h: number, colour: number, tilt = 0): void {
  const w = h * 0.86;
  const top = base - h;
  const cx = x + tilt * h;
  glow(c, cx, top + h * 0.35, h * 0.95, colour, 0.42);
  c.beginPath();
  c.moveTo(x - h * 0.1, base);
  c.quadraticCurveTo(cx - h * 0.02, base - h * 0.4, cx - h * 0.07, top + h * 0.4);
  c.lineTo(cx + h * 0.08, top + h * 0.4);
  c.quadraticCurveTo(cx + h * 0.1, base - h * 0.4, x + h * 0.12, base);
  c.closePath();
  c.fillStyle = gradient(c, 0, top + h * 0.4, 0, base, [[0, mix(colour, WHITE, 0.72)], [1, mix(colour, NIGHT, 0.35)]]);
  c.fill();
  ellipse(c, cx, top + h * 0.45, w * 0.42, h * 0.09, css(mix(colour, WHITE, 0.6)));
  c.beginPath();
  c.moveTo(cx - w / 2, top + h * 0.46);
  c.bezierCurveTo(cx - w * 0.46, top - h * 0.1, cx + w * 0.46, top - h * 0.1, cx + w / 2, top + h * 0.46);
  c.quadraticCurveTo(cx, top + h * 0.34, cx - w / 2, top + h * 0.46);
  c.closePath();
  c.fillStyle = gradient(c, cx - w / 2, top, cx + w / 2, top + h * 0.4, [[0, mix(colour, NIGHT, 0.36)], [0.5, colour], [1, mix(colour, WHITE, 0.55)]]);
  c.fill();
  c.strokeStyle = css(mix(colour, NIGHT, 0.55), 0.7);
  c.lineWidth = Math.max(0.8, h * 0.026);
  c.stroke();
  for (const [dx, dy, r] of [[-0.24, 0.24, 0.06], [0.02, 0.13, 0.075], [0.26, 0.26, 0.055]] as const) ellipse(c, cx + dx * w, top + dy * h, r * h * 1.2, r * h, css(mix(colour, WHITE, 0.8)));
}

/** A corner cobweb. (x, y) is the corner; dx and dy point into the open. */
export function web(c: C, x: number, y: number, r: number, dx: 1 | -1, dy: 1 | -1, alpha = 0.7): void {
  c.strokeStyle = css(0xe8ecff, alpha);
  c.lineWidth = Math.max(0.8, r * 0.022);
  const rays = 5;
  const at = (i: number, d: number): [number, number] => [x + dx * Math.cos((i / (rays - 1)) * (Math.PI / 2)) * d, y + dy * Math.sin((i / (rays - 1)) * (Math.PI / 2)) * d];
  c.beginPath();
  for (let i = 0; i < rays; i++) {
    c.moveTo(x, y);
    c.lineTo(...at(i, r * (i % 2 ? 1 : 0.86)));
  }
  for (const k of [0.34, 0.58, 0.82]) for (let i = 0; i + 1 < rays; i++) {
    const [ax, ay] = at(i, r * k);
    const [bx, by] = at(i + 1, r * k);
    c.moveTo(ax, ay);
    c.quadraticCurveTo(x + (((ax + bx) / 2) - x) * 0.84, y + (((ay + by) / 2) - y) * 0.84, bx, by);
  }
  c.stroke();
}

/** Cobweb bunting: a sagging thread with little webs for flags. */
export function webBunting(c: C, x0: number, y0: number, x1: number, y1: number, sag: number, size: number): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
  c.strokeStyle = css(0xf0f2ff, 0.9);
  c.lineWidth = Math.max(1, size * 0.08);
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
  c.stroke();
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (size * 1.5)));
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i / n);
    const [bx, by] = at((i + 1) / n);
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 + size];
    if (i % 2) {
      // A small felt ghost-white, plum or teal flag between the webs.
      path(c, [[ax + size * 0.3, ay + 1], [bx - size * 0.3, by + 1], [mx, my + size * 0.1]]);
      c.fillStyle = css([0x9a6cc0, 0x4a98a0, 0xd08a78][((i - 1) / 2) % 3]);
      c.fill();
      continue;
    }
    c.lineWidth = Math.max(0.8, size * 0.06);
    c.beginPath();
    for (const k of [0.35, 0.68, 1]) {
      c.moveTo(mx + (ax - mx) * k, ay + (my - ay) * 0);
      c.quadraticCurveTo(mx, ay + (my - ay) * k * 1.5, mx + (bx - mx) * k, by);
    }
    for (const k of [-0.5, 0, 0.5]) {
      c.moveTo(mx, ay);
      c.lineTo(mx + k * size, ay + (my - ay) * (k ? 0.62 : 0.76));
    }
    c.stroke();
  }
}

/** A twisty tree with curling boughs. With `face`, a sleepy one looks out of its knot-hole. x is the foot. */
export function twistyTree(c: C, x: number, base: number, h: number, seed: number, face = false, leaves: readonly number[] | null = DUSKLEAF, bark = BARK): void {
  const rand = random(seed);
  const s = seed % 2 ? 1 : -1;
  const w = h * 0.15;
  for (const d of [-1, 1]) limb(c, x + d * h * 0.15, base + 1, w * 0.34, x + d * h * 0.02, base - h * 0.18, w * 0.6, d * 2, bark.dark, bark.light);
  limb(c, x, base + 1, w * 1.15, x + s * h * 0.05, base - h * 0.55, w * 0.62, s * h * 0.07, bark.dark, bark.light);
  // Boughs that end in a curl.
  const curl = (x0: number, y0: number, x1: number, y1: number, w0: number, d: number, r: number): void => {
    limb(c, x0, y0, w0, x1, y1, w0 * 0.5, d * h * 0.03, bark.dark, bark.light);
    c.strokeStyle = css(bark.dark);
    c.lineWidth = w0 * 0.5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x1, y1 - r, r, d > 0 ? Math.PI * 0.5 : Math.PI * 0.5, d > 0 ? Math.PI * -0.9 : Math.PI * 1.9, d > 0);
    c.stroke();
  };
  const tx = x + s * h * 0.05;
  const ty = base - h * 0.55;
  curl(tx, ty + h * 0.06, tx - s * h * 0.3, ty - h * 0.12, w * 0.46, -s, h * 0.05);
  curl(tx, ty + h * 0.12, tx + s * h * 0.32, ty - h * 0.06, w * 0.46, s, h * 0.055);
  limb(c, tx, ty + 2, w * 0.6, tx + s * h * 0.05, base - h * 0.84, w * 0.3, -s * h * 0.04, bark.dark, bark.light);
  if (leaves) {
    const r = h * 0.13;
    const clumps: [number, number, number][] = [[tx + s * h * 0.06, base - h * 0.86, r * 1.05], [tx - s * h * 0.12, base - h * 0.8, r * 0.85], [tx + s * h * 0.22, base - h * 0.78, r * 0.85], [tx - s * h * 0.29, ty - h * 0.2, r * 0.74], [tx + s * h * 0.35, ty - h * 0.15, r * 0.72]];
    foliage(c, clumps, leaves, seed, Math.max(1.8, h * 0.022));
  } else {
    curl(tx + s * h * 0.04, base - h * 0.74, tx + s * h * 0.2, base - h * 0.9, w * 0.26, s, h * 0.03);
    curl(tx + s * h * 0.02, base - h * 0.7, tx - s * h * 0.12, base - h * 0.9, w * 0.26, -s, h * 0.03);
  }
  if (!face) return;
  const [fx, fy, k] = [x + s * h * 0.05, base - h * 0.34, w];
  for (const d of [-1, 1]) {
    ellipse(c, fx + d * k * 0.27, fy, k * 0.2, k * 0.24, css(0x191338));
    ellipse(c, fx + d * k * 0.27, fy + k * 0.05, k * 0.13, k * 0.13, css(0xfff0e0));
    circle(c, fx + d * k * 0.24, fy + k * 0.07, k * 0.065, css(0x191338));
    c.strokeStyle = css(bark.light);
    c.lineWidth = Math.max(1, k * 0.07);
    c.beginPath();
    c.arc(fx + d * k * 0.27, fy + k * 0.02, k * 0.25, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(fx + k * 0.02, fy + k * 0.5, k * (0.2 + rand() * 0.04), k * 0.15, 0.1, 0, Math.PI * 2);
  c.fillStyle = css(0x191338);
  c.fill();
  c.strokeStyle = css(bark.light, 0.8);
  c.stroke();
}

/** A leaning picket fence, x0 to x1. */
export function wonkyFence(c: C, x0: number, x1: number, base: number, h: number, colour: number, seed: number): void {
  const rand = random(seed);
  for (const t of [0.34, 0.7]) line(c, [[x0, base - h * t + rand() * 3], [x1, base - h * t - rand() * 3]], mix(colour, NIGHT, 0.4), h * 0.09);
  const n = Math.round((x1 - x0) / (h * 0.42));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const a = (rand() - 0.5) * 0.26;
    const k = h * (0.86 + rand() * 0.24);
    const half = h * 0.085;
    const at = (dx: number, dy: number): [number, number] => [x + dx * Math.cos(a) + dy * Math.sin(a), base - dy * Math.cos(a) + dx * Math.sin(a)];
    // Round tops, so nothing looks like a spike.
    c.beginPath();
    c.moveTo(...at(-half, 0));
    c.lineTo(...at(-half, k - half));
    c.quadraticCurveTo(...at(0, k + half), ...at(half, k - half));
    c.lineTo(...at(half, 0));
    c.closePath();
    c.fillStyle = across(c, x - half * 2, half * 4, colour);
    c.fill();
    c.strokeStyle = css(mix(colour, NIGHT, 0.7), 0.7);
    c.lineWidth = Math.max(0.8, h * 0.02);
    c.stroke();
  }
}

/** A street lantern on a crook. (x, base) is its foot. */
export function crookLamp(c: C, x: number, base: number, h: number, side: 1 | -1, on = true): void {
  c.strokeStyle = css(0x2a2050);
  c.lineCap = 'round';
  c.lineWidth = Math.max(2, h * 0.05);
  c.beginPath();
  c.moveTo(x, base);
  c.quadraticCurveTo(x - side * h * 0.06, base - h * 0.6, x, base - h * 0.86);
  c.quadraticCurveTo(x + side * h * 0.08, base - h * 1.06, x + side * h * 0.22, base - h * 0.94);
  c.stroke();
  c.strokeStyle = css(0x9a90cc, 0.7);
  c.lineWidth = Math.max(0.8, h * 0.014);
  c.stroke();
  if (on) lantern(c, x + side * h * 0.22, base - h * 0.78, EMBER, h * 0.07);
}

function crookedManor(c: C, w: number, h: number): void {
  crookedHouse(c, 74, h, 104, 128, { wall: WALLS[1], roof: HATS[1], lean: -0.1, bend: -0.6 }, 4);
  crookedHouse(c, w - 74, h, 96, 104, { wall: WALLS[2], roof: HATS[2], lean: 0.12, bend: 0.6 }, 8);
  crookedHouse(c, w * 0.5 - 4, h, 134, 214, { wall: WALLS[0], roof: HATS[0], lean: 0.05, door: true, bend: 0.62 }, 12);
  webBunting(c, 22, h - 60, w * 0.5 - 66, h - 72, 10, 13);
  crookLamp(c, w * 0.5 + 58, h, 84, 1);
  pumpkin(c, w * 0.5 - 62, h, 42, 1, true);
  pumpkin(c, w * 0.5 - 92, h, 28, 0);
  bat(c, w * 0.76, h - 296, 17, 0x6a5aa8, 0.4);
  owl(c, 110, h - 128, 20, 0x8a74a8);
  for (const [x, k] of [[12, 1], [24, 0], [w - 14, 2]] as const) glowCap(c, x, h, 20 - k * 3, GLOWCAP[k]);
}

function owlTree(c: C, w: number, h: number): void {
  const cx = w * 0.5;
  const { dark, light } = BARK;
  for (const [dx, bend, r] of [[-86, 14, 20], [82, -14, 22], [-46, 6, 26], [46, -8, 26]] as const) limb(c, cx + dx, h + 2, r, cx + dx * 0.26, h - 84, r * 1.5, bend, dark, light);
  limb(c, cx, h, 92, cx + 6, h - 250, 58, 14, dark, light);
  for (const [x1, y1, y0, r, b] of [[52, h - 262, h - 178, 24, -12], [w - 50, h - 276, h - 190, 24, 12], [112, h - 338, h - 232, 22, -10], [w - 108, h - 344, h - 236, 22, 10]] as const) limb(c, cx + 4, y0, r, x1, y1, 9, b, dark, light);
  foliage(c, [[56, h - 292, 42], [110, h - 344, 48], [cx, h - 372, 54], [w - 106, h - 350, 48], [w - 54, h - 304, 42], [cx - 46, h - 306, 34], [cx + 52, h - 308, 34], [cx + 4, h - 286, 30]], DUSKLEAF, 27, 4);
  // A big sleepy face, a door in its mouth, and guests on the boughs.
  for (const d of [-1, 1]) {
    ellipse(c, cx + 6 + d * 23, h - 176, 17, 20, css(0x1b1440));
    ellipse(c, cx + 6 + d * 23, h - 171, 12.5, 12.5, css(0xfff0e2));
    circle(c, cx + 4 + d * 22, h - 168, 6, css(0x1b1440));
    c.beginPath();
    c.ellipse(cx + 6 + d * 23, h - 176, 18, 17, 0, Math.PI, Math.PI * 2);
    c.fillStyle = css(mix(dark, light, 0.62));
    c.fill();
    c.strokeStyle = css(mix(light, MOONLIT, 0.4));
    c.lineWidth = 3;
    c.stroke();
  }
  limb(c, cx + 6, h - 160, 14, cx + 8, h - 132, 20, 3, dark, mix(light, MOONLIT, 0.1));
  archDoor(c, cx + 4, h, 54, 92, EMBER, 0x2a1d50);
  owl(c, 74, h - 246, 32, 0x8a7ab8);
  owl(c, 104, h - 252, 26, 0xb08098);
  owl(c, w - 82, h - 258, 34, 0x6f8ab0);
  for (const [x, y] of [[w - 128, h - 222], [142, h - 206]] as const) {
    line(c, [[x, y - 26], [x, y]], 0xd8c8e8, 1.2);
    lantern(c, x, y + 10, EMBER, 8);
  }
  webBunting(c, 112, h - 226, w - 112, h - 232, 26, 14);
  for (const [x, k, t] of [[cx - 104, 0, 30], [cx - 82, 1, 20], [cx + 96, 2, 26], [cx + 116, 0, 18]] as const) glowCap(c, x, h, t, GLOWCAP[k]);
  foliage(c, [[cx - 60, h - 6, 12], [cx + 62, h - 6, 13]], MOSS, 6, 2.8);
}

function pumpkinHouse(c: C, w: number, h: number): void {
  const cx = w * 0.47;
  wonkyFence(c, 4, w - 6, h, 32, 0x8a78a8, 6);
  pumpkin(c, cx, h + 4, 258);
  // Windows for eyes and a door for a mouth.
  roundWindow(c, cx - 48, h - 112, 21);
  roundWindow(c, cx + 50, h - 118, 24);
  archDoor(c, cx + 2, h, 50, 76, EMBER, 0x4a2450);
  // A crooked chimney by the stalk.
  path(c, [[cx + 44, h - 172], [cx + 50, h - 220], [cx + 70, h - 218], [cx + 68, h - 164]]);
  c.fillStyle = across(c, cx + 44, 26, 0x8a7aa8);
  c.fill();
  c.fillStyle = css(0xc4b8dc);
  c.fillRect(cx + 45, h - 224, 30, 7);
  foliage(c, [[cx - 40, h - 180, 14], [cx - 20, h - 190, 13], [cx - 58, h - 170, 11]], MOSS, 5, 3);
  crookLamp(c, w - 34, h, 98, -1);
  pumpkin(c, w - 62, h, 44, 2);
  pumpkin(c, w - 26, h, 30, 4);
  pumpkin(c, 26, h, 40, 3);
  glowCap(c, 56, h, 24, GLOWCAP[0]);
  owl(c, cx - 78, h - 154, 24, 0x8a7ab8);
}

function hatTower(c: C, w: number, h: number): void {
  const cx = w * 0.5;
  crookedHouse(c, cx - 78, h, 84, 78, { wall: WALLS[3], roof: HATS[3], lean: -0.08, door: true, bend: -0.55 }, 17);
  // Four rooms piled up, each leaning its own way.
  const rooms = [[112, 92, 0.04, 1], [98, 78, -0.12, 0], [86, 70, 0.14, 2]] as const;
  let y = h;
  let x = cx + 18;
  rooms.forEach(([rw, rh, lean, k], i) => {
    const dx = lean * rh;
    path(c, [[x - rw * 0.42, y], [x + dx - rw * 0.5, y - rh], [x + dx + rw * 0.5, y - rh], [x + rw * 0.42, y]]);
    c.fillStyle = across(c, x - rw / 2, rw, WALLS[k]);
    c.fill();
    for (let j = 1; j < 9; j++) line(c, [[x - rw * 0.42 + (rw * 0.84 * j) / 9, y], [x + dx - rw / 2 + (rw * j) / 9, y - rh]], NIGHT, 1, 0.3);
    c.fillStyle = gradient(c, 0, y - rh, 0, y - rh * 0.6, [[0, NIGHT, 0.5], [1, NIGHT, 0]]);
    c.fillRect(x + dx - rw / 2, y - rh, rw, rh * 0.4);
    roundWindow(c, x + dx * 0.5 - rw * 0.2, y - rh * 0.5, rw * 0.12, i !== 1);
    roundWindow(c, x + dx * 0.5 + rw * 0.22, y - rh * 0.46, rw * 0.13);
    x += dx;
    y -= rh;
    roundRect(c, x - rw * 0.6, y - 5, rw * 1.2, 11, 4);
    c.fillStyle = across(c, x - rw * 0.6, rw * 1.2, mix(HATS[k], WALLS[k], 0.35));
    c.fill();
  });
  hatRoof(c, x, y + 2, 62, 96, HATS[2], -0.7);
  crookLamp(c, w - 22, h, 92, -1);
  webBunting(c, cx + 62, h - 74, w - 6, h - 92, 10, 12);
  bat(c, cx + 88, h - 268, 16, 0x7a68b4, 0.45);
  bat(c, cx - 66, h - 300, 12, 0x6a5aa8, 0.2);
  pumpkin(c, cx - 22, h, 34, 1, true);
  for (const [x2, k] of [[cx - 128, 0], [cx + 84, 1]] as const) glowCap(c, x2, h, 22, GLOWCAP[k]);
}

function rootArch(c: C, w: number, h: number): void {
  const { dark, light } = BARK;
  for (const [x0, x1, y1, r, bend] of [[40, w * 0.5, h - 206, 46, -34], [w - 40, w * 0.5, h - 206, 46, 34], [84, w * 0.5 + 30, h - 190, 26, -26], [w - 84, w * 0.5 - 30, h - 188, 26, 26]] as const) limb(c, x0, h, r, x1, y1, r * 0.72, bend, dark, light);
  foliage(c, [[w * 0.5 - 64, h - 206, 24], [w * 0.5 - 24, h - 222, 28], [w * 0.5 + 22, h - 224, 28], [w * 0.5 + 64, h - 206, 24], [52, h - 128, 16], [w - 50, h - 128, 16]], MOSS, 9, 3.4);
  web(c, w * 0.5 + 2, h - 176, 54, -1, 1, 0.7);
  web(c, w * 0.5 + 2, h - 176, 54, 1, 1, 0.7);
  for (const [x, len] of [[w * 0.5 - 22, 40], [w * 0.5 + 24, 62]] as const) {
    line(c, [[x, h - 196], [x, h - 188 + len]], 0xd8c8e8, 1.2);
    lantern(c, x, h - 170 + len, EMBER, 9);
  }
  owl(c, w * 0.5 + 60, h - 226, 28, 0x8a7ab8);
  for (const [x, t, k] of [[16, 30, 1], [36, 20, 0], [w - 18, 32, 2], [w - 44, 20, 0]] as const) glowCap(c, x, h, t, GLOWCAP[k]);
}

function batFlock(c: C, w: number, h: number): void {
  // Four bats carrying a basket with a pumpkin in it.
  const [bx, by] = [w * 0.5, h - 44];
  for (const [x, y, s, k] of [[40, 34, 21, 0.5], [w - 42, 30, 21, 0.4], [w * 0.36, 58, 17, 0.2], [w * 0.68, 62, 18, 0.55]] as const) {
    line(c, [[x, y + s * 0.2], [bx + (x < bx ? -20 : 20), by]], 0xd4c8ec, 1.3, 0.85);
    bat(c, x, y, s, k > 0.45 ? 0x7a68b4 : 0x6470b4, k);
  }
  pumpkin(c, bx, by + 14, 40, 2, true);
  path(c, [[bx - 25, by - 2], [bx + 25, by - 2], [bx + 18, by + 32], [bx - 18, by + 32]]);
  c.fillStyle = across(c, bx - 25, 50, 0x9a6c80);
  c.fill();
  c.fillStyle = css(NIGHT, 0.28);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) c.fillRect(bx - 20 + i * 8 + (row % 2) * 4 - 2, by + 6 + row * 6, 4, 2.4);
  roundRect(c, bx - 28, by - 6, 56, 7, 3);
  c.fillStyle = css(0xc8a0ac);
  c.fill();
}

function paperLanterns(c: C, w: number, h: number): void {
  // Paper lanterns let go into the sky: tall and ribbed, in rose, teal and lilac.
  for (const [x, y, r, colour] of [[w * 0.3, h * 0.62, 24, 0xc8749c], [w * 0.68, h * 0.34, 28, 0x6a88c8], [w * 0.82, h * 0.78, 17, 0x4aa098]] as const) {
    glow(c, x, y, r * 2.1, colour, 0.4);
    ellipse(c, x, y, r * 0.86, r * 1.16, gradient(c, 0, y - r, 0, y + r * 1.2, [[0, mix(colour, NIGHT, 0.25)], [0.6, colour], [1, mix(colour, 0xffd8c8, 0.75)]]));
    c.strokeStyle = css(mix(colour, NIGHT, 0.45), 0.6);
    c.lineWidth = 1.2;
    for (const k of [0.28, 0.6]) {
      c.beginPath();
      c.ellipse(x, y, r * k, r * 1.14, 0, 0, Math.PI * 2);
      c.stroke();
    }
    for (const [dy, k] of [[-1.12, 0.4], [1.1, 0.46]] as const) {
      roundRect(c, x - r * k, y + dy * r - 2.5, r * k * 2, 5, 2);
      c.fillStyle = css(mix(colour, NIGHT, 0.6));
      c.fill();
    }
    line(c, [[x, y + r * 1.2], [x + 2, y + r * 1.7]], 0xe0d0f0, 1.4, 0.8);
  }
}

export const SPOOKY_LANDMARKS = {
  crookedManor: roomy(330, 330, 22, 24, (c, _p, w, h) => crookedManor(c, w, h)),
  owlTree: roomy(360, 420, 14, 12, (c, _p, w, h) => owlTree(c, w, h)),
  pumpkinHouse: roomy(340, 230, 12, 20, (c, _p, w, h) => pumpkinHouse(c, w, h)),
  hatTower: roomy(290, 340, 18, 20, (c, _p, w, h) => hatTower(c, w, h)),
  rootArch: roomy(330, 250, 14, 16, (c, _p, w, h) => rootArch(c, w, h)),
  batFlock: { w: 200, h: 140, draw: (c, _p, w, h) => batFlock(c, w, h) },
  paperLanterns: { w: 170, h: 190, draw: (c, _p, w, h) => paperLanterns(c, w, h) },
} satisfies Record<string, Landmark>;

/** The moonlit air in front of the landmarks. */
export const SPOOKY_AIR = 0x6a66b8;

/** Houses far off: a leaning box with a bent hat and one or two lights. */
function farHouse(c: C, x: number, base: number, w: number, h: number, wall: number, roof: number, seed: number): void {
  const rand = random(seed);
  const lean = (rand() - 0.5) * 0.24 * h;
  path(c, [[x - w * 0.4, base], [x + lean - w * 0.48, base - h], [x + lean + w * 0.48, base - h], [x + w * 0.4, base]]);
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, mix(wall, NIGHT, 0.3)], [1, mix(wall, MOONLIT, 0.26)]]);
  c.fill();
  const top = base - h;
  hatRoof(c, x + lean, top + 2, w * 0.7, w * (0.9 + rand() * 0.5), mix(roof, MOONLIT, 0.08), (rand() > 0.5 ? 1 : -1) * 0.55);
  const r = Math.max(1.8, w * 0.1);
  const rows = Math.max(1, Math.floor(h / (r * 4.6)));
  for (let k = 0; k < rows; k++) for (const s of [-1, 1]) {
    if (rand() < 0.36) continue;
    const [wx, wy] = [x + lean * (0.6 - k * 0.2) + s * w * 0.2, base - h + r * 2.4 + k * r * 4];
    glow(c, wx, wy, r * 3.4, 0xff8a58, 0.45);
    circle(c, wx, wy, r * 1.3, css(mix(wall, NIGHT, 0.6)));
    circle(c, wx, wy, r, css(0xffb488));
    c.fillStyle = css(mix(wall, NIGHT, 0.6));
    c.fillRect(wx - r * 0.16, wy - r, r * 0.32, r * 2);
    c.fillRect(wx - r, wy - r * 0.16, r * 2, r * 0.32);
  }
}

/** A drift of mist lying across a layer. */
function drift(c: C, x: number, y: number, w: number, h: number, colour: number, alpha: number): void {
  put(c, x, w, (c) => {
    c.save();
    c.scale(1, h / w);
    glow(c, 0, (y * w) / h, w, colour, alpha);
    c.restore();
  });
}

export const SPOOKY_LAYERS: Painter[] = [
  (c, p) => {
    // Hill behind hill in blue moonlight, with a crooked skyline on one of them.
    const rand = random(6);
    land(c, 0x8a90d8, 0x5d5fae, 104, 22, 2, 0.8);
    land(c, 0x7a7cc8, 0x5454a4, 142, 20, 3, 2);
    for (let i = 0; i < 13; i++) {
      const x = i * 78 + rand() * 40;
      const y = ridgeY(x, 176, 14, 2, 0.6) + 10;
      if (i % 4 === 3) put(c, x, 50, (c) => twistyTree(c, 0, y, 62 + rand() * 20, i + 3, false, null, { dark: 0x4c4c98, light: 0x8a8cd0 }));
      else put(c, x, 50, (c) => farHouse(c, 0, y, 22 + rand() * 10, 22 + rand() * 30, 0x6664b0, 0x52509c, i * 5 + 2));
    }
    land(c, 0x6c70bc, 0x57509e, 182, 14, 2, 0.6);
    for (let i = 0; i < 9; i++) drift(c, i * 120, 196 + (i % 3) * 12, 130, 20, 0xb4a8ea, 0.45);
    c.fillStyle = gradient(c, 0, 206, 0, LAYER_H, [[0, 0x8a7cc8, 0], [1, p.haze]]);
    c.fillRect(0, 206, LAYER_W, LAYER_H - 206);
  },
  (c, p) => {
    // The village in the hollow: crooked rooftops with their lamps on.
    const rand = random(19);
    const y = (x: number): number => ridgeY(x, 176, 9, 3, 1.2);
    for (let i = 0; i < 17; i++) {
      const x = i * 60 + rand() * 24;
      if (i % 6 === 5) put(c, x, 70, (c) => twistyTree(c, 0, y(x) + 20, 104, i + 2, false, [0x3a3a80, 0x4c4c98, 0x6a68b4, 0x9a94d8], { dark: 0x37357a, light: 0x7a78c0 }));
      else put(c, x, 60, (c) => farHouse(c, 0, y(x) + 20, 34 + rand() * 14, 34 + ((i * 23) % 44), [0x5c5aa2, 0x4f649c, 0x74589c][i % 3], [0x413f88, 0x37508a, 0x59407f][(i * 2) % 3], i * 9 + 4));
    }
    const leaf = [0x2f3a78, 0x3a5488, 0x4a7494, 0x86a8c0];
    for (let i = 0; i < 26; i++) {
      const x = i * 39 + rand() * 16;
      const r = 9 + rand() * 9;
      put(c, x, 30, (c) => foliage(c, [[0, y(x) + 18 - r * 0.2, r], [r * 0.9, y(x) + 22, r * 0.75]], leaf, i + 11, 2.5));
    }
    land(c, 0x5a72ac, p.ridge, 192, 8, 3, 1.2);
    for (let i = 0; i < 8; i++) drift(c, i * 130 + 40, 204 + (i % 2) * 16, 140, 18, 0xa49ce0, 0.42);
    mist(c, 0x7a74c0, 176, 0.36);
  },
  (c, p) => {
    // Twisty trees, a fence that gave up, and a pumpkin patch.
    const rand = random(27);
    const y = (x: number): number => ridgeY(x, 172, 8, 2, 0.4);
    for (const [x, h, seed] of [[70, 118, 3], [286, 96, 6], [420, 132, 9], [640, 104, 12], [800, 126, 5], [962, 98, 8]] as const) {
      put(c, x, 80, (c) => twistyTree(c, 0, y(x) + 18, h, seed, false, seed % 3 ? null : [0x2a2a66, 0x443c86, 0x6654a2, 0x9f8ad0], { dark: 0x272356, light: 0x6a609c }));
    }
    const leaf = [0x1f3866, 0x2a5074, 0x3a7480, 0x78aca0];
    for (let i = 0; i < 24; i++) {
      const x = i * 43 + rand() * 18;
      const r = 11 + rand() * 11;
      put(c, x, 40, (c) => foliage(c, [[0, y(x) + 16 - r * 0.2, r], [r * 0.9, y(x) + 22, r * 0.7]], leaf, i + 70, 2.9));
    }
    for (const x of [176, 520, 890]) put(c, x, 70, (c) => wonkyFence(c, -50, 50, y(x) + 26, 24, 0x5f60a0, x));
    land(c, 0x3f7088, mix(p.hillNear, 0x27506e, 0.4), 186, 8, 2, 0.4);
    for (const [x, w, k] of [[150, 26, 0], [184, 19, 1], [350, 22, 2], [560, 27, 1], [590, 18, 0], [742, 22, 3], [905, 26, 2], [934, 18, 0]] as const) {
      put(c, x, 30, (c) => pumpkin(c, 0, y(x) + 30, w, k));
    }
    mist(c, 0x5a78b8, 168, 0.3);
    for (let i = 0; i < 7; i++) drift(c, i * 150 + 60, 214 + (i % 2) * 12, 150, 16, 0x8c94dc, 0.34);
  },
  (c, p) => {
    const rand = random(31);
    const leaf = [mix(p.close, DEEP, 0.4), 0x1f3f62, 0x2a6270, 0x62a08c];
    for (let i = 0; i < 17; i++) {
      const x = i * 60 + rand() * 28;
      const r = 13 + rand() * 13;
      put(c, x, 50, (c) => foliage(c, [[0, 168 - r * 0.3, r], [-r * 0.9, 172, r * 0.7], [r * 0.9, 172, r * 0.7]], leaf, i + 40, 3.6));
    }
    land(c, 0x3a7080, mix(p.close, 0x1f3f60, 0.4), 170, 7, 3);
    for (let i = 0; i < 15; i++) {
      const x = i * 69 + rand() * 40;
      put(c, x, 26, (c) => {
        const k = i % 3;
        glowCap(c, 0, ridgeY(x, 172, 7, 3) + 10, 14 + rand() * 6, mix(GLOWCAP[k], 0x4a5aa8, 0.3), 0.06);
        glowCap(c, 11, ridgeY(x, 172, 7, 3) + 13, 9 + rand() * 4, mix(GLOWCAP[k], 0x4a5aa8, 0.3), -0.06);
      });
    }
    mist(c, 0x3f5c98, 190, 0.2);
  },
];

/** A thin firm outline in a deep tone of the shape's own colour. */
export function outline(c: C, colour: number, width = 1.6): void {
  c.strokeStyle = css(edge(colour, 0.6), 0.9);
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
}
