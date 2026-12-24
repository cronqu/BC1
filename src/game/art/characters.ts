/**
 * Textures for every character except the hero: thief, rival racers, townspeople.
 * Each texture is CHARACTER_SIZE wide and tall, drawn facing right, with the feet on the bottom edge.
 */
import type Phaser from 'phaser';
import { ball, box, cheek, eye, grin, lumps, oval, paintTexture, poly, smile, type G } from './paint';
import { STYLE, edge, lighten, shade } from './style';

export const CHARACTER_SIZE = { w: 48, h: 56 } as const;

export const CHARACTER_KEYS = {
  thief: 'char-thief',
  rivals: ['char-rival-0', 'char-rival-1', 'char-rival-2'],
  townspeople: ['char-town-0', 'char-town-1', 'char-town-2', 'char-town-3', 'char-town-4'],
} as const;

const BOOT = 0x5b3b2c;
const THIN = STYLE.thinOutline;

const feet = (g: G, colour: number, x1 = 14, x2 = 26, w = 12): void => {
  box(g, x1, 49, w, 6, colour, 3, THIN);
  box(g, x2, 49, w, 6, colour, 3, THIN);
};
const legs = (g: G, colour: number, x1 = 17, x2 = 28, top = 43): void => {
  box(g, x1, top, 7, 51 - top, colour, 2, THIN);
  box(g, x2, top, 7, 51 - top, colour, 2, THIN);
};
const eyes = (g: G, x: number, y: number, r = 3.6): void => {
  eye(g, x, y, r);
  eye(g, x + r * 2.5, y, r * 0.9);
};

/** A cheeky rascal: striped scarf, big grin and a bulging coin sack. Funny, never menacing. */
function thief(g: G): void {
  const coat = 0x8457b8;
  // Sack over the back, with a coin peeping out.
  ball(g, 11, 31, 9.5, 0xc9a06a);
  poly(g, [[8, 23], [6, 17], [11, 20], [15, 17], [15, 23]], 0xc9a06a, THIN);
  ball(g, 9, 32, 3.6, STYLE.coinGold, THIN);
  legs(g, 0x3c3552);
  feet(g, BOOT, 14, 28, 13);
  box(g, 15, 29, 22, 18, coat, 8);
  ball(g, 28, 19, 13, 0xeab58c);
  // Striped head scarf with a knot.
  poly(g, [[15, 17], [17, 8], [23, 4], [33, 4], [39, 9], [41, 14], [28, 12.5]], 0x2fb8ac);
  g.lineStyle(2.5, STYLE.white).lineBetween(22, 6.5, 21, 13).lineBetween(29, 5, 29, 11.5).lineBetween(36, 7, 35.5, 12.5);
  poly(g, [[17, 14], [8, 10], [12, 17]], 0x2fb8ac, THIN);
  poly(g, [[17, 16], [10, 20], [16, 21]], shade(0x2fb8ac), THIN);
  eyes(g, 28, 18, 3.5);
  g.lineStyle(THIN, STYLE.ink).lineBetween(25, 13.5, 31, 13).lineBetween(35, 14, 40, 15.5);
  cheek(g, 24, 24, 3);
  grin(g, 33, 23.5, 6);
  g.fillStyle(STYLE.white).fillRect(31, 23.8, 3, 2.5);
  // Striped scarf and the hand holding the sack.
  box(g, 18, 30, 20, 6, STYLE.white, 3, THIN);
  g.fillStyle(0x2fb8ac).fillRect(23, 31, 3, 4).fillRect(31, 31, 3, 4);
  poly(g, [[19, 35], [12, 44], [18, 45], [23, 37]], 0x2fb8ac, THIN);
  ball(g, 19, 37, 3.6, 0xeab58c, THIN);
}

/** Tansy Quickstep: tall and slim, visor and a high swinging ponytail. */
function tansy(g: G): void {
  const top = 0x35b56a;
  lumps(g, [[16, 11, 5], [11, 15, 5], [9, 21, 4], [9, 26, 2.8]], 0xc4502c);
  legs(g, 0xa9713f, 19, 28, 39);
  feet(g, STYLE.white, 17, 28, 11);
  box(g, 18, 27, 17, 17, top, 7);
  g.fillStyle(STYLE.white).fillRect(24, 29, 3, 13);
  ball(g, 27, 16, 11.5, 0xa9713f);
  poly(g, [[16, 14], [18, 6], [27, 3], [36, 6], [38, 11], [27, 8]], 0xc4502c);
  box(g, 16.5, 8, 22, 4.5, lighten(top, 0.15), 2, THIN);
  box(g, 34, 9, 12, 3.5, top, 1.5, THIN);
  eyes(g, 28, 17, 3.2);
  smile(g, 32, 21, 3.8);
  ball(g, 30, 36, 3.2, 0xa9713f, THIN);
}

/** Orrin Mudboots: short and wide, hard hat and enormous boots. */
function orrin(g: G): void {
  const shirt = 0xf2853f;
  box(g, 8, 44, 17, 11, 0x6d4a38, 5);
  box(g, 25, 44, 18, 11, 0x6d4a38, 5);
  box(g, 9, 27, 32, 20, shirt, 10);
  box(g, 15, 34, 20, 13, 0x4f6490, 4, THIN);
  ball(g, 26, 21, 12.5, 0xf3c9a5);
  poly(g, [[13, 17], [15, 9], [21, 5], [31, 5], [37, 9], [39, 17]], 0xf5f0e0);
  box(g, 10, 15, 33, 5, 0xd8d0bc, 2.5, THIN);
  box(g, 23, 4.5, 6, 11, shirt, 3, THIN);
  eyes(g, 26, 25, 3);
  cheek(g, 21, 29, 3);
  oval(g, 37, 28, 6, 5, 0xeaa888, THIN);
  smile(g, 29, 28, 4.5);
  ball(g, 13, 37, 4, 0xf3c9a5, THIN);
}

/** Juniper Hopkettle: round, with a kettle for a helmet. */
function juniper(g: G): void {
  const dress = 0x3b9ed6;
  legs(g, 0x2f5f8a, 17, 27, 44);
  feet(g, 0xd94f70, 14, 27);
  oval(g, 24, 37, 28, 21, dress);
  ball(g, 26, 23, 12, 0x6b3f24);
  // Kettle: handle, body, spout and lid knob.
  g.lineStyle(6, edge(0xb9c2d0)).beginPath().arc(24, 11, 9, Math.PI, Math.PI * 2).strokePath();
  g.lineStyle(2.5, 0xb9c2d0).beginPath().arc(24, 11, 9, Math.PI, Math.PI * 2).strokePath();
  poly(g, [[34, 10], [45, 4], [46, 8], [37, 17]], 0xb9c2d0, THIN);
  poly(g, [[12, 18], [14, 9], [20, 6], [30, 6], [37, 10], [39, 18]], 0xb9c2d0);
  g.fillStyle(lighten(0xb9c2d0, 0.6)).fillEllipse(19, 11, 7, 4);
  box(g, 11, 15.5, 30, 5, shade(0xb9c2d0), 2.5, THIN);
  eyes(g, 26, 26, 3.3);
  grin(g, 31, 30, 3.8);
  ball(g, 17, 39, 3.8, 0x6b3f24, THIN);
}

/** Marnie the baker: puffy hat, apron and rosy cheeks. */
function marnie(g: G): void {
  legs(g, 0x6b5a78);
  feet(g, BOOT, 14, 27);
  box(g, 12, 29, 26, 20, 0xe07a5f, 9);
  box(g, 22, 33, 15, 15, STYLE.white, 4, THIN);
  ball(g, 26, 23, 12, 0xc98a5a);
  lumps(g, [[17, 25, 4.5], [15, 19, 4]], 0x1f1a1c, THIN);
  lumps(g, [[18, 8, 6], [26, 6, 7], [34, 8, 6]], STYLE.white);
  box(g, 17, 9, 19, 6, STYLE.white, 2, THIN);
  eyes(g, 26, 22, 3.2);
  cheek(g, 22, 28, 3.2);
  smile(g, 31, 27, 4);
  ball(g, 16, 39, 3.6, 0xc98a5a, THIN);
}

/** Old Fennick the clockmender: white tufts, moustache and round glasses. */
function fennick(g: G): void {
  legs(g, 0x55607a);
  feet(g, BOOT, 14, 27);
  box(g, 14, 29, 23, 19, 0x6f8f5a, 8);
  g.fillStyle(0xd8dde6).fillCircle(29, 36, 2).fillCircle(29, 42, 2);
  ball(g, 26, 21, 12, 0xf3c9a5);
  lumps(g, [[15, 18, 4.5], [14, 24, 4], [18, 12, 3]], 0xe4e8f0, THIN);
  eyes(g, 27, 19, 3);
  g.lineStyle(1.6, STYLE.ink).strokeCircle(27, 19, 4.8).strokeCircle(35, 19, 4.3).lineBetween(22, 19, 16, 18);
  lumps(g, [[27, 28, 3.5], [32, 27, 3.5], [37, 28, 3]], 0xe4e8f0, THIN);
  oval(g, 34, 24, 6, 5, 0xeaa888, THIN);
  // A pocket watch on a chain.
  g.lineStyle(1.5, STYLE.ink).lineBetween(17, 34, 20, 42);
  ball(g, 20, 42, 4, 0xb9c2d0, THIN);
}

/** Dot the gardener: wide straw hat with a flower. */
function dot(g: G): void {
  legs(g, 0x7a5234);
  feet(g, 0x3f8f7c, 14, 27);
  box(g, 14, 29, 23, 19, 0x8fc9a8, 8);
  box(g, 19, 34, 15, 14, 0x3f8f7c, 4, THIN);
  ball(g, 26, 23, 12, 0xe0ac7e);
  lumps(g, [[16, 24, 4.5], [15, 30, 3.5]], 0x96603a, THIN);
  eyes(g, 26, 22, 3.2);
  cheek(g, 22, 28, 3);
  smile(g, 31, 27, 4);
  oval(g, 25, 14, 42, 8, 0xe3bf7c);
  poly(g, [[16, 13], [18, 6], [25, 4], [32, 6], [35, 13]], 0xe3bf7c);
  box(g, 17, 9.5, 17, 4, 0x3f8f7c, 1, THIN);
  lumps(g, [[34, 8, 3], [38, 10, 3], [35, 12, 3], [32, 11, 3]], 0xff9ec0, THIN);
  g.fillStyle(STYLE.white).fillCircle(35, 10.5, 2);
  ball(g, 16, 39, 3.6, 0xe0ac7e, THIN);
}

/** Bashir the ferry keeper: sailor cap, striped jumper and a bushy beard. */
function bashir(g: G): void {
  legs(g, 0x33415e);
  feet(g, BOOT, 14, 27);
  box(g, 13, 29, 26, 19, STYLE.white, 8);
  g.fillStyle(0x3d6fb5).fillRect(15, 35, 22, 3).fillRect(15, 41, 22, 3);
  ball(g, 26, 21, 12, 0x8a5530);
  lumps(g, [[20, 28, 5], [26, 32, 6], [33, 30, 5], [37, 26, 3.5]], 0x2a2226);
  eyes(g, 26, 19, 3.2);
  oval(g, 35, 24, 6, 5, 0x9d6640, THIN);
  g.lineStyle(THIN, STYLE.white).beginPath().arc(31, 27, 3, 0.3, Math.PI - 0.3).strokePath();
  poly(g, [[15, 13], [16, 6], [26, 3], [36, 6], [37, 13]], 0x33415e);
  box(g, 15, 10.5, 24, 4.5, STYLE.white, 2, THIN);
  box(g, 32, 13, 10, 3, 0x33415e, 1.5, THIN);
  ball(g, 16, 39, 3.6, 0x8a5530, THIN);
}

/** Little Wren: a small child with two bunches. */
function wren(g: G): void {
  legs(g, 0x7d8fc4, 18, 27, 46);
  feet(g, 0xd94f70, 16, 27, 11);
  poly(g, [[20, 37], [32, 37], [37, 49], [15, 49]], 0x8ecae6);
  lumps(g, [[13, 24, 5.5], [39, 24, 4.5]], 0x5a3620);
  ball(g, 26, 29, 11.5, 0xfbe0c8);
  poly(g, [[14.5, 28], [16, 20], [23, 16.5], [32, 17], [37.5, 24], [30, 22], [24, 24], [19, 23]], 0x5a3620);
  ball(g, 15, 21, 2.6, 0xff7aa8, THIN);
  ball(g, 37, 21, 2.4, 0xff7aa8, THIN);
  eyes(g, 26, 29, 3.3);
  cheek(g, 22, 34.5, 2.8);
  smile(g, 31, 33.5, 3.5);
}

const DRAW: Record<string, (g: G) => void> = {
  [CHARACTER_KEYS.thief]: thief,
  [CHARACTER_KEYS.rivals[0]]: tansy,
  [CHARACTER_KEYS.rivals[1]]: orrin,
  [CHARACTER_KEYS.rivals[2]]: juniper,
  [CHARACTER_KEYS.townspeople[0]]: marnie,
  [CHARACTER_KEYS.townspeople[1]]: fennick,
  [CHARACTER_KEYS.townspeople[2]]: dot,
  [CHARACTER_KEYS.townspeople[3]]: bashir,
  [CHARACTER_KEYS.townspeople[4]]: wren,
};

/** Creates the textures once. Safe to call from any scene, any number of times. */
export function ensureCharacterTextures(scene: Phaser.Scene): void {
  for (const [key, draw] of Object.entries(DRAW)) {
    paintTexture(scene, key, CHARACTER_SIZE.w, CHARACTER_SIZE.h, 1, draw);
  }
}

/** A sharper copy for close-up scenes, `k` times the normal size. Returns its texture key. */
export function largeCharacter(scene: Phaser.Scene, key: string, k: number): string {
  return paintTexture(scene, `${key}@${k}`, CHARACTER_SIZE.w, CHARACTER_SIZE.h, k, DRAW[key]);
}
