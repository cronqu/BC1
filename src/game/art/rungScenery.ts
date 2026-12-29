/**
 * The Ladder world, Rungtown: a town that ran out of street and kept building upward. Stilt houses, water tanks,
 * scaffolds and roof gardens stand on each other's shoulders on a bright, breezy morning.
 * Light comes from the right. Behind the play layer the town is cool and airy, in aqua, cream and soft terracotta,
 * so honey-coloured ladders, coins and hazards stand clear in front of it. No gold and no hazard red.
 */
import { circle, css, ellipse, foliage, gradient, limb, path, random, roundRect, type C } from './canvas';
import { archDoor, awning, bunting, DEEP, LAYER_H, LAYER_W, land, mist, put, ridgeY, roomy, WHITE, type Landmark, type Painter } from './sceneryKit';
import { edge, mix } from './style';

type Pts = [number, number][];

export const NAVY = 0x1f3a5c;
const SUNLIT = 0xffecc8;
/** From deep shade to the brightest leaf. */
export const POT_LEAVES = [0x1d5a58, 0x2f8c62, 0x74c062, 0xd8f09a] as const;
export const CLAY = 0xc26a50;
export const TEAL = 0x238a88;
export const PAINTS = [0xf4e6cc, 0xa6d4c8, 0xecbca4, 0xa9cce0, 0xd6dcc0] as const;
export const TILES = [0xc0664e, 0x2f8486, 0xb25a54, 0x4d7596] as const;
/** Flags, washing and awnings. */
export const BREEZE = [0x238a88, 0xf6ead4, 0xd87868, 0x4f86b8, 0x8a70b4] as const;
export const BEAM = 0x9a6a54;

export const lit = (c: C, x: number, w: number, colour: number, deep = 0.4): CanvasGradient =>
  gradient(c, x, 0, x + w, 0, [[0, mix(colour, NAVY, deep)], [0.5, colour], [1, mix(colour, SUNLIT, 0.42)]]);

function line(c: C, points: Pts, colour: number, w: number, alpha = 1): void {
  c.strokeStyle = css(colour, alpha);
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

/** A squared timber between two points, lit along one side. */
export function beam(c: C, x0: number, y0: number, x1: number, y1: number, w: number, colour = BEAM): void {
  line(c, [[x0, y0], [x1, y1]], mix(colour, NAVY, 0.62), w + 1.6);
  line(c, [[x0, y0], [x1, y1]], colour, w);
  const upright = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const [dx, dy] = upright ? [w * 0.24, 0] : [0, -w * 0.26];
  line(c, [[x0 + dx, y0 + dy], [x1 + dx, y1 + dy]], mix(colour, SUNLIT, 0.55), Math.max(0.8, w * 0.26));
}

/** A tall window with painted shutters. Never round, so it is never taken for a coin. x is the middle, y the top. */
export function shutters(c: C, x: number, y: number, w: number, paint: number, open = true, box = false): void {
  const h = w * 1.45;
  if (open) {
    for (const s of [-1, 1]) {
      const sx = s < 0 ? x - w * 1.02 : x + w * 0.56;
      roundRect(c, sx, y, w * 0.46, h, 1);
      c.fillStyle = css(s < 0 ? mix(paint, NAVY, 0.2) : mix(paint, WHITE, 0.16));
      c.fill();
      c.fillStyle = css(NAVY, 0.22);
      for (let k = 1; k < 5; k++) c.fillRect(sx + w * 0.07, y + (h * k) / 5, w * 0.32, Math.max(0.6, w * 0.05));
    }
  }
  roundRect(c, x - w * 0.54, y - w * 0.06, w * 1.08, h + w * 0.12, w * 0.1);
  c.fillStyle = css(0xfdf4e2);
  c.fill();
  c.fillStyle = gradient(c, x - w / 2, y, x + w / 2, y + h, [[0, 0x2f6488], [0.6, 0x67a4b8], [1, 0xc8e8e4]]);
  c.fillRect(x - w * 0.42, y + w * 0.05, w * 0.84, h - w * 0.1);
  c.fillStyle = css(0xfdf4e2);
  c.fillRect(x - w * 0.05, y, w * 0.1, h);
  c.fillRect(x - w * 0.42, y + h * 0.46, w * 0.84, w * 0.1);
  if (!box) return;
  roundRect(c, x - w * 0.7, y + h, w * 1.4, w * 0.36, 1.5);
  c.fillStyle = lit(c, x - w * 0.7, w * 1.4, CLAY);
  c.fill();
  foliage(c, [[x - w * 0.45, y + h - w * 0.04, w * 0.24], [x, y + h - w * 0.08, w * 0.28], [x + w * 0.45, y + h - w * 0.04, w * 0.24]], POT_LEAVES, Math.round(x + y) + 3, Math.max(1.4, w * 0.12));
  for (let k = -2; k <= 2; k++) circle(c, x + k * w * 0.24, y + h - w * (0.12 + (k & 1) * 0.12), Math.max(1, w * 0.09), css([0xe88aa0, 0xfdf6ff][k & 1]));
}

/** A pitched roof seen from the side, with rows of round tiles. y is the eaves; x the middle. */
export function tileRoof(c: C, x: number, y: number, half: number, rise: number, colour: number, ridge = 0.62): void {
  const shape = (): void => path(c, [[x - half, y], [x - half * ridge, y - rise], [x + half * ridge, y - rise], [x + half, y], [x + half - 1, y + 3], [x - half + 1, y + 3]]);
  shape();
  c.fillStyle = gradient(c, x - half, y - rise, x + half, y, [[0, mix(colour, NAVY, 0.26)], [0.55, colour], [1, mix(colour, SUNLIT, 0.36)]]);
  c.fill();
  c.save();
  c.clip();
  const s = Math.max(5, rise * 0.2);
  for (let row = 0, py = y - rise + s * 0.6; py < y + 4; py += s * 0.86, row++) {
    c.beginPath();
    for (let px = x - half - s + (row % 2) * s * 0.5; px < x + half + s; px += s) {
      c.moveTo(px, py);
      c.arc(px + s / 2, py, s / 2, Math.PI, 0, true);
    }
    c.strokeStyle = css(mix(colour, NAVY, 0.6), 0.42);
    c.lineWidth = Math.max(0.8, s * 0.12);
    c.stroke();
  }
  c.fillStyle = gradient(c, 0, y - rise * 0.3, 0, y + 3, [[0, NAVY, 0], [1, NAVY, 0.3]]);
  c.fillRect(x - half, y - rise * 0.3, half * 2, rise * 0.4 + 3);
  c.restore();
  roundRect(c, x - half * ridge - 2, y - rise - 2.4, half * ridge * 2 + 4, Math.max(3, rise * 0.13), 1.6);
  c.fillStyle = css(mix(colour, SUNLIT, 0.5));
  c.fill();
}

/** A brick chimney with a clay pot on it. x is the middle, y the foot. */
export function chimney(c: C, x: number, y: number, w: number, h: number, colour = CLAY): void {
  c.fillStyle = lit(c, x - w / 2, w, mix(colour, 0x9a7a88, 0.3));
  c.fillRect(x - w / 2, y - h, w, h);
  c.fillStyle = css(NAVY, 0.16);
  for (let k = 0; k * w * 0.4 < h; k++) c.fillRect(x - w / 2, y - h + k * w * 0.4, w, Math.max(0.8, w * 0.07));
  c.fillStyle = css(mix(colour, SUNLIT, 0.5));
  c.fillRect(x - w * 0.62, y - h - w * 0.14, w * 1.24, w * 0.24);
  path(c, [[x - w * 0.26, y - h - w * 0.1], [x - w * 0.19, y - h - w * 0.62], [x + w * 0.19, y - h - w * 0.62], [x + w * 0.26, y - h - w * 0.1]]);
  c.fillStyle = lit(c, x - w * 0.26, w * 0.52, colour);
  c.fill();
}

export interface TownLook { wall: number; roof: number; paint: number; door?: boolean; boxes?: boolean; flat?: boolean }

/** A tall painted timber house: boards, shutters, a tiled roof with a dormer, and a chimney. x is the middle. */
export function townHouse(c: C, x: number, base: number, w: number, h: number, look: TownLook, seed: number): void {
  const rand = random(seed);
  const { wall, roof, paint } = look;
  const top = base - h;
  const rise = w * 0.36;
  if (!look.flat) chimney(c, x + (rand() > 0.5 ? 0.24 : -0.26) * w, top - rise * 0.5, w * 0.13, rise * 0.95, roof === CLAY ? CLAY : 0xb87864);
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, mix(wall, NAVY, 0.4)], [0.45, mix(wall, NAVY, 0.08)], [1, mix(wall, SUNLIT, 0.4)]]);
  c.fillRect(x - w / 2, top, w, h);
  // Upright boards, a few of them a shade off.
  const board = Math.max(4, w / 13);
  for (let k = 0; k * board < w; k++) {
    c.fillStyle = css(k % 4 === 1 ? WHITE : NAVY, k % 4 === 1 ? 0.12 : 0.03 + rand() * 0.05);
    c.fillRect(x - w / 2 + k * board, top, board, h);
    c.fillStyle = css(NAVY, 0.2);
    c.fillRect(x - w / 2 + k * board, top, 0.9, h);
  }
  const timber = mix(BEAM, wall, 0.12);
  c.fillStyle = css(timber);
  c.fillRect(x - w / 2, base - 3, w, 3);
  for (const s of [-1, 1]) {
    c.fillStyle = css(s < 0 ? mix(timber, NAVY, 0.4) : mix(timber, SUNLIT, 0.3));
    c.fillRect(s < 0 ? x - w / 2 : x + w / 2 - w * 0.05, top, w * 0.05, h);
  }
  const ww = Math.max(5, Math.min(15, w * 0.16));
  const across = Math.max(1, Math.round(w / (ww * 3.3)));
  const storeys = Math.max(1, Math.floor((h - ww * 0.4) / (ww * 2.6)));
  for (let row = 0; row < storeys; row++) {
    const wy = top + ww * 0.7 + row * ((h - ww * 0.5) / storeys);
    for (let i = 0; i < across; i++) {
      const wx = x + (w * (i + 0.5)) / across - w / 2;
      if (look.door && row === storeys - 1 && i === Math.floor(across / 2)) archDoor(c, wx, base, ww * 1.35, Math.min(h * 0.6, ww * 2.4), 0xffb070, mix(paint, NAVY, 0.45));
      else shutters(c, wx, wy, ww, paint, true, look.boxes && (row + i) % 2 === 0);
    }
  }
  c.fillStyle = gradient(c, 0, top, 0, top + h * 0.2, [[0, NAVY, 0.36], [1, NAVY, 0]]);
  c.fillRect(x - w / 2, top, w, h * 0.2);
  if (look.flat) return;
  tileRoof(c, x, top + 2, w * 0.62, rise, roof);
  if (w < 56) return;
  // A dormer with its own little roof.
  const dx = x + w * (rand() > 0.5 ? -0.14 : 0.12);
  c.fillStyle = css(mix(wall, WHITE, 0.2));
  c.fillRect(dx - w * 0.1, top - rise * 0.62, w * 0.2, rise * 0.62);
  shutters(c, dx, top - rise * 0.52, w * 0.09, paint, false);
  path(c, [[dx - w * 0.15, top - rise * 0.58], [dx, top - rise * 1.02], [dx + w * 0.15, top - rise * 0.58]]);
  c.fillStyle = lit(c, dx - w * 0.15, w * 0.3, roof);
  c.fill();
}

/** A deck of boards on two beams, with a rope rail if asked. y is the walking line. */
export function deck(c: C, x0: number, x1: number, y: number, rail = 0, thick = 7): void {
  c.fillStyle = css(mix(BEAM, NAVY, 0.6));
  c.fillRect(x0 + 5, y + thick, x1 - x0 - 10, thick * 0.6);
  for (let x = x0 + 8; x < x1 - 6; x += 22) {
    c.fillStyle = css(mix(BEAM, NAVY, 0.3));
    c.fillRect(x, y + thick * 0.8, 7, thick * 0.9);
  }
  roundRect(c, x0, y, x1 - x0, thick, 2);
  c.fillStyle = gradient(c, 0, y, 0, y + thick, [[0, 0xeac8a4], [0.4, 0xc08c6c], [1, mix(BEAM, NAVY, 0.3)]]);
  c.fill();
  c.fillStyle = css(NAVY, 0.28);
  for (let x = x0 + 14; x < x1 - 4; x += 16) c.fillRect(x, y + 1, 1, thick - 1);
  if (!rail) return;
  const n = Math.max(1, Math.round((x1 - x0) / 34));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 3 + ((x1 - x0 - 6) * i) / n;
    beam(c, x, y, x, y - rail, 2.4, 0xc49478);
    if (i === n) continue;
    const nx = x0 + 3 + ((x1 - x0 - 6) * (i + 1)) / n;
    c.strokeStyle = css(0xf0dcc0, 0.9);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(x, y - rail + 1);
    c.quadraticCurveTo((x + nx) / 2, y - rail + 7, nx, y - rail + 1);
    c.stroke();
  }
}

/** Two rows of stilts with cross braces, standing between y0 and y1. */
export function stilts(c: C, xs: readonly number[], y0: number, y1: number, w = 6, braces = true): void {
  if (braces) {
    for (let i = 0; i + 1 < xs.length; i++) {
      const tall = Math.min(y1 - y0, (xs[i + 1] - xs[i]) * 0.9);
      for (let y = y0; y + tall * 0.6 < y1; y += tall) {
        beam(c, xs[i], y + 2, xs[i + 1], Math.min(y1, y + tall), w * 0.42, mix(BEAM, 0x6a7a90, 0.35));
        beam(c, xs[i + 1], y + 2, xs[i], Math.min(y1, y + tall), w * 0.42, mix(BEAM, 0x6a7a90, 0.2));
      }
    }
  }
  for (const x of xs) beam(c, x, y0, x, y1, w);
}

/** A rain pipe down a wall of the scenery, with a collar here and there. Ladders are only for climbing, so there are none here. */
export function rainPipe(c: C, x: number, y0: number, y1: number, w = 8): void {
  const tone = mix(0xb99a90, NAVY, 0.25);
  line(c, [[x, y0 - 4], [x, y1]], tone, w * 0.36, 0.9);
  for (let y = y0 + 14; y < y1 - 8; y += 46) line(c, [[x - w * 0.3, y], [x + w * 0.3, y]], mix(tone, NAVY, 0.3), 3, 0.9);
}

/** A round water tank with hoops and a pointed lid. x is the middle, base the floor under the barrel. */
export function waterTank(c: C, x: number, base: number, w: number, h: number, band = TEAL): void {
  const half = w / 2;
  c.beginPath();
  c.moveTo(x - half, base - h);
  c.lineTo(x + half, base - h);
  c.lineTo(x + half * 0.95, base - 3);
  c.quadraticCurveTo(x, base + w * 0.08, x - half * 0.95, base - 3);
  c.closePath();
  c.fillStyle = gradient(c, x - half, 0, x + half, 0, [[0, 0x5f4a58], [0.34, 0xa87a64], [0.7, 0xdcae88], [1, 0xf4d8b4]]);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = css(NAVY, 0.22);
  for (let k = -5; k <= 5; k++) c.fillRect(x + Math.sin(k * 0.29) * half * 1.02, base - h, 1.2, h + 6);
  for (const t of [0.16, 0.8]) {
    c.fillStyle = gradient(c, x - half, 0, x + half, 0, [[0, mix(band, NAVY, 0.5)], [0.6, band], [1, mix(band, WHITE, 0.45)]]);
    c.fillRect(x - half, base - h + h * t, w, Math.max(2.4, h * 0.07));
  }
  // A painted wave, so it says water.
  c.strokeStyle = css(0xf4fbf6, 0.9);
  c.lineWidth = Math.max(2, h * 0.055);
  c.beginPath();
  for (let i = 0; i <= 30; i++) c.lineTo(x - half + (w * i) / 30, base - h * 0.5 + Math.sin(i * 0.84) * h * 0.06);
  c.stroke();
  c.fillStyle = gradient(c, 0, base - h, 0, base - h * 0.82, [[0, NAVY, 0.42], [1, NAVY, 0]]);
  c.fillRect(x - half, base - h, w, h * 0.2);
  c.restore();
  const rise = w * 0.42;
  c.beginPath();
  c.moveTo(x - half * 1.16, base - h + 2);
  c.lineTo(x, base - h - rise);
  c.lineTo(x + half * 1.16, base - h + 2);
  c.quadraticCurveTo(x, base - h + w * 0.1, x - half * 1.16, base - h + 2);
  c.closePath();
  c.fillStyle = lit(c, x - half * 1.16, w * 1.16, CLAY, 0.45);
  c.fill();
  for (const k of [-0.5, 0, 0.45]) line(c, [[x, base - h - rise], [x + half * 1.1 * k, base - h + w * 0.05]], mix(CLAY, NAVY, 0.4), 1, 0.5);
  circle(c, x, base - h - rise, Math.max(2, w * 0.045), css(0xf4e2c8));
}

/** A tree in a big clay pot. x is the middle. */
export function potTree(c: C, x: number, base: number, h: number, seed: number, tones: readonly number[] = POT_LEAVES, fruit?: number): void {
  const pw = h * 0.3;
  limb(c, x, base - pw * 0.7, h * 0.06, x + h * 0.02, base - h * 0.62, h * 0.045, h * 0.03, 0x5f4450, 0xb88a74);
  const r = h * 0.19;
  foliage(c, [[x, base - h * 0.78, r * 1.05], [x - r * 0.85, base - h * 0.62, r * 0.85], [x + r * 0.9, base - h * 0.64, r * 0.85], [x + r * 0.1, base - h * 0.56, r * 0.8]], tones, seed, Math.max(1.8, h * 0.03));
  if (fruit !== undefined) for (let i = 0; i < 6; i++) circle(c, x + Math.cos(i * 2.4) * r * 1.1, base - h * 0.68 + Math.sin(i * 2.4) * r, Math.max(1.3, h * 0.022), css(fruit));
  path(c, [[x - pw * 0.5, base - pw * 0.78], [x + pw * 0.5, base - pw * 0.78], [x + pw * 0.36, base], [x - pw * 0.36, base]]);
  c.fillStyle = lit(c, x - pw / 2, pw, CLAY);
  c.fill();
  roundRect(c, x - pw * 0.58, base - pw * 0.9, pw * 1.16, pw * 0.24, 1.5);
  c.fillStyle = lit(c, x - pw * 0.58, pw * 1.16, mix(CLAY, SUNLIT, 0.2));
  c.fill();
}

/** A line of washing blowing to the right between two points. */
export function washing(c: C, x0: number, y0: number, x1: number, y1: number, sag: number, size: number, seed: number): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
  c.strokeStyle = css(0xfdf4e4, 0.9);
  c.lineWidth = Math.max(1, size * 0.06);
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
  c.stroke();
  const n = Math.max(2, Math.floor(Math.hypot(x1 - x0, y1 - y0) / (size * 1.35)));
  for (let i = 0; i < n; i++) {
    const [x, y] = at((i + 0.55) / n);
    const colour = BREEZE[(i * 2 + seed) % BREEZE.length];
    const kind = (i + seed) % 4;
    const s = size;
    const fill = gradient(c, x - s / 2, 0, x + s * 0.6, 0, [[0, mix(colour, NAVY, 0.24)], [0.45, colour], [0.62, mix(colour, NAVY, 0.1)], [1, mix(colour, WHITE, 0.4)]]);
    c.beginPath();
    if (kind === 0) {
      // A shirt.
      const pts: Pts = [[-0.3, 0], [0.3, 0], [0.62, 0.26], [0.48, 0.42], [0.34, 0.32], [0.42, 0.95], [-0.22, 0.95], [-0.3, 0.32], [-0.46, 0.4], [-0.58, 0.24]];
      pts.forEach(([px, py], k) => (k ? c.lineTo(x + px * s, y + py * s) : c.moveTo(x + px * s, y + py * s)));
    } else if (kind === 2) {
      // Trousers.
      const pts: Pts = [[-0.3, 0], [0.3, 0], [0.46, 1.05], [0.2, 1.08], [0.06, 0.42], [-0.02, 1.02], [-0.28, 1]];
      pts.forEach(([px, py], k) => (k ? c.lineTo(x + px * s, y + py * s) : c.moveTo(x + px * s, y + py * s)));
    } else {
      // A sheet.
      c.moveTo(x - s * 0.52, y);
      c.lineTo(x + s * 0.52, y);
      c.quadraticCurveTo(x + s * 0.72, y + s * 0.5, x + s * 0.62, y + s * 0.92);
      c.quadraticCurveTo(x + s * 0.2, y + s * 1.05, x, y + s * 0.9);
      c.quadraticCurveTo(x - s * 0.3, y + s * 0.8, x - s * 0.44, y + s * 0.92);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (kind === 1) {
      c.fillStyle = css(mix(colour, WHITE, 0.55), 0.7);
      for (const t of [0.5, 0.66]) c.fillRect(x - s * 0.48, y + s * t, s * 1.12, s * 0.07);
    }
  }
}

/** A rope bridge of planks. */
export function ropeBridge(c: C, x0: number, y0: number, x1: number, y1: number, sag: number, size = 1): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
  for (const up of [16 * size, 0]) {
    c.strokeStyle = css(up ? 0xe8d0b4 : 0x7a5a5c);
    c.lineWidth = 1.5 * size;
    c.beginPath();
    for (let i = 0; i <= 20; i++) c.lineTo(at(i / 20)[0], at(i / 20)[1] - up);
    c.stroke();
  }
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (7 * size));
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i / n);
    c.fillStyle = css(i % 3 ? 0xb98a70 : 0xe0b890);
    c.fillRect(x - 2.5 * size, y - 1, 5 * size, 3.6 * size);
    if (i % 3 === 0) {
      c.fillStyle = css(0xd8bca0, 0.8);
      c.fillRect(x - 0.6, y - 16 * size, 1.2, 16 * size);
    }
  }
}

/** An iron rooster on an arrow. (x, y) is the foot of the rod. */
export function weatherVane(c: C, x: number, y: number, s: number, colour = 0x2f5a78): void {
  line(c, [[x, y], [x, y - s]], mix(colour, NAVY, 0.3), Math.max(1.4, s * 0.06));
  line(c, [[x - s * 0.55, y - s * 0.62], [x + s * 0.55, y - s * 0.62]], colour, Math.max(1.4, s * 0.06));
  path(c, [[x + s * 0.72, y - s * 0.62], [x + s * 0.48, y - s * 0.76], [x + s * 0.48, y - s * 0.48]]);
  c.fillStyle = css(colour);
  c.fill();
  path(c, [[x - s * 0.72, y - s * 0.78], [x - s * 0.5, y - s * 0.62], [x - s * 0.72, y - s * 0.46], [x - s * 0.4, y - s * 0.52], [x - s * 0.4, y - s * 0.72]]);
  c.fill();
  // The rooster: a round body, a high tail and a small comb.
  c.beginPath();
  c.moveTo(x - s * 0.44, y - s * 1.42);
  c.quadraticCurveTo(x - s * 0.36, y - s * 1.12, x - s * 0.08, y - s * 1.18);
  c.quadraticCurveTo(x + s * 0.1, y - s * 1.2, x + s * 0.14, y - s * 1.46);
  c.quadraticCurveTo(x + s * 0.22, y - s * 1.6, x + s * 0.34, y - s * 1.46);
  c.lineTo(x + s * 0.46, y - s * 1.4);
  c.lineTo(x + s * 0.33, y - s * 1.36);
  c.quadraticCurveTo(x + s * 0.32, y - s * 0.96, x, y - s * 0.94);
  c.quadraticCurveTo(x - s * 0.34, y - s * 0.96, x - s * 0.44, y - s * 1.42);
  c.closePath();
  c.fillStyle = css(mix(colour, WHITE, 0.12));
  c.fill();
  circle(c, x + s * 0.22, y - s * 1.6, s * 0.06, css(CLAY));
}

/** A round stone footing with an arch in it, for the bottom of a stack. */
function footing(c: C, x0: number, x1: number, base: number, h: number): void {
  c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, 0x4f6c88], [0.6, 0x94acb4], [1, 0xd8dcd0]]);
  c.fillRect(x0, base - h, x1 - x0, h);
  for (let y = base - h, row = 0; y < base; y += 11, row++) for (let x = x0 + 1 - (row % 2) * 11; x < x1; x += 22) {
    roundRect(c, Math.max(x0, x), y + 1, Math.min(20, x1 - x), 9, 2.5);
    c.fillStyle = css((row * 3 + Math.round(x)) % 3 ? WHITE : NAVY, 0.1);
    c.fill();
  }
  c.fillStyle = css(0xe8e4d4, 0.9);
  c.fillRect(x0 - 3, base - h - 3, x1 - x0 + 6, 4);
}

export const STOREY_W = 280;
export type StoreyKind = 'foot' | 'house' | 'tank' | 'garden' | 'shop' | 'cap';
/** The height of each storey of a stack. The next one stands exactly on top. */
export const STOREYS: Record<StoreyKind, number> = { foot: 120, house: 184, tank: 176, garden: 150, shop: 152, cap: 200 };
const LEGS = [34, 246] as const;

/**
 * One storey of a stack of buildings. The foot of the picture is the deck of the storey under it, and two posts
 * run right through at the same place in every storey, so any of them can stand on any other.
 */
export function paintStorey(c: C, kind: StoreyKind, base: number, variant: number): void {
  const h = STOREYS[kind];
  const top = base - h;
  const floor = base - 1;
  const v = variant % 3;
  if (kind === 'foot') {
    stilts(c, LEGS, top, base, 9);
    footing(c, 18, 58, base, 30);
    footing(c, 222, 262, base, 30);
    townHouse(c, 140, base, 104, 72, { wall: PAINTS[(v + 2) % 5], roof: TILES[(v + 1) % 4], paint: BREEZE[(v + 3) % 5], door: true, boxes: true, flat: true }, 11 + v);
    awning(c, 84, base - 50, 112, 11, v % 2 ? CLAY : TEAL, 0xf6ead4);
    return;
  }
  // The back of the storey: posts and their shade.
  if (kind !== 'cap') stilts(c, LEGS, top, floor, 7, kind === 'tank');
  if (kind === 'house') {
    rainPipe(c, 30 + (v % 2) * 222, top + 2, floor, 11);
    townHouse(c, 116 + v * 22, floor, 122, 92, { wall: PAINTS[v], roof: TILES[v], paint: v === 1 ? CLAY : TEAL, boxes: true, door: true }, 21 + v * 5);
    potTree(c, v === 0 ? 212 : 60, floor, 58, 4 + v, POT_LEAVES, v === 2 ? 0xe88a70 : undefined);
    deck(c, 6, 274, floor, 20, 9);
  } else if (kind === 'tank') {
    waterTank(c, 140, floor - 40, 124, 84, v % 2 ? 0x4f86b8 : TEAL);
    stilts(c, [92, 188], floor - 42, floor, 6);
    deck(c, 76, 204, floor - 42, 0, 6);
    rainPipe(c, 220, top + 20, floor, 10);
    deck(c, 14, 266, floor, 18, 8);
  } else if (kind === 'garden') {
    potTree(c, 70, floor, 96, 8 + v, POT_LEAVES, 0xe88a70);
    potTree(c, 214, floor, 82, 15 + v, [0x5a4a78, 0xb0689a, 0xec9cb4, 0xffdce0]);
    // A small glass house between the trees.
    c.fillStyle = gradient(c, 104, 0, 184, 0, [[0, 0x5f9cac], [0.6, 0xb4dcd8], [1, 0xf0f8e8]]);
    path(c, [[104, floor], [104, floor - 44], [144, floor - 70], [184, floor - 44], [184, floor]]);
    c.fill();
    foliage(c, [[118, floor - 10, 9], [134, floor - 13, 11], [152, floor - 12, 10], [170, floor - 9, 9]], POT_LEAVES, 6 + v, 2.2);
    c.strokeStyle = css(0xfdf6ea, 0.95);
    c.lineWidth = 2;
    c.stroke();
    path(c, [[104, floor], [104, floor - 44], [144, floor - 70], [184, floor - 44], [184, floor]]);
    c.stroke();
    for (const x of [124, 144, 164]) line(c, [[x, floor], [x, floor - 57 - (x === 144 ? 12 : 0)]], 0xfdf6ea, 1.4);
    line(c, [[104, floor - 44], [184, floor - 44]], 0xfdf6ea, 1.4);
    foliage(c, [[24, floor - 4, 9], [40, floor - 6, 9], [244, floor - 5, 10], [260, floor - 3, 8]], POT_LEAVES, 3 + v, 2.4);
    bunting(c, 34, top + 16, 246, top + 16, 14, BREEZE, 9);
    deck(c, 6, 274, floor, 0, 9);
    for (let i = 0; i < 9; i++) foliage(c, [[14 + i * 31, floor + 10, 6 + (i % 3) * 2]], POT_LEAVES, i + 30, 2.2);
  } else if (kind === 'shop') {
    c.fillStyle = gradient(c, 0, top + 24, 0, floor, [[0, 0x2f4e70], [1, 0x6c8c9c]]);
    c.fillRect(44, floor - 78, 192, 78);
    for (let k = 0; k < 3; k++) {
      c.fillStyle = css(0xc89a7c);
      c.fillRect(54 + k * 62, floor - 46, 50, 3);
      for (let j = 0; j < 4; j++) {
        roundRect(c, 57 + k * 62 + j * 12, floor - 57, 8, 11, 2);
        c.fillStyle = css(mix(BREEZE[(j + k + v) % 5], 0x8aa0b0, 0.3));
        c.fill();
      }
      roundRect(c, 54 + k * 62, floor - 28, 50, 28, 2);
      c.fillStyle = lit(c, 54 + k * 62, 50, PAINTS[(k + v) % 5]);
      c.fill();
    }
    awning(c, 34, floor - 96, 212, 20, v % 2 ? 0x4f86b8 : CLAY, 0xf6ead4);
    washing(c, 38, top + 8, 242, top + 14, 5, 18, v);
    rainPipe(c, 256, top, floor, 10);
    deck(c, 6, 274, floor, 0, 9);
  } else {
    rainPipe(c, 40, top + 90, floor, 10);
    townHouse(c, 96, floor, 88, 62, { wall: PAINTS[(v + 3) % 5], roof: TILES[(v + 2) % 4], paint: TEAL, boxes: true }, 40 + v);
    townHouse(c, 196, floor, 74, 92, { wall: PAINTS[v], roof: TILES[v % 2 ? 1 : 0], paint: BREEZE[3], door: true }, 44 + v);
    weatherVane(c, 196, floor - 118, 26);
    line(c, [[60, floor], [60, top + 26]], 0xc49478, 3);
    path(c, [[61, top + 28], [100, top + 36], [61, top + 48]]);
    c.fillStyle = lit(c, 61, 40, BREEZE[v]);
    c.fill();
    bunting(c, 62, top + 52, 168, floor - 118, 12, BREEZE, 8);
    deck(c, 6, 274, floor, 20, 9);
  }
}

/** A stack from the ground up. */
function stack(c: C, base: number, kinds: readonly StoreyKind[], variant: number): void {
  let y = base;
  const feet = kinds.map((k) => (y -= STOREYS[k], y + STOREYS[k]));
  // From the top down, so each deck lies over the posts of the storey below it.
  for (let i = kinds.length - 1; i >= 0; i--) paintStorey(c, kinds[i], feet[i], variant + i);
}

function treeDecks(c: C, w: number, h: number): void {
  const [dark, bark] = [0x4a4058, 0xb08a78];
  const cx = w * 0.48;
  for (const [dx, bend] of [[-52, 8], [48, -8]] as const) limb(c, cx + dx, h, 18, cx + dx * 0.2, h - 80, 34, bend, dark, bark);
  limb(c, cx, h, 66, cx + 8, h - 320, 36, 10, dark, bark);
  for (const [x1, y1, y0, r] of [[60, h - 300, h - 190, 20], [w - 52, h - 316, h - 220, 20], [120, h - 370, h - 280, 16], [w - 120, h - 372, h - 290, 16]] as const) limb(c, cx + 4, y0, r, x1, y1, 10, (x1 - cx) * 0.1, dark, bark);
  foliage(c, [[70, h - 322, 44], [130, h - 372, 48], [cx + 6, h - 392, 52], [w - 124, h - 374, 48], [w - 62, h - 324, 44], [cx - 40, h - 336, 34], [cx + 50, h - 334, 34]], POT_LEAVES, 33, 4);
  // Decks round the trunk at three heights, with a house on each side.
  deck(c, 14, 176, h - 214, 0);
  townHouse(c, 74, h - 214, 66, 48, { wall: PAINTS[0], roof: TILES[0], paint: TEAL, door: true }, 5);
  deck(c, w - 176, w - 8, h - 262, 0);
  townHouse(c, w - 72, h - 262, 62, 40, { wall: PAINTS[3], roof: TILES[2], paint: CLAY, door: true }, 9);
  deck(c, cx - 96, cx + 108, h - 120, 18);
  potTree(c, cx + 84, h - 120, 48, 9);
  for (const [x, y] of [[40, h - 207], [w - 40, h - 255]] as const) beam(c, x, y + 4, x + (x < cx ? 84 : -84), y + 52, 6);
  rainPipe(c, 150, h - 214, h - 120, 11);
  rainPipe(c, w - 156, h - 262, h - 120, 11);
  rainPipe(c, cx + 34, h - 120, h, 12);
  bunting(c, 110, h - 262, w - 100, h - 306, 26, BREEZE, 10);
  foliage(c, [[cx - 70, h - 8, 14], [cx - 44, h - 5, 12], [cx + 60, h - 7, 14], [cx + 84, h - 4, 10]], POT_LEAVES, 12, 3);
}

function scaffoldTower(c: C, w: number, h: number): void {
  // A house still being painted, inside a cage of poles: the old coat on the left, the new one on the right.
  const look = { roof: TILES[0], paint: TEAL, door: true, boxes: true } as const;
  townHouse(c, w * 0.5, h, 150, 250, { ...look, wall: PAINTS[1] }, 14);
  c.save();
  c.beginPath();
  c.moveTo(w * 0.5 + 6, h - 252);
  for (let y = h - 252, k = 0; y <= h; y += 14, k++) c.lineTo(w * 0.5 + 4 + ((k * 29) % 17) - 8, y);
  c.lineTo(w, h);
  c.lineTo(w, h - 252);
  c.clip();
  townHouse(c, w * 0.5, h, 150, 250, { ...look, wall: PAINTS[2] }, 14);
  c.restore();
  const xs = [26, w * 0.34, w * 0.67, w - 26];
  for (let i = 0; i < 4; i++) {
    const y = h - 74 * (i + 1);
    beam(c, xs[i % 3], y + 70, xs[(i % 3) + 1], y + 4, 2.6, 0xb89484);
    deck(c, 12, w - 12, y, 0, 5);
    rainPipe(c, i % 2 ? 48 : w - 48, y - 0, y + 72, 11);
  }
  for (const x of xs) beam(c, x, h - 344, x, h, 4.4, 0xb08a78);
  beam(c, 18, h - 330, w - 6, h - 330, 4, 0xb08a78);
  // A pulley with a bucket, and paint pots on the planks.
  line(c, [[w - 12, h - 328], [w - 12, h - 196]], 0xf0dcc0, 1.6);
  circle(c, w - 12, h - 330, 7, css(NAVY));
  circle(c, w - 12, h - 330, 4, css(0xb8c8cc));
  roundRect(c, w - 23, h - 196, 22, 20, 3);
  c.fillStyle = lit(c, w - 23, 22, BREEZE[3]);
  c.fill();
  for (const [x, y, k] of [[74, h - 148, 0], [90, h - 148, 2], [w - 88, h - 222, 3]] as const) {
    roundRect(c, x, y - 12, 12, 12, 2);
    c.fillStyle = lit(c, x, 12, BREEZE[k]);
    c.fill();
  }
  weatherVane(c, w * 0.5, h - 304, 30);
}

function roofTerrace(c: C, w: number, h: number): void {
  // Three tall houses shoulder to shoulder, with a garden and a bridge on their roofs.
  townHouse(c, 78, h, 132, 216, { wall: PAINTS[2], roof: TILES[1], paint: TEAL, door: true, boxes: true }, 7);
  townHouse(c, w - 74, h, 126, 252, { wall: PAINTS[3], roof: TILES[0], paint: BREEZE[2], door: true, boxes: true }, 16);
  townHouse(c, w * 0.5, h, 122, 168, { wall: PAINTS[0], roof: TILES[0], paint: BREEZE[3], door: true, boxes: true, flat: true }, 12);
  deck(c, w * 0.5 - 72, w * 0.5 + 72, h - 170, 18, 8);
  potTree(c, w * 0.5 - 42, h - 170, 66, 5, POT_LEAVES, 0xe88a70);
  potTree(c, w * 0.5 + 44, h - 170, 54, 8, [0x5a4a78, 0xb0689a, 0xec9cb4, 0xffdce0]);
  awning(c, w * 0.5 - 40, h - 60, 80, 12, TEAL, 0xf6ead4);
  awning(c, 26, h - 62, 100, 12, CLAY, 0xf6ead4);
  washing(c, 128, h - 206, w - 128, h - 236, 8, 20, 1);
}

function cableCabin(c: C, w: number, h: number): void {
  const cx = w / 2;
  // The cable fades out at both ends.
  c.strokeStyle = gradient(c, 0, 0, w, 0, [[0, 0x5f7a90, 0], [0.25, 0x5f7a90, 0.9], [0.75, 0x5f7a90, 0.9], [1, 0x5f7a90, 0]]);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 14);
  c.quadraticCurveTo(cx, 26, w, 10);
  c.stroke();
  beam(c, cx, 19, cx, 44, 4, 0x5f7a90);
  circle(c, cx - 7, 18, 5, css(NAVY));
  circle(c, cx + 7, 18, 5, css(NAVY));
  roundRect(c, cx - 40, 46, 80, h - 58, 12);
  c.fillStyle = lit(c, cx - 40, 80, CLAY);
  c.fill();
  c.strokeStyle = css(edge(CLAY, 0.5), 0.7);
  c.lineWidth = 1.6;
  c.stroke();
  c.fillStyle = css(0xf6ead4);
  c.fillRect(cx - 40, h - 34, 80, 6);
  for (const x of [-25, 0, 25]) {
    roundRect(c, cx + x - 10, 58, 20, 28, 4);
    c.fillStyle = gradient(c, cx + x - 10, 58, cx + x + 10, 86, [[0, 0x3a7490], [1, 0xc4e8e4]]);
    c.fill();
    c.strokeStyle = css(0xf6ead4);
    c.lineWidth = 2;
    c.stroke();
  }
  roundRect(c, cx - 45, 42, 90, 8, 4);
  c.fillStyle = lit(c, cx - 45, 90, TEAL);
  c.fill();
}

function patchKite(c: C, w: number, h: number): void {
  const cx = w * 0.6;
  // A square kite of four patches with a tail of rags.
  const q: [number, number, number, number, number][] = [[cx, 6, cx - 38, 44, BREEZE[0]], [cx, 6, cx + 38, 44, BREEZE[1]], [cx, 92, cx - 38, 44, BREEZE[2]], [cx, 92, cx + 38, 44, BREEZE[3]]];
  for (const [ax, ay, bx, by, colour] of q) {
    path(c, [[ax, ay], [bx, by], [cx, by]]);
    c.fillStyle = css(mix(colour, bx < cx ? NAVY : WHITE, bx < cx ? 0.18 : 0.14));
    c.fill();
  }
  line(c, [[cx, 6], [cx, 92]], 0xfdf4e4, 2);
  line(c, [[cx - 38, 44], [cx + 38, 44]], 0xfdf4e4, 2);
  const at = (t: number): [number, number] => [cx - t * 46 + Math.sin(t * 7) * 9, 92 + t * (h - 98)];
  c.strokeStyle = css(0x4f7088, 0.8);
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
  c.stroke();
  for (let i = 1; i < 6; i++) {
    const [x, y] = at(i / 6);
    path(c, [[x - 9, y - 4], [x, y], [x - 9, y + 5]]);
    c.fillStyle = css(BREEZE[i % 5]);
    c.fill();
    path(c, [[x + 9, y - 5], [x, y], [x + 9, y + 4]]);
    c.fill();
  }
}

const STACK_H = 120 + 184 + 150;
export const RUNG_LANDMARKS = {
  stiltStack: { w: STOREY_W, h: STACK_H + 20, draw: (c, _p, _w, h) => stack(c, h, ['foot', 'house', 'garden'], 0) },
  tankTower: { w: STOREY_W, h: 120 + 176 + 90, draw: (c, _p, _w, h) => stack(c, h, ['foot', 'tank'], 2) },
  treeDecks: roomy(380, 440, 14, 12, (c, _p, w, h) => treeDecks(c, w, h)),
  scaffoldTower: roomy(270, 360, 10, 12, (c, _p, w, h) => scaffoldTower(c, w, h)),
  roofTerrace: roomy(400, 330, 16, 10, (c, _p, w, h) => roofTerrace(c, w, h)),
  cableCabin: { w: 260, h: 128, draw: (c, _p, w, h) => cableCabin(c, w, h) },
  patchKite: { w: 130, h: 210, draw: (c, _p, w, h) => patchKite(c, w, h) },
} satisfies Record<string, Landmark>;

/** The morning air in front of the landmarks. */
export const RUNG_AIR = 0xa4dcd8;

/** A far block of the town: boxes piled on decks and stilts, with one roof on top, all in a few tones of air. */
function farStack(c: C, x: number, base: number, w: number, storeys: number, wall: number, roof: number, seed: number): void {
  const rand = random(seed);
  let y = base;
  let cx = x;
  const wood = mix(wall, NAVY, 0.34);
  for (let k = 0; k < storeys; k++) {
    const last = k === storeys - 1;
    const sw = w * (1 - k * 0.1) * (0.8 + rand() * 0.34);
    const sh = w * (0.44 + rand() * 0.34);
    const tone = mix(wall, [0xfbeeda, 0x9cc4dc, 0xf0c4b0, 0xc4e4d4][Math.floor(rand() * 4)], 0.3 + rand() * 0.2);
    const legs = k === 0 || rand() > 0.62 ? w * 0.2 : 0;
    c.fillStyle = css(wood);
    if (legs) for (const s of [-0.42, -0.02, 0.4]) c.fillRect(cx + s * sw, y - legs, Math.max(1.4, w * 0.045), legs);
    if (legs) line(c, [[cx - sw * 0.4, y], [cx + sw * 0.02, y - legs]], wood, 1);
    y -= legs;
    c.fillStyle = gradient(c, cx - sw / 2, 0, cx + sw / 2, 0, [[0, mix(tone, NAVY, 0.26)], [0.4, tone], [1, mix(tone, SUNLIT, 0.5)]]);
    c.fillRect(cx - sw / 2, y - sh, sw, sh);
    // The deck it stands on reaches past the walls.
    c.fillStyle = css(mix(wood, SUNLIT, 0.3));
    c.fillRect(cx - sw * 0.62, y - 1.4, sw * 1.24, Math.max(1.8, w * 0.05));
    c.fillStyle = css(mix(wall, NAVY, 0.46), 0.8);
    const step = Math.max(8, w * 0.2);
    const n = Math.max(2, Math.floor(sw / step));
    const rows = sh > w * 0.62 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      if (rand() < 0.14) continue;
      c.fillRect(cx - sw / 2 + (sw * (i + 0.5)) / n - step * 0.17, y - sh * (rows === 2 ? 0.86 - r * 0.42 : 0.7), step * 0.34, step * 0.5);
    }
    if (!last && rand() > 0.5) {
      const ax = cx + (rand() - 0.6) * sw * 0.4;
      c.fillStyle = css(mix(roof, WHITE, 0.24));
      c.fillRect(ax, y - sh * 0.34, sw * 0.34, Math.max(2, w * 0.05));
    }
    y -= sh;
    if (last) {
      const tile = seed % 3 === 1 ? mix(roof, 0x4c9ca8, 0.75) : roof;
      const peak = seed % 4 === 0 ? 0.06 : 0.34;
      path(c, [[cx - sw * 0.62, y + 1.5], [cx - sw * peak, y - w * (0.24 + (peak < 0.1 ? 0.16 : 0))], [cx + sw * peak, y - w * (0.24 + (peak < 0.1 ? 0.16 : 0))], [cx + sw * 0.62, y + 1.5]]);
      c.fillStyle = gradient(c, cx - sw * 0.6, 0, cx + sw * 0.6, 0, [[0, mix(tile, NAVY, 0.18)], [1, mix(tile, SUNLIT, 0.36)]]);
      c.fill();
      c.fillRect(cx + sw * 0.18, y - w * 0.4, w * 0.08, w * 0.26);
    }
    cx = x + (rand() - 0.5) * w * 0.2;
  }
}

export const RUNG_LAYERS: Painter[] = [
  (c, p) => {
    // Blue hills over the bay, and the far end of town already climbing them.
    land(c, 0xa9d8dc, mix(p.haze, 0x8cc4cc, 0.4), 128, 20, 2, 0.4);
    land(c, 0x94ccd0, p.haze, 164, 14, 3, 1.4);
    const rand = random(5);
    for (const [n, base, tone, roof] of [[24, 200, 0xb8dcdc, 0xd0b4ac], [27, 216, 0xaed2d8, 0xd2a498]] as const) {
      for (let i = 0; i < n; i++) {
        const x = i * (LAYER_W / n) + rand() * 18;
        // The town rises and falls in clumps, tallest where the hills are low.
        const tall = 1 + Math.round(1.3 + Math.sin(i * 0.9 + n) * 1.4 + rand());
        put(c, x, 40, (c) => farStack(c, 0, base + rand() * 5, 25 + rand() * 12, tall, tone, roof, i * 7 + n));
      }
      c.fillStyle = gradient(c, 0, base - 60, 0, base, [[0, 0xd8f0e8, 0], [1, 0xd8f0e8, 0.4]]);
      c.fillRect(0, base - 60, LAYER_W, 66);
    }
    land(c, 0x8cc8c0, mix(p.haze, p.ridge, 0.24), 214, 6, 4, 1);
    mist(c, 0xdff2e6, 132, 0.5);
  },
  (c, p) => {
    // The middle of town: stacks on stilts, a tank or two, washing between them.
    const rand = random(21);
    for (let i = 0; i < 16; i++) {
      const x = i * 64 + rand() * 20;
      const tall = [2, 3, 1, 3, 2, 1, 3][i % 7];
      put(c, x, 70, (c) => {
        if (i % 8 === 2) {
          stilts(c, [-17, 17], 120, 200, 3);
          waterTank(c, 0, 122, 46, 34, 0x4a9ca4);
          c.globalCompositeOperation = 'source-atop';
          c.fillStyle = css(0x9cc8cc, 0.42);
          c.fillRect(-32, 60, 64, 150);
        } else farStack(c, 0, 204, 42 + (i % 3) * 8, tall, 0x98c2cc, 0xc67c70, i * 11 + 2);
      });
    }
    c.globalAlpha = 0.72;
    for (const [x0, x1, y] of [[60, 190, 116], [330, 470, 108], [610, 740, 122], [850, 960, 112]] as const) washing(c, x0, y, x1, y + 8, 8, 11, x0);
    c.globalAlpha = 1;
    for (let i = 0; i < 34; i++) {
      const x = i * 30 + rand() * 14;
      const r = 9 + rand() * 9;
      put(c, x, 30, (c) => foliage(c, [[0, 196 - r * 0.3, r], [r * 0.8, 200, r * 0.8]], [0x4a8c9c, 0x5aa8a0, 0x84c8a4, 0xc4e8b8], i + 8, 2.4));
    }
    land(c, 0x84c4ac, p.ridge, 200, 5, 3, 1);
    mist(c, 0xb8e4d8, 120, 0.42);
  },
  (c, p) => {
    // Nearer roofs among the tree tops.
    const rand = random(34);
    const y = (x: number): number => ridgeY(x, 176, 7, 3, 0.8);
    for (let i = 0; i < 9; i++) {
      const x = i * 114 + 20 + rand() * 40;
      put(c, x, 70, (c) => {
        townHouse(c, 0, y(x) + 30, 58 + (i % 3) * 8, 40 + (i % 2) * 22, { wall: mix(PAINTS[i % 5], 0x7ab4bc, 0.42), roof: mix(TILES[(i * 3) % 4], 0x5a94a4, 0.36), paint: 0x3f8a94 }, i + 60);
      });
    }
    const tones = [0x2f6c7c, 0x3a8a84, 0x62b088, 0xb0dc98];
    for (let i = 0; i < 25; i++) {
      const x = i * 41 + rand() * 18;
      const r = 13 + rand() * 12;
      put(c, x, 50, (c) => foliage(c, [[0, y(x) + 22 - r * 0.3, r], [r * 0.9, y(x) + 28, r * 0.7], [-r * 0.8, y(x) + 28, r * 0.7]], tones, i + 80, 2.9));
    }
    land(c, 0x5aa88c, mix(p.hillNear, 0x3f9088, 0.4), 200, 6, 3, 0.8);
    mist(c, 0x8cd0bc, 150, 0.4);
  },
  (c, p) => {
    // The garden wall at the end of the street, with bushes over it.
    const rand = random(17);
    const tones = [mix(p.close, DEEP, 0.12), 0x2f7478, 0x3f8f7c, 0x7cc084];
    for (let i = 0; i < 16; i++) {
      const x = i * 64 + rand() * 30;
      const r = 14 + rand() * 14;
      put(c, x, 50, (c) => foliage(c, [[0, 168 - r * 0.3, r], [-r * 0.9, 172, r * 0.7], [r * 0.9, 172, r * 0.7]], tones, i + 50, 3.4));
    }
    c.fillStyle = gradient(c, 0, 170, 0, LAYER_H, [[0, 0x6a9ca4], [0.4, mix(p.close, 0x4f8490, 0.5)], [1, p.close]]);
    c.fillRect(0, 170, LAYER_W, LAYER_H - 170);
    for (let row = 0; row < 7; row++) for (let i = 0; i < 32; i++) {
      const x = i * 32 - (row % 2) * 16;
      c.fillStyle = css((i * 5 + row * 3) % 4 ? NAVY : WHITE, 0.07);
      for (const dx of [0, LAYER_W]) c.fillRect(x + dx + 1, 177 + row * 11, 30, 9);
    }
    c.fillStyle = css(0xb4d0c8);
    c.fillRect(0, 167, LAYER_W, 5);
    mist(c, 0x5a9c9c, 180, 0.24);
  },
];

/** What shows under the far hills when the view has climbed above the street: roof behind roof in the morning haze. */
export function paintRoofscape(c: C, w: number, from: number, to: number): void {
  // It comes out of the haze over the valley, with no line where it starts.
  c.fillStyle = gradient(c, 0, from - 60, 0, from, [[0, 0x9ccdca, 0], [1, 0x9ccdca]]);
  c.fillRect(0, from - 60, w, 60);
  c.fillStyle = gradient(c, 0, from, 0, to, [[0, 0x9ccdca], [0.3, 0x86bfc2], [1, 0x5f9cac]]);
  c.fillRect(0, from, w, to - from);
  const rows = Math.ceil((to - from) / 34) + 1;
  for (let row = 0; row < rows; row++) {
    const t = row / rows;
    const s = 0.7 + t * 0.7;
    const y = from + 26 + row * 34;
    for (let x = (row % 2) * -40 - 10, i = row * 5; x < w + 60; x += 74 * s, i++) {
      const wall = mix(mix(PAINTS[i % 5], 0xa4d0d0, 0.78 - t * 0.34), 0x5f9cac, t * 0.18);
      const roof = mix(mix(TILES[(i * 7) % 4], 0x9cc8c8, 0.76 - t * 0.38), 0x5f9cac, t * 0.16);
      const rise = 17 * s + ((i * 13) % 4) * 3;
      const half = 33 * s;
      c.fillStyle = gradient(c, x - half, 0, x + half, 0, [[0, mix(wall, NAVY, 0.18)], [1, wall]]);
      c.fillRect(x - half * 0.86, y, half * 1.72, 60);
      tileRoof(c, x, y, half, rise, roof, 0.6);
      if (i % 3 === 0) chimney(c, x + half * 0.3, y - rise * 0.8, 7 * s, 15 * s, roof);
      if (i % 4 === 1) foliage(c, [[x - half * 0.9, y + 6, 11 * s], [x - half * 0.6, y + 10, 9 * s]], [0x4a8c94, 0x5aa494, 0x84c49c, 0xb8e0b0], i, 2.6);
    }
    ellipse(c, w / 2, y + 40, w * 0.8, 18, css(0xb8e4dc, 0.1 + (1 - t) * 0.1));
  }
}
