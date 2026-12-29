/**
 * Hands and sleeves for the get-ready break: the hero's own small hands as painted pictures, and the shaded tube
 * that their arms and the fingers of the close-up are drawn with. The light comes from the upper right, as on
 * every character (characterPaint.ts).
 */
import type Phaser from 'phaser';
import type { Hand } from './breakPoses';
import { css, gradient } from './canvas';
import { DEFAULT_THEME, inkOf, lightFor, paintCharacter, tones, type Brush } from './characterPaint';
import { mix } from './style';

type G = Phaser.GameObjects.Graphics;
export interface Spot {
  x: number;
  y: number;
}

/** The hand pictures' canvas, and where the middle of the palm is on it, in the hero's design pixels. */
export const HAND = { w: 26, h: 26, x: 13, y: 14 } as const;

/** A finger, a thumb or a palm: a thick line with round ends. */
type Part = [x1: number, y1: number, x2: number, y2: number, width: number];

/** The fingertips point up, the palm is about (0, 0) and the thumb is on the left. */
const PARTS: Record<Hand, Part[]> = {
  // Hanging down: fingers lightly curled together, the thumb beside them.
  rest: [[-0.7, 0.4, -0.7, -1.1, 4.8], [0.9, 0.4, 0.9, -0.9, 4.8], [-2.3, 1.2, -2.9, -0.4, 2.3]],
  open: [
    [-0.9, 0.9, -0.9, 0.2, 5], [1, 0.9, 1, 0.2, 5],
    [-2.5, -1, -4, -6.4, 2.1], [-0.8, -1.6, -1.4, -7.7, 2.1], [0.9, -1.6, 1.4, -7.5, 2.1], [2.6, -1, 4, -5.9, 2],
    [-2.3, 1.4, -6, -1.5, 2.4],
  ],
  fist: [[-1.4, 0.4, -1.4, -1.2, 5.2], [1.4, 0.4, 1.4, -1.2, 5.2]],
  // A thumbs-up from the side of the curled fingers: a broad fist, and a short wide thumb straight up.
  thumb: [[-1.6, -0.9, 1.9, -0.9, 5], [-1.6, 1.8, 1.7, 1.8, 5], [-1.8, -2.2, -2.2, -5.8, 4.5]],
  // Seen along its edge, fingers straight: a peak over the eyes.
  flat: [[0, 2, 0, -6.6, 3.8], [-1.2, 1.4, -2.6, -1.8, 2.4]],
  grip: [[-1.4, 0.6, 1.4, 0.6, 5], [-1.4, -0.9, 1.4, -0.9, 5]],
};

/** Fine lines on top: where curled fingers part, and the fold of a thumb. */
const LINES: Partial<Record<Hand, string>> = {
  rest: 'M-1.4 1.9 Q-1.5 0.7 -1.9 -0.3 M1.2 -3 V-1.9',
  open: 'M-1.9 2.4 Q-0.6 1.4 -0.8 -0.4 M1.2 1.2 Q2.2 0.8 2.6 -0.2',
  thumb: 'M-0.6 -1.4 H3.9 M-0.9 0.5 H4 M-0.6 2.4 H3.7 M-0.6 -3.1 Q-1.5 0.6 -0.9 3.9',
  flat: 'M0.6 -7 V-2.4',
  grip: 'M-1.3 -3.2 V1.8 M0.2 -3.3 V1.8 M1.7 -3.2 V1.8',
};

function paintHand(b: Brush, hand: Hand, skin: number): void {
  const { c } = b;
  const t = tones(skin, b.light);
  const all = (grow: number, fill: string | CanvasGradient): void => {
    c.strokeStyle = fill;
    for (const [x1, y1, x2, y2, width] of PARTS[hand]) {
      c.lineWidth = width + grow;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2 === y1 && x2 === x1 ? y2 + 0.01 : y2);
      c.stroke();
    }
  };
  c.translate(HAND.x, HAND.y);
  all(2.5, css(inkOf(skin)));
  // One light over the whole hand, so its fingers belong together.
  all(0, gradient(c, 3.4, -6.5, -3.4, 4.6, [[0, t.lit], [0.45, t.base], [0.7, t.base], [1, t.low]]));
  if (hand === 'fist') {
    b.line('M-1.5 -3.4 V-0.6 M0.1 -3.7 V-0.6 M1.7 -3.4 V-0.6', inkOf(skin), 0.75, 0.75);
    // The thumb lies across the outside of the fingers.
    b.line('M-3 1.1 L1 0.7', inkOf(skin), 3.4);
    b.line('M-3 1.1 L1 0.7', mix(t.base, t.lit, 0.4), 2);
  }
  if (LINES[hand]) b.line(LINES[hand], inkOf(skin), 0.75, 0.75);
  if (hand === 'thumb') b.line('M-1.2 -6.7 Q-0.5 -6.2 -0.8 -4.8', mix(t.lit, 0xffffff, 0.55), 1, 0.85); // the nail's shine
}

/** A hand's picture, `k` times the in-game size. Set its origin to HAND.x / HAND.w and HAND.y / HAND.h. */
export function handTexture(scene: Phaser.Scene, hand: Hand, skin: number, k: number): string {
  return paintCharacter(scene, `hero-hand-${hand}:${skin.toString(16)}@${k}`, HAND.w, HAND.h, k, lightFor(DEFAULT_THEME), (b) => paintHand(b, hand, skin));
}

/** Points along a bent limb from `a` past the joint `b` to `c`, rounded at the joint. */
export function limbPath(a: Spot, b: Spot, c: Spot): Spot[] {
  const mid = (p: Spot, q: Spot, k: number): Spot => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
  const [from, to] = [mid(a, b, 0.62), mid(b, c, 0.38)];
  const bend = Array.from({ length: 7 }, (_, i) => mid(mid(from, b, i / 6), mid(b, to, i / 6), i / 6));
  return [a, ...bend, c];
}

/** A tube through `path`, `w0` wide at its start and `w1` at its end, outlined and lit from the upper right. */
export function tube(g: G, path: readonly Spot[], w0: number, w1: number, line: number, colour: number): void {
  const t = tones(colour, lightFor(DEFAULT_THEME));
  const passes: [scale: number, grow: number, shift: number, colour: number][] = [
    [1, line, 0, inkOf(colour)],
    [1, 0, 0, mix(t.low, colour, 0.3)],
    [0.8, 0, 0.1, colour],
    [0.3, 0, 0.23, mix(colour, t.lit, 0.55)],
  ];
  const last = path.length - 1;
  for (const [scale, grow, shift, tone] of passes) {
    g.fillStyle(tone);
    const at = path.map((p, i) => {
      const w = w0 + ((w1 - w0) * i) / last;
      return { x: p.x + w * shift * 0.8, y: p.y - w * shift, w: w * scale + grow };
    });
    at.forEach((p, i) => {
      g.fillCircle(p.x, p.y, p.w / 2);
      if (i === last) return;
      const q = at[i + 1];
      const long = Math.hypot(q.x - p.x, q.y - p.y);
      if (long < 0.01) return;
      const [nx, ny] = [(q.y - p.y) / long / 2, -(q.x - p.x) / long / 2];
      g.fillPoints([
        { x: p.x + nx * p.w, y: p.y + ny * p.w }, { x: q.x + nx * q.w, y: q.y + ny * q.w },
        { x: q.x - nx * q.w, y: q.y - ny * q.w }, { x: p.x - nx * p.w, y: p.y - ny * p.w },
      ] as Phaser.Math.Vector2[], true);
    });
  }
}
