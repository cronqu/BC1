/**
 * Decor for the Ladder world (rung) and the Scary world (spooky): their own kinds, the trees round the thief's
 * house, the tall building at the end of the world, and their forms of the kinds every world has.
 * Feet stand on the bottom edge, in the middle.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, roundRect, type C } from './canvas';
import {
  BREEZE, chimney, CLAY, deck, lit, NAVY, PAINTS, potTree, POT_LEAVES, stilts, TEAL, TILES, tileRoof, townHouse, washing, waterTank, weatherVane,
} from './rungScenery';
import { archDoor, awning, bunting, DEEP, lantern, WHITE } from './sceneryKit';
import {
  BARK, bat, crookedHouse, crookLamp, DUSKLEAF, EMBER, GLOWCAP, glowCap, HATS, hatRoof, MOONLIT, MOSS, NIGHT, owl, pumpkin, roundWindow, twistyTree, WALLS, web, webBunting, wonkyFence,
} from './spookyScenery';
import { edge, mix, type ThemeId } from './style';

type Paint = (c: C, theme: ThemeId, w: number, h: number) => void;
type Kind = { size: [number, number]; paint: Paint };
type Own = 'rung' | 'spooky';

const TIMBER = 0xb07c5e;
const IRON = 0x4a3f78;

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
  roundRect(c, x - w / 2, y0, w, y1 - y0, w * 0.35);
  finish(c, lit(c, x - w / 2, w, colour, 0.5), colour, 1.2);
}

function box(c: C, x: number, y: number, w: number, h: number, colour: number, r = 3, line = 1.5): void {
  roundRect(c, x, y, w, h, r);
  finish(c, lit(c, x, w, colour), colour, line);
}

/** Leaves and small flowers along the top of a planter. */
function planting(c: C, x0: number, x1: number, y: number, r: number, seed: number, petals: readonly number[]): void {
  const clumps: [number, number, number][] = [];
  for (let x = x0 + r * 0.7; x <= x1 - r * 0.5; x += r * 1.15) clumps.push([x, y - r * (0.4 + (((x * 13 + seed) | 0) % 5) * 0.09), r]);
  foliage(c, clumps, POT_LEAVES, seed, Math.max(2, r * 0.26));
  const n = Math.round((x1 - x0) / (r * 0.8));
  for (let i = 0; i < n; i++) {
    const [px, py] = [x0 + ((i + 0.5) / n) * (x1 - x0), y - r * (0.5 + (((i * 7 + seed) % 6) / 6) * 0.9)];
    const petal = petals[i % petals.length];
    for (let a = 0; a < 5; a++) circle(c, px + Math.cos(a * 1.26) * r * 0.2, py + Math.sin(a * 1.26) * r * 0.2, r * 0.17, css(a < 2 ? mix(petal, NAVY, 0.16) : petal));
    circle(c, px, py, r * 0.12, css(petal === 0xfdf6ff ? 0xc87a9a : 0xfdf6ff));
  }
}

const BLOOMS = [0xe88aa8, 0xfdf6ff, 0x8a90e0] as const;

export const RUNG_DECOR = {
  stiltHouse: { size: [190, 240], paint: (c) => {
    shadow(c, 95, 237, 78);
    stilts(c, [38, 95, 152], 160, 238, 8);
    deck(c, 8, 182, 154, 0, 9);
    townHouse(c, 92, 154, 118, 82, { wall: PAINTS[0], roof: TILES[1], paint: CLAY, door: true, boxes: true }, 7);
    // A railing at the front corner, and a pot of flowers.
    for (const x of [160, 178]) pole(c, x, 130, 155, 4, 0xc49478);
    c.strokeStyle = css(0xf4e2c8);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(160, 133);
    c.quadraticCurveTo(169, 140, 178, 133);
    c.stroke();
    potTree(c, 21, 154, 40, 5);
    foliage(c, [[24, 232, 8], [40, 234, 7], [150, 233, 8], [166, 235, 6]], POT_LEAVES, 4, 2.6);
  } },
  waterTower: { size: [140, 250], paint: (c) => {
    shadow(c, 70, 247, 52);
    stilts(c, [28, 112], 118, 248, 8);
    pole(c, 70, 112, 248, 7, 0x5f8a9c);
    deck(c, 14, 126, 112, 0, 8);
    waterTank(c, 70, 112, 86, 66);
    // A tap and a bucket.
    roundRect(c, 66, 206, 22, 6, 3);
    finish(c, css(0x5f8a9c), 0x3f6478, 1.2);
    path(c, [[78, 228], [100, 228], [97, 247], [81, 247]]);
    finish(c, lit(c, 78, 22, BREEZE[3]), BREEZE[3], 1.4);
    ellipse(c, 89, 228, 11, 2.6, css(0xbfe8ee));
  } },
  clothesLine: { size: [220, 150], paint: (c) => {
    shadow(c, 110, 147, 100);
    for (const x of [10, 210]) {
      pole(c, x, 12, 148, 7);
      roundRect(c, x - 9, 18, 18, 5, 2);
      finish(c, css(mix(TIMBER, WHITE, 0.3)), TIMBER, 1.1);
    }
    washing(c, 12, 22, 208, 22, 14, 42, 1);
    path(c, [[26, 132], [58, 132], [54, 148], [30, 148]]);
    finish(c, lit(c, 26, 32, 0xc49478), 0x8a5f50, 1.3);
    for (const [x, k] of [[34, 0], [42, 1], [50, 3]] as const) ellipse(c, x, 131, 6, 4, css(BREEZE[k]));
  } },
  flowerBox: { size: [118, 58], paint: (c) => {
    shadow(c, 59, 55, 52);
    planting(c, 10, 108, 32, 13, 4, BLOOMS);
    box(c, 6, 32, 106, 22, CLAY, 3, 1.6);
    c.fillStyle = css(mix(CLAY, WHITE, 0.45), 0.8);
    c.fillRect(8, 33.5, 102, 3);
    c.fillStyle = css(0xf6ead4, 0.8);
    for (let x = 18; x < 108; x += 18) {
      path(c, [[x, 44], [x + 5, 39], [x + 10, 44], [x + 5, 49]]);
      c.fill();
    }
    for (const x of [16, 92]) box(c, x, 52, 12, 5, TIMBER, 1, 1);
  } },
  weatherVane: { size: [96, 130], paint: (c) => {
    shadow(c, 46, 127, 26);
    // A little ridge of roof for it to stand on.
    tileRoof(c, 46, 124, 32, 26, TILES[0], 0.34);
    weatherVane(c, 46, 100, 58, 0x2a5f7c);
  } },
  chimneyPot: { size: [96, 112], paint: (c) => {
    shadow(c, 48, 109, 40);
    chimney(c, 32, 110, 32, 62, 0xb86a54);
    chimney(c, 68, 110, 25, 40, 0xc07c60);
    foliage(c, [[14, 106, 6], [50, 106, 7], [86, 107, 5]], POT_LEAVES, 6, 2.4);
  } },
  lanternString: { size: [230, 130], paint: (c) => {
    shadow(c, 14, 127, 13);
    shadow(c, 216, 127, 13);
    for (const x of [12, 218]) pole(c, x, 8, 128, 6);
    const at = (t: number): [number, number] => [12 + 206 * t, 14 + 88 * t * (1 - t)];
    c.strokeStyle = css(0x54506c);
    c.lineWidth = 1.8;
    c.beginPath();
    for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
    c.stroke();
    // Paper lanterns, tall and ribbed, in the colours of the flags.
    [BREEZE[0], BREEZE[2], BREEZE[1], BREEZE[3], BREEZE[4]].forEach((colour, i) => {
      const [x, y] = at((i + 0.7) / 5.4);
      glow(c, x, y + 19, 21, 0xffb890, 0.4);
      ellipse(c, x, y + 19, 10.5, 14.5, gradient(c, 0, y + 5, 0, y + 33, [[0, mix(colour, NAVY, 0.16)], [0.6, colour], [1, mix(colour, 0xffe0c8, 0.6)]]));
      c.strokeStyle = css(edge(colour, 0.5), 0.8);
      c.lineWidth = 1.3;
      c.beginPath();
      for (const k of [10.5, 4.4]) {
        c.moveTo(x + k, y + 19);
        c.ellipse(x, y + 19, k, 14.5, 0, 0, Math.PI * 2);
      }
      c.stroke();
      for (const dy of [3, 32]) box(c, x - 5, y + dy, 10, 4, NAVY, 1.5, 0.8);
    });
  } },
  crateStack: { size: [118, 104], paint: (c) => {
    shadow(c, 58, 101, 52);
    const crate = (x: number, y: number, s: number, colour: number, mark: number): void => {
      box(c, x, y, s, s, colour, 2, 1.8);
      c.fillStyle = css(NAVY, 0.24);
      for (let k = 1; k < 4; k++) c.fillRect(x + 1, y + (s * k) / 4, s - 2, 1.6);
      for (const side of [0, 1]) box(c, x + side * (s - 7), y, 7, s, mix(colour, WHITE, 0.2), 1, 1.1);
      if (mark < 0) return;
      roundRect(c, x + s * 0.3, y + s * 0.3, s * 0.4, s * 0.4, 2);
      finish(c, css(BREEZE[mark]), BREEZE[mark], 1);
    };
    crate(6, 57, 45, 0xc08a68, 3);
    crate(56, 53, 49, 0xb47c60, 0);
    crate(28, 17, 39, 0xcc9874, -1);
    // Leeks and turnips looking out of the top one.
    foliage(c, [[36, 14, 7], [47, 10, 8], [58, 14, 7]], POT_LEAVES, 3, 2.6);
    path(c, [[76, 40], [98, 40], [95, 54], [79, 54]]);
    finish(c, lit(c, 76, 22, TEAL), TEAL, 1.4);
  } },
  roofGarden: { size: [180, 92], paint: (c) => {
    shadow(c, 90, 89, 82);
    // Peas on canes at the back, lettuces and flowers in front.
    for (const x of [34, 58, 82]) {
      pole(c, x, 6, 62, 3, 0xc49478);
      foliage(c, [[x, 20, 7], [x + 3, 34, 9], [x - 3, 48, 10]], POT_LEAVES, x, 2.6);
    }
    planting(c, 100, 172, 60, 14, 9, BLOOMS);
    foliage(c, [[20, 56, 11], [46, 58, 10], [70, 57, 11], [94, 58, 9]], [0x2a6a5c, 0x58a868, 0xa8d878, 0xeaf8b8], 8, 3);
    box(c, 6, 60, 168, 28, 0xb8805f, 3, 1.8);
    c.fillStyle = css(NAVY, 0.24);
    c.fillRect(8, 73, 164, 1.8);
    for (const x of [6, 60, 114, 164]) box(c, x, 57, 10, 32, 0xcc9874, 2, 1.2);
    // A small sign with a leaf on it.
    pole(c, 142, 26, 60, 3.4, 0xc49478);
    box(c, 126, 14, 32, 20, 0xf6ead4, 3, 1.4);
    ellipse(c, 142, 24, 8, 4.6, css(0x3f9a62));
  } },
  signalFlag: { size: [96, 160], paint: (c) => {
    shadow(c, 20, 157, 16);
    pole(c, 20, 8, 158, 6);
    circle(c, 20, 7, 5, css(edge(TEAL, 0.4)));
    circle(c, 20.6, 6.4, 3.8, css(mix(TEAL, WHITE, 0.3)));
    // Two signal flags: a teal cross on cream, and four squares.
    const cloth = (y: number, w: number, h: number, paint: (x: number, y: number) => void): void => {
      const edgeOf = (): void => {
        c.beginPath();
        c.moveTo(23, y);
        c.quadraticCurveTo(23 + w * 0.4, y - 5, 23 + w * 0.6, y + 1);
        c.quadraticCurveTo(23 + w * 0.8, y + 6, 23 + w, y + 2);
        c.lineTo(23 + w, y + h);
        c.quadraticCurveTo(23 + w * 0.8, y + h + 5, 23 + w * 0.6, y + h);
        c.quadraticCurveTo(23 + w * 0.4, y + h - 5, 23, y + h);
        c.closePath();
      };
      edgeOf();
      c.save();
      c.clip();
      paint(23, y);
      c.fillStyle = gradient(c, 23, 0, 23 + w, 0, [[0, NAVY, 0.24], [0.35, WHITE, 0.14], [0.65, NAVY, 0.16], [1, WHITE, 0.26]]);
      c.fillRect(20, y - 8, w + 8, h + 16);
      c.restore();
      edgeOf();
      c.strokeStyle = css(edge(TEAL, 0.5), 0.85);
      c.lineWidth = 1.5;
      c.stroke();
    };
    cloth(16, 62, 40, (x, y) => {
      c.fillStyle = css(0xf6ead4);
      c.fillRect(x, y - 8, 70, 56);
      c.fillStyle = css(TEAL);
      c.fillRect(x, y + 13, 70, 13);
      c.fillRect(x + 20, y - 8, 13, 58);
    });
    cloth(66, 46, 32, (x, y) => {
      for (const [k, colour] of [BREEZE[3], 0xf6ead4, 0xf6ead4, BREEZE[2]].entries()) {
        c.fillStyle = css(colour);
        c.fillRect(x + (k % 2) * 23, y - 8 + (k > 1 ? 24 : 0), 24, 24);
      }
    });
    foliage(c, [[10, 153, 6], [22, 152, 7], [33, 154, 5]], POT_LEAVES, 3, 2.4);
  } },
  pottedTree: { size: [100, 138], paint: (c) => {
    shadow(c, 50, 135, 24);
    potTree(c, 50, 137, 128, 6, POT_LEAVES, 0xe8947c);
  } },
} satisfies Record<string, Kind>;

/** A street lantern hung from a crook. The lit one is the same shape with its flame up. */
const LAMP: [number, number] = [124, 132];
function hollowLantern(c: C, on: boolean): void {
  c.translate(LAMP[0] / 2 - 20, 0); // the post stands in the middle
  shadow(c, 20, 129, 15);
  const [x, y] = [44, 42];
  if (on) {
    glow(c, x, y, 40, 0xff7a48, 0.55);
    glow(c, x, y, 20, 0xffc890, 0.6);
  }
  // Post and crook, with a pale moonlit side so the shape stays clear in the dark.
  for (const [colour, w, dx] of [[edge(IRON, 0.55), 8.4, 0], [IRON, 5.6, 0], [0xa89edc, 1.6, 1.6]] as const) {
    c.strokeStyle = css(colour);
    c.lineWidth = w;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(20 + dx, 122);
    c.quadraticCurveTo(15 + dx, 74, 19 + dx, 34);
    c.quadraticCurveTo(22 + dx, 8, 36, 10);
    c.quadraticCurveTo(44, 11, 44, 20);
    c.stroke();
  }
  box(c, 9, 120, 23, 9, IRON, 3, 1.5);
  // The glass, wide at the shoulder.
  path(c, [[x - 11, y - 11], [x + 11, y - 11], [x + 8, y + 14], [x - 8, y + 14]]);
  finish(c, on ? gradient(c, 0, y - 11, 0, y + 14, [[0, 0xffe8d4], [0.5, 0xffb27c], [1, 0xe87a5c]]) : gradient(c, 0, y - 11, 0, y + 14, [[0, 0x8494cc], [1, 0x4c5c9c]]), IRON, 2.4);
  if (on) {
    c.beginPath();
    c.moveTo(x, y - 8);
    c.quadraticCurveTo(x + 6, y + 3, x, y + 9);
    c.quadraticCurveTo(x - 6, y + 3, x, y - 8);
    c.fillStyle = css(0xfffaf4);
    c.fill();
  } else {
    c.fillStyle = css(0xdfe6ff, 0.75);
    c.fillRect(x - 6.5, y - 7, 2.4, 12);
    c.fillStyle = css(edge(IRON, 0.5));
    c.fillRect(x - 1, y + 5, 2, 7);
  }
  c.fillStyle = css(edge(IRON, 0.35));
  c.fillRect(x - 0.9, y - 11, 1.8, on ? 3 : 25);
  path(c, [[x - 15, y - 10], [x - 5, y - 21], [x + 5, y - 21], [x + 15, y - 10]]);
  finish(c, lit(c, x - 15, 30, IRON, 0.3), IRON, 1.6);
  box(c, x - 10, y + 13, 20, 5, IRON, 2, 1.3);
}

export const SPOOKY_DECOR = {
  lantern: { size: LAMP, paint: (c) => hollowLantern(c, false) },
  lanternLit: { size: LAMP, paint: (c) => hollowLantern(c, true) },
  pumpkin: { size: [92, 80], paint: (c) => {
    shadow(c, 45, 77, 38);
    pumpkin(c, 45, 78, 80, 1);
  } },
  pumpkinPatch: { size: [190, 84], paint: (c) => {
    shadow(c, 95, 81, 88);
    // Vines with big leaves behind the pumpkins.
    c.strokeStyle = css(0x2a6a5c);
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(10, 78);
    c.bezierCurveTo(40, 30, 70, 90, 96, 50);
    c.bezierCurveTo(116, 24, 146, 86, 182, 62);
    c.stroke();
    foliage(c, [[20, 64, 13], [66, 60, 14], [96, 42, 12], [134, 58, 14], [174, 62, 12]], MOSS, 8, 4.4);
    pumpkin(c, 100, 80, 46, 4);
    pumpkin(c, 44, 81, 70, 2);
    pumpkin(c, 146, 81, 62, 3);
  } },
  jackLantern: { size: [100, 84], paint: (c) => {
    shadow(c, 50, 81, 36);
    pumpkin(c, 50, 82, 76, 2, true);
  } },
  crookedHouse: { size: [200, 236], paint: (c) => {
    shadow(c, 96, 233, 78);
    crookedHouse(c, 90, 234, 118, 122, { wall: WALLS[0], roof: HATS[1], lean: 0.08, door: true, bend: 0.62 }, 12);
    pumpkin(c, 158, 235, 34, 1);
    glowCap(c, 26, 235, 22, GLOWCAP[0]);
    foliage(c, [[40, 230, 8], [140, 230, 8]], MOSS, 4, 2.6);
  } },
  owlPost: { size: [130, 128], paint: (c) => {
    shadow(c, 62, 125, 24);
    // An old stump with two arms and three sleepy guests.
    limb(c, 62, 127, 20, 66, 46, 12, 4, BARK.dark, BARK.light);
    limb(c, 64, 84, 9, 20, 62, 6, -5, BARK.dark, BARK.light);
    limb(c, 66, 74, 9, 112, 54, 6, 5, BARK.dark, BARK.light);
    owl(c, 66, 46, 33, 0x8a74b4);
    owl(c, 24, 61, 25, 0xb08098);
    owl(c, 108, 53, 27, 0x6f8ab0, true);
    foliage(c, [[48, 122, 7], [62, 124, 6], [78, 122, 7]], MOSS, 7, 2.6);
  } },
  patchScarecrow: { size: [120, 146], paint: (c) => {
    shadow(c, 60, 143, 20);
    pole(c, 60, 40, 144, 6, 0x8a6a88);
    roundRect(c, 10, 62, 100, 5, 2);
    finish(c, css(0x8a6a88), 0x5a4060, 1.2);
    // Straw hands and hem.
    c.strokeStyle = css(0xd8bca4);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    for (let k = -2; k <= 2; k++) {
      c.moveTo(16, 66 + k);
      c.lineTo(3, 66 + k * 4);
      c.moveTo(104, 66 + k);
      c.lineTo(117, 66 + k * 4);
      c.moveTo(60 + k * 6, 116);
      c.lineTo(60 + k * 8, 128);
    }
    c.stroke();
    // A coat made of patches.
    const coat = (): void => path(c, [[44, 56], [76, 56], [107, 58], [107, 76], [80, 77], [84, 118], [36, 118], [40, 77], [13, 76], [13, 58]]);
    coat();
    c.save();
    c.clip();
    const quilt = [0x6a5ab0, 0x4a8c98, 0xa8648c, 0x5a78b4, 0x8a6cb8];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      const [x, y] = [12 + col * 16.4, 55 + row * 16.4];
      c.fillStyle = css(quilt[(col * 2 + row * 3) % 5]);
      c.fillRect(x, y, 16.4, 16.4);
      c.setLineDash([2.6, 2.4]);
      c.strokeStyle = css(0xf0e4f8, 0.7);
      c.lineWidth = 1;
      c.strokeRect(x + 1.6, y + 1.6, 13.2, 13.2);
      c.setLineDash([]);
    }
    c.fillStyle = gradient(c, 13, 0, 107, 0, [[0, NIGHT, 0.45], [0.5, NIGHT, 0], [1, MOONLIT, 0.34]]);
    c.fillRect(0, 50, 120, 80);
    c.restore();
    coat();
    c.strokeStyle = css(edge(0x6a5ab0, 0.55), 0.95);
    c.lineWidth = 1.8;
    c.stroke();
    // A sack for a head, button eyes and a big stitched grin.
    circle(c, 60, 38, 19, css(edge(0xc8a898, 0.5)));
    circle(c, 60, 38, 17.4, gradient(c, 43, 0, 78, 0, [[0, 0x9a7c8c], [0.6, 0xe0c4b8], [1, 0xfaeae4]]));
    for (const [x, r, colour] of [[53, 5, 0x4a8c98], [67, 4, 0x8a5cb0]] as const) {
      circle(c, x, 36, r + 1, css(NIGHT));
      circle(c, x, 36, r, css(mix(colour, WHITE, 0.3)));
      for (const d of [-1, 1]) circle(c, x + d * 1.4, 36, 0.9, css(NIGHT));
    }
    ellipse(c, 47, 43, 3.6, 2.4, css(0xe08aa0, 0.7));
    ellipse(c, 74, 43, 3.6, 2.4, css(0xe08aa0, 0.7));
    c.strokeStyle = css(0x4a2f58);
    c.lineWidth = 1.7;
    c.beginPath();
    c.arc(60, 40, 9.5, 0.3, Math.PI - 0.3);
    for (let k = 0; k < 4; k++) {
      const a = 0.6 + k * 0.64;
      c.moveTo(60 + Math.cos(a) * 7.6, 40 + Math.sin(a) * 7.6);
      c.lineTo(60 + Math.cos(a) * 11.4, 40 + Math.sin(a) * 11.4);
    }
    c.stroke();
    hatRoof(c, 60, 25, 25, 25, HATS[0], 0.7);
    owl(c, 100, 60, 21, 0x7a84b8);
  } },
  cobwebBunting: { size: [230, 130], paint: (c) => {
    shadow(c, 14, 127, 13);
    shadow(c, 216, 127, 13);
    for (const [x, tilt] of [[13, -4], [217, 5]] as const) limb(c, x, 128, 8, x + tilt, 10, 5, tilt * 0.6, BARK.dark, BARK.light);
    webBunting(c, 10, 16, 221, 16, 16, 23);
    bat(c, 112, 52, 13, 0x8a78c0, 0.5);
    c.strokeStyle = css(0xf0f2ff, 0.7);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(112, 32);
    c.lineTo(112, 46);
    c.stroke();
  } },
  twistyTree: { size: [180, 200], paint: (c) => {
    shadow(c, 92, 197, 34);
    twistyTree(c, 88, 198, 184, 6, true);
    foliage(c, [[62, 194, 8], [118, 195, 8]], MOSS, 4, 2.8);
  } },
  bareTree: { size: [170, 180], paint: (c) => {
    shadow(c, 85, 177, 30);
    twistyTree(c, 82, 178, 168, 9, true, null);
    // A lantern and a small web in the boughs.
    c.strokeStyle = css(0xd8d0f0);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(36, 82);
    c.lineTo(36, 100);
    c.stroke();
    lantern(c, 36, 108, EMBER, 7);
  } },
  glowshrooms: { size: [120, 84], paint: (c) => {
    shadow(c, 60, 81, 46);
    glowCap(c, 88, 82, 46, GLOWCAP[1], 0.08);
    glowCap(c, 48, 82, 68, GLOWCAP[0], -0.05);
    glowCap(c, 22, 82, 32, GLOWCAP[2], -0.1);
    glowCap(c, 106, 82, 24, GLOWCAP[0], 0.1);
    foliage(c, [[36, 78, 6], [66, 79, 7], [96, 79, 5]], MOSS, 5, 2.4);
  } },
  wonkyFence: { size: [170, 62], paint: (c) => {
    shadow(c, 85, 59, 80);
    wonkyFence(c, 12, 158, 60, 46, 0x9a84b4, 6);
    web(c, 51, 24, 19, 1, 1, 0.85);
    glowCap(c, 128, 61, 15, GLOWCAP[0]);
  } },
  soupPot: { size: [110, 104], paint: (c) => {
    shadow(c, 55, 101, 40);
    // A round pot of green soup, bubbling, with a ladle.
    glow(c, 55, 30, 40, GLOWCAP[0], 0.4);
    c.strokeStyle = css(0xb090a8);
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(66, 38);
    c.lineTo(88, 8);
    c.stroke();
    for (const x of [32, 78]) box(c, x - 5, 84, 10, 17, IRON, 3, 1.4);
    ellipse(c, 55, 64, 41, 34, css(edge(IRON, 0.55)));
    ellipse(c, 55, 63.5, 39, 32, gradient(c, 16, 0, 94, 0, [[0, 0x2f2a5c], [0.55, 0x5a5090], [0.85, 0x9a90d0], [1, 0x6a60a4]]));
    ellipse(c, 55, 38, 36, 9.5, css(edge(IRON, 0.4)));
    ellipse(c, 55, 37, 34, 8, css(0x8a80bc));
    ellipse(c, 55, 38, 30, 6.4, gradient(c, 25, 0, 85, 0, [[0, 0x3a9c90], [1, 0x90ecd0]]));
    for (const [x, y, r] of [[42, 33, 6], [58, 28, 8], [71, 35, 5], [49, 17, 4], [64, 9, 3]] as const) {
      circle(c, x, y, r, css(0x74d8c4, 0.85));
      circle(c, x + r * 0.3, y - r * 0.35, r * 0.3, css(WHITE, 0.9));
    }
    c.strokeStyle = css(0xb8b0e4, 0.8);
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(55, 64, 33, 26, 0, -0.7, 0.4);
    c.stroke();
  } },
} satisfies Record<string, Kind>;

/** How much room each grove needs round the usual picture. */
export const RUNG_SPOOKY_GROVES = { rung: { side: 84, top: 16 }, spooky: { side: 120, top: 30 } };

/** The trees round the thief's house. Dark enough for coins and characters to stand clear of them. */
export function paintRungSpookyGrove(c: C, theme: Own): void {
  if (theme === 'rung') {
    // Big trees in tubs on a timber deck, with a rail and a line of lanterns behind the house.
    const deep = [0x1b4a5c, 0x27706a, 0x4a9a66, 0xa4d488];
    const rose = [0x44406c, 0x86587e, 0xb87a94, 0xecb4b8];
    for (const [x, h, seed, tones] of [[26, 236, 3, deep], [238, 246, 8, deep], [132, 276, 5, rose]] as const) potTree(c, x, 276, h, seed, tones);
    for (const [x, h, seed, tones] of [[80, 184, 11, deep], [186, 192, 14, deep], [-30, 138, 6, rose], [292, 132, 9, rose]] as const) potTree(c, x, 276, h, seed, tones);
    for (let x = -50; x <= 310; x += 40) pole(c, x, 236, 278, 5, 0x9a7468);
    c.strokeStyle = css(0xd8bca4);
    c.lineWidth = 2.4;
    c.beginPath();
    for (let x = -50; x < 310; x += 40) {
      c.moveTo(x, 242);
      c.quadraticCurveTo(x + 20, 252, x + 40, 242);
    }
    c.stroke();
    deck(c, -58, 318, 274, 0, 11);
    return;
  }
  twistyTree(c, 30, 292, 262, 4, false, [0x231e54, 0x43337c, 0x6b509c, 0xa488cc], { dark: 0x231c48, light: 0x6a5890 });
  twistyTree(c, 226, 292, 270, 7, false, [0x1b2f58, 0x28586c, 0x3f8478, 0x8cc49c], { dark: 0x231c48, light: 0x6a5890 });
  twistyTree(c, 128, 292, 300, 9, false, [0x231e54, 0x43337c, 0x6b509c, 0xa488cc], { dark: 0x231c48, light: 0x6a5890 });
  twistyTree(c, -26, 292, 170, 12, false, null, { dark: 0x231c48, light: 0x5c4c84 });
  twistyTree(c, 288, 292, 164, 5, false, null, { dark: 0x231c48, light: 0x5c4c84 });
  foliage(c, [[-20, 284, 13], [14, 282, 15], [46, 285, 12], [84, 281, 16], [124, 285, 12], [164, 281, 16], [204, 285, 12], [246, 282, 15], [280, 285, 12]], [0x16304c, 0x235a60, 0x3c8a70, 0x90cc90], 11, 3.6);
  owl(c, 92, 158, 24, 0x7466a4);
  owl(c, 176, 152, 22, 0x66789c);
  for (const [x, k] of [[-40, 0], [62, 2], [188, 0], [300, 1]] as const) glowCap(c, x, 292, 22, GLOWCAP[k]);
}

/** A stack of three painted houses with a water tank on its shoulder and scaffolding up one side. */
function paintHouseStack(c: C): void {
  shadow(c, 120, 397, 104);
  const paint = { door: false, boxes: true, flat: true } as const;
  stilts(c, [178, 224], 224, 398, 7);
  townHouse(c, 104, 398, 156, 120, { ...paint, wall: PAINTS[2], roof: TILES[0], paint: TEAL }, 5);
  deck(c, 12, 236, 270, 0, 10);
  waterTank(c, 203, 270, 50, 40);
  townHouse(c, 104, 270, 124, 98, { ...paint, wall: PAINTS[1], roof: TILES[0], paint: CLAY }, 8);
  deck(c, 26, 190, 164, 18, 9);
  townHouse(c, 104, 164, 92, 62, { wall: PAINTS[0], roof: TILES[0], paint: BREEZE[3], boxes: true }, 11);
  potTree(c, 40, 270, 46, 4);
  potTree(c, 174, 164, 42, 9, POT_LEAVES, 0xe8947c);
  weatherVane(c, 104, 74, 36, 0x2a5f7c);
  awning(c, 60, 312, 88, 15, TEAL, 0xf6ead4);
  archDoor(c, 104, 398, 46, 70, 0xffb070, 0x24506c);
  bunting(c, 56, 116, 8, 176, 8, BREEZE, 9);
  washing(c, 178, 186, 232, 196, 4, 17, 1);
  foliage(c, [[20, 390, 11], [184, 391, 10], [226, 389, 11]], POT_LEAVES, 4, 3);
}

/** The crooked tower: rooms piled anyhow under a hat of a roof, with bats, owls and lanterns. */
function paintCrookedTower(c: C): void {
  shadow(c, 120, 397, 96);
  const rooms = [[150, 118, 0.03, 0], [128, 96, -0.1, 1], [108, 84, 0.12, 2]] as const;
  let [x, y] = [116, 398];
  rooms.forEach(([w, h, lean, k], i) => {
    const dx = lean * h;
    path(c, [[x - w * 0.44, y], [x + dx - w * 0.5, y - h], [x + dx + w * 0.5, y - h], [x + w * 0.44, y]]);
    finish(c, gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, mix(WALLS[k], NIGHT, 0.55)], [0.55, WALLS[k]], [1, mix(WALLS[k], MOONLIT, 0.45)]]), WALLS[k], 2.2);
    c.strokeStyle = css(NIGHT, 0.26);
    c.lineWidth = 1.3;
    c.beginPath();
    for (let j = 1; j < 11; j++) {
      c.moveTo(x - w * 0.44 + (w * 0.88 * j) / 11, y);
      c.lineTo(x + dx - w / 2 + (w * j) / 11, y - h);
    }
    c.stroke();
    c.fillStyle = gradient(c, 0, y - h, 0, y - h * 0.62, [[0, NIGHT, 0.5], [1, NIGHT, 0]]);
    c.fillRect(x + dx - w / 2 + 1, y - h, w - 2, h * 0.38);
    const r = w * 0.115;
    if (i) for (const s of [-1, 1]) roundWindow(c, x + dx * 0.5 + s * w * 0.23, y - h * 0.5 + s * 4, r, !(i === 1 && s < 0));
    else for (const s of [-1, 1]) roundWindow(c, x + s * w * 0.27, y - h * 0.66, r * 0.86);
    x += dx;
    y -= h;
    roundRect(c, x - w * 0.6, y - 7, w * 1.2, 14, 5);
    finish(c, lit(c, x - w * 0.6, w * 1.2, mix(HATS[k], WALLS[k], 0.4), 0.5), HATS[k], 1.8);
  });
  hatRoof(c, x, y + 2, 72, 92, HATS[2], -0.6);
  archDoor(c, 116, 398, 48, 74, EMBER, 0x2f2358);
  web(c, 184, 188, 26, 1, 1, 0.8);
  crookLamp(c, 206, 398, 92, 1);
  pumpkin(c, 172, 399, 36, 1);
  pumpkin(c, 52, 399, 42, 2, true);
  owl(c, 64, 278, 25, 0x8a7ab8);
  web(c, 38, 290, 20, -1, 1, 0.8);
  foliage(c, [[24, 390, 11], [80, 392, 8], [152, 392, 8], [214, 391, 10]], MOSS, 4, 3);
  bat(c, 214, 92, 16, 0x7a68b4, 0.45);
  bat(c, 26, 142, 13, 0x6a5aa8, 0.25);
}

export function paintRungSpookyTower(c: C, theme: Own): void {
  if (theme === 'rung') paintHouseStack(c);
  else paintCrookedTower(c);
}

/** The cottage kind, 190 by 180. */
export function paintRungSpookyCottage(c: C, theme: Own): void {
  if (theme === 'spooky') {
    crookedHouse(c, 72, 178, 88, 86, { wall: WALLS[1], roof: HATS[2], lean: -0.07, door: true, bend: -0.5 }, 4);
    crookedHouse(c, 142, 178, 60, 58, { wall: WALLS[2], roof: HATS[0], lean: 0.1, bend: 0.5 }, 8);
    pumpkin(c, 110, 179, 28, 3);
    foliage(c, [[22, 172, 9], [174, 172, 9]], MOSS, 5, 2.8);
    return;
  }
  stilts(c, [40, 150], 144, 178, 8, false);
  deck(c, 10, 180, 142, 0, 9);
  townHouse(c, 78, 142, 104, 74, { wall: PAINTS[3], roof: TILES[0], paint: CLAY, door: true, boxes: true }, 9);
  potTree(c, 152, 142, 58, 6);
  foliage(c, [[22, 172, 9], [168, 172, 9]], POT_LEAVES, 5, 2.8);
}

/** The market stall kind, 156 by 132. */
export function paintRungSpookyStall(c: C, theme: Own, warm: number): void {
  const rung = theme === 'rung';
  const wood = rung ? TIMBER : 0x8a6a90;
  shadow(c, 78, 129, 72);
  c.fillStyle = css(rung ? NAVY : NIGHT, 0.6);
  c.fillRect(16, 38, 124, 54);
  for (const x of [14, 142]) pole(c, x, 30, 130, 7, wood);
  if (rung) {
    for (const [x, colour] of [[32, BREEZE[0]], [58, BREEZE[2]], [84, BREEZE[3]], [110, BREEZE[4]]] as const) {
      // Rolls of cloth and coils of rope.
      box(c, x, 56, 18, 30, colour, 4, 1.4);
      c.fillStyle = css(WHITE, 0.5);
      c.fillRect(x + 2, 64, 14, 2.4);
    }
  } else {
    pumpkin(c, 36, 87, 34, 1);
    pumpkin(c, 118, 87, 30, 4);
    glowCap(c, 66, 87, 28, GLOWCAP[0]);
    glowCap(c, 86, 87, 34, GLOWCAP[1]);
  }
  box(c, 6, 84, 144, 45, wood, 4, 2);
  c.fillStyle = css(DEEP, 0.24);
  for (let x = 24; x < 146; x += 18) c.fillRect(x, 88, 1.6, 40);
  awning(c, 2, 14, 152, 24, rung ? TEAL : 0x6a4aa0, rung ? 0xf6ead4 : 0xc8b4e0);
  roundRect(c, 4, 10, 148, 7, 3);
  finish(c, css(mix(wood, WHITE, 0.25)), wood, 1.3);
  if (!rung) web(c, 18, 40, 20, 1, 1, 0.8);
  lantern(c, 78, 54, warm, 5);
}

/** The well kind, 100 by 122: a rain barrel under a tiled roof, or a mossy well with a crooked hat. */
export function paintRungSpookyWell(c: C, theme: Own): void {
  const rung = theme === 'rung';
  shadow(c, 50, 119, 42);
  const wood = rung ? TIMBER : 0x7a5a84;
  for (const x of [18, 82]) pole(c, x, 36, 100, 7, wood);
  pole(c, 50, 46, 76, 2, 0xd8c0b4);
  box(c, 14, 44, 72, 6, mix(wood, WHITE, 0.12), 3, 1.2);
  box(c, 43, 64, 14, 15, 0x9a6a58, 3, 1.3);
  const stone = rung ? 0x9ab0b8 : 0x8488b8;
  box(c, 10, 82, 80, 38, stone, 6, 1.8);
  for (let row = 0; row < 3; row++) for (let x = 12 + (row % 2) * 8; x < 80; x += 17) {
    roundRect(c, x, 86 + row * 11, 15, 9, 3);
    c.fillStyle = css((x + row) % 3 < 1 ? WHITE : rung ? NAVY : NIGHT, 0.16);
    c.fill();
  }
  box(c, 5, 78, 90, 8, mix(stone, WHITE, 0.3), 4, 1.5);
  if (rung) tileRoof(c, 50, 38, 47, 30, TILES[0], 0.3);
  else hatRoof(c, 50, 40, 46, 38, HATS[2], 0.6);
  foliage(c, [[12, 114, 8], [90, 115, 7]], rung ? POT_LEAVES : MOSS, 5, 2.6);
  if (!rung) glowCap(c, 78, 121, 18, GLOWCAP[0]);
}

/** Kinds every world has, in these worlds' own forms. Same sizes as elsewhere, so levels can swap themes. */
/** Draws something with its middle at x, narrowed to fit a slim picture. */
function slim(c: C, x: number, by: number, draw: () => void): void {
  c.save();
  c.translate(x, 0);
  c.scale(by, 1);
  draw();
  c.restore();
}

export function paintRungSpookyForm(c: C, theme: Own, kind: string): boolean {
  const rung = theme === 'rung';
  if (kind === 'pine') {
    shadow(c, 40, 127, 26);
    if (!rung) slim(c, 40, 0.8, () => twistyTree(c, -8, 128, 112, 5, false, [0x17404e, 0x24646a, 0x4a9478, 0xa4d890]));
    else {
      // A clipped cone of a tree in a tub.
      const clumps: [number, number, number][] = [];
      for (let row = 0; row < 6; row++) for (let i = 0; i <= 5 - row; i++) clumps.push([40 + (i - (5 - row) / 2) * 11, 92 - row * 15, 11 - row * 0.6]);
      foliage(c, clumps, POT_LEAVES, 6, 2.8);
      path(c, [[24, 101], [56, 101], [51, 128], [29, 128]]);
      finish(c, lit(c, 24, 32, TEAL), TEAL, 1.5);
      box(c, 21, 97, 38, 7, mix(TEAL, WHITE, 0.2), 2, 1.3);
    }
    return true;
  }
  if (kind === 'tree' || kind === 'birch') {
    shadow(c, 44, 117, 24);
    if (rung) potTree(c, 44, 118, 112, kind === 'tree' ? 3 : 9, kind === 'tree' ? POT_LEAVES : [0x5a4a78, 0xa8648c, 0xe496ac, 0xffd8dc]);
    else slim(c, 44, 0.86, () => twistyTree(c, kind === 'tree' ? -8 : 7, 118, 100, kind === 'tree' ? 3 : 8, kind === 'tree', kind === 'tree' ? DUSKLEAF : null));
    return true;
  }
  if (kind === 'bush') {
    shadow(c, 35, 38, 30);
    if (rung) {
      planting(c, 8, 62, 24, 10, 5, BLOOMS);
      box(c, 5, 24, 60, 15, CLAY, 3, 1.5);
    } else {
      foliage(c, [[19, 27, 12], [35, 21, 15], [52, 28, 12]], MOSS, 11, 3.2);
      glowCap(c, 14, 39, 13, GLOWCAP[1]);
      glowCap(c, 55, 39, 16, GLOWCAP[0]);
    }
    return true;
  }
  if (kind === 'snowPile') {
    shadow(c, 42, 32, 36);
    if (rung) {
      // Coils of spare rope and a sack.
      for (const [x, rx, y] of [[26, 20, 28], [26, 17, 21], [26, 14, 14]] as const) {
        ellipse(c, x, y, rx + 1.2, 6.2, css(0x6a4a48));
        ellipse(c, x, y, rx, 5, css(0xd8b494));
        ellipse(c, x, y - 1.4, rx * 0.84, 2.8, css(0xf0d8bc));
      }
      ellipse(c, 26, 12, 7, 2, css(0x6a4a48));
      roundRect(c, 50, 10, 26, 23, 8);
      finish(c, lit(c, 50, 26, 0xb8a8a0), 0x8a7a78, 1.5);
      box(c, 58, 6, 10, 6, 0xc8b8b0, 2, 1.2);
    } else {
      pumpkin(c, 26, 33, 34, 0);
      pumpkin(c, 59, 33, 29, 4);
    }
    return true;
  }
  if (kind === 'sign') {
    shadow(c, 28, 58, 14);
    if (rung) pole(c, 28, 26, 59, 7);
    else limb(c, 28, 60, 8, 26, 24, 6, 3, BARK.dark, BARK.light);
    c.save();
    if (!rung) {
      c.translate(28, 20);
      c.rotate(-0.08);
      c.translate(-28, -20);
    }
    box(c, 3, 6, 50, 28, rung ? 0xe0b088 : 0xa88cb4, 5, 2);
    c.fillStyle = css(WHITE, 0.34);
    c.fillRect(6, 8, 44, 3);
    path(c, [[14, 17], [34, 17], [34, 12], [45, 20], [34, 28], [34, 23], [14, 23]]);
    finish(c, css(rung ? TEAL : 0x5a3a94), rung ? TEAL : 0x5a3a94, 1.2);
    c.restore();
    return true;
  }
  if (kind === 'lampPost') {
    shadow(c, 22, 128, 14);
    if (!rung) {
      crookLamp(c, 14, 129, 104, 1);
      return true;
    }
    glow(c, 22, 22, 22, 0xff9a5a, 0.6);
    pole(c, 22, 32, 124, 6, 0x2f6a80);
    box(c, 13, 120, 18, 9, 0x2f6a80, 3, 1.3);
    roundRect(c, 12, 12, 20, 22, 6);
    finish(c, gradient(c, 0, 12, 0, 34, [[0, 0xfff6e8], [1, 0xffb488]]), 0x24506c, 2);
    path(c, [[8, 14], [15, 7], [29, 7], [36, 14]]);
    finish(c, css(CLAY), CLAY, 1.4);
    return true;
  }
  return false;
}

/** Low scenery scattered along the ground: 72 by 48, one picture for each variant. */
export function paintRungSpookyScatter(c: C, theme: Own, variant: number): void {
  const rung = theme === 'rung';
  if (!rung) {
    shadow(c, 36, 46, 24);
    if (variant === 0) foliage(c, [[20, 41, 7], [34, 38, 9], [50, 41, 7]], MOSS, 6, 2.6);
    else if (variant === 1) {
      glowCap(c, 26, 47, 28, GLOWCAP[0], -0.05);
      glowCap(c, 46, 47, 20, GLOWCAP[2], 0.08);
    } else if (variant === 2) {
      pumpkin(c, 28, 47, 32, 0);
      pumpkin(c, 53, 47, 20, 0);
    } else if (variant === 3) wonkyFence(c, 9, 63, 47, 28, 0x9a84b4, 4);
    else if (variant === 4) {
      foliage(c, [[24, 38, 10], [40, 34, 13], [55, 40, 9]], [0x231e54, 0x4a3a86, 0x7a5cac, 0xb898d8], 9, 2.8);
      glowCap(c, 14, 47, 14, GLOWCAP[1]);
    } else {
      roundRect(c, 33, 26, 5, 21, 1.5);
      finish(c, css(IRON), IRON, 1);
      lantern(c, 35.5, 18, EMBER, 6, 17);
    }
    return;
  }
  shadow(c, 36, 46, 24);
  if (variant === 0) foliage(c, [[22, 41, 7], [36, 39, 9], [50, 42, 6]], POT_LEAVES, 6, 2.6);
  else if (variant === 1) {
    for (const [x, h, k] of [[22, 34, 0], [48, 26, 2]] as const) {
      planting(c, x - 11, x + 11, 47 - h * 0.42, h * 0.28, x, [BLOOMS[k], 0xfdf6ff]);
      path(c, [[x - 9, 47 - h * 0.44], [x + 9, 47 - h * 0.44], [x + 6, 47], [x - 6, 47]]);
      finish(c, lit(c, x - 9, 18, k ? TEAL : CLAY), k ? TEAL : CLAY, 1.3);
    }
  } else if (variant === 2) {
    // A bucket and a paint pot.
    path(c, [[16, 25], [40, 25], [37, 47], [19, 47]]);
    finish(c, lit(c, 16, 24, BREEZE[3]), BREEZE[3], 1.4);
    ellipse(c, 28, 25, 12, 3, css(0xbfe8ee));
    box(c, 46, 32, 15, 15, 0xc8d0d4, 2, 1.3);
    c.fillStyle = css(TEAL);
    c.fillRect(46, 31, 15, 4);
    c.fillRect(49, 34, 3, 6);
  } else if (variant === 3) {
    // Posts with a slack rope.
    c.strokeStyle = css(0xf0d8bc);
    c.lineWidth = 2.4;
    c.beginPath();
    for (const x of [9, 36]) {
      c.moveTo(x, 23);
      c.quadraticCurveTo(x + 13.5, 34, x + 27, 23);
    }
    c.stroke();
    for (const x of [9, 36, 63]) pole(c, x, 16, 47, 6);
  } else if (variant === 4) {
    box(c, 12, 23, 24, 24, 0xc08a68, 2, 1.5);
    c.fillStyle = css(NAVY, 0.24);
    for (const y of [30, 38]) c.fillRect(13, y, 22, 1.4);
    box(c, 40, 30, 18, 17, 0xcc9874, 2, 1.4);
  } else {
    pole(c, 36, 22, 47, 4);
    lantern(c, 36, 16, 0xffb070, 5);
  }
}
