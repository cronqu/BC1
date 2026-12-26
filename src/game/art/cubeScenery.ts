/**
 * The Cube world: a play mat where everything is stacked from painted wood and felt blocks.
 * Every block is drawn by `toyBlock`: a front face with soft, round bevels, a paler top face and a shaded
 * left side. The light is above and a little to the right, so a stack reads at a glance.
 * Colours are dusty paint and felt. None of them is coin gold or a hazard colour, and marks are never round and yellow.
 */
import { circle, css, ellipse, gradient, path, roundRect, type C } from './canvas';
import { DEEP, LAYER_H, LAYER_W, mist, put, WHITE, type Draw, type Landmark, type Painter } from './sceneryKit';
import { mix } from './style';

/** Shade on blocks is violet, never grey. */
export const DIM = 0x35306a;
const LIGHT = 0xfff4e2;

export const TOY = {
  rose: 0xd8808f, sage: 0x74b48c, lilac: 0x958ed0, blue: 0x68a6cc, cream: 0xf0dcc6, wood: 0xc68c60, plum: 0x88609a, mint: 0x98d0b8, bark: 0x946450,
} as const;
/** Paint for toys in play and in view, in the order they are handed out. */
export const PAINTS = [TOY.rose, TOY.blue, TOY.sage, TOY.cream, TOY.lilac] as const;
export const FELT_LEAVES = [0x3f9474, 0x58ac7c, 0x7cc488, 0x4aa080] as const;

export type Mark = 'dots' | 'ring' | 'star' | 'heart' | 'peak' | 'square' | 'leaf' | 'bars' | 'moon';
const MARKS: readonly Mark[] = ['ring', 'star', 'heart', 'peak', 'square', 'leaf', 'bars', 'moon'];

export interface BlockLook {
  /** How far the top and left faces reach back, as a share of the block's size. 0 shows the front only. */
  back?: number;
  /** Felt has stitches and a soft face. Wood has grain. */
  felt?: boolean;
  mark?: Mark;
  /** How strongly the bevels show. Far things use less. */
  bevel?: number;
}

/** A painted shape in the middle of a block's face, pressed in a little. */
export function paintMark(c: C, x: number, y: number, r: number, mark: Mark, colour: number, alpha = 0.9): void {
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const draw = (): void => {
    c.beginPath();
    if (mark === 'ring') c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    else if (mark === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const q = i % 2 ? r * 0.46 : r;
        c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      c.closePath();
    } else if (mark === 'heart') {
      c.moveTo(0, r * 0.82);
      c.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.25, 0, -r * 0.4);
      c.bezierCurveTo(r * 0.7, -r * 1.25, r * 1.5, -r * 0.2, 0, r * 0.82);
    } else if (mark === 'peak') {
      c.moveTo(0, -r * 0.8);
      c.lineTo(r * 0.86, r * 0.66);
      c.lineTo(-r * 0.86, r * 0.66);
      c.closePath();
    } else if (mark === 'square') c.rect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
    else if (mark === 'leaf') {
      c.moveTo(-r * 0.8, r * 0.7);
      c.quadraticCurveTo(-r * 0.7, -r * 0.8, r * 0.85, -r * 0.8);
      c.quadraticCurveTo(r * 0.8, r * 0.7, -r * 0.8, r * 0.7);
    } else if (mark === 'moon') {
      c.arc(0, 0, r * 0.85, 0.6, Math.PI * 2 - 0.6);
      c.quadraticCurveTo(-r * 0.2, 0, r * 0.7, r * 0.48);
    } else if (mark === 'bars') for (const k of [-1, 0, 1]) c.rect(-r * 0.75, k * r * 0.6 - r * 0.14, r * 1.5, r * 0.28);
    else for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) {
      c.moveTo(dx * r * 0.62 + r * 0.24, dy * r * 0.62);
      c.arc(dx * r * 0.62, dy * r * 0.62, r * 0.24, 0, Math.PI * 2);
    }
  };
  draw();
  if (mark === 'ring') {
    c.lineWidth = r * 0.42;
    c.strokeStyle = css(colour, alpha);
    c.stroke();
  } else {
    c.fillStyle = css(colour, alpha);
    c.fill();
  }
  c.restore();
}

/**
 * One toy block. (x, y) is the top left corner of its front face, w by h its size.
 * The top and side faces reach up and to the left of that.
 */
export function toyBlock(c: C, x: number, y: number, w: number, h: number, colour: number, look: BlockLook = {}): void {
  const { back = 0.2, felt = false, mark, bevel = 1 } = look;
  const s = Math.min(w, h);
  const d = s * back;
  const r = s * 0.17;
  c.lineJoin = 'round';
  if (d > 0.5) {
    const face = (points: [number, number][], tone: number): void => {
      path(c, points);
      c.fillStyle = css(tone);
      c.fill();
      c.strokeStyle = css(tone);
      c.lineWidth = r * 0.9;
      c.stroke();
    };
    const k = r * 0.5;
    const up = d * 0.82;
    face([[x + k, y + k], [x - d + k, y - up + k], [x - d + k, y + h - up - k], [x + k, y + h - k]], mix(colour, DIM, 0.46 * bevel));
    face([[x + k, y + k + 1], [x - d + k, y - up + k], [x + w - d - k, y - up + k], [x + w - k, y + k + 1]], mix(colour, LIGHT, 0.5 * bevel));
  }
  roundRect(c, x, y, w, h, r);
  c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, mix(colour, LIGHT, 0.28 * bevel)], [0.3, colour], [1, mix(colour, DIM, 0.3 * bevel)]]);
  c.fill();
  c.save();
  c.clip();
  // The face rises to a soft pillow inside its bevel.
  const m = s * 0.13;
  roundRect(c, x + m, y + m, w - m * 2, h - m * 2, r * 0.8);
  c.fillStyle = gradient(c, x + w * 0.2, y, x + w * 0.6, y + h, [[0, mix(colour, LIGHT, 0.18 * bevel)], [1, mix(colour, DIM, 0.1 * bevel)]]);
  c.fill();
  if (s > 13) {
    if (felt) {
      c.strokeStyle = css(mix(colour, LIGHT, 0.55), 0.7 * bevel);
      c.lineWidth = Math.max(1, s * 0.032);
      c.setLineDash([s * 0.1, s * 0.08]);
      roundRect(c, x + m * 0.95, y + m * 0.95, w - m * 1.9, h - m * 1.9, r * 0.8);
      c.stroke();
      c.setLineDash([]);
    } else {
      // Grain: a few long, lazy curves.
      c.strokeStyle = css(mix(colour, DIM, 0.5), 0.2 * bevel);
      c.lineWidth = Math.max(0.8, s * 0.026);
      const turn = Math.sin(x * 1.3 + y * 0.7);
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const gy = y + h * (0.24 + i * 0.18);
        c.moveTo(x + m, gy);
        c.bezierCurveTo(x + w * 0.35, gy + s * 0.09 * turn, x + w * 0.6, gy - s * 0.1 * turn, x + w - m, gy + s * 0.03);
      }
      c.stroke();
    }
  }
  if (mark) {
    paintMark(c, x + w / 2, y + h / 2 + s * 0.025, s * 0.25, mark, mix(colour, DIM, 0.42), 0.5 * bevel);
    paintMark(c, x + w / 2, y + h / 2, s * 0.25, mark, mix(colour, LIGHT, 0.6), 0.9 * bevel);
  }
  // Light on the top and right bevels, shade in the lower left one.
  c.lineWidth = Math.max(1.2, s * 0.07);
  c.strokeStyle = css(LIGHT, 0.6 * bevel);
  c.beginPath();
  c.moveTo(x + r * 0.8, y + c.lineWidth * 0.5);
  c.lineTo(x + w - r, y + c.lineWidth * 0.5);
  c.quadraticCurveTo(x + w - c.lineWidth * 0.5, y + c.lineWidth * 0.5, x + w - c.lineWidth * 0.5, y + r);
  c.stroke();
  c.strokeStyle = css(DIM, 0.24 * bevel);
  c.beginPath();
  c.moveTo(x + c.lineWidth * 0.5, y + r);
  c.lineTo(x + c.lineWidth * 0.5, y + h - r);
  c.quadraticCurveTo(x + c.lineWidth * 0.5, y + h - c.lineWidth * 0.5, x + r, y + h - c.lineWidth * 0.5);
  c.lineTo(x + w - r, y + h - c.lineWidth * 0.5);
  c.stroke();
  c.restore();
  roundRect(c, x, y, w, h, r);
  c.strokeStyle = css(mix(colour, DIM, 0.62), 0.55 * bevel);
  c.lineWidth = Math.max(0.9, s * 0.03);
  c.stroke();
}

/** A square block with a light on behind its four panes. */
export function windowBlock(c: C, x: number, y: number, s: number, frame: number, warm: number, lit = true, back = 0.2): void {
  toyBlock(c, x, y, s, s, frame, { back });
  const m = s * 0.22;
  roundRect(c, x + m, y + m, s - m * 2, s - m * 2, s * 0.08);
  c.fillStyle = lit
    ? gradient(c, 0, y + m, 0, y + s - m, [[0, mix(warm, WHITE, 0.6)], [1, mix(warm, 0xe07a68, 0.35)]])
    : gradient(c, x, y, x + s, y + s, [[0, 0x3f6a9c], [1, 0x9cccdc]]);
  c.fill();
  c.fillStyle = css(mix(frame, DIM, 0.45));
  c.fillRect(x + s / 2 - s * 0.025, y + m, s * 0.05, s - m * 2);
  c.fillRect(x + m, y + s / 2 - s * 0.025, s - m * 2, s * 0.05);
}

type Paint = (col: number, row: number) => number;

/** Columns of blocks, each its own height, on a foot at `base`. Drawn so that nearer faces cover farther ones. */
export function stack(c: C, x: number, base: number, s: number, heights: readonly number[], paint: Paint, look: BlockLook | ((col: number, row: number) => BlockLook) = {}): void {
  for (let col = heights.length - 1; col >= 0; col--) {
    for (let row = 0; row < heights[col]; row++) {
      toyBlock(c, x + col * s, base - (row + 1) * s, s, s, paint(col, row), typeof look === 'function' ? look(col, row) : look);
    }
  }
}

/** Rows of blocks centred on x, widest first from the bottom: crowns, clouds and stepped roofs. */
export function heap(c: C, x: number, base: number, s: number, rows: readonly number[], paint: Paint, look: BlockLook | ((col: number, row: number) => BlockLook) = {}): void {
  rows.forEach((n, row) => {
    for (let col = n - 1; col >= 0; col--) {
      toyBlock(c, x - (n * s) / 2 + col * s, base - (row + 1) * s, s, s, paint(col, row), typeof look === 'function' ? look(col, row) : look);
    }
  });
}

const pick = (list: readonly number[], a: number, b: number): number => list[Math.abs(Math.floor(a * 7 + b * 11 + a * b * 3)) % list.length];

/** A felt tree: a wooden trunk and a crown of leaf blocks. */
export function cubeTree(c: C, x: number, base: number, s: number, trunk: number, rows: readonly number[], leaves: readonly number[], seed: number, look: BlockLook = {}): void {
  for (let i = 0; i < trunk; i++) toyBlock(c, x - s * 0.4, base - (i + 1) * s * 0.8, s * 0.8, s * 0.8, i % 2 ? TOY.bark : mix(TOY.bark, TOY.wood, 0.5), { ...look, felt: false });
  heap(c, x, base - trunk * s * 0.8 + s * 0.12, s, rows, (col, row) => mix(pick(leaves, col + seed, row), LIGHT, (row / rows.length) * 0.16), { felt: true, ...look });
}

/** A stepped fir: each row narrower than the one below, half a block in. */
export function cubeFir(c: C, x: number, base: number, s: number, n: number, leaves: readonly number[], look: BlockLook = {}): void {
  toyBlock(c, x - s * 0.35, base - s * 0.8, s * 0.7, s * 0.8, TOY.bark, look);
  heap(c, x, base - s * 0.7, s, Array.from({ length: n }, (_, i) => n - i), (col, row) => pick(leaves, col + row, row), { felt: true, ...look });
}

/** A cloud of soft white blocks. */
export function cubeCloud(c: C, x: number, base: number, s: number, rows: readonly number[], low: number, high: number, bevel = 1): void {
  heap(c, x, base, s, rows, (col, row) => mix(low, high, Math.min(1, 0.35 + (row / Math.max(1, rows.length - 1)) * 0.6 + ((col * 5 + row * 3) % 4) * 0.04)), { felt: true, bevel: bevel * 0.7, back: 0.16 });
}

/** A house of blocks with a stepped roof. x is the left side. */
export function cubeHouse(c: C, x: number, base: number, s: number, cols: number, rows: number, wall: number, roof: number, warm: number, seed: number, door = true): void {
  const n = cols * rows;
  for (let row = 0; row < rows; row++) {
    for (let col = cols - 1; col >= 0; col--) {
      const [bx, by] = [x + col * s, base - (row + 1) * s];
      const open = row > 0 && (col + row + seed) % 2 === 0 && n > 2;
      if (open) windowBlock(c, bx, by, s, mix(wall, DIM, 0.1), warm, (col * 3 + row + seed) % 3 > 0);
      else toyBlock(c, bx, by, s, s, mix(wall, (col + row) % 2 ? LIGHT : DIM, 0.08));
    }
  }
  if (door) cubeDoor(c, x + s * (Math.floor(cols / 2) + 0.5), base, s * 0.62, s * 0.94, roof, warm);
  const steps: number[] = [];
  for (let k = cols + 1; k > 0; k -= 2) steps.push(k);
  heap(c, x + (cols * s) / 2, base - rows * s, s, steps, (col, row) => mix(roof, (col + row) % 2 ? LIGHT : DIM, 0.1));
}

/** A round-topped door with two planks and a square pane. x is the middle. */
export function cubeDoor(c: C, x: number, base: number, w: number, h: number, colour: number, warm: number): void {
  const shape = (grow: number): void => {
    c.beginPath();
    c.moveTo(x - w / 2 - grow, base);
    c.lineTo(x - w / 2 - grow, base - h + w * 0.4);
    c.quadraticCurveTo(x - w / 2 - grow, base - h - grow, x, base - h - grow);
    c.quadraticCurveTo(x + w / 2 + grow, base - h - grow, x + w / 2 + grow, base - h + w * 0.4);
    c.lineTo(x + w / 2 + grow, base);
    c.closePath();
  };
  shape(w * 0.1);
  c.fillStyle = css(mix(colour, DIM, 0.62));
  c.fill();
  shape(0);
  c.fillStyle = gradient(c, 0, base - h, 0, base, [[0, mix(colour, LIGHT, 0.34)], [1, mix(colour, DIM, 0.24)]]);
  c.fill();
  c.fillStyle = css(mix(colour, DIM, 0.5), 0.7);
  c.fillRect(x - w * 0.03, base - h * 0.94, w * 0.06, h * 0.94);
  roundRect(c, x - w * 0.26, base - h * 0.78, w * 0.52, h * 0.26, w * 0.08);
  c.fillStyle = css(mix(warm, WHITE, 0.4));
  c.fill();
  c.fillRect(x + w * 0.18, base - h * 0.42, w * 0.12, w * 0.12);
}

/** A square flag on a peg. Points to the right. */
export function pegFlag(c: C, x: number, base: number, h: number, colour: number, second: number = TOY.cream): void {
  const w = h * 0.52;
  roundRect(c, x - h * 0.025, base - h, h * 0.05, h, h * 0.025);
  c.fillStyle = gradient(c, x - h * 0.025, 0, x + h * 0.025, 0, [[0, mix(TOY.wood, DIM, 0.4)], [1, mix(TOY.wood, LIGHT, 0.4)]]);
  c.fill();
  c.beginPath();
  c.moveTo(x, base - h * 0.96);
  c.quadraticCurveTo(x + w * 0.5, base - h * 1.02, x + w, base - h * 0.92);
  c.lineTo(x + w, base - h * 0.6);
  c.quadraticCurveTo(x + w * 0.5, base - h * 0.7, x, base - h * 0.62);
  c.closePath();
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(colour, DIM, 0.24)], [0.4, colour], [1, mix(colour, LIGHT, 0.3)]]);
  c.fill();
  c.strokeStyle = css(second, 0.9);
  c.lineWidth = Math.max(1, h * 0.022);
  c.setLineDash([h * 0.045, h * 0.035]);
  c.stroke();
  c.setLineDash([]);
  paintMark(c, x + w * 0.5, base - h * 0.8, h * 0.09, 'star', second);
  circle(c, x, base - h, h * 0.045, css(mix(TOY.rose, LIGHT, 0.2)));
}

/** A stepped row of columns that meets itself at both ends of a layer. */
function hills(c: C, count: number, height: (t: number) => number, paint: Paint, base: number, bevel: number): void {
  const s = LAYER_W / count;
  const at = (col: number): number => ((col % count) + count) % count;
  for (let col = count; col >= -1; col--) {
    const n = Math.max(1, Math.round(height((at(col) / count) * Math.PI * 2)));
    // Only the top rows show their edges. Lower ones settle into one calm colour, so play stands out in front.
    for (let row = 0; row < n; row++) {
      const deep = n - 1 - row;
      const colour = mix(paint(at(col), deep), base, Math.min(0.94, deep * 0.36));
      toyBlock(c, col * s, LAYER_H - (row + 1) * s, s + 0.4, s, colour, { felt: true, bevel: bevel * Math.max(0.14, 1 - deep * 0.34), back: 0.18 });
    }
  }
}

const topOf = (count: number, height: (t: number) => number, x: number): number => {
  const s = LAYER_W / count;
  return LAYER_H - Math.max(1, Math.round(height((Math.floor(x / s) / count) * Math.PI * 2))) * s;
};

export const CUBE_LAYERS: Painter[] = [
  (c) => {
    // Far hills of lilac and blue felt, in two ranks.
    const far = (t: number): number => 4.6 + Math.sin(t * 2 + 0.5) * 1.3 + Math.sin(t * 5 + 1) * 0.8;
    hills(c, 32, far, (col, row) => mix(pick([0xb8bce0, 0xaebcdc, 0xc2c0e2], col, row), 0xe6dce2, 0.42), 0xd2d0e2, 0.42);
    mist(c, 0xe4e0dc, 90, 0.4);
    const near = (t: number): number => 3 + Math.sin(t * 3 + 2) * 1.2 + Math.sin(t * 7) * 0.6;
    hills(c, 32, near, (col, row) => mix(pick([0x8fa8d0, 0x9cb0d8, 0x8aacc8], col, row), 0xd0d6e0, 0.3), 0xb6c6dc, 0.5);
    mist(c, 0xcfe0d6, 150, 0.45);
  },
  (c, p) => {
    // Sage hills with a town of little block houses.
    const n = 36;
    const top = (t: number): number => 4.7 + Math.sin(t * 2) * 1.05 + Math.sin(t * 5 + 0.7) * 0.6; // never under 3: the far layer ends behind it
    for (const [x, rows, k] of [[60, [3, 3, 1], 0], [420, [3, 5, 3], 1], [486, [3, 3, 1], 2], [700, [3, 3, 3, 1], 0], [980, [3, 5, 3, 1], 3]] as const) {
      put(c, x, 60, (c) => cubeTree(c, 0, topOf(n, top, x) + 6, 15, 2, rows, [0x6cae90, 0x7fbc98, 0x92c8a0], k, { bevel: 0.7 }));
    }
    for (const [x, cols, rows, wall, roof, seed] of [[180, 2, 2, TOY.cream, TOY.rose, 1], [222, 2, 4, 0xc8cce4, TOY.blue, 2], [262, 3, 2, 0xf0ccc0, TOY.lilac, 3], [322, 2, 3, TOY.cream, TOY.sage, 4], [800, 2, 3, 0xf0ccc0, TOY.blue, 5], [838, 3, 2, TOY.cream, TOY.rose, 6]] as const) {
      put(c, x, 70, (c) => cubeHouse(c, 0, topOf(n, top, x + 10) + 8, 16, cols, rows, mix(wall, p.haze, 0.18), mix(roof, p.haze, 0.18), p.warm, seed, false));
    }
    hills(c, n, top, (col, row) => mix(pick([0x7cb898, 0x88c2a0, 0x72ae9a, 0x94c8a4], col, row), 0xa8d0b4, 0.2), 0x86bca6, 0.6);
    mist(c, 0x9cd0b8, 175, 0.4);
  },
  (c) => {
    // Nearer: deeper green, with trees and painted blocks left lying about.
    const n = 30;
    const top = (t: number): number => 2.7 + Math.sin(t * 3 + 1) * 0.9 + Math.sin(t * 4) * 0.4;
    const leaf = [0x3c8c7c, 0x4a9a80, 0x5caa86];
    for (let i = 0; i < 13; i++) {
      const x = 28 + i * 79;
      put(c, x, 80, (c) => (i % 3 === 1 ? cubeFir(c, 0, topOf(n, top, x) + 8, 17, 4 + (i % 2), leaf, { bevel: 0.75 }) : cubeTree(c, 0, topOf(n, top, x) + 8, 18, 2, i % 2 ? [3, 3, 1] : [3, 5, 3], leaf, i, { bevel: 0.75 })));
    }
    for (const [x, colour, mark] of [[140, 0xb0788e, 'star'], [388, 0x7c80bc, 'ring'], [640, 0x5c92b4, 'peak'], [900, 0xb0788e, 'heart']] as const) put(c, x, 40, (c) => toyBlock(c, 0, topOf(n, top, x + 12) - 24, 26, 26, colour, { mark, bevel: 0.7 }));
    hills(c, n, top, (col, row) => mix(pick([0x4c9a88, 0x459088, 0x5aa68c], col, row), 0x5a9c94, 0.2), 0x458c88, 0.62);
    mist(c, 0x4f9c98, 190, 0.3);
  },
  (c, p) => {
    // The nearest blocks lie in blue-green shade: a low wall that sets off everything in play.
    const n = 24;
    const top = (t: number): number => 2 + Math.sin(t * 2 + 2) * 0.55 + Math.sin(t * 5) * 0.45;
    for (const x of [90, 330, 560, 760, 960]) {
      put(c, x, 70, (c) => heap(c, 0, topOf(n, top, x) + 6, 22, x % 4 ? [3, 2] : [4, 3, 1], (col, row) => pick([0x2f7a74, 0x37867a, 0x2c6f78], col, row), { felt: true, bevel: 0.7 }));
    }
    hills(c, n, top, (col, row) => mix(pick([0x35708a, 0x2f6a7e, 0x3a7a84, 0x4a6a94], col, row), p.close, 0.2), p.close, 0.6);
  },
];

/** A castle for toy knights: two towers, a stepped gate and pegs with flags. */
const cubeCastle: Draw = (c, p, w, h) => {
  const s = 34;
  const base = h + 4;
  const stone = [0xb4b0dc, 0xa8a8d6, 0xc0b8de, 0xaab4dc];
  const wall = (col: number, row: number): number => pick(stone, col, row);
  const x0 = w / 2 - s * 5.5;
  // The keep at the back.
  stack(c, x0 + s * 3.5, base - s * 4, s, [4, 4, 4, 4], (col, row) => mix(wall(col, row), DIM, 0.12));
  for (const k of [0, 1, 3]) toyBlock(c, x0 + s * (3.6 + k), base - s * 8 - s * 0.62, s * 0.8, s * 0.62, mix(stone[0], DIM, 0.05));
  for (const [cx, cy] of [[4.5, 6], [5.5, 6]]) windowBlock(c, x0 + s * cx, base - s * (cy + 1), s, stone[1], p.warm);
  pegFlag(c, w / 2 + 6, base - s * 8, 74, TOY.rose);
  // Curtain wall, and towers at both ends.
  stack(c, x0, base, s, [7, 7, 4, 4, 5, 5, 5, 4, 4, 7, 7], wall, (col, row) => ({ mark: (col * 5 + row * 3) % 13 === 4 ? MARKS[(col + row) % 8] : undefined }));
  for (const k of [2, 3.3, 6.9, 8.2]) toyBlock(c, x0 + s * k, base - s * 4.6, s * 0.72, s * 0.62, stone[2]);
  for (const [k, roof] of [[1, TOY.blue], [10, TOY.sage]] as const) {
    heap(c, x0 + s * k, base - s * 7, s, [3, 2, 1], (col, row) => mix(roof, (col + row) % 2 ? LIGHT : DIM, 0.1));
    windowBlock(c, x0 + s * (k - 0.5), base - s * 6, s, stone[1], p.warm);
    windowBlock(c, x0 + s * (k - 0.5), base - s * 3, s, stone[1], p.warm, false);
  }
  // The gate: a stepped opening with a wooden door in it.
  heap(c, w / 2, base - s * 3, s, [5, 3], (col, row) => (col + row) % 2 ? TOY.rose : TOY.cream, { mark: 'square' });
  c.fillStyle = gradient(c, 0, base - s * 3, 0, base, [[0, 0x4c4078], [1, 0x7c5a88]]);
  roundRect(c, w / 2 - s * 1.2, base - s * 2.9, s * 2.4, s * 3, s * 0.5);
  c.fill();
  cubeDoor(c, w / 2, base, s * 1.9, s * 2.5, TOY.wood, p.warm);
  cubeTree(c, 24, base, 21, 2, [3, 3, 1], FELT_LEAVES, 3);
  cubeTree(c, w - 26, base, 22, 2, [3, 3, 1], FELT_LEAVES, 5);
};

const BLOOM = [0xcc7c9c, 0xdc94ac, 0xe8b0bc, 0xc06c94] as const;

/** A giant felt tree in blossom, with rooms in its trunk and a ladder up to a platform. */
const cubeOak: Draw = (c, p, w, h) => {
  const s = 44;
  const base = h + 4;
  const bark = [0x946450, 0xa87258, 0x84584e];
  const x = w / 2;
  stack(c, x - s * 1.5, base, s, [4, 5, 4], (col, row) => pick(bark, col, row));
  stack(c, x - s * 2.3, base, s * 0.8, [1], () => bark[1]);
  stack(c, x + s * 1.5, base, s * 0.8, [1], () => bark[2]);
  windowBlock(c, x - s * 1.5, base - s * 3, s, bark[1], p.warm);
  windowBlock(c, x + s * 0.5, base - s * 4, s, bark[1], p.warm);
  cubeDoor(c, x, base, s * 0.9, s * 1.5, TOY.blue, p.warm);
  // The crown, with a few blocks standing out from it.
  heap(c, x, base - s * 3.8, s, [6, 8, 8, 6, 3], (col, row) => mix(pick(BLOOM, col, row + 2), row > 2 ? LIGHT : DIM, row > 2 ? 0.12 : 0.05), (col, row) => ({ felt: true, mark: (col * 3 + row * 7) % 11 === 5 ? 'leaf' : undefined }));
  for (const [dx, dy, tone] of [[-3.2, 4.7, 2], [1.4, 6.4, 1], [2.6, 5.2, 3], [-1.3, 5.6, 1]] as const) toyBlock(c, x + s * dx, base - s * dy, s * 0.92, s * 0.92, mix(BLOOM[tone], LIGHT, 0.12), { felt: true });
  for (const [dx, dy, colour] of [[-2.4, 4.2, TOY.mint], [0.5, 5.2, TOY.mint], [2.9, 6.1, TOY.mint], [-0.7, 7.3, TOY.mint]] as const) toyBlock(c, x + s * dx, base - s * dy, s * 0.4, s * 0.4, colour, { back: 0.25 });
  // A swing seat on two cords.
  c.strokeStyle = css(TOY.cream, 0.95);
  c.lineWidth = 2;
  c.beginPath();
  for (const dx of [2.55, 3.25]) {
    c.moveTo(x + s * dx, base - s * 3.8);
    c.lineTo(x + s * dx, base - s * 1);
  }
  c.stroke();
  toyBlock(c, x + s * 2.4, base - s, s, s * 0.26, TOY.blue);
};

/** A wheel turned from wood, with pegs. */
function wheel(c: C, x: number, y: number, r: number, colour: number): void {
  circle(c, x - r * 0.16, y - r * 0.1, r, css(mix(colour, DIM, 0.5)));
  circle(c, x, y, r, gradient(c, x + r * 0.4, y - r, x - r * 0.4, y + r, [[0, mix(colour, LIGHT, 0.4)], [0.45, colour], [1, mix(colour, DIM, 0.32)]]));
  c.strokeStyle = css(mix(colour, DIM, 0.45), 0.55);
  c.lineWidth = r * 0.1;
  c.beginPath();
  c.arc(x, y, r * 0.72, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) circle(c, x + Math.cos(i * 1.571 + 0.6) * r * 0.46, y + Math.sin(i * 1.571 + 0.6) * r * 0.46, r * 0.12, css(mix(colour, DIM, 0.5)));
  circle(c, x, y, r * 0.18, css(TOY.cream));
}

/** A wooden pull-along train with its wagons full of blocks. */
const toyTrain: Draw = (c, p, w, h) => {
  const s = 32;
  const base = h + 4;
  // It rolls along the top of a low wall of blocks.
  stack(c, -6, base, s, Array.from({ length: Math.ceil(w / s) + 1 }, () => 2), (col, row) => pick([0x74b48c, 0x68a88c, 0x84c098], col, row), { felt: true });
  const rail = base - s * 2;
  toyBlock(c, 4, rail - 6, w - 8, 8, TOY.wood, { back: 0.6 });
  const floor = rail - 22;
  for (const [x, colour] of [[14, TOY.blue], [142, TOY.rose]] as const) {
    if (x < 100) stack(c, x + 12, floor - 28, 27, [1, 2, 1], (col, row) => pick([TOY.cream, TOY.rose, TOY.sage, TOY.lilac], col + 1, row), (col, row) => ({ mark: MARKS[(col * 2 + row) % 8] }));
    else heap(c, x + 54, floor - 28, 27, [3, 2, 1], (col, row) => pick([TOY.sage, TOY.cream, TOY.blue, TOY.lilac], col, row + 1), (col, row) => ({ mark: MARKS[(col + row * 3 + 2) % 8] }));
    toyBlock(c, x, floor - 34, 106, 36, colour, { back: 0.3, mark: undefined });
    toyBlock(c, x + 112, floor - 8, 16, 7, TOY.bark, { back: 0 });
    for (const dx of [24, 82]) wheel(c, x + dx, rail - 20, 18, TOY.wood);
  }
  const ex = 270;
  toyBlock(c, ex, floor - 100, 58, 102, TOY.sage, { back: 0.24 });
  windowBlock(c, ex + 10, floor - 88, 38, TOY.cream, p.warm, true, 0);
  toyBlock(c, ex - 8, floor - 116, 74, 18, TOY.rose, { back: 0.5 });
  toyBlock(c, ex + 58, floor - 54, 74, 56, TOY.sage, { back: 0.24, mark: 'star' });
  toyBlock(c, ex + 96, floor - 90, 24, 38, TOY.lilac, { back: 0.3 });
  toyBlock(c, ex + 90, floor - 104, 36, 16, TOY.cream, { back: 0.4 });
  toyBlock(c, ex + 130, floor - 30, 14, 30, TOY.rose, { back: 0.3 });
  wheel(c, ex + 28, rail - 26, 25, TOY.rose);
  for (const dx of [78, 112]) wheel(c, ex + dx, rail - 20, 18, TOY.wood);
  // Puffs of felt smoke.
  for (const [dx, dy, q] of [[104, 132, 20], [84, 160, 26], [52, 188, 20]] as const) toyBlock(c, ex + dx, floor - dy, q, q, 0xe8e0ec, { felt: true, bevel: 0.7 });
};

/** Four stepped arches, one inside the other, with clouds at both feet. */
const cubeRainbow: Draw = (c, _p, w, h) => {
  const s = 27;
  const base = h + 4;
  const bands = [TOY.rose, TOY.cream, TOY.blue, TOY.lilac];
  const [mid, cols, rows] = [w / 2, 13, 9];
  const reach = (k: number, row: number): number => {
    const [half, tall] = [cols / 2 - k, rows - k];
    return row >= tall ? -1 : Math.round(half * Math.sqrt(1 - (row / tall) ** 2.6) * 2) / 2;
  };
  for (let row = 0; row < rows; row++) {
    for (let col = cols - 1; col >= 0; col--) {
      const u = Math.abs(col + 0.5 - cols / 2);
      let band = -1;
      for (let k = 0; k < bands.length; k++) if (u <= reach(k, row)) band = k;
      const inner = u <= reach(bands.length, row);
      if (band < 0 || inner) continue;
      toyBlock(c, mid + (col - cols / 2) * s, base - (row + 1) * s, s, s, mix(bands[band], (col + row) % 2 ? LIGHT : DIM, 0.06), { mark: (col * 5 + row) % 17 === 3 ? 'star' : undefined });
    }
  }
  cubeCloud(c, 62, base, 26, [4, 3, 1], 0xb4bcdc, 0xf4ecec);
  cubeCloud(c, w - 62, base, 26, [4, 3], 0xb4bcdc, 0xf4ecec);
};

/** Block houses climbing a stepped hill to a tower. */
const cubeTown: Draw = (c, p, w, h) => {
  const s = 30;
  const base = h + 4;
  const heights = [1, 2, 3, 4, 5, 5, 5, 5, 4, 3, 2, 2, 1, 1];
  const x0 = (w - heights.length * s) / 2;
  const at = (col: number): number => base - heights[col] * s;
  // The clock tower stands at the back.
  const tx = x0 + s * 5;
  stack(c, tx, at(5), s, [5, 5], (col, row) => (col + row) % 2 ? 0xe8d4c4 : TOY.cream);
  heap(c, tx + s, at(5) - s * 5, s, [3, 2, 1], (col, row) => mix(TOY.rose, (col + row) % 2 ? LIGHT : DIM, 0.1));
  toyBlock(c, tx + s * 0.45, at(5) - s * 4.6, s * 1.1, s * 1.1, TOY.lilac, { back: 0 });
  c.strokeStyle = css(TOY.cream);
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(tx + s, at(5) - s * 4.36);
  c.lineTo(tx + s, at(5) - s * 4.05);
  c.lineTo(tx + s * 1.24, at(5) - s * 3.92);
  c.stroke();
  windowBlock(c, tx + s, at(5) - s * 3, s, TOY.cream, p.warm);
  windowBlock(c, tx, at(5) - s * 2, s, TOY.cream, p.warm);
  stack(c, x0, base, s, heights, (col, row) => mix(pick([0x74b48c, 0x68a88c, 0x84c098], col, row), DIM, Math.max(0, heights[col] - row - 1) * 0.05), { felt: true });
  cubeHouse(c, x0 + s * 7.1, at(7), 23, 3, 2, 0xf0ccc0, TOY.blue, p.warm, 1);
  cubeHouse(c, x0 + s * 3.1, at(3) + 1, 21, 2, 3, 0xc4cce8, TOY.lilac, p.warm, 2);
  cubeHouse(c, x0 + s * 0.6, at(1) + 1, 22, 2, 2, TOY.cream, TOY.sage, p.warm, 3);
  cubeHouse(c, x0 + s * 9.7, at(10), 24, 2, 2, TOY.cream, TOY.rose, p.warm, 4);
  cubeTree(c, x0 + s * 13, at(13), 17, 2, [3, 3, 1], FELT_LEAVES, 6);
  cubeDoor(c, x0 + s * 6, base, s * 1.3, s * 1.9, TOY.wood, p.warm);
  pegFlag(c, tx + s * 1.4, at(5) - s * 7.9, 52, TOY.blue);
};

/** A balloon built from felt blocks, with a wooden block for a basket. */
const cubeBalloon: Draw = (c, _p, w) => {
  const s = 23;
  const base = 8 + s * 6 + 4;
  heap(c, w / 2 + 3, base, s, [2, 4, 5, 5, 4, 2], (col, row) => [TOY.cream, TOY.rose, TOY.blue, TOY.rose, TOY.cream, TOY.rose][row] ?? (col ? TOY.rose : TOY.cream), { felt: true });
  c.strokeStyle = css(TOY.bark);
  c.lineWidth = 2;
  c.beginPath();
  for (const dx of [-14, 14]) {
    c.moveTo(w / 2 + 2 + dx * 1.3, base);
    c.lineTo(w / 2 + 2 + dx, base + 24);
  }
  c.stroke();
  toyBlock(c, w / 2 - 16, base + 22, 36, 27, TOY.wood, { mark: 'heart' });
};

export const CUBE_LANDMARKS = {
  cubeCastle: { w: 440, h: 390, draw: cubeCastle },
  cubeOak: { w: 400, h: 400, draw: cubeOak },
  toyTrain: { w: 430, h: 290, draw: toyTrain },
  cubeRainbow: { w: 400, h: 270, draw: cubeRainbow },
  cubeTown: { w: 450, h: 390, draw: cubeTown },
  cubeBalloon: { w: 140, h: 210, draw: cubeBalloon },
  cubeCloudlet: { w: 170, h: 90, draw: (c, _p, w, h) => cubeCloud(c, w / 2 + 3, h, 26, [5, 4, 2], 0xb8c0dc, 0xf8f0ec) },
} satisfies Record<string, Landmark>;

export const CUBE_AIR = 0x7cb4b4;

/** A soft shadow under a block that stands on the ground. */
export const blockShadow = (c: C, x: number, y: number, rx: number): void => ellipse(c, x, y, rx, 3.6, css(DEEP, 0.36));

/** The block sun: one big pale block with a small one at each side and corner. */
export function cubeSun(c: C, x: number, y: number, s: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const [q, far] = i % 2 ? [s * 0.22, s * 0.92] : [s * 0.27, s * 0.86];
    toyBlock(c, x + Math.cos(a) * far - q / 2, y + Math.sin(a) * far - q / 2, q, q, 0xf4bcae, { felt: true, bevel: 0.7 });
  }
  toyBlock(c, x - s / 2, y - s / 2, s, s, 0xfbdccc, { felt: true, bevel: 0.8 });
}

