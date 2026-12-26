/**
 * The buildings climbed in the races of the sky and cube worlds: a wind tower for balloons, and a tower of toy blocks.
 * They stand behind the course, so everything here is muted, with warm light only in some windows.
 */
import { circle, css, ellipse, foliage, glow, gradient, grain, path, random, roundRect, strand, type C } from './canvas';
import { DIM, heap, paintMark, pegFlag, TOY, toyBlock, windowBlock, type Mark } from './cubeScenery';
import { bunting, DEEP, lantern, WHITE } from './sceneryKit';
import { airBalloon, cloudHeap, pane, SAILS, sock, TURF } from './skyScenery';
import { mix } from './style';

const DUSK = 0x3a2c6c;
const MARKS: readonly Mark[] = ['star', 'heart', 'square', 'moon', 'leaf', 'peak', 'ring', 'bars'];
/** Toy paint as it looks in the shade of the tower. */
const FADED = [0x8c6a94, 0x6474a4, 0x66889c, 0x7a70a8, 0x9a7a90] as const;

/** Broad painted ribbons that wind up the stone of the wind tower. The picture repeats both ways. */
export function paintRibbons(c: C, size: number): void {
  for (const dy of [-size, 0, size]) {
    path(c, [[0, dy + size * 0.62], [size, dy - size * 0.38], [size, dy - size * 0.2], [0, dy + size * 0.8]]);
    c.fillStyle = css(0x3f8098, 0.42);
    c.fill();
    c.strokeStyle = css(0xd8c4e0, 0.28);
    c.lineWidth = 3;
    c.beginPath();
    for (const at of [0.62, 0.8]) {
      c.moveTo(0, dy + size * at);
      c.lineTo(size, dy + size * (at - 1));
    }
    c.stroke();
  }
}

/** Eight by eight big blocks, each colour paled by the dusk. The picture repeats both ways. */
export function paintBlockWall(c: C, size: number): void {
  const n = 8;
  const s = size / n;
  c.fillStyle = css(mix(FADED[1], DIM, 0.55));
  c.fillRect(0, 0, size, size);
  const rand = random(12);
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
    const colour = mix(FADED[Math.floor(rand() * FADED.length)], 0x7880b0, 0.36);
    toyBlock(c, col * s + 0.8, row * s + 0.8, s - 1.6, s - 1.6, colour, { back: 0, bevel: 0.55, felt: rand() > 0.65, mark: rand() > 0.8 ? MARKS[Math.floor(rand() * 8)] : undefined });
  }
  grain(c, size, size, 0.08);
}

/** A tall window with a round top and foot, a stone ring, and a shelf of leaves when somebody is home. 72 by 94. */
export function paintPorthole(c: C, lit: boolean, warm: number): void {
  roundRect(c, 8, 2, 56, 78, 28);
  c.fillStyle = gradient(c, 8, 0, 64, 0, [[0, 0x4a3c78], [0.5, 0x9080b4], [1, 0xe8c8cc]]);
  c.fill();
  roundRect(c, 14, 8, 44, 66, 22);
  c.fillStyle = gradient(c, 0, 8, 0, 74, lit ? [[0, 0xffe4c8], [0.5, mix(warm, 0xffb080, 0.4)], [1, 0xe0806a]] : [[0, 0x35508e], [0.6, 0x5f86bc], [1, 0xc094c0]]);
  c.fill();
  c.save();
  c.clip();
  if (lit) {
    for (const s of [-1, 1]) {
      c.fillStyle = css(0x9a5a9c, 0.72);
      c.beginPath();
      c.moveTo(36 + s * 24, 6);
      c.quadraticCurveTo(36 + s * 5, 30, 36 + s * 18, 60);
      c.lineTo(36 + s * 24, 78);
      c.fill();
    }
  } else {
    path(c, [[12, 52], [44, 6], [56, 6], [12, 68]]);
    c.fillStyle = css(WHITE, 0.16);
    c.fill();
  }
  c.fillStyle = css(0x4a3c78);
  c.fillRect(34.4, 6, 3.4, 70);
  c.fillRect(12, 38, 50, 3.4);
  c.restore();
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(6, 88, 60, 5);
  roundRect(c, 3, 78, 66, 11, 3);
  c.fillStyle = gradient(c, 3, 0, 69, 0, [[0, 0x54406e], [1, 0xc8a0b4]]);
  c.fill();
  if (lit) foliage(c, [[14, 76, 6], [25, 75, 7], [37, 76, 6], [48, 75, 7], [58, 76, 6]], TURF, 7, 2.4);
}

/** A window block with a plank for a sill. 72 by 94. */
export function paintBlockWindow(c: C, lit: boolean, warm: number): void {
  windowBlock(c, 8, 8, 62, lit ? 0xc08a98 : 0x7a82b8, warm, lit, 0.1);
  c.fillStyle = css(DEEP, 0.36);
  c.fillRect(6, 84, 62, 5);
  toyBlock(c, 4, 72, 66, 13, 0xb08478, { back: 0.3, bevel: 0.8 });
  if (!lit) return;
  toyBlock(c, 12, 58, 14, 14, 0x66a08c, { felt: true });
  toyBlock(c, 27, 61, 11, 11, 0xc07888);
}

/** Pennants, a wind sock and a flower basket on the wall of the wind tower. 220 by 130. */
export function paintWindDressing(c: C, seed: number): void {
  const variant = seed % 3;
  if (variant === 0) {
    c.fillStyle = css(mix(0x8a6070, DEEP, 0.3));
    c.fillRect(34, 20, 5, 34);
    sock(c, 41, 32, 78, 26, 0x4a86a4, 0xc8b0cc);
  } else if (variant === 1) {
    for (let i = 0; i < 9; i++) strand(c, 40 + i * 10, 26, 26 + ((i * 29) % 40), 0x34566c, i + 4, i % 2 ? 0x3f7a78 : 0x5c9a7c);
    foliage(c, [[44, 26, 13], [66, 22, 16], [90, 24, 15], [112, 27, 12]], [0x28405c, 0x34706c, 0x5c9a74, 0xb0a8c0], 5, 3);
    for (let i = 0; i < 9; i++) circle(c, 40 + i * 9.4, 20 + ((i * 7) % 14), 2.6, css([0xc87ca8, 0xd8c4e4][i % 2]));
  } else {
    // Three long pennants on a rod.
    c.fillStyle = css(mix(0x8a6070, DEEP, 0.2));
    c.fillRect(30, 18, 98, 4);
    for (const [x, len, colour] of [[36, 74, 0x4a86a4], [68, 92, 0xa8649a], [100, 66, 0x7a68b0]] as const) {
      path(c, [[x, 21], [x + 22, 21], [x + 22, 21 + len], [x + 11, 11 + len], [x, 21 + len]]);
      c.fillStyle = gradient(c, x, 0, x + 22, 0, [[0, mix(colour, DUSK, 0.4)], [0.5, colour], [1, mix(colour, WHITE, 0.2)]]);
      c.fill();
      c.fillStyle = css(0xe0d0e4, 0.7);
      c.fillRect(x, 32, 22, 4);
      c.fillRect(x, 40, 22, 2);
    }
  }
}

/** Shelves of toys, a felt garland and a block lamp on the wall of the block tower. 220 by 130. */
export function paintBlockDressing(c: C, seed: number, warm: number): void {
  const variant = seed % 3;
  glow(c, 162, 58, 60, 0xff9a5a, 0.5);
  windowBlock(c, 150, 44, 25, 0xa87868, warm);
  toyBlock(c, 146, 37, 33, 8, 0xa06a80, { back: 0.4 });
  if (variant === 0) {
    toyBlock(c, 26, 84, 96, 9, 0x9a7068, { back: 0.5 });
    for (const [x, s, colour, k] of [[92, 24, 0x6890b0, 0], [62, 28, 0xb07888, 1], [34, 22, 0x70a08c, 3]] as const) toyBlock(c, x, 84 - s, s, s, colour, { mark: MARKS[k], bevel: 0.8 });
  } else if (variant === 1) {
    for (let i = 0; i < 5; i++) {
      const [x, y] = [26 + i * 22, 26 + Math.sin((i / 4) * Math.PI) * 12];
      toyBlock(c, x, y, 19, 24, [0xb07888, 0xc8b4b0, 0x6890b0, 0x70a08c, 0x8a80b8][i], { felt: true, back: 0, bevel: 0.8 });
      paintMark(c, x + 9.5, y + 12, 5, i % 2 ? 'star' : 'heart', 0xf0e4e4, 0.8);
    }
    c.strokeStyle = css(0xe0d0cc, 0.8);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18, 22);
    c.quadraticCurveTo(80, 48, 140, 22);
    c.stroke();
  } else heap(c, 76, 112, 22, [4, 3, 1], (col, row) => [0x5c9484, 0x6aa48c, 0x548a86][(col + row) % 3], { felt: true, bevel: 0.75 });
}

/** The top of the wind tower: a deck with a rail, a lamp room, and balloons tied up. (0, top) is the roof line's left end. */
export function paintWindRoof(c: C, w: number, top: number): void {
  const cx = w * 0.5;
  // Balloons and bunting stand behind the lamp room.
  airBalloon(c, w * 0.22, top - 126, 33, 0x4a90ac, 0xe4d0d8);
  airBalloon(c, w * 0.8, top - 116, 30, 0xa8649a, 0xe4d0d8);
  roundRect(c, cx - 58, top - 74, 116, 74, 4);
  c.fillStyle = gradient(c, cx - 58, 0, cx + 58, 0, [[0, 0x5a4a88], [0.5, 0xb8a4c8], [1, 0xf4d8d0]]);
  c.fill();
  for (const dx of [-36, -12, 12, 36]) pane(c, cx + dx, top - 60, 17, 0xffac58);
  c.fillStyle = css(DUSK, 0.36);
  c.fillRect(cx - 58, top - 74, 116, 8);
  c.beginPath();
  c.moveTo(cx - 76, top - 70);
  c.quadraticCurveTo(cx - 22, top - 82, cx, top - 116);
  c.quadraticCurveTo(cx + 22, top - 82, cx + 76, top - 70);
  c.quadraticCurveTo(cx, top - 58, cx - 76, top - 70);
  c.fillStyle = gradient(c, cx - 76, 0, cx + 76, 0, [[0, 0x3a2c6c], [0.55, 0x7a5cb8], [1, 0xd0a8d8]]);
  c.fill();
  c.fillStyle = css(0x5a4060);
  c.fillRect(cx - 1.5, top - 130, 3, 18);
  sock(c, cx + 2, top - 124, 46, 11, SAILS[0], SAILS[1]);
  bunting(c, cx - 66, top - 66, w * 0.24, top - 30, 10, SAILS, 10);
  bunting(c, cx + 66, top - 66, w * 0.78, top - 30, 10, SAILS, 10);
  // The deck.
  c.strokeStyle = css(0xa88290);
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 14; x < w - 6; x += 32) {
    c.moveTo(x, top);
    c.lineTo(x, top - 24);
  }
  c.moveTo(8, top - 24);
  c.lineTo(w - 8, top - 24);
  c.stroke();
  c.fillStyle = gradient(c, 0, top - 6, 0, top + 30, [[0, 0x4a7f9a], [1, 0x33507c]]);
  c.fillRect(6, top - 4, w - 12, 30);
  c.fillStyle = css(0xe0c0c8);
  c.fillRect(0, top - 8, w, 8);
  c.fillStyle = css(WHITE, 0.7);
  c.fillRect(0, top - 8, w, 2);
  for (let x = 18, i = 0; x < w - 20; x += 30, i++) {
    c.beginPath();
    c.arc(x + 9, top + 3, 11, 0, Math.PI);
    c.fillStyle = css(i % 2 ? 0xc8a8c4 : 0x7a5cb8);
    c.fill();
  }
  c.fillStyle = css(0x4a3a72);
  c.fillRect(6, top + 24, w - 12, 5);
  cloudHeap(c, w * 0.07, top + 26, 118, 38, 0x8f7cbc, 0xecc8d4, 5, true);
  cloudHeap(c, w * 0.94, top + 26, 110, 34, 0x8f7cbc, 0xecc8d4, 8, true);
  for (const x of [w * 0.36, w * 0.64]) lantern(c, x, top - 32, 0xffac58, 6);
}

/** The top of the block tower: toy battlements, a stepped cap, and flags. */
export function paintBlockRoof(c: C, w: number, top: number): void {
  const cx = w * 0.5;
  heap(c, cx, top - 6, 31, [6, 4, 2], (col, row) => ((col + row) % 2 ? 0x5c84a8 : 0x6c94b4), (col, row) => ({ mark: row === 1 && col > 0 && col < 3 ? 'square' : undefined }));
  pegFlag(c, w * 0.3, top - 4, 104, 0xb86c80);
  pegFlag(c, w * 0.72, top - 4, 92, 0x7a78bc);
  for (const [at, k] of [[0.17, 0], [0.86, 1]] as const) {
    toyBlock(c, w * at - 26, top - 58, 52, 52, k ? 0x70a08c : 0xb07888, { mark: k ? 'moon' : 'star' });
    toyBlock(c, w * at - 17, top - 92, 34, 34, 0xd8c4bc, { mark: k ? 'leaf' : 'heart' });
  }
  const s = 38;
  const n = Math.floor(w / s);
  const step = w / n;
  for (let i = n - 1; i >= 0; i--) if (i % 2 === 0) toyBlock(c, i * step + 5, top - 32, step - 5, 28, [0xb07888, 0x6c94b4, 0x8a80b8, 0x70a08c][(i / 2) % 4], { bevel: 0.85 });
  for (let i = n - 1; i >= 0; i--) toyBlock(c, i * step, top - 6, step - 0.5, 32, i % 2 ? 0xc8b4b0 : 0x9a8cb8, { back: i % 2 ? 0 : 0.12, bevel: 0.85, mark: i % 4 === 1 ? MARKS[i % 8] : undefined });
  c.fillStyle = css(DIM, 0.4);
  c.fillRect(6, top + 26, w - 12, 4);
}

/** Small felt squares on a cord, for the Cube world instead of flags. */
export function feltGarland(c: C, x0: number, x1: number, y: number, sag: number): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t)];
  c.strokeStyle = css(0xe0d0cc, 0.8);
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i <= 20; i++) c.lineTo(...at(i / 20));
  c.stroke();
  const n = Math.round((x1 - x0) / 25);
  for (let i = 0; i < n; i++) {
    const [x, gy] = at((i + 0.5) / n);
    toyBlock(c, x - 7, gy, 14, 14, [TOY.rose, TOY.cream, TOY.blue, TOY.sage, TOY.lilac][i % 5], { felt: true, back: 0 });
    ellipse(c, x, gy + 0.5, 1.6, 1.6, css(DIM, 0.7));
  }
}
