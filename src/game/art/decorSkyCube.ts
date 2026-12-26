/**
 * Decor for the Falling (sky) world and the Cube world: their own kinds, the forest round the thief's house,
 * the tall building at the end of the world, and a cottage. Feet stand on the bottom edge, in the middle.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, roundRect, strand, type C } from './canvas';
import {
  blockShadow, cubeDoor, cubeFir, cubeHouse, cubeTree, DIM, FELT_LEAVES, heap, paintMark, pegFlag, stack, TOY, toyBlock, windowBlock, type Mark,
} from './cubeScenery';
import { strata } from './desertScenery';
import { archDoor, bunting, DEEP, lantern, WHITE } from './sceneryKit';
import { airBalloon, BLOSSOM, capHouse, cloudHeap, ISLE_ROCK, pane, SAILS, skyKite, sock, spill, TURF, turfEdge, windTree } from './skyScenery';
import { edge, mix, PALETTES, type ThemeId } from './style';

type Paint = (c: C, theme: ThemeId, w: number, h: number) => void;
type Kind = { size: [number, number]; paint: Paint };

const DUSK = 0x3a2c6c;
const TIMBER = 0xa8765f;

const shadow = (c: C, x: number, y: number, rx: number): void => ellipse(c, x, y, rx, 3.4, css(DEEP, 0.36));

function finish(c: C, fill: string | CanvasGradient, line: number, width = 1.6): void {
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = css(edge(line, 0.5), 0.85);
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
}

function pole(c: C, x: number, y0: number, y1: number, w: number, colour = TIMBER): void {
  roundRect(c, x - w / 2, y0, w, y1 - y0, w * 0.4);
  finish(c, gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, mix(colour, DEEP, 0.42)], [0.55, colour], [1, mix(colour, 0xffe2c8, 0.4)]]), colour, 1.2);
}

/** A little round bird with a bright belly. */
function bird(c: C, x: number, y: number, s: number, colour: number, dir: 1 | -1): void {
  c.save();
  c.translate(x, y);
  c.scale(dir * s, s);
  path(c, [[-6, -4], [-15, -8], [-13, -1]]);
  c.fillStyle = css(mix(colour, DEEP, 0.3));
  c.fill();
  c.beginPath();
  c.ellipse(0, -5, 8.4, 7, -0.25, 0, Math.PI * 2);
  c.moveTo(11, -11);
  c.arc(5.4, -11, 5.4, 0, Math.PI * 2);
  finish(c, gradient(c, -8, -14, 8, 2, [[0, mix(colour, WHITE, 0.2)], [1, mix(colour, DEEP, 0.2)]]), colour, 1.3);
  ellipse(c, 3.4, -3.4, 4.6, 3.8, css(mix(colour, 0xfff0ea, 0.72)));
  ellipse(c, -2.6, -6, 5, 3.4, css(mix(colour, DEEP, 0.22)));
  path(c, [[10, -12.4], [15, -10.8], [10, -9.6]]);
  c.fillStyle = css(0xe89a78);
  c.fill();
  circle(c, 7, -12, 1.5, css(0x1d2433));
  circle(c, 7.5, -12.5, 0.5, css(WHITE));
  c.restore();
}

/** Where the water runs in the waterfall decor, for the level to add moving water. */
export const DECOR_FALL = { w: 100, h: 240, top: 16, wide: 50, reach: 190 };

export const SKY_DECOR = {
  skyTree: { size: [190, 170], paint: (c) => {
    shadow(c, 74, 167, 30);
    windTree(c, 72, 168, 142, 0.22, 7, BLOSSOM, 3.4);
    foliage(c, [[52, 164, 8], [66, 162, 9], [84, 165, 8]], TURF, 4, 2.6);
    // Petals carried off by the wind.
    for (const [x, y] of [[150, 118], [162, 98], [138, 142], [120, 158], [176, 122]]) ellipse(c, x, y, 3, 1.8, css(BLOSSOM[2]));
  } },
  hangingVines: { size: [120, 130], paint: (c) => {
    for (let i = 0; i < 13; i++) {
      const x = 12 + i * 8;
      const len = 40 + ((i * 37) % 74);
      strand(c, x, 6, len, 0x2c6a58, i + 3, TURF[i % 3 ? 1 : 2]);
      if (i % 3 !== 1) continue;
      for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 3.4, 6 + len + Math.sin(a * 1.26) * 3.4, 3, css(a < 2 ? 0xa678d4 : 0xc8a4ec));
      circle(c, x, 6 + len, 1.8, css(0xfaf0ff));
    }
    foliage(c, [[14, 8, 9], [32, 9, 11], [52, 8, 12], [72, 9, 11], [92, 8, 11], [108, 7, 8]], TURF, 6, 3);
  } },
  waterfall: { size: [DECOR_FALL.w, DECOR_FALL.h], paint: (c, _t, w, h) => {
    const { top, wide } = DECOR_FALL;
    spill(c, w / 2, top, wide, h - top, 5);
    // Wet stones on both sides of the lip.
    for (const [x, rx, ry] of [[w / 2 - wide * 0.56, 15, 11], [w / 2 + wide * 0.58, 14, 10], [w / 2 - wide * 0.4, 8, 6]] as const) {
      ellipse(c, x, top + 2, rx + 1.4, ry + 1.4, css(0x4a3a72));
      ellipse(c, x, top + 2, rx, ry, gradient(c, x - rx, 0, x + rx, 0, [[0, 0x66528e], [1, 0xd0a0b4]]));
      ellipse(c, x + 1, top - ry * 0.5 + 1, rx * 0.8, ry * 0.42, css(TURF[2]));
    }
  } },
  balloon: { size: [130, 260], paint: (c, _t, w, h) => {
    airBalloon(c, w / 2, 6, 58, SAILS[0], SAILS[1]);
    c.strokeStyle = css(0x8a6470);
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(w / 2, 198);
    c.quadraticCurveTo(w / 2 - 10, 226, w / 2 - 2, h);
    c.stroke();
    c.lineWidth = 1.2;
    for (const s of [-1, 1]) {
      roundRect(c, w / 2 + s * 14 - 4, 184, 8, 11, 3);
      c.fillStyle = css(0xc8a48c);
      c.fill();
    }
  } },
  skyKite: { size: [130, 230], paint: (c, _t, _w, h) => {
    c.strokeStyle = css(0xf4e8f0, 0.9);
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(36, h);
    c.quadraticCurveTo(52, 170, 78, 46);
    c.stroke();
    skyKite(c, 80, 6, 38, 74, SAILS[3], SAILS[1]);
  } },
  windsock: { size: [104, 140], paint: (c) => {
    shadow(c, 20, 137, 16);
    pole(c, 20, 8, 138, 6);
    circle(c, 20, 7, 5, css(edge(SAILS[2], 0.4)));
    circle(c, 20.6, 6.4, 3.8, css(mix(SAILS[2], WHITE, 0.3)));
    sock(c, 25, 24, 72, 24, SAILS[0], SAILS[1]);
    foliage(c, [[10, 134, 6], [22, 133, 7], [33, 135, 5]], TURF, 3, 2.4);
  } },
  birdPerch: { size: [110, 126], paint: (c) => {
    shadow(c, 55, 123, 20);
    pole(c, 55, 34, 124, 7);
    roundRect(c, 6, 60, 98, 6, 3);
    finish(c, gradient(c, 0, 60, 0, 66, [[0, 0xe0b098], [1, 0x7a5060]]), TIMBER, 1.2);
    // A small bird house on top.
    roundRect(c, 38, 24, 34, 30, 4);
    finish(c, gradient(c, 38, 0, 72, 0, [[0, 0x8a7ab4], [0.6, 0xe4d4e4], [1, 0xfff2e8]]), 0x8a7ab4, 1.5);
    path(c, [[31, 27], [55, 5], [79, 27]]);
    finish(c, gradient(c, 31, 0, 79, 0, [[0, mix(SAILS[0], DEEP, 0.35)], [0.55, SAILS[0]], [1, mix(SAILS[0], WHITE, 0.4)]]), SAILS[0], 1.6);
    circle(c, 55, 38, 7, css(0x5a4880));
    circle(c, 55, 38.6, 5.6, css(0x33265a));
    bird(c, 20, 60, 1, 0x5a78d0, 1);
    bird(c, 90, 60, 1.05, 0xb06cc0, -1);
    foliage(c, [[42, 120, 7], [56, 118, 8], [70, 121, 6]], TURF, 8, 2.6);
  } },
  cloudTuft: { size: [150, 56], paint: (c) => {
    cloudHeap(c, 48, 55, 84, 34, 0xa48ccc, 0xfff0ea, 4, true);
    cloudHeap(c, 96, 55, 98, 46, 0xa48ccc, 0xfff6f0, 7, true);
  } },
  pinwheels: { size: [110, 116], paint: (c) => {
    shadow(c, 55, 113, 40);
    for (const [x, y, r, k] of [[28, 52, 22, 0], [82, 62, 19, 2], [55, 26, 24, 3]] as const) {
      pole(c, x, y, 114, 4, 0xd8b8ac);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.3 + k;
        const at = (d: number, t: number): [number, number] => [x + Math.cos(a + t) * d, y + Math.sin(a + t) * d];
        path(c, [[x, y], at(r, -0.1), at(r * 1.02, 0.42), at(r * 0.62, 0.86)]);
        finish(c, css(i % 2 ? 0xf6e8ea : SAILS[k]), SAILS[k], 1.2);
        path(c, [[x, y], at(r * 1.02, 0.42), at(r * 0.62, 0.86)]);
        c.fillStyle = css(DUSK, 0.24);
        c.fill();
      }
      circle(c, x, y, 3, css(0x4a3a72));
    }
    foliage(c, [[22, 111, 6], [40, 112, 6], [58, 110, 7], [78, 112, 6], [92, 112, 5]], TURF, 5, 2.4);
  } },
  skyRock: { size: [122, 84], paint: (c) => {
    shadow(c, 60, 81, 52);
    // Pale crystals behind, blunt topped and lilac, so they are never taken for spikes.
    for (const [x, y, w, a] of [[82, 30, 13, 0.22], [98, 44, 11, 0.42]] as const) {
      c.save();
      c.translate(x, 80);
      c.rotate(a);
      roundRect(c, -w / 2, y - 80, w, 80 - y, 5);
      finish(c, gradient(c, -w / 2, 0, w / 2, 0, [[0, 0x7f6cc4], [0.6, 0xb8a4f0], [1, 0xf0e4ff]]), 0x7f6cc4, 1.5);
      c.restore();
    }
    strata(c, [[4, 82], [8, 52], [16, 34], [36, 24], [62, 28], [78, 42], [86, 82]], ISLE_ROCK, 5, 9);
    strata(c, [[60, 82], [64, 60], [78, 52], [98, 55], [112, 66], [117, 82]], ISLE_ROCK, 9, 8);
    turfEdge(c, 12, 78, 34, 5, 7, 8);
    turfEdge(c, 66, 110, 58, 9, 5, 5);
  } },
} satisfies Record<string, Kind>;

const FACES: readonly Mark[] = ['star', 'heart', 'square', 'moon', 'leaf', 'peak'];
const PAINT = [TOY.rose, TOY.blue, TOY.sage, TOY.lilac, TOY.cream] as const;

export const CUBE_DECOR = {
  blockTree: { size: [140, 164], paint: (c) => {
    blockShadow(c, 70, 160, 34);
    cubeTree(c, 72, 161, 25, 3, [3, 5, 4, 2], [0xc87898, 0xdc94ac, 0xe8b0bc, 0xd088a4], 3);
    for (const [x, y] of [[42, 60], [92, 84], [80, 36]]) toyBlock(c, x, y, 10, 10, TOY.mint, { back: 0.25 });
  } },
  blockBush: { size: [100, 58], paint: (c) => {
    blockShadow(c, 50, 54, 42);
    heap(c, 53, 55, 18, [5, 3], (col, row) => FELT_LEAVES[(col + row * 2) % 4], { felt: true });
    for (const [x, y] of [[28, 33], [62, 40], [52, 14]]) toyBlock(c, x, y, 8, 8, TOY.rose, { back: 0.25 });
  } },
  blockFlower: { size: [84, 92], paint: (c) => {
    blockShadow(c, 42, 88, 26);
    for (const [x, base, s, colour] of [[24, 89, 11, TOY.rose], [58, 89, 13, TOY.lilac]] as const) {
      const cy = base - s * 4.4;
      for (let k = 0; k < 6; k++) toyBlock(c, x - s * 0.2, base - (k + 1) * s * 0.62, s * 0.42, s * 0.62, FELT_LEAVES[0], { back: 0.1 });
      toyBlock(c, x + s * 0.3, base - s * 2, s * 0.9, s * 0.6, FELT_LEAVES[2], { felt: true });
      toyBlock(c, x - s * 1.2, base - s * 1.4, s * 0.9, s * 0.6, FELT_LEAVES[1], { felt: true });
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) toyBlock(c, x + dx * s - s / 2, cy + dy * s - s / 2, s, s, colour, { felt: true, back: 0.14 });
      toyBlock(c, x - s / 2, cy - s / 2, s, s, TOY.cream, { felt: true, back: 0 });
    }
  } },
  blockArch: { size: [180, 146], paint: (c) => {
    blockShadow(c, 34, 142, 26);
    blockShadow(c, 148, 142, 26);
    const s = 30;
    for (const x of [128, 16]) stack(c, x, 143, s, [3], (_col, row) => [TOY.blue, TOY.cream, TOY.blue][row], (_col, row) => ({ mark: row === 1 ? 'star' : undefined }));
    for (let k = 4; k >= 0; k--) toyBlock(c, 14 + k * 29.4, 143 - s * 4, 29.4, s, k % 2 ? TOY.cream : TOY.rose, { mark: k === 2 ? 'heart' : undefined });
    toyBlock(c, 60, 4, 55, 19, TOY.lilac, { back: 0.3 });
  } },
  toyFlag: { size: [80, 140], paint: (c) => {
    blockShadow(c, 24, 136, 20);
    pegFlag(c, 24, 122, 114, TOY.blue);
    toyBlock(c, 10, 112, 28, 25, TOY.wood);
  } },
  blockCloud: { size: [150, 78], paint: (c) => {
    heap(c, 78, 76, 25, [5, 4, 2], (col, row) => mix(0xb8bedc, 0xfaf2ee, Math.min(1, 0.45 + row * 0.24 + (col % 2) * 0.08)), { felt: true, back: 0.18 });
  } },
  dotBlock: { size: [84, 80], paint: (c) => {
    blockShadow(c, 40, 76, 30);
    toyBlock(c, 14, 21, 56, 56, TOY.cream, { mark: 'dots' });
    // Darker dots, so the face reads as a counting block.
    paintMark(c, 42, 49, 15, 'dots', TOY.plum, 1);
  } },
  spinningTop: { size: [88, 84], paint: (c) => {
    blockShadow(c, 42, 80, 16);
    c.translate(44, 80);
    c.rotate(0.2);
    pole(c, 0, -76, -48, 7, TOY.wood);
    circle(c, 0, -77, 5.4, css(mix(TOY.rose, WHITE, 0.15)));
    const tiers = [[-54, 22, 9, TOY.cream], [-46, 34, 11, TOY.blue], [-35, 36, 11, TOY.rose], [-24, 25, 10, TOY.cream], [-14, 13, 14, TOY.blue]] as const;
    for (const [y, half, high, colour] of tiers) {
      roundRect(c, -half, y, half * 2, high, 5);
      finish(c, gradient(c, -half, 0, half, 0, [[0, mix(colour, DIM, 0.5)], [0.55, colour], [0.8, mix(colour, WHITE, 0.4)], [1, mix(colour, DIM, 0.1)]]), colour, 1.4);
    }
  } },
  abacus: { size: [130, 106], paint: (c) => {
    blockShadow(c, 64, 102, 54);
    for (const y of [34, 56, 78]) {
      c.fillStyle = css(mix(TOY.bark, DIM, 0.2));
      c.fillRect(16, y - 1.5, 96, 3);
      const k = (y - 34) / 22;
      const colour = [TOY.rose, TOY.sage, TOY.lilac][k];
      for (let i = 0; i < 6; i++) {
        const x = 24 + i * 11 + (i >= 3 - k ? 26 - k * 2 : 0);
        roundRect(c, x - 5, y - 8, 10, 16, 3);
        finish(c, gradient(c, 0, y - 8, 0, y + 8, [[0, mix(colour, WHITE, 0.4)], [0.5, colour], [1, mix(colour, DIM, 0.4)]]), colour, 1.1);
      }
    }
    for (const x of [6, 108]) toyBlock(c, x, 12, 16, 90, TOY.wood, { back: 0.3 });
    toyBlock(c, 4, 8, 122, 14, TOY.wood, { back: 0.35 });
    toyBlock(c, 4, 91, 122, 11, mix(TOY.wood, TOY.bark, 0.4), { back: 0 });
  } },
  blockStack: { size: [104, 146], paint: (c) => {
    blockShadow(c, 50, 142, 40);
    toyBlock(c, 50, 105, 38, 38, TOY.blue, { mark: 'star' });
    toyBlock(c, 13, 106, 37, 37, TOY.rose, { mark: 'moon' });
    for (const [x, y, s, a, colour, k] of [[53, 86, 36, 0.1, TOY.cream, 1], [46, 53, 32, -0.13, TOY.sage, 4], [51, 24, 27, 0.16, TOY.lilac, 2]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      toyBlock(c, -s / 2, -s / 2, s, s, colour, { mark: FACES[k] });
      c.restore();
    }
  } },
} satisfies Record<string, Kind>;

/** Kinds every world has, built from blocks in the Cube world. Same sizes as elsewhere, so levels can swap themes. */
export function paintBlockForm(c: C, kind: string, warm: number): boolean {
  if (kind === 'pine') {
    blockShadow(c, 40, 127, 26);
    cubeFir(c, 42, 128, 15, 5, [0x2f7f74, 0x3f9480, 0x36886e]);
    return true;
  }
  if (kind === 'tree' || kind === 'birch') {
    blockShadow(c, 44, 117, 24);
    if (kind === 'tree') cubeTree(c, 46, 118, 18, 3, [3, 4, 2], FELT_LEAVES, 1);
    else {
      for (let i = 0; i < 4; i++) toyBlock(c, 38, 118 - (i + 1) * 13, 13, 13, i % 2 ? 0xe8dcd4 : 0xc8b8c4);
      heap(c, 46, 70, 17, [3, 3, 2, 1], (col, row) => [0x7cc498, 0x98d4a4, 0x6ab890][(col + row) % 3], { felt: true });
    }
    return true;
  }
  if (kind === 'bush') {
    blockShadow(c, 36, 38, 30);
    heap(c, 37, 39, 15, [4, 2], (col, row) => FELT_LEAVES[(col * 3 + row) % 4], { felt: true });
    toyBlock(c, 22, 27, 7, 7, TOY.rose, { back: 0.2 });
    toyBlock(c, 44, 10, 7, 7, TOY.rose, { back: 0.2 });
    return true;
  }
  if (kind === 'snowPile') {
    // A low pile of loose blocks.
    blockShadow(c, 42, 32, 34);
    for (const [x, s, k] of [[56, 15, 3], [33, 21, 1], [12, 17, 0]] as const) toyBlock(c, x, 33 - s, s, s, PAINT[k]);
    return true;
  }
  if (kind === 'sign') {
    blockShadow(c, 28, 58, 14);
    toyBlock(c, 24, 32, 9, 27, TOY.bark);
    toyBlock(c, 5, 7, 48, 28, TOY.wood, { back: 0.12 });
    path(c, [[14, 18], [32, 18], [32, 12], [45, 21], [32, 30], [32, 24], [14, 24]]);
    finish(c, css(0x5468c0), 0x5468c0, 1.2);
    return true;
  }
  if (kind === 'lampPost') {
    blockShadow(c, 22, 128, 15);
    glow(c, 22, 24, 22, 0xff9a5a, 0.7);
    for (let i = 0; i < 6; i++) toyBlock(c, 18, 37 + i * 13.4, 10, 13.4, i % 2 ? TOY.cream : TOY.blue);
    toyBlock(c, 12, 116, 22, 13, TOY.wood);
    windowBlock(c, 11, 13, 24, TOY.wood, warm);
    toyBlock(c, 8, 7, 29, 7, TOY.rose, { back: 0.4 });
    return true;
  }
  return false;
}

/** How much room each forest needs round the usual picture. */
export const SKY_CUBE_GROVES = { sky: { side: 92, top: 16 }, cube: { side: 24, top: 10 } };

/** The forest round the thief's house. Dark enough for coins and characters to stand clear of it. */
export function paintSkyCubeGrove(c: C, theme: 'sky' | 'cube'): void {
  if (theme === 'cube') {
    const back = [0x2f6a7c, 0x35747e, 0x2c6276];
    const front = [0x2f7f74, 0x3a8f7c, 0x287068];
    for (const [x, s, rows, trunk] of [[36, 30, [4, 5, 4, 2], 4], [226, 30, [4, 5, 5, 3], 4], [132, 31, [5, 5, 4, 3, 1], 5]] as const) cubeTree(c, x, 292, s, trunk, rows, back, x, { bevel: 0.62 });
    cubeFir(c, 84, 292, 25, 6, front, { bevel: 0.7 });
    cubeFir(c, 188, 292, 27, 6, front, { bevel: 0.7 });
    for (const [x, rows] of [[20, [3, 1]], [136, [4, 2]], [246, [2, 1]]] as const) heap(c, x, 292, 19, rows, (col, row) => front[(col + row) % 3], { felt: true, bevel: 0.7 });
    return;
  }
  const rose = [0x3f2a68, 0x7a4488, 0xb0649c, 0xe49cb8];
  const deep = [0x20405c, 0x2a6a68, 0x4c9860, 0xa8d070];
  windTree(c, 36, 292, 236, 0.1, 5, deep, 4);
  windTree(c, 206, 292, 244, 0.08, 9, deep, 4);
  windTree(c, 112, 292, 262, 0.09, 13, rose, 4);
  windTree(c, 72, 292, 160, 0.18, 17, rose, 3.6);
  windTree(c, 168, 292, 168, 0.14, 21, deep, 3.6);
  foliage(c, [[14, 282, 14], [46, 285, 12], [84, 281, 16], [124, 285, 12], [164, 281, 16], [204, 285, 12], [246, 282, 14]], deep, 11, 3.6);
  for (let i = 0; i < 9; i++) glow(c, 30 + ((i * 61) % 200), 90 + ((i * 47) % 150), 9, 0xffd8c0, 0.24);
}

/** A tower of round porthole windows, wound with a ribbon, with a lamp room and a wind sock on top. */
function paintWindTower(c: C, warm: number): void {
  shadow(c, 120, 397, 100);
  const half = (y: number): number => 44 + ((y - 96) / 302) * 38;
  const body = (): void => {
    c.beginPath();
    c.moveTo(120 - half(96), 96);
    c.lineTo(120 + half(96), 96);
    c.quadraticCurveTo(120 + half(260), 290, 120 + half(398), 398);
    c.lineTo(120 - half(398), 398);
    c.quadraticCurveTo(120 - half(260), 290, 120 - half(96), 96);
    c.closePath();
  };
  body();
  finish(c, gradient(c, 40, 0, 200, 0, [[0, 0x6f5fa4], [0.42, 0xcab8d8], [0.78, 0xfbeae4], [1, 0xffdcc4]]), 0x8a78b4, 2.4);
  c.save();
  body();
  c.clip();
  // Stone courses, then the painted ribbon winding up.
  c.fillStyle = css(DUSK, 0.09);
  for (let y = 104, k = 0; y < 398; y += 12, k++) for (let x = 40 + (k % 2) * 12; x < 200; x += 24) c.fillRect(x, y, 20, 9);
  for (let k = 0; k < 4; k++) {
    const y = 128 + k * 84;
    path(c, [[20, y + 46], [220, y - 6], [220, y + 18], [20, y + 74]]);
    c.fillStyle = gradient(c, 40, 0, 200, 0, [[0, mix(SAILS[0], DUSK, 0.55)], [0.6, SAILS[0]], [1, mix(SAILS[0], 0xffe0c8, 0.4)]]);
    c.fill();
  }
  c.fillStyle = gradient(c, 0, 96, 0, 122, [[0, DUSK, 0.42], [1, DUSK, 0]]);
  c.fillRect(30, 96, 180, 26);
  c.restore();
  for (const [x, y] of [[104, 124], [136, 176], [100, 228], [142, 270], [84, 312], [160, 330]]) pane(c, x, y, 17, warm);
  // The gallery and the lamp room.
  roundRect(c, 62, 86, 116, 12, 4);
  finish(c, gradient(c, 62, 0, 178, 0, [[0, 0x6a4a5c], [1, 0xe8b898]]), TIMBER, 2);
  c.strokeStyle = css(0xb88a78);
  c.lineWidth = 2.6;
  c.beginPath();
  for (let x = 66; x <= 176; x += 15.6) {
    c.moveTo(x, 86);
    c.lineTo(x, 70);
  }
  c.moveTo(64, 70);
  c.lineTo(176, 70);
  c.stroke();
  glow(c, 120, 62, 60, 0xff9a5a, 0.5);
  roundRect(c, 90, 42, 60, 44, 4);
  finish(c, gradient(c, 0, 42, 0, 86, [[0, 0xffeed8], [1, mix(warm, 0xe08068, 0.25)]]), 0x5a4478, 2.6);
  c.fillStyle = css(0x5a4478);
  for (const x of [104, 119, 134]) c.fillRect(x, 42, 2.6, 44);
  c.fillRect(90, 62, 60, 2.4);
  c.beginPath();
  c.moveTo(78, 45);
  c.quadraticCurveTo(108, 34, 120, 8);
  c.quadraticCurveTo(132, 34, 162, 45);
  c.closePath();
  finish(c, gradient(c, 78, 0, 162, 0, [[0, mix(SAILS[2], DUSK, 0.45)], [0.55, SAILS[2]], [1, mix(SAILS[2], WHITE, 0.45)]]), SAILS[2], 2.4);
  pole(c, 120, 0, 14, 3);
  sock(c, 122, 7, 44, 11, SAILS[3], SAILS[1]);
  bunting(c, 176, 74, 226, 128, 8, [SAILS[0], SAILS[3], SAILS[2]], 9);
  bunting(c, 64, 74, 14, 128, 8, [SAILS[2], SAILS[0], SAILS[3]], 9);
  archDoor(c, 120, 398, 46, 72, warm, 0x3a2c58);
  lantern(c, 84, 348, warm, 6);
  lantern(c, 156, 364, warm, 6);
  foliage(c, [[34, 388, 12], [54, 391, 9], [186, 391, 9], [206, 388, 12]], TURF, 4, 3);
}

/** A tower of big blocks with toy battlements, a stepped cap and a flag. */
function paintBlockTower(c: C, warm: number): void {
  blockShadow(c, 120, 397, 104);
  const s = 37;
  const base = 399;
  const wall = [0xa8a8d6, 0xb4b0dc, 0x9ca4d2];
  const x0 = 120 - s * 2 + 3;
  stack(c, x0, base, s, [8, 8, 8, 8], (col, row) => (row === 3 || row === 6 ? (col % 2 ? TOY.rose : TOY.cream) : wall[(col + row * 2) % 3]), (col, row) => ({
    mark: row === 3 || row === 6 ? 'square' : (col * 3 + row) % 7 === 2 ? FACES[(col + row) % 6] : undefined,
  }));
  for (const [col, row] of [[1, 7], [2, 7], [0, 5], [3, 5], [1, 4], [2, 4]]) windowBlock(c, x0 + col * s, base - (row + 1) * s, s, wall[1], warm);
  // Battlements, and the cap in the middle.
  heap(c, 123, base - s * 8 - 10, 26, [3, 2, 1], (col, row) => ((col + row) % 2 ? mix(TOY.blue, WHITE, 0.1) : TOY.blue));
  toyBlock(c, x0 - 8, base - s * 8 - 14, s * 4 + 16, 15, TOY.cream, { back: 0.4 });
  for (const k of [3, 0]) toyBlock(c, x0 - 7 + k * 43.4, base - s * 8 - 34, 26, 21, TOY.rose);
  // Buttresses and a stepped porch with the door in it.
  for (const x of [194, 14]) stack(c, x, base, 30, [2], (_c, row) => [TOY.sage, TOY.cream][row]);
  heap(c, 122, base - 62, 30, [3, 1], (col, row) => ((col + row) % 2 ? TOY.cream : TOY.rose));
  cubeDoor(c, 121, base, 48, 76, TOY.blue, warm);
}

export function paintSkyCubeTower(c: C, theme: 'sky' | 'cube', warm: number): void {
  if (theme === 'cube') paintBlockTower(c, warm);
  else {
    c.save();
    paintWindTower(c, warm);
    c.restore();
  }
}

/** The cottage kind: a round island house with a pointed cap, or a house of blocks. */
export function paintSkyCubeCottage(c: C, theme: 'sky' | 'cube'): void {
  const warm = PALETTES[theme].warm;
  if (theme === 'cube') {
    cubeHouse(c, 28, 177, 34, 4, 2, TOY.cream, TOY.rose, warm, 1);
    heap(c, 172, 177, 13, [2, 1], (col) => FELT_LEAVES[col], { felt: true });
    return;
  }
  capHouse(c, 78, 177, 92, 86, SAILS[2], warm);
  capHouse(c, 142, 177, 56, 58, SAILS[0], warm, false);
  foliage(c, [[22, 170, 9], [36, 172, 8], [120, 172, 9], [168, 170, 10]], TURF, 5, 2.8);
  for (let i = 0; i < 9; i++) circle(c, [20, 28, 36, 42, 116, 124, 160, 168, 174][i], 164 + ((i * 5) % 9), 2.3, css([0xe88cb8, 0xfaf4ff][i % 2]));
}

/** A stall and a well of blocks. */
export function paintBlockStall(c: C, warm: number): void {
  blockShadow(c, 78, 129, 70);
  c.fillStyle = css(DIM, 0.6);
  c.fillRect(20, 38, 118, 56);
  for (const x of [130, 14]) for (let i = 0; i < 4; i++) toyBlock(c, x, 32 + i * 16, 13, 16, i % 2 ? TOY.cream : TOY.wood);
  for (let i = 4; i >= 0; i--) toyBlock(c, 18 + i * 23, 69, 19, 19, PAINT[(i * 2) % 5], { mark: FACES[i] });
  for (let i = 3; i >= 0; i--) toyBlock(c, 12 + i * 33.5, 92, 33.5, 37, i % 2 ? TOY.wood : mix(TOY.wood, TOY.cream, 0.3));
  for (let i = 6; i >= 0; i--) toyBlock(c, 7 + i * 21, 14, 21, 22, i % 2 ? TOY.cream : TOY.rose, { felt: true, back: 0.3 });
  lantern(c, 78, 52, warm, 4.4);
}

export function paintBlockWell(c: C): void {
  blockShadow(c, 50, 119, 42);
  for (const x of [77, 13]) for (let i = 0; i < 4; i++) toyBlock(c, x, 34 + i * 13, 11, 13, i % 2 ? TOY.cream : TOY.wood);
  toyBlock(c, 44, 62, 16, 16, TOY.wood);
  c.fillStyle = css(TOY.cream);
  c.fillRect(51, 40, 2, 23);
  for (let row = 0; row < 2; row++) for (let i = 3; i >= 0; i--) toyBlock(c, 9 + i * 21, 101 - row * 18, 21, 18, [0x9ca4d2, 0xb4b0dc][(i + row) % 2]);
  heap(c, 52, 36, 13, [7, 5, 3], (col, row) => mix(TOY.blue, (col + row) % 2 ? WHITE : DIM, 0.12));
}

/** Low scenery scattered along the ground of the Cube world: 72 by 48, one picture for each variant. */
export function paintBlockScatter(c: C, variant: number, warm: number): void {
  blockShadow(c, 36, 46, 24);
  if (variant === 0) {
    toyBlock(c, 38, 31, 16, 16, TOY.blue, { mark: 'star' });
    toyBlock(c, 18, 34, 13, 13, TOY.rose);
  } else if (variant === 1) {
    for (const [x, tall, colour] of [[20, 22, TOY.rose], [37, 32, TOY.lilac], [53, 24, TOY.cream]] as const) {
      toyBlock(c, x - 1.5, 47 - tall, 4, tall, FELT_LEAVES[0], { back: 0 });
      for (const [dx, dy] of [[5, 0], [0, 5], [-5, 0], [0, -5]]) toyBlock(c, x + dx - 2.4, 47 - tall + dy - 2.6, 5.4, 5.4, colour, { back: 0 });
      toyBlock(c, x - 2.4, 47 - tall - 2.6, 5.4, 5.4, colour === TOY.cream ? TOY.plum : TOY.cream, { back: 0 });
    }
  } else if (variant === 2) heap(c, 37, 47, 13, [4, 2], (col, row) => FELT_LEAVES[(col + row) % 4], { felt: true });
  else if (variant === 3) {
    // A low fence of planks.
    for (const y of [36, 26]) toyBlock(c, 5, y, 62, 6, TOY.cream, { back: 0.2 });
    for (const x of [54, 32, 10]) toyBlock(c, x, 20, 8, 27, TOY.wood, { back: 0.25 });
  } else if (variant === 4) {
    heap(c, 24, 47, 12, [3, 1], (col, row) => FELT_LEAVES[(col * 2 + row) % 4], { felt: true });
    toyBlock(c, 46, 32, 15, 15, TOY.lilac, { mark: 'heart' });
  } else {
    toyBlock(c, 37, 24, 7, 23, TOY.bark);
    windowBlock(c, 32, 9, 16, TOY.cream, warm);
    toyBlock(c, 14, 36, 11, 11, TOY.sage);
  }
}

/** What stands in for the small fence and rocks of other worlds on the islands: driftwood posts with rope, and stones. */
export function paintSkyScatter(c: C, variant: number): boolean {
  if (variant === 3) {
    shadow(c, 36, 46, 28);
    c.strokeStyle = css(0xe4d0cc);
    c.lineWidth = 2.4;
    for (const y of [22, 33]) {
      c.beginPath();
      c.moveTo(9, y);
      c.quadraticCurveTo(22, y + 9, 36, y);
      c.quadraticCurveTo(50, y + 9, 63, y);
      c.stroke();
    }
    for (const x of [9, 36, 63]) pole(c, x, 15, 47, 6);
    return true;
  }
  if (variant === 2) {
    shadow(c, 36, 46, 26);
    strata(c, [[10, 47], [13, 33], [24, 27], [38, 31], [44, 47]], ISLE_ROCK, 5, 6);
    strata(c, [[38, 47], [42, 38], [52, 36], [62, 47]], ISLE_ROCK, 8, 6);
    foliage(c, [[20, 29, 5], [29, 28, 5]], TURF, 3, 2.2);
    return true;
  }
  if (variant !== 4) return false;
  limb(c, 18, 47, 7, 56, 34, 4, 4, 0x5a3a50, 0xc08a78);
  foliage(c, [[20, 44, 6], [34, 45, 6], [46, 44, 5]], TURF, 6, 2.4);
  return true;
}
