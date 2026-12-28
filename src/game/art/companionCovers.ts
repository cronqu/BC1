/**
 * What Maya hides behind while she waits: one piece of ordinary scenery for each world, and the small "Woof!"
 * that rises from it when she barks.
 *
 * How to use it
 *  - Put `mayaCoverTexture(scene, theme)` at her spot, origin `MAYA_COVER.originX, originY`, in front of her picture.
 *    It hides her sitting, wagging and barking, both ways round. On a bark the very tips of her ears may show.
 *  - At each bark, count the milliseconds from 0 and give `mayaCoverRustle(ms)` to the picture each frame:
 *    x offset, angle and the two scales. After `MAYA_COVER.rustleMs` it is back at rest.
 *  - `woofMarkTexture(scene)` starts at `MAYA_COVER.markY` above the ground and rises. `woofMarkRise(ms)` moves it.
 *  - Never flip the mark: it is a word.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, fir, foliage, gradient, grain, path, random, roundRect, type C } from './canvas';
import { LEAVES } from './countryScenery';
import { blockShadow, DIM, TOY, toyBlock } from './cubeScenery';
import { pot, RUGS } from './desertScenery';
import { paintName } from './lettering';
import { BRASS, CREAM, crate, isManor, Pen, shadow, trunk } from './manorKit';
import { CLAY, POT_LEAVES } from './rungScenery';
import { DEEP, WHITE } from './sceneryKit';
import { BLOSSOM, TURF } from './skyScenery';
import { DUSKLEAF, MOONLIT, MOSS, pumpkin } from './spookyScenery';
import { mix, STYLE, type ThemeId } from './style';
import { fade } from './tiers';

const W = 144;
const H = 126;
const BASE = 122; // the foot of each cover, in the canvas
const SINK = 2; // it stands this far into the ground, like all scenery
const MID = W / 2;

export const MAYA_COVER = {
  w: W,
  h: H,
  /** This point of the picture stands on the ground at her spot. */
  originX: 0.5,
  originY: (BASE - SINK) / H,
  /** Where her own picture goes, from the cover's spot: right behind it. */
  dogX: 0,
  dogY: 0,
  /** What the drawing takes up: half its width on the ground, half its greatest width, and its height, at most. */
  halfFoot: 62,
  half: 66,
  tall: 119,
  /** One rustle, from the bark to rest. */
  rustleMs: 520,
  /** Where the middle of the "Woof!" starts, above the ground, how far it rises and how long it shows. */
  markY: 128,
  markRise: 22,
  markMs: 1400,
} as const;

type Paint = (c: C) => void;
const P = new Pen(1.8);
const FINE = new Pen(1.3);
const TURN = Math.PI * 2;

/** A small flower with five petals. */
function flower(c: C, x: number, y: number, r: number, petal: number, heart: number): void {
  for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26 - 0.3) * r, y + Math.sin(a * 1.26 - 0.3) * r, r * 0.82, css(a < 2 ? mix(petal, DEEP, 0.12) : petal));
  circle(c, x, y, r * 0.6, css(heart));
}

function grass(c: C, x: number, base: number, h: number, tones: readonly [number, number], seed: number, blades = 9): void {
  const rand = random(seed);
  c.lineCap = 'round';
  for (let i = 0; i < blades; i++) {
    const lean = (i / (blades - 1) - 0.5) * h * 1.1 + (rand() - 0.5) * 4;
    const tall = h * (0.65 + rand() * 0.35);
    c.strokeStyle = css(tones[i % 2]);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + lean * 0.2, base);
    c.quadraticCurveTo(x + lean * 0.3, base - tall * 0.7, x + lean, base - tall);
    c.stroke();
  }
}

// ----- The covers -----

/** A wall of snow blocks, half snowed in, with a little fir beside it. */
const snowWall: Paint = (c) => {
  ellipse(c, MID, BASE, 60, 3.6, css(0x3c5a9c, 0.4));
  const ice = (trace: () => void, top: number, h: number): void => {
    trace();
    c.fillStyle = gradient(c, MID + 30, top, MID - 30, top + h, [[0, 0xfafdff], [0.45, 0xd2e4fb], [1, 0x8aabe4]]);
    c.fill();
    c.strokeStyle = css(0x4a6cb0, 0.85);
    c.lineWidth = 1.8;
    c.lineJoin = 'round';
    c.stroke();
  };
  c.fillStyle = css(0x7a9cda);
  c.fillRect(24, 24, 96, BASE - 24);
  const rows = [[24, 32, 34, 30], [24, 47, 49], [24, 30, 36, 30], [22, 49, 51]];
  rows.forEach(([x0, ...wide], r) => {
    let x = x0;
    for (const w of wide) {
      const y = 22 + r * 25;
      const at = x;
      ice(() => roundRect(c, at, y, w - 0.6, 24.4, 5), y - 2, 28);
      ellipse(c, x + w * 0.66, y + 5, w * 0.2, 1.8, css(WHITE, 0.9));
      x += w;
    }
  });
  // Fresh snow along the top, and a drift blown against its foot.
  ice(() => {
    c.beginPath();
    c.moveTo(20, 30);
    c.bezierCurveTo(18, 18, 30, 14, 40, 16);
    c.bezierCurveTo(48, 5, 66, 4, 76, 11);
    c.bezierCurveTo(88, 8, 98, 12, 104, 16);
    c.bezierCurveTo(118, 14, 126, 20, 123, 30);
    c.quadraticCurveTo(116, 38, 108, 30);
    c.quadraticCurveTo(100, 27, 94, 33);
    c.quadraticCurveTo(84, 41, 74, 31);
    c.quadraticCurveTo(62, 26, 52, 33);
    c.quadraticCurveTo(42, 37, 34, 31);
    c.quadraticCurveTo(26, 37, 20, 30);
    c.closePath();
  }, 6, 40);
  fir(c, 28, 116, 56, 0x1d5560, 0x3f8c80, 5, 0xe6f2ff, 0.34);
  ice(() => {
    c.beginPath();
    c.moveTo(10, 123);
    c.bezierCurveTo(16, 104, 40, 102, 56, 112);
    c.bezierCurveTo(76, 118, 88, 98, 112, 99);
    c.bezierCurveTo(128, 100, 134, 112, 134, 123);
    c.closePath();
  }, 98, 28);
  c.strokeStyle = css(WHITE, 0.95);
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke(new Path2D('M98 103 Q112 100 122 107 M80 14 Q92 12 102 19'));
};

/** A striped rug airing on a rail, with clay pots and dune grass at its foot. */
const rugAndPots: Paint = (c) => {
  shadow(c, MID, BASE, 58);
  const wood = 0x9a5f52;
  for (const x of [20, 118]) P.box(c, x, 8, 6, 114, wood, 2);
  const [x, y, w, h] = [24, 12, 96, 109];
  roundRect(c, x, y, w, h, 3);
  P.fill(c, RUGS[1], x, w);
  c.save();
  roundRect(c, x, y, w, h, 3);
  c.clip();
  const cream = 0xf0d0b8;
  for (const [at, tall, colour] of [[20, 7, RUGS[0]], [30, 3, cream], [62, 3, cream], [68, 7, RUGS[0]], [84, 3, cream]] as const) P.bar(c, x, at, w, tall, colour, 0.92);
  for (let k = 0; k < 6; k++) {
    const mx = x + 8 + k * 16;
    path(c, [[mx, 38], [mx + 8, 48], [mx, 58], [mx - 8, 48]]);
    c.fillStyle = css(k % 2 ? cream : 0xe89a86);
    c.fill();
    path(c, [[mx, 43], [mx + 4, 48], [mx, 53], [mx - 4, 48]]);
    c.fillStyle = css(RUGS[2]);
    c.fill();
  }
  // The folds of the cloth.
  for (const fx of [42, 74, 104]) {
    c.fillStyle = gradient(c, fx - 9, 0, fx + 9, 0, [[0, DEEP, 0], [0.5, DEEP, 0.2], [1, DEEP, 0]]);
    c.fillRect(fx - 9, y, 18, h);
  }
  c.restore();
  P.box(c, 12, 7, 120, 7, wood, 3);
  for (const s of [12, 132]) P.oval(c, s, 10.5, 4.6, 4.6, mix(wood, WHITE, 0.14));
  for (let fx = 27; fx < 120; fx += 5) FINE.bar(c, fx, 117, 1.6, 5, cream);
  grass(c, 72, BASE, 26, [0x5a8a62, 0x8cb070], 5);
  pot(c, 34, BASE, 52, 0xc07050, 1);
  pot(c, 108, BASE, 62, 0xb4608a, 2);
  pot(c, 61, BASE + 1, 27, 0x4f8f9c, 2);
  grass(c, 88, BASE + 1, 16, [0x5a8a62, 0xa8c480], 9, 7);
};

/** A round garden hedge in flower. */
const hedge: Paint = (c) => {
  shadow(c, MID, BASE, 58);
  c.save();
  c.beginPath();
  c.rect(0, 0, W, BASE + 1);
  c.clip();
  c.fillStyle = css(LEAVES[0]);
  c.fillRect(20, 96, 104, 30);
  foliage(c, [[34, 98, 24], [110, 98, 24], [72, 100, 26], [36, 66, 24], [108, 66, 24], [72, 66, 30], [50, 36, 25], [94, 36, 25], [72, 28, 23]], LEAVES, 41, 3.6);
  c.restore();
  for (const [x, y] of [[44, 34], [92, 24], [74, 56], [30, 70], [112, 62], [54, 90], [96, 92], [24, 106], [120, 104]] as const) flower(c, x, y, 3.8, 0xfff0f2, 0xd87a94);
  for (const [x, y] of [[62, 20], [104, 44], [48, 62], [80, 80], [36, 92], [110, 82], [74, 106]] as const) flower(c, x, y, 3, 0xe88aa6, 0xfff0f2);
};

/** A small cloud that has come down for a rest, with windflowers round it. */
const cloudPuff: Paint = (c) => {
  ellipse(c, MID, BASE, 56, 3.6, css(0x4a3a7c, 0.36));
  const [low, high] = [0xc2b6ec, 0xfffaf8];
  const puffs = [[72, 76, 40], [40, 98, 25], [104, 98, 25], [72, 100, 24], [34, 68, 22], [110, 68, 22], [46, 38, 25], [98, 38, 25], [72, 28, 23]] as const;
  c.save();
  c.beginPath();
  c.rect(0, 0, W, BASE);
  c.clip();
  for (const [x, y, r] of puffs) circle(c, x, y, r + 1.6, css(0x7a68b4));
  for (const [x, y, r] of puffs) circle(c, x, y, r, css(low));
  c.fillStyle = css(low);
  c.fillRect(30, 100, 84, 26);
  c.globalCompositeOperation = 'source-atop';
  for (const [x, y, r] of puffs) {
    const g = c.createRadialGradient(x + r * 0.36, y - r * 0.42, 0, x + r * 0.1, y - r * 0.1, r);
    g.addColorStop(0, css(high));
    g.addColorStop(0.6, css(mix(low, high, 0.8), 0.85));
    g.addColorStop(1, css(low, 0));
    circle(c, x, y, r, g);
  }
  c.fillStyle = gradient(c, 0, 90, 0, BASE, [[0, low, 0], [1, 0x9c8cd4, 0.55]]);
  c.fillRect(0, 90, W, 40);
  c.restore();
  // The little curls inside a drawn cloud.
  c.strokeStyle = css(0x9484cc, 0.75);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.stroke(new Path2D('M46 58 Q54 48 66 54 M84 66 Q94 56 106 63 M42 88 Q54 80 64 87 M86 92 Q96 84 104 90 M66 38 Q74 32 82 37'));
  for (const [x, h] of [[24, 14], [122, 17], [34, 9]] as const) {
    grass(c, x, BASE + 1, h, [TURF[1], TURF[2]], x, 5);
    flower(c, x + 2, BASE - h, 3.2, BLOSSOM[2], BLOSSOM[3]);
  }
};

/** A stack of big toy blocks. */
const toyStack: Paint = (c) => {
  blockShadow(c, MID, BASE, 58);
  const s = 33;
  c.fillStyle = css(DIM);
  c.fillRect(27, 40, 92, BASE - 40); // no gaps between the blocks
  const rows = [[TOY.blue, TOY.cream, TOY.rose], [TOY.sage, TOY.lilac, TOY.blue], [TOY.rose, TOY.sage, TOY.cream]] as const;
  const marks = [['star', undefined, 'heart'], [undefined, 'ring', undefined], ['leaf', undefined, 'moon']] as const;
  rows.forEach((row, r) => row.forEach((colour, k) => {
    toyBlock(c, 25 + k * s + [0, 2, -1][r], BASE - (r + 1) * s, s, s, colour, { mark: marks[r][k], back: 0.24 });
  }));
  toyBlock(c, 46, BASE - 3 * s - 15, 57, 15, TOY.plum, { back: 0.24 });
};

/** Crates from the roof garden, with herbs growing out of the top one. */
const crates: Paint = (c) => {
  shadow(c, MID, BASE, 58);
  foliage(c, [[48, 24, 12], [66, 19, 13], [86, 20, 13], [100, 26, 10]], POT_LEAVES, 17, 3);
  for (const [x, y] of [[54, 16], [78, 11], [96, 20]] as const) flower(c, x, y, 3, 0xffe6e0, 0xd87868);
  crate(c, P, 72, 72, 88, 46, 0xc08a68);
  crate(c, P, 46, BASE, 56, 52, 0xb47c60);
  crate(c, P, 101, BASE, 52, 52, 0xcc9874);
  // A folded cloth over the edge, and a small pot in front.
  P.poly(c, [[88, 27], [112, 27], [112, 54], [100, 62], [88, 54]], 0x238a88);
  FINE.bar(c, 89, 44, 22, 4, 0xf6ead4, 0.9);
  P.poly(c, [[60, 102], [84, 102], [80, 122], [64, 122]], CLAY);
  P.box(c, 58, 97, 28, 7, mix(CLAY, WHITE, 0.16), 2);
  foliage(c, [[66, 92, 7], [76, 90, 8]], POT_LEAVES, 23, 2.4);
};

/** A heap of pumpkins on a leaf pile. Pale leaves and moonlit edges keep its shape clear in the dark. */
const pumpkinHeap: Paint = (c) => {
  shadow(c, MID, BASE, 58);
  c.save();
  c.beginPath();
  c.rect(0, 0, W, BASE + 1);
  c.clip();
  c.fillStyle = css(DUSKLEAF[0]);
  c.fillRect(20, 96, 104, 30);
  foliage(c, [[34, 98, 23], [110, 98, 23], [72, 96, 26], [36, 68, 22], [108, 68, 22], [72, 62, 28], [48, 35, 23], [96, 35, 23], [72, 29, 24]], DUSKLEAF, 7, 3.8);
  foliage(c, [[22, 112, 9], [122, 112, 9], [30, 52, 8], [116, 50, 8]], MOSS, 12, 3);
  c.restore();
  pumpkin(c, 72, 58, 44, 0);
  pumpkin(c, 44, 90, 46, 0);
  pumpkin(c, 101, 89, 46, 0);
  pumpkin(c, 38, BASE, 42, 0);
  pumpkin(c, 108, BASE, 42, 0);
  pumpkin(c, 73, BASE + 1, 48, 2);
  // Moonlight along the leaves at the top right.
  c.fillStyle = css(MOONLIT, 0.85);
  for (const [x, y, a] of [[84, 12, 0.5], [95, 17, 0.8], [106, 25, 1], [114, 34, 1.2], [118, 48, 1.4], [128, 86, 1.3], [131, 97, 1.5], [70, 9, 0]] as const) {
    c.beginPath();
    c.ellipse(x, y, 4.4, 2.2, a, 0, TURN);
    c.fill();
  }
};

/** Old trunks under a dust sheet. */
const dustSheet: Paint = (c) => {
  shadow(c, MID, BASE, 58);
  trunk(c, P, MID, BASE, 104, 54, 0x4f6ca4);
  const cloth = 0xe8e0f0;
  c.beginPath();
  c.moveTo(18, 104);
  c.bezierCurveTo(16, 78, 24, 66, 27, 46);
  c.bezierCurveTo(28, 26, 30, 15, 42, 12);
  c.bezierCurveTo(56, 14, 66, 6, 78, 9);
  c.bezierCurveTo(94, 6, 108, 9, 114, 18);
  c.bezierCurveTo(119, 36, 118, 60, 124, 76);
  c.bezierCurveTo(127, 88, 126, 96, 127, 106);
  // A hanging hem in soft waves.
  for (let k = 0; k < 6; k++) c.quadraticCurveTo(118 - k * 18.2, 98 + (k % 2) * 16, 109 - k * 18.2, 105 - (k % 2) * 2);
  c.closePath();
  P.fill(c, cloth, 18, 108, 0.3);
  c.save();
  c.clip();
  // Folds fall from the corners of what is under it.
  for (const [x0, y0, x1, wide] of [[42, 14, 28, 10], [50, 40, 48, 8], [74, 34, 72, 11], [98, 30, 98, 9], [112, 20, 117, 9]] as const) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(x0 + (x1 - x0) * 0.3, 70, x1, 112);
    c.lineTo(x1 + wide, 112);
    c.quadraticCurveTo(x0 + (x1 - x0) * 0.3 + wide * 0.4, 70, x0, y0);
    c.fillStyle = css(mix(cloth, 0x5a4a80, 0.42), 0.5);
    c.fill();
  }
  c.strokeStyle = css(mix(cloth, 0x5a4a80, 0.4), 0.7);
  c.lineWidth = 1.6;
  c.stroke(new Path2D('M34 30 Q70 40 112 26'));
  c.restore();
  // One mended corner.
  P.box(c, 84, 62, 15, 14, 0xc25068, 2);
  c.strokeStyle = css(CREAM);
  c.lineWidth = 1.2;
  c.setLineDash([2.4, 2]);
  c.strokeRect(86.4, 64.4, 10.2, 9.2);
  c.setLineDash([]);
  // A hat box left on the floor in front.
  P.box(c, 22, 100, 34, 22, 0x5a9a84, 3);
  P.box(c, 20, 96, 38, 8, 0x7ab49c, 3);
  FINE.bar(c, 36, 104, 5, 17, BRASS);
};

const COVERS: Partial<Record<ThemeId, Paint>> = {
  ice: snowWall,
  desert: rugAndPots,
  sky: cloudPuff,
  cube: toyStack,
  rung: crates,
  spooky: pumpkinHeap,
  manorKitchen: crates,
  manorBasement: crates,
  manorOutside: hedge,
};
/** The hedge suits every green world, the dust sheet every other room of the Mansion. */
const coverOf = (theme: ThemeId): Paint => COVERS[theme] ?? (isManor(theme) ? dustSheet : hedge);

/** The cover for a world. Origin: MAYA_COVER.originX and originY. Painted the first time it is asked for. */
export function mayaCoverTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `maya-cover-${theme}`, W, H, (c) => {
    coverOf(theme)(c);
    grain(c, W, H, 0.09);
    fade(c, 'soft', theme); // as quiet as the plants round it, so it does not give her away
  });
}

// ----- "Woof!" -----

const MARK_W = 66;
const MARK_H = 38;

/** The small "Woof!" with three sound lines over it, light with a dark edge so that it reads in every world. */
export function woofMarkTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'maya-woof', MARK_W, MARK_H, (c) => {
    const lines = new Path2D('M13 12 L8.5 6.5 M33 9 V2.6 M53 12 L57.5 6.5');
    c.lineCap = 'round';
    for (const [colour, width] of [[STYLE.ink, 5.4], [0xfffaf0, 2.4]] as const) {
      c.strokeStyle = css(colour);
      c.lineWidth = width;
      c.stroke(lines);
    }
    paintName(c, 'Woof!', MARK_W / 2, 32, 15, { colour: STYLE.ink, weight: 0.2, halo: STYLE.ink, bow: 1.4 });
    paintName(c, 'Woof!', MARK_W / 2, 32, 15, { colour: 0xfffaf0, weight: 0.2, bow: 1.4 });
  });
}

// ----- Motion -----

/** TODO phase 7: every shake and rise goes through here, so reduced motion can make it 0. */
const lively = (amount: number): number => amount;

/** How the cover stands `ms` after a bark: three quick shakes that die away. At rest before 0 and after rustleMs. */
export function mayaCoverRustle(ms: number): { x: number; angle: number; scaleX: number; scaleY: number } {
  const t = ms / MAYA_COVER.rustleMs;
  if (!(t > 0 && t < 1)) return { x: 0, angle: 0, scaleX: 1, scaleY: 1 };
  const left = lively((1 - t) ** 1.5);
  const swing = Math.sin(t * Math.PI * 6) * left;
  const puff = Math.sin(t * Math.PI * 3) * left;
  return { x: swing * 2.4, angle: swing * 1.6, scaleX: 1 + puff * 0.03, scaleY: 1 + Math.abs(puff) * 0.035 };
}

/** The mark `ms` after a bark: how far it has risen, how large and how clear it is. alpha is 0 when it is over. */
export function woofMarkRise(ms: number): { y: number; scale: number; alpha: number } {
  const t = ms / MAYA_COVER.markMs;
  if (!(t >= 0 && t < 1)) return { y: 0, scale: 1, alpha: 0 };
  const out = 1 - (1 - t) ** 2;
  return { y: -lively(MAYA_COVER.markRise) * out, scale: 1 - lively(0.4) * Math.max(0, 1 - t * 7), alpha: Math.min(1, (1 - t) * 3.2) };
}
