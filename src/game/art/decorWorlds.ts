/**
 * Decor for the desert and the countryside, and the table of every kind that belongs to a world.
 * The kinds of the sky and cube worlds are drawn in decorSkyCube.ts.
 * Feet stand on the bottom edge, in the middle.
 * Kinds that suit both worlds (a stall, a well, a cottage) are dressed to match the theme.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, random, roundRect, type C } from './canvas';
import { APPLE, CLOTHS, dayWindow, haystack, homestead, LEAVES, roundTree } from './countryScenery';
import { adobe, cactus, palm, paneArch, pot, rug, RUGS, strata, tent } from './desertScenery';
import {
  CUBE_DECOR, paintBlockStall, paintBlockWell, paintSkyCubeCottage, paintSkyCubeGrove, paintSkyCubeTower, SKY_CUBE_GROVES, SKY_DECOR,
} from './decorSkyCube';
import {
  paintRungSpookyCottage, paintRungSpookyGrove, paintRungSpookyStall, paintRungSpookyTower, paintRungSpookyWell, RUNG_DECOR, RUNG_SPOOKY_GROVES, SPOOKY_DECOR,
} from './decorRungSpooky';
import { MANOR_DECOR, MANOR_GROVE, paintManorCottage, paintManorGrove, paintManorPottedTree, paintManorStall, paintManorTower, paintManorWell } from './decorManor';
import { CINNAMON_DECOR } from './decorNames';
import { isManor } from './manorKit';
import { archDoor, awning, DEEP, lantern, WHITE } from './sceneryKit';
import { edge, mix, PALETTES, type ThemeId } from './style';

const SHADE = 0x1c3a6a;
const PLUM = 0x3a2348;
const LEAF = [0x1c4a62, 0x1f8274, 0x8ccc78] as const;
const BARK = [0x5a3446, 0xd08a60] as const;
const STONE = { dark: 0x5a3060, mid: 0xb0605c, light: 0xffba82 };

const shadow = (c: C, x: number, y: number, rx: number): void => ellipse(c, x, y, rx, 3.4, css(DEEP, 0.38));

function finish(c: C, fill: string | CanvasGradient, line: number, width = 1.6): void {
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = css(edge(line, 0.5), 0.85);
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
}

const across = (c: C, x: number, w: number, colour: number): CanvasGradient =>
  gradient(c, x, 0, x + w, 0, [[0, mix(colour, DEEP, 0.42)], [0.55, colour], [1, mix(colour, 0xffe2b0, 0.38)]]);

function post(c: C, x: number, y0: number, y1: number, w: number, colour: number): void {
  roundRect(c, x - w / 2, y0, w, y1 - y0, 2);
  finish(c, across(c, x - w / 2, w, colour), colour, 1.2);
}

type Paint = (c: C, theme: ThemeId, w: number, h: number) => void;

/** The kinds only these worlds use. */
export type WorldDecorKind =
  | 'palm' | 'cactus' | 'rock' | 'pot' | 'tent' | 'scrub' | 'rug'
  | 'appleTree' | 'oak' | 'hedge' | 'haystack' | 'fence' | 'scarecrow' | 'flowerBed' | 'windmill' | 'washingLine'
  | keyof typeof SKY_DECOR | keyof typeof CUBE_DECOR | keyof typeof RUNG_DECOR | keyof typeof SPOOKY_DECOR | keyof typeof MANOR_DECOR
  | keyof typeof CINNAMON_DECOR
  | 'marketStall' | 'well' | 'cottage';

/** Where the sails of the windmill decor turn, for the level to add them. */
export const DECOR_MILL = { w: 190, h: 250, hubY: 78, sails: 150 };

export const WORLD_DECOR: Record<WorldDecorKind, { size: [number, number]; paint: Paint }> = {
  ...SKY_DECOR,
  ...CUBE_DECOR,
  ...RUNG_DECOR,
  ...SPOOKY_DECOR,
  ...MANOR_DECOR,
  ...CINNAMON_DECOR,
  // In the Mansion this is one tree of the forest indoors, in a pot taller than the hero.
  pottedTree: { ...RUNG_DECOR.pottedTree, paint: (c, theme) => (isManor(theme) ? paintManorPottedTree(c, theme) : RUNG_DECOR.pottedTree.paint(c)) },
  palm: { size: [150, 180], paint: (c) => {
    shadow(c, 74, 177, 26);
    palm(c, 68, 178, 124, 14, LEAF, BARK, 7, 0.42);
    foliage(c, [[56, 173, 8], [68, 171, 9], [82, 174, 7]], [0x1c4a62, 0x1f7a70, 0x4fa878, 0xc4dc88], 4, 2.8);
  } },
  cactus: { size: [92, 128], paint: (c) => {
    shadow(c, 46, 125, 26);
    cactus(c, 46, 124, 114, 0x1f7468, 0x74b884, 0xe06a94, 5);
    ellipse(c, 46, 126, 20, 4, css(0xe09a70));
  } },
  rock: { size: [104, 62], paint: (c) => {
    shadow(c, 52, 59, 46);
    strata(c, [[4, 60], [9, 38], [18, 24], [38, 17], [50, 26], [58, 60]], STONE, 7, 8);
    strata(c, [[40, 60], [44, 26], [52, 12], [72, 8], [88, 16], [95, 34], [100, 60]], STONE, 12, 8);
  } },
  pot: { size: [84, 58], paint: (c) => {
    shadow(c, 42, 55, 36);
    pot(c, 24, 55, 46, 0xb8605a, 1);
    pot(c, 62, 55, 34, 0x3a8c90, 2);
    pot(c, 44, 56, 24, 0x7c4f8c, 1);
  } },
  tent: { size: [190, 150], paint: (c, theme) => {
    shadow(c, 95, 147, 88);
    tent(c, 95, 146, 180, 120, RUGS[0], 0xeac4a4, PALETTES[theme].warm);
    pot(c, 20, 147, 26, 0xb8605a, 1);
    rug(c, 146, 112, 22, 28, RUGS[1], 0xeac4a4, 3);
  } },
  scrub: { size: [84, 48], paint: (c) => {
    shadow(c, 42, 45, 34);
    const rand = random(9);
    c.lineCap = 'round';
    for (let i = 0; i < 44; i++) {
      const u = (i / 43) * 2 - 1;
      const tall = (1 - Math.abs(u) * 0.62) * (26 + rand() * 14);
      c.strokeStyle = css([0x1c4a62, 0x1f7a70, 0x5fa878, 0xc4d088][Math.min(3, Math.floor(rand() * 3 + (u > 0 ? 1 : 0)))]);
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(42 + u * 12, 46);
      c.quadraticCurveTo(42 + u * 20, 46 - tall * 0.7, 42 + u * 37, 46 - tall);
      c.stroke();
      if (i % 7 === 3) circle(c, 42 + u * 37, 46 - tall, 2.8, css(0xe88aa4));
    }
  } },
  rug: { size: [112, 104], paint: (c) => {
    shadow(c, 56, 101, 46);
    for (const x of [8, 104]) post(c, x, 10, 102, 6, 0xa8684a);
    roundRect(c, 2, 12, 108, 5, 2.5);
    finish(c, gradient(c, 0, 12, 0, 17, [[0, 0xe0a070], [1, 0x7a4650]]), 0xa8684a, 1.2);
    rug(c, 16, 16, 26, 58, RUGS[0], RUGS[3], 1);
    rug(c, 46, 16, 22, 44, RUGS[1], 0xeac4a4, 2);
    rug(c, 73, 16, 24, 64, RUGS[2], RUGS[3], 3);
  } },
  appleTree: { size: [130, 150], paint: (c) => {
    shadow(c, 65, 147, 34);
    roundTree(c, 63, 147, 140, LEAVES, 12, APPLE, 3.2);
    ellipse(c, 88, 146, 4, 3.6, css(APPLE));
    ellipse(c, 94, 147, 3.4, 3, css(mix(APPLE, DEEP, 0.2)));
  } },
  oak: { size: [210, 220], paint: (c) => {
    shadow(c, 104, 217, 52);
    const [dark, bark] = [0x4a3440, 0xb48c66];
    for (const [dx, bend] of [[-34, 5], [32, -5]] as const) limb(c, 104 + dx, 219, 11, 104 + dx * 0.2, 172, 20, bend, dark, bark);
    limb(c, 104, 219, 40, 106, 104, 24, 5, dark, bark);
    for (const [x1, y1, y0, w] of [[36, 92, 150, 13], [176, 86, 142, 14], [74, 60, 122, 12], [140, 58, 122, 12]] as const) limb(c, 104, y0, w, x1, y1, 7, (x1 - 104) * 0.08, dark, bark);
    foliage(c, [[104, 46, 42], [62, 58, 36], [148, 56, 36], [32, 88, 28], [178, 84, 28], [80, 84, 30], [130, 82, 30]], LEAVES, 19, 3.8);
  } },
  hedge: { size: [180, 56], paint: (c) => {
    shadow(c, 90, 53, 84);
    const clumps: [number, number, number][] = [];
    for (let x = 16; x <= 164; x += 13) clumps.push([x, 38, 14], [x + 4, 22 + ((x * 7) % 5), 14]);
    foliage(c, clumps, [0x17573f, 0x26803f, 0x56ac3c, 0xb0dc56], 8, 3);
    for (let i = 0; i < 12; i++) circle(c, 14 + i * 14, 14 + ((i * 19) % 30), 2.4, css([0xfaf4ff, 0xe87a9c][i % 2]));
  } },
  haystack: { size: [104, 80], paint: (c) => {
    shadow(c, 52, 77, 46);
    haystack(c, 52, 78, 92, 72, 5);
    // A fork left standing in it.
    c.strokeStyle = css(0x8a5c48);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(80, 50);
    c.lineTo(96, 8);
    c.stroke();
  } },
  fence: { size: [150, 50], paint: (c) => {
    shadow(c, 75, 48, 70);
    const wood = 0xc49a72;
    for (const y of [16, 31]) {
      roundRect(c, 2, y, 146, 7, 2.5);
      finish(c, gradient(c, 0, y, 0, y + 7, [[0, mix(wood, WHITE, 0.4)], [1, mix(wood, SHADE, 0.35)]]), 0x7a5444, 1.2);
    }
    for (const x of [14, 54, 95, 135]) {
      path(c, [[x - 5, 49], [x - 5, 9], [x, 3], [x + 5, 9], [x + 5, 49]]);
      finish(c, across(c, x - 5, 10, wood), 0x7a5444, 1.3);
    }
    foliage(c, [[10, 47, 5], [34, 48, 4], [74, 47, 5], [118, 48, 5], [140, 47, 4]], LEAVES, 3, 2.4);
  } },
  scarecrow: { size: [96, 122], paint: (c) => {
    shadow(c, 48, 119, 18);
    post(c, 48, 40, 120, 6, 0x9a6a4c);
    roundRect(c, 6, 54, 84, 5, 2);
    finish(c, css(0xa87450), 0x7a4c38, 1.2);
    const straw = (x: number, y: number, dx: number, dy: number): void => {
      c.strokeStyle = css(0xe0c48c);
      c.lineWidth = 1.8;
      c.beginPath();
      for (let k = -2; k <= 2; k++) {
        c.moveTo(x, y + k);
        c.lineTo(x + dx + (dy ? k * 2.4 : 0), y + dy + (dx ? k * 2.4 : 0));
      }
      c.stroke();
    };
    straw(12, 57, -10, 0);
    straw(84, 57, 10, 0);
    straw(40, 96, 0, 10);
    straw(56, 96, 0, 10);
    // A patched shirt with wide sleeves.
    path(c, [[34, 48], [62, 48], [86, 51], [86, 65], [64, 66], [66, 98], [30, 98], [32, 66], [10, 65], [10, 51]]);
    finish(c, across(c, 10, 76, 0x3f7fb4), 0x2a5a88, 1.6);
    c.fillStyle = css(0xd87a6a);
    c.fillRect(52, 74, 10, 10);
    c.fillStyle = css(0xf0dcae);
    c.fillRect(37, 66, 8, 8);
    // A round sack face with a big stitched smile.
    circle(c, 48, 33, 16.5, css(edge(0xc8a47c, 0.5)));
    circle(c, 48, 33, 15, gradient(c, 33, 0, 63, 0, [[0, 0xbc9474], [0.6, 0xe8cca4], [1, 0xfbe8c8]]));
    for (const x of [43, 55]) {
      circle(c, x, 31, 3.6, css(0xfdfdfd));
      circle(c, x + 0.7, 31.3, 2.2, css(0x1d2433));
    }
    ellipse(c, 38, 38, 3, 2, css(0xe87a6a, 0.6));
    ellipse(c, 60, 38, 3, 2, css(0xe87a6a, 0.6));
    c.strokeStyle = css(0x5a3a38);
    c.lineWidth = 1.7;
    c.beginPath();
    c.arc(49, 35, 8, 0.35, Math.PI - 0.35);
    c.stroke();
    // Straw hat with a flower.
    ellipse(c, 48, 21, 25, 5.4, css(0x8a6040));
    ellipse(c, 48, 19.6, 24, 4.6, css(0xe8cc94));
    path(c, [[35, 19], [38, 5], [58, 4], [62, 19]]);
    finish(c, across(c, 35, 27, 0xdcbc84), 0x8a6040, 1.3);
    c.fillStyle = css(0xb8484e);
    c.fillRect(36, 14, 26, 4);
    for (let a = 0; a < 5; a++) circle(c, 59 + Math.cos(a * 1.26) * 3, 13 + Math.sin(a * 1.26) * 3, 2.2, css(0xfaf4ff));
    circle(c, 59, 13, 1.8, css(0xb86a8a));
  } },
  flowerBed: { size: [130, 46], paint: (c) => {
    shadow(c, 65, 43, 60);
    const clumps: [number, number, number][] = [];
    for (let x = 14; x < 122; x += 11) clumps.push([x, 30, 9]);
    foliage(c, clumps, [0x17573f, 0x2a8a42, 0x5cb040, 0xb4dc58], 6, 2.8);
    const rand = random(14);
    for (let i = 0; i < 22; i++) {
      const [x, y] = [9 + rand() * 112, 9 + rand() * 20];
      const petal = [0xe8648a, 0xfaf4ff, 0x6a8ae8, 0xb87ad8][i % 4];
      c.fillStyle = css(0x2a8a42);
      c.fillRect(x - 0.7, y, 1.4, 12);
      for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 2.7, y + Math.sin(a * 1.26) * 2.7, 2.3, css(a < 2 ? mix(petal, SHADE, 0.16) : petal));
      circle(c, x, y, 1.6, css(i % 4 === 1 ? 0xc87a8a : 0xfbecd8));
    }
    for (let x = 6; x < 122; x += 15) {
      roundRect(c, x, 35, 14, 10, 4);
      finish(c, gradient(c, 0, 35, 0, 45, [[0, 0xe8dcc8], [1, 0x7c86a0]]), 0x8a8a98, 1.1);
    }
  } },
  windmill: { size: [DECOR_MILL.w, DECOR_MILL.h], paint: (c, _t, w, h) => {
    const cx = w / 2;
    shadow(c, cx, h - 3, 46);
    path(c, [[cx - 38, h - 2], [cx - 22, 88], [cx + 22, 88], [cx + 38, h - 2]]);
    finish(c, gradient(c, cx - 38, 0, cx + 38, 0, [[0, 0x8494b8], [0.45, 0xe8e0d0], [1, WHITE]]), 0x9aa4b8, 1.5);
    for (let row = 0; row < 3; row++) for (let x = cx - 35 + row; x < cx + 28; x += 14) {
      roundRect(c, x, h - 13 - row * 10, 13, 9, 3);
      c.fillStyle = css(x < cx ? 0x8a94aa : 0xd0c8b8);
      c.fill();
    }
    path(c, [[cx - 29, 92], [cx - 18, 62], [cx, 52], [cx + 18, 62], [cx + 29, 92]]);
    finish(c, across(c, cx - 29, 58, 0xc04e3e), 0xa84040, 1.5);
    dayWindow(c, cx - 7, 122, 14, 18, 0x2f7f9c);
    dayWindow(c, cx - 7, 162, 14, 18, 0x2f7f9c);
    archDoor(c, cx, h - 3, 24, 42, 0xffb060, 0x2a4a68);
  } },
  washingLine: { size: [170, 96], paint: (c) => {
    shadow(c, 85, 93, 78);
    for (const x of [8, 162]) post(c, x, 8, 94, 6, 0xa87a58);
    const y = (x: number): number => 14 + Math.sin(((x - 8) / 154) * Math.PI) * 9;
    c.strokeStyle = css(0xf4ecd8);
    c.lineWidth = 1.6;
    c.beginPath();
    for (let x = 8; x <= 162; x += 6) c.lineTo(x, y(x));
    c.stroke();
    const cloth = (x: number, w: number, h: number, colour: number, wavy = 3): void => {
      c.beginPath();
      c.moveTo(x, y(x));
      c.lineTo(x + w, y(x + w));
      c.quadraticCurveTo(x + w + wavy, y(x) + h * 0.5, x + w + 2, y(x) + h);
      c.quadraticCurveTo(x + w * 0.6, y(x) + h + wavy, x + w * 0.4, y(x) + h - 1);
      c.quadraticCurveTo(x + w * 0.2, y(x) + h - wavy, x + 2, y(x) + h);
      c.closePath();
      finish(c, gradient(c, x, 0, x + w, 0, [[0, mix(colour, SHADE, 0.26)], [0.4, colour], [0.6, mix(colour, SHADE, 0.12)], [1, mix(colour, WHITE, 0.35)]]), colour, 1.2);
    };
    cloth(18, 34, 48, CLOTHS[2]);
    // A little shirt, then socks and a striped towel.
    path(c, [[60, y(60)], [84, y(84)], [94, y(84) + 12], [87, y(84) + 17], [85, y(84) + 13], [85, y(84) + 36], [60, y(84) + 36], [60, y(84) + 13], [57, y(84) + 17], [50, y(84) + 12]]);
    finish(c, across(c, 50, 44, CLOTHS[1]), CLOTHS[1], 1.3);
    for (const x of [99, 108]) cloth(x, 6, 18, x < 100 ? CLOTHS[0] : CLOTHS[3], 1);
    cloth(120, 30, 40, CLOTHS[0]);
    c.fillStyle = css(WHITE, 0.6);
    for (let k = 1; k < 4; k++) c.fillRect(122, y(130) + k * 9, 29, 3);
  } },
  marketStall: { size: [156, 132], paint: (c, theme) => {
    if (theme === 'cube') return paintBlockStall(c, PALETTES.cube.warm);
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyStall(c, theme, PALETTES[theme].warm);
    if (isManor(theme)) return paintManorStall(c, theme);
    const dry = theme === 'desert';
    const wood = PALETTES[theme].wood;
    shadow(c, 78, 129, 72);
    c.fillStyle = css(dry ? PLUM : SHADE, 0.62);
    c.fillRect(16, 38, 124, 54);
    for (const x of [14, 142]) post(c, x, 30, 130, 7, wood);
    roundRect(c, 6, 84, 144, 45, 4);
    finish(c, gradient(c, 0, 84, 0, 129, [[0, mix(wood, WHITE, 0.32)], [0.3, wood], [1, mix(wood, DEEP, 0.42)]]), wood, 2);
    c.fillStyle = css(DEEP, 0.24);
    for (let x = 24; x < 146; x += 18) c.fillRect(x, 88, 1.6, 40);
    if (dry) {
      pot(c, 30, 85, 28, 0xb8605a, 1);
      pot(c, 52, 85, 20, 0x3a8c90, 2);
      rug(c, 94, 86, 40, 30, RUGS[2], RUGS[3], 2);
      for (let i = 0; i < 6; i++) circle(c, 72 + (i % 3) * 9 + (i > 2 ? 4.5 : 0), 80 - (i > 2 ? 8 : 0), 5, css(mix(0x8a3a6a, i % 2 ? 0xd87a7a : DEEP, 0.2)));
    } else {
      for (const [bx, colour] of [[14, APPLE], [60, 0x5a9e42], [106, 0x7a5aa0]] as const) {
        for (let i = 0; i < 7; i++) {
          const [px, py] = [bx + 6 + (i % 4) * 8.4 + (i > 3 ? 4 : 0), 80 - (i > 3 ? 7 : 0)];
          circle(c, px, py, 5, css(mix(colour, DEEP, 0.22)));
          circle(c, px + 0.8, py - 0.8, 3.8, css(colour));
          circle(c, px + 2, py - 2, 1.1, css(WHITE, 0.7));
        }
        roundRect(c, bx, 80, 38, 11, 2);
        finish(c, css(0xd0a478), 0x7a5444, 1.2);
      }
    }
    awning(c, 2, 14, 152, 24, dry ? RUGS[0] : 0xb8484e, dry ? 0xeac4a4 : 0xfaf0dc);
    roundRect(c, 4, 10, 148, 7, 3);
    finish(c, css(mix(wood, WHITE, 0.25)), wood, 1.3);
    if (dry) lantern(c, 78, 56, PALETTES[theme].warm, 5);
    else foliage(c, [[70, 48, 6], [79, 50, 7], [87, 47, 6]], [0x17573f, 0xb8507a, 0xe88aa8, 0xfbe0ea], 3, 2.4);
  } },
  well: { size: [100, 122], paint: (c, theme) => {
    if (theme === 'cube') return paintBlockWell(c);
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyWell(c, theme);
    if (isManor(theme)) return paintManorWell(c, theme);
    const dry = theme === 'desert';
    const stone = dry ? 0xc47c64 : 0xb4b0b0;
    const wood = PALETTES[theme].wood;
    shadow(c, 50, 119, 42);
    for (const x of [18, 82]) post(c, x, 36, 92, 7, wood);
    post(c, 50, 50, 78, 2, 0xd8b088);
    roundRect(c, 14, 47, 72, 6, 3);
    finish(c, css(mix(wood, WHITE, 0.12)), wood, 1.2);
    roundRect(c, 43, 66, 14, 15, 3);
    finish(c, across(c, 43, 14, 0xa8684a), 0x7a4c38, 1.3);
    roundRect(c, 10, 82, 80, 38, 6);
    finish(c, across(c, 10, 80, stone), stone, 1.8);
    for (let row = 0; row < 3; row++) for (let x = 12 + (row % 2) * 8; x < 80; x += 17) {
      roundRect(c, x, 86 + row * 11, 15, 9, 3);
      c.fillStyle = css((x + row) % 3 < 1 ? WHITE : dry ? PLUM : SHADE, 0.16);
      c.fill();
    }
    roundRect(c, 5, 78, 90, 8, 4);
    finish(c, across(c, 5, 90, mix(stone, WHITE, 0.3)), stone, 1.5);
    if (dry) {
      awning(c, 4, 22, 92, 16, RUGS[1], 0xeac4a4);
      roundRect(c, 6, 17, 88, 7, 3);
      finish(c, css(mix(wood, WHITE, 0.2)), wood, 1.2);
      return;
    }
    path(c, [[2, 40], [50, 6], [98, 40]]);
    finish(c, across(c, 2, 96, 0xc04e3e), 0xa84040, 1.8);
    c.strokeStyle = css(0x7a3040, 0.5);
    c.lineWidth = 1.2;
    for (const y of [18, 25, 32]) {
      c.beginPath();
      c.moveTo(50 - (y - 6) * 1.4, y);
      c.lineTo(50 + (y - 6) * 1.4, y);
      c.stroke();
    }
    foliage(c, [[12, 114, 8], [90, 115, 7]], LEAVES, 5, 2.6);
  } },
  cottage: { size: [190, 180], paint: (c, theme) => {
    shadow(c, 95, 177, 82);
    if (theme === 'sky' || theme === 'cube') return paintSkyCubeCottage(c, theme);
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyCottage(c, theme);
    if (isManor(theme)) return paintManorCottage(c, theme);
    if (theme === 'desert') {
      const look = { wall: 0xb8685e, rim: 0xffc088, warm: PALETTES[theme].warm, lit: 0.75 };
      adobe(c, 104, 177, 70, 104, { ...look, wall: 0xa85a70 }, 4, true);
      adobe(c, 14, 177, 104, 122, { ...look, lit: 0 }, 9);
      for (const x of [40, 66, 92]) paneArch(c, x, 104, 13, 26, look.warm, PLUM);
      archDoor(c, 66, 177, 30, 50, look.warm, PLUM);
      awning(c, 42, 112, 48, 10, RUGS[0], 0xeac4a4);
      rug(c, 20, 118, 17, 36, RUGS[2], RUGS[3], 2);
      pot(c, 106, 177, 28, 0x3a8c90, 1);
      return;
    }
    homestead(c, 24, 177, 142, 88, { wall: 0xf6e8cc, roof: 0xc04e3e, timber: 0x8a5a44, paint: 0x2f86a8 }, 9, 0, true);
    foliage(c, [[30, 170, 10], [44, 172, 8], [150, 171, 10], [164, 173, 8]], LEAVES, 5, 2.8);
    for (let i = 0; i < 9; i++) circle(c, [26, 34, 42, 48, 146, 152, 158, 165, 170][i], 164 + ((i * 5) % 9), 2.3, css([0xe8648a, 0xfaf4ff][i % 2]));
  } },
};

/** The forest of each world: a palm grove, and an old oak wood with light coming through. */
const GROVES = { desert: { side: 42, top: 26 }, countryside: { side: 14, top: 8 }, ...SKY_CUBE_GROVES, ...RUNG_SPOOKY_GROVES };
const groveOf = (theme: ThemeId): { side: number; top: number } => isManor(theme) ? MANOR_GROVE : GROVES[theme in GROVES ? (theme as keyof typeof GROVES) : 'countryside'];

export function groveSize(theme: ThemeId): [number, number] {
  const { side, top } = groveOf(theme);
  return [260 + side * 2, 290 + top];
}

export function paintGrove(c: C, theme: ThemeId): void {
  c.translate(groveOf(theme).side, groveOf(theme).top); // room for crowns and fronds at the sides and top
  if (theme === 'sky' || theme === 'cube') return paintSkyCubeGrove(c, theme);
  if (theme === 'rung' || theme === 'spooky') return paintRungSpookyGrove(c, theme);
  if (isManor(theme)) return paintManorGrove(c, theme);
  if (theme === 'desert') {
    const back = [0x3a3468, 0x2f5a78, 0x5a9088] as const;
    const front = [0x1c3a5c, 0x1f6a6c, 0x6cae7c] as const;
    for (const [x, h, lean, seed] of [[34, 208, 12, 3], [214, 222, -10, 5], [126, 252, 8, 9]] as const) palm(c, x, 290, h, lean, back, [0x4a3464, 0x9a6474], seed, 0.32);
    for (const [x, h, lean, seed] of [[84, 176, -16, 12], [178, 186, 18, 15]] as const) palm(c, x, 290, h, lean, front, [0x4a2f50, 0xb87560], seed, 0.4);
    foliage(c, [[16, 280, 15], [48, 283, 13], [92, 278, 17], [130, 282, 14], [170, 279, 17], [208, 283, 13], [244, 280, 15]], [0x1f2f58, 0x20586a, 0x3f8a78, 0x9cc084], 21, 3.6);
    return;
  }
  const [dark, bark] = [0x2f3448, 0x7c6a5a];
  for (const [x, w, bend] of [[34, 20, 4], [128, 28, -5], [220, 22, 4]] as const) {
    limb(c, x, 294, w, x + bend, 96, w * 0.6, bend, dark, bark);
    limb(c, x, 176, w * 0.4, x + 44, 108, 6, 4, dark, bark);
    limb(c, x, 190, w * 0.4, x - 40, 118, 6, -4, dark, bark);
  }
  const deep = [0x15483f, 0x1f6c42, 0x46963c, 0xa4d052];
  foliage(c, [[36, 58, 38], [128, 44, 42], [218, 56, 38], [82, 78, 34], [174, 76, 34], [18, 104, 22], [242, 102, 22], [128, 94, 30], [56, 110, 22], [204, 110, 22]], deep, 37, 4);
  // Sun flecks in the crown and on the trunks.
  const rand = random(6);
  for (let i = 0; i < 12; i++) glow(c, 20 + rand() * 220, 60 + rand() * 170, 7 + rand() * 9, 0xf4ffb0, 0.3);
  foliage(c, [[14, 282, 14], [46, 285, 12], [84, 281, 16], [124, 285, 12], [164, 281, 16], [204, 285, 12], [246, 282, 14]], deep, 11, 3.6);
}

/** The tall building at the end of a world, matching the one climbed in its race. */
export function paintTower(c: C, theme: ThemeId): void {
  const p = PALETTES[theme];
  if (theme === 'sky' || theme === 'cube') return paintSkyCubeTower(c, theme, p.warm);
  if (theme === 'rung' || theme === 'spooky') return paintRungSpookyTower(c, theme);
  if (isManor(theme)) return paintManorTower(c, theme);
  shadow(c, 120, 397, 108);
  if (theme === 'desert') {
    const look = { wall: 0xa85a5e, rim: 0xffbc84, warm: p.warm, lit: 0 };
    adobe(c, 24, 398, 192, 136, look, 5);
    adobe(c, 42, 268, 156, 118, { ...look, wall: 0x9c5068 }, 8);
    adobe(c, 64, 156, 112, 74, look, 12, true);
    const row = (y: number, xs: readonly number[], h: number): void => xs.forEach((x) => paneArch(c, x, y, h * 0.46, h, p.warm, PLUM));
    row(140, [90, 120, 150], 36);
    row(238, [66, 102, 138, 174], 42);
    row(334, [48, 80, 160, 192], 40);
    awning(c, 78, 90, 84, 11, RUGS[1], 0xeac4a4);
    awning(c, 52, 172, 136, 13, RUGS[0], 0xeac4a4);
    awning(c, 82, 300, 76, 14, RUGS[1], 0xeac4a4);
    rug(c, 48, 250, 22, 42, RUGS[2], RUGS[3], 1);
    rug(c, 168, 250, 22, 42, RUGS[0], RUGS[3], 2);
    archDoor(c, 120, 398, 50, 76, p.warm, PLUM);
    lantern(c, 82, 344, p.warm, 7);
    lantern(c, 158, 344, p.warm, 7);
    pot(c, 26, 398, 38, 0xb8605a, 1);
    pot(c, 212, 398, 30, 0x3a8c90, 2);
    return;
  }
  // The clock and bell tower.
  const wall = 0xf4e6cc;
  roundRect(c, 40, 132, 160, 266, 3);
  finish(c, gradient(c, 40, 0, 200, 0, [[0, mix(wall, SHADE, 0.42)], [0.5, mix(wall, SHADE, 0.06)], [1, WHITE]]), 0x9a8a80, 2);
  c.strokeStyle = css(0x7a4c38);
  c.lineWidth = 7;
  c.beginPath();
  for (const x of [44, 93, 147, 196]) {
    c.moveTo(x, 134);
    c.lineTo(x, 396);
  }
  for (const y of [138, 222, 306]) {
    c.moveTo(40, y);
    c.lineTo(200, y);
  }
  c.moveTo(46, 220);
  c.lineTo(92, 142);
  c.moveTo(194, 220);
  c.lineTo(148, 142);
  c.stroke();
  for (const [y, xs] of [[164, []], [240, [56, 162]], [324, [56, 162]]] as [number, number[]][]) for (const x of xs) dayWindow(c, x, y, 24, 36, 0x2f86a8);
  dayWindow(c, 108, 240, 24, 36, 0x2f86a8);
  circle(c, 120, 180, 25, css(0x7a4c38));
  circle(c, 120, 180, 21.5, css(0xfbf4e4));
  c.fillStyle = css(0x3a4a70);
  for (let i = 0; i < 12; i++) c.fillRect(119 + Math.cos((i * Math.PI) / 6) * 18, 179 + Math.sin((i * Math.PI) / 6) * 18, 2, 2);
  c.strokeStyle = css(0x3a4a70);
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(120, 166);
  c.lineTo(120, 180);
  c.lineTo(130, 186);
  c.stroke();
  // The roof with its open belfry.
  c.fillStyle = css(SHADE, 0.3);
  c.fillRect(42, 134, 156, 10);
  c.fillStyle = css(0x24406c);
  c.fillRect(92, 50, 56, 46);
  path(c, [[106, 88], [111, 64], [129, 64], [134, 88]]);
  finish(c, across(c, 106, 28, 0xb07850), 0x7a4c38, 1.5);
  for (const x of [92, 148]) post(c, x, 46, 100, 7, wall);
  path(c, [[78, 54], [120, 6], [162, 54]]);
  finish(c, across(c, 78, 84, 0xc04e3e), 0xa84040, 2.5);
  path(c, [[20, 136], [82, 90], [158, 90], [220, 136]]);
  finish(c, across(c, 20, 200, 0xc04e3e), 0xa84040, 2.5);
  c.strokeStyle = css(0x7a3040, 0.42);
  c.lineWidth = 1.4;
  for (let y = 98; y < 134; y += 8) {
    c.beginPath();
    c.moveTo(76 - (y - 94) * 1.3, y);
    c.lineTo(164 + (y - 94) * 1.3, y);
    c.stroke();
  }
  archDoor(c, 120, 398, 48, 72, 0xffb060, 0x2a4a68);
  foliage(c, [[36, 388, 12], [56, 391, 9], [186, 391, 9], [206, 388, 12]], LEAVES, 4, 3);
}
