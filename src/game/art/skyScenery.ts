/**
 * The Falling world: islands of turf and rock over a sea of cloud, late in the afternoon.
 * The light is low and gold from the right. Rock is violet in the shade and rose where the sun reaches it.
 * Behind the play layer everything stays rose, lilac or violet, so gold coins stand out at any height.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, random, roundRect, sheet, strand, type C } from './canvas';
import { strata, type StoneTones } from './desertScenery';
import { archDoor, bunting, DEEP, LAYER_H, LAYER_W, lantern, mist, put, ridgeY, roomy, WHITE, type Draw, type Landmark, type Painter } from './sceneryKit';
import { edge, mix } from './style';

type Pts = [number, number][];

const DUSK = 0x3a2c6c;
const SUNLIT = 0xffe0b8;
/** From deep shade to the brightest leaf. */
export const TURF = [0x24565e, 0x35906a, 0x7cc85a, 0xdaf088] as const;
export const BLOSSOM = [0x5c3a78, 0xb05c94, 0xe88cb0, 0xffd4dc] as const;
export const ISLE_ROCK: StoneTones = { dark: 0x44366e, mid: 0x8c6c9c, light: 0xf4b8a4 };
/** Sails, flags and balloons. No reds near the hazard colour and no gold. */
export const SAILS = [0x2f8fb4, 0xf4e6e4, 0x7a5cb8, 0xc8649c] as const;
const TIMBER = { dark: 0x5a3a50, light: 0xc08a68 };

/** A heap of soft cloud with a flat foot at y: violet below, warm on the side that faces the sun. */
export function cloudHeap(c: C, x: number, y: number, w: number, h: number, low: number, high: number, seed: number, solid = false): void {
  const pad = h * 0.3 + 6;
  const [canvas, s] = sheet(w + pad * 2, h + pad * 2);
  const rand = random(seed);
  const foot = h + pad;
  const puffs: [number, number, number][] = [];
  const n = Math.max(6, Math.round((w / h) * 7));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const tall = Math.sin(u * Math.PI) ** 0.6 * (0.55 + 0.45 * Math.sin(u * 9 + seed) ** 2);
    const r = h * (0.16 + 0.17 * tall) * (0.8 + rand() * 0.4);
    puffs.push([pad + r + u * (w - r * 2), foot - Math.max(r * 0.8, h * tall - r), r]);
    puffs.push([pad + r + u * (w - r * 2), foot - r * 0.75, r * 0.95]);
    if (tall > 0.5) puffs.push([pad + r + u * (w - r * 2) + (rand() - 0.5) * r, foot - (h * tall) * 0.52, r * 1.1]);
  }
  const blobs = (grow: number, dx: number, dy: number, fill: string): void => {
    s.fillStyle = fill;
    s.beginPath();
    for (const [px, py, r] of puffs) {
      s.moveTo(px + r * dx + r * grow, py + r * dy);
      s.arc(px + r * dx, py + r * dy, r * grow, 0, Math.PI * 2);
    }
    s.fill();
  };
  s.save();
  s.beginPath();
  s.rect(0, 0, canvas.width, foot);
  s.clip();
  blobs(1, 0, 0, css(low));
  s.globalCompositeOperation = 'source-atop';
  for (const [grow, d, amount] of [[0.92, 0.12, 0.28], [0.8, 0.24, 0.55], [0.62, 0.36, 0.82], [0.38, 0.48, 1]] as const) blobs(grow, d * 0.6, -d, css(mix(low, high, amount), 0.8));
  s.fillStyle = gradient(s, 0, foot - h * 0.6, 0, foot, [[0, low, 0], [1, low, solid ? 0.85 : 0.6]]);
  s.fillRect(0, 0, canvas.width, foot);
  s.restore();
  if (!solid) {
    s.globalCompositeOperation = 'destination-out';
    s.fillStyle = gradient(s, 0, foot - h * 0.28, 0, foot, [[0, 0, 0], [1, 0, 1]]);
    s.fillRect(0, 0, canvas.width, canvas.height);
  }
  c.drawImage(canvas, x - w / 2 - pad, y - foot);
}

/** A fall of water that turns to spray before it reaches anything. */
export function spill(c: C, x: number, top: number, w: number, h: number, seed: number, alpha = 1): void {
  const rand = random(seed);
  c.save();
  c.globalAlpha = alpha;
  path(c, [[x - w * 0.42, top], [x + w * 0.42, top], [x + w * 0.5, top + h * 0.5], [x + w * 0.8, top + h], [x - w * 0.8, top + h], [x - w * 0.5, top + h * 0.5]]);
  c.fillStyle = gradient(c, 0, top, 0, top + h, [[0, 0xe4f6ff, 0.95], [0.3, 0xa8dcf4, 0.9], [0.7, 0xc4d8f8, 0.6], [1, 0xe8dcfa, 0]]);
  c.fill();
  c.lineCap = 'round';
  for (let i = 0; i < w * 0.8; i++) {
    const px = x + (rand() - 0.5) * w * 0.8;
    const y = top + rand() * h * 0.6;
    c.strokeStyle = css(i % 3 ? WHITE : 0x5fa8dc, 0.55 * (1 - (y - top) / h));
    c.lineWidth = 1 + rand() * Math.min(2, w * 0.06);
    c.beginPath();
    c.moveTo(px, y);
    c.lineTo(px + (px - x) * 0.3, y + 10 + rand() * h * 0.24);
    c.stroke();
  }
  ellipse(c, x, top + 1, w * 0.46, Math.max(1.5, w * 0.09), css(WHITE, 0.9));
  for (let i = 0; i < 9; i++) glow(c, x + (rand() - 0.5) * w * 1.5, top + h * (0.76 + rand() * 0.2), w * (0.25 + rand() * 0.3), 0xf6f0ff, 0.34);
  c.restore();
}

/** Grass and small flowers along the top edge of an island, with tufts that hang over the rock. */
export function turfEdge(c: C, x0: number, x1: number, y: number, seed: number, r = 9, sag = 0): void {
  const rand = random(seed);
  const at = (x: number): number => y - Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * sag;
  const clumps: [number, number, number][] = [];
  for (let x = x0 + r * 0.7; x <= x1 - r * 0.6; x += r * 0.85) clumps.push([x, at(x) + r * 0.25 + rand() * r * 0.6, r * (0.75 + rand() * 0.45)]);
  foliage(c, clumps, TURF, seed, Math.max(2, r * 0.3));
  c.strokeStyle = css(TURF[3], 0.8);
  c.lineWidth = Math.max(1, r * 0.16);
  c.beginPath();
  for (let x = x0 + r; x <= x1 - r * 0.6; x += 4) c.lineTo(x, at(x) - r * 0.55);
  c.stroke();
  for (let i = 0; i < (x1 - x0) / 17; i++) {
    const x = x0 + r + rand() * (x1 - x0 - r * 2);
    circle(c, x, at(x) + (rand() - 0.4) * r * 0.8, Math.max(0.9, r * 0.19), css([0xfdf0f8, 0xe88cb8, 0xb49cf0][i % 3]));
  }
}

/** The outline of the rock under an island: deepest near the middle, in blunt steps, never a sharp spike. */
function keel(x0: number, x1: number, y: number, depth: number, seed: number): Pts {
  const rand = random(seed);
  const w = x1 - x0;
  const n = Math.max(7, Math.round(w / 26));
  const list: Pts = [[x0, y], [x1, y]];
  for (let i = n; i >= 0; i--) {
    const u = (i / n) * 2 - 1;
    const d = depth * (1 - Math.abs(u) ** 1.7) * (0.72 + rand() * 0.34) + depth * 0.1;
    const x = (x0 + x1) / 2 + u * w * 0.485;
    list.push([x + w * 0.012, y + d], [x - w * 0.014, y + d * (0.9 + rand() * 0.12)]);
  }
  return list;
}

/** A floating island: turf above, layered rock below, and roots trailing in the air. x is the middle, y the turf. */
export function island(c: C, x: number, y: number, w: number, depth: number, seed: number, tones: StoneTones = ISLE_ROCK, turf = 9): void {
  const rand = random(seed + 50);
  const [x0, x1] = [x - w / 2, x + w / 2];
  const n = Math.round(w / 26);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const from = y + depth * (1 - Math.abs(u * 2 - 1) ** 1.7) * 0.66;
    strand(c, x0 + w * u, from, depth * (0.22 + rand() * 0.3), mix(tones.dark, 0x8a5a68, 0.3), seed + i, i % 3 === 1 ? TURF[1] : undefined);
  }
  strata(c, keel(x0, x1, y, depth, seed), tones, seed, Math.max(6, depth * 0.1));
  turfEdge(c, x0 - turf * 0.3, x1 + turf * 0.3, y, seed + 3, turf);
}

/** A tall pillar of rock with a mossy crown and ledges, its foot lost in cloud. */
function pillar(c: C, x: number, top: number, half: number, base: number, seed: number, tones: StoneTones, moss: readonly number[] | null, turf = 7): void {
  const rand = random(seed);
  const h = base - top;
  const side = (s: number): Pts => {
    const list: Pts = [];
    for (const t of [0, 0.05, 0.16, 0.2, 0.38, 0.43, 0.64, 0.7, 1]) list.push([x + s * half * (0.8 + t * 0.35 + (rand() - 0.5) * 0.26), top + h * t]);
    return list;
  };
  const [l, r] = [side(-1), side(1)];
  strata(c, [...[...l].reverse(), ...r], tones, seed, Math.max(5, half * 0.2));
  if (!moss) return;
  const clumps: [number, number, number][] = [];
  for (let dx = -half * 0.82; dx <= half * 0.82; dx += turf * 0.9) clumps.push([x + dx, top + 1 + rand() * 2, turf * (0.7 + rand() * 0.5)]);
  for (const [px, py] of [l[3], r[5], r[2]]) clumps.push([px, py, turf * 0.8], [px + (px < x ? turf : -turf), py + 1, turf * 0.7]);
  foliage(c, clumps, moss, seed + 1, Math.max(2, turf * 0.32));
}

/** A tree leaning in the wind, flat crowned, in leaf or in blossom. x is the foot. */
export function windTree(c: C, x: number, base: number, h: number, lean: number, seed: number, tones: readonly number[] = TURF, leaf = 3.2): void {
  const [dark, light] = [TIMBER.dark, 0xb88470];
  const tip = x + lean * h;
  const cy = base - h * 0.7;
  limb(c, x, base + 2, h * 0.12, x + lean * h * 0.62, cy + h * 0.08, h * 0.06, lean * h * -0.12, dark, light);
  limb(c, x + lean * h * 0.4, base - h * 0.42, h * 0.05, x - h * 0.16, cy + h * 0.02, h * 0.03, -3, dark, light);
  limb(c, x + lean * h * 0.5, base - h * 0.5, h * 0.05, tip + h * 0.24, cy, h * 0.03, 3, dark, light);
  const r = h * 0.2;
  foliage(c, [
    [x - h * 0.17, cy, r * 0.8], [tip - h * 0.12, cy - r * 0.6, r], [tip + h * 0.12, cy - r * 0.72, r * 1.05], [tip + h * 0.3, cy - r * 0.05, r * 0.78],
    [tip - h * 0.02, cy + r * 0.1, r * 0.8], [tip + h * 0.02, cy - r * 1.2, r * 0.72],
  ], tones, seed, leaf);
}

/** A small round tower house with a pointed cap, white walls and lit windows. x is the middle. */
export function capHouse(c: C, x: number, base: number, w: number, h: number, roof: number, warm: number, door = true): void {
  const top = base - h;
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, 0x7a6aa8], [0.45, 0xd8c4d8], [0.8, 0xfff0e4], [1, 0xffe0c4]]);
  path(c, [[x - w * 0.46, top], [x + w * 0.46, top], [x + w * 0.52, base], [x - w * 0.52, base]]);
  c.fill();
  c.fillStyle = css(DUSK, 0.12);
  for (let y = top + 6, k = 0; y < base; y += 7, k++) for (let px = x - w * 0.4 + (k % 2) * 6; px < x + w * 0.36; px += 13) c.fillRect(px, y, 8, 2);
  c.fillStyle = css(DUSK, 0.34);
  c.fillRect(x - w * 0.46, top, w * 0.92, Math.max(3, h * 0.08));
  const rise = w * 0.95;
  c.beginPath();
  c.moveTo(x - w * 0.68, top + 3);
  c.quadraticCurveTo(x - w * 0.24, top - rise * 0.32, x, top - rise);
  c.quadraticCurveTo(x + w * 0.24, top - rise * 0.32, x + w * 0.68, top + 3);
  c.quadraticCurveTo(x, top + w * 0.14, x - w * 0.68, top + 3);
  c.closePath();
  c.fillStyle = gradient(c, x - w * 0.68, 0, x + w * 0.68, 0, [[0, mix(roof, DUSK, 0.55)], [0.5, roof], [1, mix(roof, SUNLIT, 0.45)]]);
  c.fill();
  c.strokeStyle = css(mix(roof, DUSK, 0.5), 0.5);
  c.lineWidth = 1.1;
  for (const t of [0.3, 0.55, 0.78]) {
    c.beginPath();
    c.moveTo(x - w * 0.66 * t ** 1.5, top - rise * (1 - t));
    c.quadraticCurveTo(x, top - rise * (1 - t) + w * 0.08, x + w * 0.66 * t ** 1.5, top - rise * (1 - t));
    c.stroke();
  }
  const s = Math.max(5, w * 0.2);
  for (const [wx, wy] of h > w * 1.5 ? [[-0.16, 0.24], [0.18, 0.46]] : [[-0.2, 0.32]]) pane(c, x + w * wx, top + h * wy, s, warm);
  if (door) archDoor(c, x + w * 0.1, base, Math.max(8, w * 0.28), Math.max(14, Math.min(h * 0.5, w * 0.6)), warm, 0x3a2c58);
}

/** A small lit window, taller than wide with a cross bar, so it never looks like a coin. */
export function pane(c: C, x: number, y: number, w: number, warm: number): void {
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(c, x, y + w * 0.7, w * 2.2, 0xff7a4c, 0.42);
  c.restore();
  roundRect(c, x - w / 2 - 1.4, y - 1.4, w + 2.8, w * 1.5 + 2.8, w * 0.5);
  c.fillStyle = css(0x4a3664);
  c.fill();
  roundRect(c, x - w / 2, y, w, w * 1.5, w * 0.45);
  c.fillStyle = gradient(c, 0, y, 0, y + w * 1.5, [[0, 0xffe6cc], [1, mix(warm, 0xe07860, 0.35)]]);
  c.fill();
  c.fillStyle = css(0x4a3664, 0.9);
  c.fillRect(x - 0.6, y, 1.2, w * 1.5);
  c.fillRect(x - w / 2, y + w * 0.7, w, 1.2);
}

/** A hot-air balloon with broad stripes and a basket. x is the middle, y the top. */
export function airBalloon(c: C, x: number, y: number, r: number, a: number, b: number): void {
  const foot = y + r * 2.5;
  const shape = (): void => {
    c.beginPath();
    c.moveTo(x - r * 0.24, foot);
    c.bezierCurveTo(x - r * 0.5, y + r * 1.9, x - r, y + r * 1.6, x - r, y + r);
    c.arc(x, y + r, r, Math.PI, 0);
    c.bezierCurveTo(x + r, y + r * 1.6, x + r * 0.5, y + r * 1.9, x + r * 0.24, foot);
    c.closePath();
  };
  shape();
  c.save();
  c.fillStyle = css(a);
  c.fill();
  c.clip();
  // Gores: stripes that narrow towards the sides.
  for (let i = 0; i < 7; i++) {
    if (i % 2 === 0) continue;
    const [u0, u1] = [Math.sin(((i / 7) * 2 - 1) * 1.45), Math.sin((((i + 1) / 7) * 2 - 1) * 1.45)];
    c.beginPath();
    c.moveTo(x, y - 2);
    c.quadraticCurveTo(x + u0 * r * 1.28, y + r * 0.8, x + u0 * r * 0.3, foot);
    c.lineTo(x + u1 * r * 0.3, foot);
    c.quadraticCurveTo(x + u1 * r * 1.28, y + r * 0.8, x, y - 2);
    c.fillStyle = css(b);
    c.fill();
  }
  // A band of small triangles around the widest part.
  c.fillStyle = css(mix(a, DUSK, 0.35), 0.8);
  for (let k = -3; k <= 3; k++) {
    const px = x + Math.sin(k * 0.42) * r;
    path(c, [[px - r * 0.14, y + r * 1.12], [px + r * 0.14, y + r * 1.12], [px, y + r * 1.32]]);
    c.fill();
  }
  c.fillStyle = gradient(c, x - r, 0, x + r, 0, [[0, DUSK, 0.62], [0.42, DUSK, 0.12], [0.7, SUNLIT, 0.06], [1, SUNLIT, 0.5]]);
  c.fillRect(x - r, y, r * 2, r * 2.6);
  c.fillStyle = gradient(c, 0, y + r, 0, foot, [[0, DUSK, 0], [1, DUSK, 0.4]]);
  c.fillRect(x - r, y, r * 2, r * 2.6);
  c.restore();
  shape();
  c.strokeStyle = css(edge(a, 0.5), 0.6);
  c.lineWidth = Math.max(1, r * 0.03);
  c.stroke();
  const by = foot + r * 0.42;
  c.lineWidth = Math.max(1, r * 0.035);
  c.strokeStyle = css(0x5a3f60);
  c.beginPath();
  for (const s of [-1, -0.3, 0.3, 1]) {
    c.moveTo(x + s * r * 0.22, foot);
    c.lineTo(x + s * r * 0.2, by);
  }
  c.stroke();
  basket(c, x, by, r * 0.52, r * 0.42);
}

function basket(c: C, x: number, y: number, w: number, h: number): void {
  roundRect(c, x - w / 2, y, w, h, w * 0.16);
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, 0x6a4458], [0.6, 0xb07c62], [1, 0xe8b894]]);
  c.fill();
  c.fillStyle = css(DUSK, 0.26);
  for (let k = 0; k * 4 < h - 3; k++) for (let px = x - w / 2 + (k % 2) * 3; px < x + w / 2 - 2; px += 6) c.fillRect(px, y + 3 + k * 4, 3, 2);
  roundRect(c, x - w / 2 - 1.5, y - 1, w + 3, Math.max(2.4, h * 0.18), 1.4);
  c.fillStyle = css(0xd8a888);
  c.fill();
}

/** A diamond kite with a tail of bows. Drawn from its top corner. */
export function skyKite(c: C, x: number, y: number, half: number, tail: number, a: number, b: number): void {
  const wide = y + half * 0.9;
  const foot = y + half * 2.5;
  for (const [shape, colour] of [
    [[[x, y], [x, wide], [x - half, wide]], mix(a, DUSK, 0.24)], [[[x, y], [x + half, wide], [x, wide]], mix(b, WHITE, 0.1)],
    [[[x - half, wide], [x, wide], [x, foot]], mix(b, DUSK, 0.26)], [[[x, wide], [x + half, wide], [x, foot]], mix(a, SUNLIT, 0.2)],
  ] as [Pts, number][]) {
    path(c, shape);
    c.fillStyle = css(colour);
    c.fill();
  }
  c.strokeStyle = css(0xfdf0ea, 0.9);
  c.lineWidth = Math.max(1.4, half * 0.06);
  c.lineJoin = 'round';
  path(c, [[x, y], [x + half, wide], [x, foot], [x - half, wide]]);
  c.stroke();
  const at = (t: number): [number, number] => [x - Math.sin(t * 6.5) * half * 0.42 - t * half * 0.4, foot + t * tail];
  c.strokeStyle = css(0x5a4a80, 0.8);
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
  c.stroke();
  const s = half * 0.2;
  for (let i = 1; i <= 4; i++) {
    const [px, py] = at(i / 4.2);
    c.fillStyle = css(SAILS[i % 4]);
    for (const d of [-1, 1]) {
      path(c, [[px + d * s, py - s * 0.6], [px, py], [px + d * s, py + s * 0.6]]);
      c.fill();
    }
  }
}

/** A wind sock on its ring, blowing to the right. */
export function sock(c: C, x: number, y: number, len: number, wide: number, a: number, b: number): void {
  const n = 6;
  const at = (t: number): [number, number, number] => [x + len * t, y + Math.sin(t * 2.6) * len * 0.1 + t * t * len * 0.1, wide * (1 - t * 0.5)];
  for (let i = 0; i < n; i++) {
    const [x0, y0, w0] = at(i / n);
    const [x1, y1, w1] = at((i + 1) / n);
    path(c, [[x0, y0 - w0 / 2], [x1 + 0.5, y1 - w1 / 2], [x1 + 0.5, y1 + w1 / 2], [x0, y0 + w0 / 2]]);
    const tone = i % 2 ? b : a;
    c.fillStyle = gradient(c, 0, y0 - w0 / 2, 0, y0 + w0 / 2, [[0, mix(tone, WHITE, 0.3)], [0.4, tone], [1, mix(tone, DUSK, 0.45)]]);
    c.fill();
  }
  ellipse(c, x, y, wide * 0.2, wide * 0.53, css(0x4a3664));
  ellipse(c, x + 0.6, y, wide * 0.1, wide * 0.4, css(mix(a, DUSK, 0.6)));
}

/** A plank bridge on two ropes. */
function ropeWalk(c: C, x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 7);
  c.strokeStyle = css(0x7a5464);
  c.lineWidth = 1.6;
  for (const up of [0, 15]) {
    c.beginPath();
    for (let i = 0; i <= 20; i++) c.lineTo(at(i / 20)[0], at(i / 20)[1] - up);
    c.stroke();
  }
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i / n);
    c.fillStyle = css(i % 3 ? 0xb07c66 : 0xd8a484);
    c.fillRect(x - 2.4, y - 1, 5, 4);
    if (i % 3 === 0) {
      c.fillStyle = css(0x7a5464, 0.8);
      c.fillRect(x - 0.6, y - 15, 1.2, 15);
    }
  }
}

export const SKY_LAYERS: Painter[] = [
  (c, p) => {
    // Far pillars of rock standing out of lilac haze, and small islands between them.
    const rock: StoneTones = { dark: 0x9484c4, mid: 0xb49cd0, light: 0xf0c4d0 };
    for (const [x, top, half, seed] of [[70, 74, 22, 3], [122, 128, 16, 5], [300, 104, 18, 8], [470, 58, 26, 11], [524, 116, 17, 14], [700, 92, 20, 17], [872, 66, 24, 20], [930, 122, 15, 23]] as const) {
      put(c, x, half * 2, (c) => pillar(c, 0, top, half, 246, seed, rock, [0x7f8fb8, 0x8fb0b0, 0xa8c8a8, 0xd8dcb0], 5));
    }
    for (const [x, y, w, seed] of [[200, 92, 74, 31], [390, 138, 56, 34], [610, 76, 82, 37], [790, 130, 60, 40]] as const) {
      put(c, x, w, (c) => {
        island(c, 0, y, w, w * 0.42, seed, rock, 4.5);
        spill(c, w * 0.22, y + 2, 5, 64, seed, 0.7);
      });
    }
    const rand = random(12);
    for (let i = 0; i < 13; i++) put(c, i * 80 + rand() * 30, 110, (c) => cloudHeap(c, 0, 216 + (i % 3) * 12, 150 + rand() * 50, 40 + rand() * 26, 0xb49cd4, 0xffdcd4, i + 5, true));
    c.fillStyle = gradient(c, 0, 206, 0, LAYER_H, [[0, 0xc4a4d4], [1, p.haze]]);
    c.fillRect(0, 214, LAYER_W, LAYER_H - 214);
    mist(c, 0xe8b4cc, 130, 0.45);
  },
  (c) => {
    // Islands in the middle distance: a village on one, falls from another, a rope walk between them.
    const rock: StoneTones = { dark: 0x64549a, mid: 0x907cb4, light: 0xe8b0b8 };
    const y = (x: number): number => ridgeY(x, 150, 10, 2, 0.4);
    for (const [x, top, half, seed] of [[40, 66, 24, 4], [604, 48, 28, 9], [660, 112, 20, 13], [900, 84, 22, 19]] as const) put(c, x, 60, (c) => pillar(c, 0, top, half, 240, seed, rock, TURF, 7));
    put(c, 280, 130, (c) => {
      island(c, 0, 118, 210, 74, 21, rock, 7);
      for (const [x, w, h, k] of [[-66, 22, 26, 0], [-36, 26, 40, 2], [-4, 22, 30, 3], [30, 24, 22, 0]] as const) capHouse(c, x, 116, w, h, SAILS[k], 0xffb070, false);
      windTree(c, 66, 118, 52, 0.12, 5, BLOSSOM, 2.4);
      spill(c, 84, 120, 11, 96, 6);
    });
    put(c, 470, 90, (c) => {
      island(c, 0, 92, 104, 52, 25, rock, 6.5);
      windTree(c, -18, 91, 50, 0.16, 8, TURF, 2.4);
      windTree(c, 22, 92, 38, 0.2, 9, TURF, 2.4);
    });
    put(c, 780, 100, (c) => {
      island(c, 0, 128, 150, 60, 28, rock, 7);
      windTree(c, -36, 127, 58, 0.14, 12, BLOSSOM, 2.4);
      capHouse(c, 14, 126, 28, 50, SAILS[2], 0xffb070, false);
      spill(c, -62, 130, 9, 78, 16);
    });
    const rand = random(9);
    for (let i = 0; i < 15; i++) {
      const x = i * 70 + rand() * 24;
      put(c, x, 120, (c) => cloudHeap(c, 0, y(x) + 62 + (i % 2) * 8, 150 + rand() * 50, 42 + rand() * 24, 0x9a84c4, 0xf8c4cc, i + 40, true));
    }
    c.fillStyle = gradient(c, 0, 200, 0, LAYER_H, [[0, 0xa88ccc], [1, 0x9078bc]]);
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 8) c.lineTo(x, y(x) + 56);
    c.lineTo(LAYER_W, LAYER_H);
    c.fill();
    mist(c, 0xd8a0cc, 165, 0.3);
  },
  (c) => {
    // Nearer cloud tops with rock and trees standing out of them.
    const rock: StoneTones = { dark: 0x50448c, mid: 0x7a68a8, light: 0xd8a0b4 };
    const y = (x: number): number => ridgeY(x, 158, 9, 3, 1);
    for (const [x, top, half, seed] of [[160, 78, 30, 6], [214, 116, 24, 10], [540, 92, 28, 15], [830, 70, 32, 22], [890, 120, 24, 26]] as const) {
      put(c, x, 80, (c) => {
        pillar(c, 0, top, half, 240, seed, rock, TURF, 8);
        if (seed % 4 === 2) windTree(c, -4, top + 2, 54, 0.14, seed, seed === 10 ? BLOSSOM : TURF, 2.6);
      });
    }
    const rand = random(29);
    for (let i = 0; i < 14; i++) {
      const x = i * 74 + rand() * 26;
      put(c, x, 130, (c) => cloudHeap(c, 0, y(x) + 42, 160 + rand() * 60, 46 + rand() * 28, 0x7e6cb4, 0xdca4c4, i + 70, true));
    }
    c.fillStyle = css(0x7e6cb4);
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 8) c.lineTo(x, y(x) + 36);
    c.lineTo(LAYER_W, LAYER_H);
    c.fill();
    mist(c, 0x9a7cc4, 180, 0.3);
  },
  (c, p) => {
    // The nearest bank lies in violet shade, with only its tops catching the light.
    const rand = random(53);
    const y = (x: number): number => ridgeY(x, 158, 6, 2, 2);
    for (let i = 0; i < 17; i++) {
      const x = i * 60 + rand() * 24;
      put(c, x, 120, (c) => cloudHeap(c, 0, y(x) + 34, 130 + rand() * 60, 38 + rand() * 26, 0x65569e, 0xb48cc0, i + 110, true));
    }
    for (let i = 0; i < 15; i++) {
      const x = 30 + i * 68 + rand() * 24;
      put(c, x, 130, (c) => cloudHeap(c, 0, y(x) + 62, 150 + rand() * 60, 40 + rand() * 18, 0x5c4e98, 0x9a7cbc, i + 140, true));
    }
    c.fillStyle = gradient(c, 0, 186, 0, LAYER_H, [[0, 0x5e5099], [1, p.close]]);
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 8) c.lineTo(x, y(x) + 52);
    c.lineTo(LAYER_W, LAYER_H);
    c.fill();
  },
];

/** A spire of rock with steps winding up it to a round house, lamps all the way. */
const spireHome: Draw = (c, p, w, h) => {
  const x = w * 0.5;
  const top = h * 0.36;
  pillar(c, x + w * 0.29, h * 0.62, 34, h + 10, 31, ISLE_ROCK, TURF, 10);
  windTree(c, x + w * 0.29, h * 0.62, 74, 0.16, 6, BLOSSOM, 3);
  const pts: Pts = [[x - 92, h + 6], [x - 78, h * 0.82], [x - 58, h * 0.7], [x - 62, h * 0.6], [x - 46, h * 0.5], [x - 54, h * 0.42], [x - 60, top], [x + 60, top], [x + 54, h * 0.44], [x + 48, h * 0.54], [x + 60, h * 0.64], [x + 64, h * 0.74], [x + 82, h * 0.86], [x + 96, h + 6]];
  strata(c, pts, ISLE_ROCK, 12, 12);
  // Stairs cut round the rock: each turn climbs from one side to the other.
  for (const [x0, y0, x1, y1] of [[-82, 0.93, 70, 0.78], [58, 0.7, -56, 0.6], [-48, 0.53, 50, 0.45]] as const) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const [sx, sy] = [x + x0 + (x1 - x0) * t, h * (y0 + (y1 - y0) * t) + Math.sin(t * Math.PI) * 9];
      c.fillStyle = css(DUSK, 0.5);
      c.fillRect(sx - 8, sy + 3, 17, 7);
      c.fillStyle = gradient(c, sx - 8, 0, sx + 9, 0, [[0, 0x9a80ac], [1, 0xf8d0bc]]);
      c.fillRect(sx - 8, sy, 17, 4.5);
      if (i % 5 === 2) lantern(c, sx, sy - 9, p.warm, 3.4);
    }
  }
  pane(c, x - 12, h * 0.655, 11, p.warm);
  pane(c, x + 26, h * 0.55, 10, p.warm);
  archDoor(c, x + 4, h - 10, 32, 56, p.warm, 0x3a2c58);
  turfEdge(c, x - 72, x + 72, top + 2, 8, 11);
  capHouse(c, x - 6, top, 62, 58, SAILS[0], p.warm);
  capHouse(c, x + 38, top + 1, 30, 34, SAILS[2], p.warm, false);
  windTree(c, x - 46, top + 2, 62, -0.12, 14, TURF, 3);
  c.fillStyle = css(TIMBER.dark);
  c.fillRect(x - 7.2, top - 142, 2.4, 28);
  sock(c, x - 5, top - 138, 36, 11, SAILS[3], SAILS[1]);
  for (let i = 0; i < 9; i++) strand(c, x - 60 + i * 15, top + 6, 26 + ((i * 17) % 30), 0x3a7058, i + 2, TURF[i % 2 ? 1 : 2]);
  cloudHeap(c, x - 40, h + 6, 210, 44, 0x9a80c0, 0xf4c0cc, 3, true);
  cloudHeap(c, x + 76, h + 8, 190, 36, 0x9078b8, 0xe8b0c8, 9, true);
};

/** A broad island with a pool that spills over both sides. */
const fallsIsle: Draw = (c, p, w, h) => {
  const y = h * 0.4;
  spill(c, w * 0.83, y + 12, 30, h * 0.56, 4);
  island(c, w * 0.5, y, w * 0.9, h * 0.42, 17, ISLE_ROCK, 13);
  spill(c, w * 0.25, y + 4, 40, h * 0.6, 9);
  // The pool, and the lip each fall runs over.
  ellipse(c, w * 0.27, y - 1, 54, 7, gradient(c, 0, y - 8, 0, y + 6, [[0, 0x5fa8dc], [1, 0xd4f0fc]]));
  c.fillStyle = css(WHITE, 0.7);
  for (let i = 0; i < 6; i++) c.fillRect(w * 0.27 - 40 + i * 13, y - 3 + (i % 3) * 2, 9, 1.4);
  windTree(c, w * 0.12, y, 104, -0.08, 5, BLOSSOM, 3.4);
  windTree(c, w * 0.72, y, 138, 0.12, 7, TURF, 3.8);
  windTree(c, w * 0.88, y + 2, 82, 0.18, 11, BLOSSOM, 3.2);
  capHouse(c, w * 0.52, y, 50, 62, SAILS[2], p.warm);
  capHouse(c, w * 0.44, y + 1, 30, 32, SAILS[0], p.warm, false);
  bunting(c, w * 0.52 + 22, y - 48, w * 0.72, y - 58, 8, [SAILS[0], SAILS[3], SAILS[1]], 8);
  // A cave with a lamp in the underside.
  archDoor(c, w * 0.52, y + h * 0.22, 30, 40, p.warm, 0x3a2c58);
  c.fillStyle = css(0xd8a08c);
  c.fillRect(w * 0.52 - 28, y + h * 0.22, 56, 5);
  lantern(c, w * 0.52 + 32, y + h * 0.17, p.warm, 4);
};

/** Three islands stepped like stairs, joined by rope walks, each with homes on it. */
const isleVillage: Draw = (c, p, w, h) => {
  const list = [[0.2, 0.62, 0.38, 0.24, 41], [0.53, 0.42, 0.36, 0.27, 44], [0.83, 0.6, 0.32, 0.22, 47]] as const;
  for (const [x, y, iw, d, seed] of list) island(c, w * x, h * y, w * iw, h * d, seed, ISLE_ROCK, 11);
  spill(c, w * 0.6, h * 0.43, 20, h * 0.42, 3);
  capHouse(c, w * 0.12, h * 0.62, 44, 50, SAILS[3], p.warm);
  capHouse(c, w * 0.21, h * 0.62, 36, 74, SAILS[0], p.warm, false);
  windTree(c, w * 0.31, h * 0.62, 72, 0.1, 5, TURF, 3);
  capHouse(c, w * 0.46, h * 0.42, 52, 94, SAILS[2], p.warm);
  capHouse(c, w * 0.56, h * 0.42, 40, 52, SAILS[0], p.warm);
  windTree(c, w * 0.65, h * 0.425, 66, 0.14, 9, BLOSSOM, 3);
  capHouse(c, w * 0.8, h * 0.6, 48, 58, SAILS[0], p.warm);
  windTree(c, w * 0.92, h * 0.6, 80, 0.06, 13, TURF, 3);
  ropeWalk(c, w * 0.375, h * 0.62, w * 0.37, h * 0.47, 0);
  ropeWalk(c, w * 0.34, h * 0.6, w * 0.4, h * 0.44, 5);
  ropeWalk(c, w * 0.69, h * 0.43, w * 0.71, h * 0.58, 5);
  bunting(c, w * 0.24, h * 0.42, w * 0.42, h * 0.24, 14, [SAILS[0], SAILS[1], SAILS[3], SAILS[2]], 9);
  bunting(c, w * 0.51, h * 0.24, w * 0.78, h * 0.44, 14, [SAILS[2], SAILS[1], SAILS[0]], 9);
};

/** Two leaning pillars that meet in an arch over open air, hung with vines. */
const skyArch: Draw = (c, p, w, h) => {
  const hole: Pts = [[w * 0.3, h + 8], [w * 0.31, h * 0.66], [w * 0.36, h * 0.46], [w * 0.47, h * 0.36], [w * 0.6, h * 0.38], [w * 0.69, h * 0.5], [w * 0.72, h * 0.7], [w * 0.74, h + 8]];
  strata(c, [[w * 0.02, h + 8], [w * 0.07, h * 0.7], [w * 0.06, h * 0.5], [w * 0.14, h * 0.32], [w * 0.28, h * 0.2], [w * 0.5, h * 0.17], [w * 0.74, h * 0.2], [w * 0.88, h * 0.34], [w * 0.92, h * 0.52], [w * 0.9, h * 0.72], [w * 0.98, h + 8], ...[...hole].reverse()], ISLE_ROCK, 23, 13);
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const x = w * (0.33 + 0.37 * t);
    const y = h * (0.42 - Math.sin(t * Math.PI) * 0.07 + Math.abs(t - 0.5) * 0.1);
    strand(c, x, y, 34 + ((i * 37) % 70), 0x3a7058, i + 5, TURF[i % 3 ? 1 : 2]);
  }
  turfEdge(c, w * 0.17, w * 0.86, h * 0.205, 4, 13, 12);
  windTree(c, w * 0.3, h * 0.19, 78, -0.06, 8, BLOSSOM, 3.2);
  windTree(c, w * 0.7, h * 0.19, 66, 0.16, 12, TURF, 3);
  foliage(c, [[w * 0.07, h * 0.52, 12], [w * 0.12, h * 0.54, 10], [w * 0.9, h * 0.53, 12], [w * 0.86, h * 0.55, 9], [w * 0.31, h * 0.68, 9], [w * 0.74, h * 0.72, 9]], TURF, 6, 3);
  pane(c, w * 0.17, h * 0.42, 13, p.warm);
  pane(c, w * 0.84, h * 0.44, 12, p.warm);
  archDoor(c, w * 0.18, h * 0.78, 30, 50, p.warm, 0x3a2c58);
  c.fillStyle = css(0xd8a08c);
  c.fillRect(w * 0.18 - 26, h * 0.78, 54, 5);
  lantern(c, w * 0.18 + 28, h * 0.7, p.warm, 4.4);
  cloudHeap(c, w * 0.2, h + 8, 190, 48, 0x9a80c0, 0xf4c0cc, 5, true);
  cloudHeap(c, w * 0.84, h + 8, 170, 42, 0x9078b8, 0xe8b0c8, 7, true);
};

/** A landing stage high on a rock, with a balloon tied up at it and crates waiting. */
const balloonDock: Draw = (c, p, w, h) => {
  airBalloon(c, w * 0.72, 6, 62, SAILS[0], SAILS[1]);
  pillar(c, w * 0.3, h * 0.5, 60, h + 10, 52, ISLE_ROCK, TURF, 12);
  // The stage reaches out over open air on long braces.
  const deck = h * 0.62;
  c.strokeStyle = css(TIMBER.dark);
  c.lineWidth = 5;
  c.beginPath();
  for (const dx of [0.52, 0.68, 0.82]) {
    c.moveTo(w * 0.4, deck + 62);
    c.lineTo(w * dx, deck + 6);
  }
  c.stroke();
  c.fillStyle = gradient(c, w * 0.3, 0, w * 0.94, 0, [[0, TIMBER.dark], [1, 0xe0a884]]);
  c.fillRect(w * 0.34, deck, w * 0.6, 9);
  c.fillStyle = css(DUSK, 0.4);
  for (let x = w * 0.36; x < w * 0.93; x += 15) c.fillRect(x, deck + 1, 1.4, 8);
  c.strokeStyle = css(0xa8765f);
  c.lineWidth = 2.4;
  c.beginPath();
  for (let x = w * 0.42; x < w * 0.95; x += 21) {
    c.moveTo(x, deck);
    c.lineTo(x, deck - 18);
  }
  c.stroke();
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(w * 0.42, deck - 16);
  c.lineTo(w * 0.94, deck - 16);
  c.moveTo(w * 0.72 - 14, 200);
  c.lineTo(w * 0.62, deck - 14);
  c.moveTo(w * 0.72 + 14, 200);
  c.lineTo(w * 0.84, deck - 14);
  c.stroke();
  for (const [x, s, k] of [[0.5, 17, 0], [0.56, 13, 1], [0.505, 12, 2]] as const) {
    const y = deck - s - (k === 2 ? 17 : 0);
    c.fillStyle = gradient(c, w * x, 0, w * x + s, 0, [[0, 0x7a5060], [1, 0xd8a080]]);
    c.fillRect(w * x, y, s, s);
    c.strokeStyle = css(0x5a3a50);
    c.lineWidth = 1.4;
    c.strokeRect(w * x, y, s, s);
  }
  capHouse(c, w * 0.26, h * 0.5, 58, 62, SAILS[3], p.warm);
  windTree(c, w * 0.42, h * 0.505, 58, 0.14, 4, TURF, 3);
  pane(c, w * 0.24, h * 0.66, 12, p.warm);
  archDoor(c, w * 0.3, h * 0.88, 28, 46, p.warm, 0x3a2c58);
  c.fillStyle = css(0xd8a08c);
  c.fillRect(w * 0.3 - 26, h * 0.88, 52, 5);
  lantern(c, w * 0.94, deck - 26, p.warm, 4);
  cloudHeap(c, w * 0.32, h + 6, 230, 46, 0x9a80c0, 0xf4c0cc, 11, true);
};

/** A small island drifting on its own. */
const skyIslet: Draw = (c, p, w, h) => {
  const y = h * 0.44;
  island(c, w * 0.5, y, w * 0.86, h * 0.36, 61, ISLE_ROCK, 10);
  windTree(c, w * 0.36, y, 74, -0.1, 3, TURF, 3);
  windTree(c, w * 0.7, y + 1, 54, 0.18, 6, BLOSSOM, 2.8);
  capHouse(c, w * 0.52, y, 30, 34, SAILS[0], p.warm);
  spill(c, w * 0.8, y + 5, 13, h * 0.5, 8);
};

export const SKY_LANDMARKS = {
  spireHome: { w: 320, h: 420, draw: spireHome },
  fallsIsle: { w: 420, h: 380, draw: fallsIsle },
  isleVillage: { w: 460, h: 380, draw: isleVillage },
  skyArch: roomy(390, 390, 10, 46, skyArch),
  balloonDock: { w: 330, h: 400, draw: balloonDock },
  skyIslet: { w: 170, h: 190, draw: skyIslet },
  roseBalloon: { w: 120, h: 190, draw: (c, _p, w) => airBalloon(c, w / 2, 6, 50, SAILS[3], SAILS[1]) },
  violetBalloon: { w: 100, h: 160, draw: (c, _p, w) => airBalloon(c, w / 2, 5, 42, SAILS[2], 0xf0c0c8) },
} satisfies Record<string, Landmark>;

export const SKY_AIR = 0x9478c4;

/** One lump of the rock that hangs under a walkable island. Several stand side by side. */
export function paintKeel(c: C, w: number, h: number, seed: number): void {
  const tones: StoneTones = { dark: 0x342a5c, mid: 0x6e568a, light: 0xc48a9c };
  const rand = random(seed);
  for (let i = 0; i < 7; i++) strand(c, w * (0.16 + i * 0.11), h * (0.3 + Math.sin(((i + 1) / 8) * Math.PI) * 0.36), h * (0.16 + rand() * 0.14), 0x5a4468, seed + i, i % 3 ? undefined : TURF[1]);
  strata(c, keel(4, w - 4, 0, h * 0.72, seed), tones, seed, 11);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = gradient(c, 0, 0, 0, h * 0.4, [[0, DEEP, 0.55], [1, DEEP, 0]]);
  c.fillRect(0, 0, w, h * 0.4);
  c.restore();
}
