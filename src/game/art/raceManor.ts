/**
 * The outside of the Mansion, climbed in the last race: weathered stone with ivy, lit windows, stone balconies, a few
 * very silly gargoyles and drainpipes, up to a slate roof with a weather vane and a flag. It stands behind the course,
 * so everything here is muted, with warm light only in some windows.
 */
import { circle, css, ellipse, foliage, gradient, grain, lampString, path, random, roundRect, strand, type C } from './canvas';
import { far, gargoyle, pipe, type Pen } from './manorKit';
import { manorBunting } from './manorScenery';
import { weatherVane } from './rungScenery';
import { DEEP, WHITE } from './sceneryKit';
import { mix } from './style';

export const MANOR_STONE = 0x7c74a0;
const IVY = [0x2c4560, 0x3a6868, 0x5f907c, 0xa0bc98] as const;
const pen: Pen = far(MANOR_STONE, 0.3);

/** Dressed stone in courses, some blocks paler or rosier, with ivy here and there. Repeats both ways. */
export function paintManorWall(c: C, size: number): void {
  const rand = random(31);
  c.fillStyle = css(0x5a5486);
  c.fillRect(0, 0, size, size);
  const high = size / 20;
  for (let r = 0; r < 20; r++) {
    const n = r % 2 ? 8 : 10;
    const wide = size / n;
    for (let k = 0; k < n; k++) {
      const x = k * wide + (r % 4 < 2 ? 0 : wide / 2);
      const tone = mix([MANOR_STONE, 0x8078a6, 0x746e9c, 0x887aa2, 0x7680a8][Math.floor(rand() * 5)], WHITE, rand() * 0.06);
      for (const dx of [0, -size]) {
        roundRect(c, x + dx + 1, r * high + 1, wide - 2, high - 2, 4);
        c.fillStyle = gradient(c, x + dx, r * high + high, x + dx + wide * 0.5, r * high, [[0, mix(tone, DEEP, 0.16)], [0.6, tone], [1, mix(tone, 0xf0c8c0, 0.16)]]);
        c.fill();
      }
    }
  }
  // Ivy in loose drifts, kept inside the tile so that its edges still join.
  for (const [x, y, n] of [[120, 120, 9], [380, 330, 11]] as const) {
    for (let i = 0; i < 4; i++) strand(c, x - 34 + i * 22, y + 6, 40 + rand() * 40, IVY[0], i + 3, IVY[1]);
    foliage(c, Array.from({ length: n }, (): [number, number, number] => [x + (rand() - 0.5) * 96, y + (rand() - 0.5) * 60, 8 + rand() * 8]), IVY, n, 3.2);
  }
  grain(c, size, size, 0.1);
}

/** A tall window under a stone hood, with a sill. 72 by 94. */
export function paintManorWindow(c: C, on: boolean, warm: number): void {
  const [x, y, w, h] = [14, 12, 44, 66];
  const arch = (g: number): void => {
    c.beginPath();
    c.moveTo(x - g, y + h + g);
    c.lineTo(x - g, y + 14);
    c.quadraticCurveTo(x - g, y - g, 36, y - g - 4);
    c.quadraticCurveTo(x + w + g, y - g, x + w + g, y + 14);
    c.lineTo(x + w + g, y + h + g);
    c.closePath();
  };
  arch(7);
  c.fillStyle = gradient(c, x - 7, 0, x + w + 7, 0, [[0, 0x8a80ac], [1, 0xc8b8d0]]);
  c.fill();
  arch(0);
  c.fillStyle = on ? gradient(c, 0, y, 0, y + h, [[0, 0xffe4cc], [0.5, mix(warm, 0xffa878, 0.4)], [1, 0xd87868]]) : gradient(c, 0, y, 0, y + h, [[0, 0x3a4888], [1, 0x7088b8]]);
  c.fill();
  c.save();
  c.clip();
  if (on) {
    c.fillStyle = css(0xa84a68, 0.7);
    for (const s of [-1, 1]) {
      const edge = s < 0 ? x : x + w;
      c.beginPath();
      c.moveTo(edge, y - 6);
      c.lineTo(edge - s * 20, y - 6);
      c.quadraticCurveTo(edge - s * 14, y + 34, edge, y + 48);
      c.fill();
    }
  } else {
    path(c, [[x, y + h * 0.7], [x + w * 0.8, y - 6], [x + w, y - 6], [x, y + h]]);
    c.fillStyle = css(WHITE, 0.12);
    c.fill();
  }
  c.fillStyle = css(0x3c3468);
  c.fillRect(34.6, y - 6, 2.8, h + 8);
  for (const py of [22, 44]) c.fillRect(x, y + py, w, 2.4);
  c.restore();
  c.fillStyle = css(DEEP, 0.34);
  c.fillRect(6, 89, 60, 5);
  roundRect(c, 3, 81, 66, 9, 2);
  c.fillStyle = gradient(c, 3, 0, 69, 0, [[0, 0x8a80ac], [1, 0xd0c0d8]]);
  c.fill();
}

/** Between the windows: a gargoyle with something to say, a false balcony, or a drainpipe and ivy. 220 by 130; the lantern at x = 158 is already there. */
export function paintManorDressing(c: C, seed: number): void {
  const variant = seed % 3;
  if (variant === 0) {
    pen.box(c, 34, 84, 90, 9, 0xb0a4c8, 2);
    pen.poly(c, [[52, 93], [106, 93], [92, 112], [66, 112]], 0x9088b4);
    gargoyle(c, pen, 79, 85, 62, 0xa89cc4, seed % 2 ? 0 : 2);
  } else if (variant === 1) {
    // A balcony, with washing-up gloves for flags.
    pen.box(c, 18, 98, 118, 10, 0xb8acd0, 2);
    pen.box(c, 22, 60, 110, 6, 0xb8acd0, 2);
    for (let x = 30; x < 130; x += 15) pen.oval(c, x, 82, 5, 15, 0xa298c0);
    foliage(c, [[34, 56, 9], [50, 53, 10], [106, 54, 10], [122, 57, 8]], IVY, 5, 3);
    for (const x of [38, 52, 104, 118]) circle(c, x, 50 + (x % 5), 3.4, css(0xc890b0));
    manorBunting(c, 24, 22, 132, 20, 12, 9);
  } else {
    pipe(c, pen, [[36, 0], [36, 112], [16, 128]], 11, 0x6a88a4);
    for (const y of [30, 84]) pen.box(c, 25, y, 22, 7, 0x8aa0b8, 2);
    for (let i = 0; i < 6; i++) strand(c, 56 + i * 15, 24, 40 + ((i * 29) % 44), IVY[0], i + 4, IVY[1]);
    foliage(c, [[54, 26, 12], [74, 20, 13], [96, 24, 14], [116, 20, 12], [132, 26, 9], [62, 44, 9]], IVY, 7, 3.2);
  }
}

/** The roof: slates, three little towers, chimneys that lean together to gossip, a weather vane and a flag. top is the roof line. */
export function paintManorRoof(c: C, w: number, top: number): void {
  const stone = 0x9086b0;
  const slate = 0x5a5c94;
  const tower = (x: number, half: number, wall: number, rise: number): void => {
    pen.box(c, x - half, top - wall, half * 2, wall, stone, 1);
    pen.box(c, x - half - 5, top - wall - 5, half * 2 + 10, 8, 0xc4b8d4, 2);
    pen.poly(c, [[x - half - 9, top - wall - 4], [x, top - wall - rise], [x + half + 9, top - wall - 4]], slate);
    c.strokeStyle = css(0x44467c, 0.5);
    c.lineWidth = 1.2;
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      c.beginPath();
      c.moveTo(x - (half + 9) * (1 - t), top - wall - rise * t);
      c.lineTo(x + (half + 9) * (1 - t), top - wall - rise * t);
      c.stroke();
    }
    const g = gradient(c, 0, top - wall + 8, 0, top - wall + 34, [[0, 0xffe0c4], [1, 0xe88a68]]);
    roundRect(c, x - 7, top - wall + 9, 14, Math.min(26, wall - 14), 7);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = css(0x3c3468);
    c.lineWidth = 2;
    c.stroke();
  };
  for (const [x, h] of [[0.34, 66], [0.375, 78], [0.66, 72]] as const) {
    pen.box(c, w * x - 10, top - h, 20, h, 0xa8788c, 1);
    pen.box(c, w * x - 13, top - h - 5, 26, 7, 0xc8a0a8, 2);
    pen.box(c, w * x - 6, top - h - 13, 12, 9, 0xb07868, 2);
  }
  tower(w * 0.14, 34, 44, 52);
  tower(w * 0.86, 34, 44, 52);
  tower(w * 0.5, 44, 48, 56);
  weatherVane(c, w * 0.5, top - 104, 16, 0x5a4a84);
  // The flag flies from the tower nearest the finish.
  pen.wire(c, [[w * 0.86, top - 94], [w * 0.86, top - 128]], 0x5a4a84, 2.6);
  pen.poly(c, [[w * 0.86 + 1, top - 128], [w * 0.86 + 34, top - 121], [w * 0.86 + 26, top - 115], [w * 0.86 + 34, top - 107], [w * 0.86 + 1, top - 110]], 0xc05070);
  pen.wire(c, [[w * 0.14, top - 94], [w * 0.14, top - 112]], 0x5a4a84, 2.6);
  gargoyle(c, pen, w * 0.25, top - 8, 38, 0xa89cc4);
  gargoyle(c, pen, w * 0.75, top - 8, 38, 0xa89cc4, 1);
  lampString(c, w * 0.17, top - 40, w * 0.44, top - 44, 16, 0xffa860, 0x44407c, 22, 3.4);
  lampString(c, w * 0.56, top - 44, w * 0.83, top - 40, 16, 0xffa860, 0x44407c, 22, 3.4);
  // The balustrade and the cornice.
  for (let x = 14; x < w - 8; x += 18) ellipse(c, x, top - 9, 3.6, 8, css(0xa89cc4));
  c.fillStyle = gradient(c, 0, top - 21, 0, top - 15, [[0, 0xe4d8e8], [1, 0xa094bc]]);
  c.fillRect(6, top - 21, w - 12, 6);
  c.fillStyle = gradient(c, 0, top - 4, 0, top + 9, [[0, 0xe0d0e0], [1, 0x8a80ac]]);
  c.fillRect(0, top - 4, w, 13);
  c.fillStyle = css(mix(slate, DEEP, 0.2));
  c.fillRect(6, top + 9, w - 12, 14);
  for (let x = 10; x < w - 14; x += 26) {
    roundRect(c, x, top + 9, 15, 15, 3);
    c.fillStyle = gradient(c, x, 0, x + 15, 0, [[0, 0x7a70a0], [1, 0xc0b0cc]]);
    c.fill();
  }
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(6, top + 24, w - 12, 5);
}
