/**
 * Decor of the Mansion: furniture and curiosities for each room, the giant potted trees of the indoor forest, the
 * small houses people have built out of clocks, trunks, barrels, teapots and music boxes, and the sleeping nook.
 * Feet stand on the bottom edge, in the middle. Pieces that hang on a wall leave room below: their `y` is still the
 * floor. Moving parts (pendulums, wheels, flames) are listed in MOVING and added by manorMotion.ts.
 */
import { circle, css, ellipse, foliage, glow, gradient, lampString, random, roundRect, type C } from './canvas';
import {
  barrel, bigPot, BRASS, cake, COPPER, crate, CREAM, curtain, dial, EMBER, FINE, flame, FRONT, gargoyle, gear, giantPotTree, IRON, isManor, JAM, jar, LEAF,
  OAK, pan, pendulum, pipe, PLUM, portrait, POTS, ROSE, sconce, shadow, sheeted, stove, tallWindow, TEAL, teapot, trunk, valve, WALNUT, type ManorRoom, type ManorTheme, type PotLook, type Sitter,
} from './manorKit';
import { paintLift } from './sceneManor';
import { DEEP, WHITE } from './sceneryKit';
import { edge, mix, type ThemeId } from './style';

type Kind = { size: [number, number]; paint: (c: C, theme: ThemeId, w: number, h: number) => void };
const F = FRONT;

const potOf = (theme: ThemeId): PotLook => (isManor(theme) && theme !== 'manorOutside' ? POTS[theme as ManorRoom] : POTS.plain);
const hang = (who: Sitter, w: number, h: number, lift: number, frame: number, ground: number): Kind => ({
  size: [w + 8, h + lift + 6], paint: (c) => portrait(c, F, who, 3, 2, w, h, frame, ground),
});
const tree = (kind: 0 | 1 | 2, w: number, h: number, pot: number): Kind => ({
  size: [w, h], paint: (c, theme) => {
    shadow(c, w / 2, h - 4, pot * 0.6);
    giantPotTree(c, F, w / 2, h - 2, h - 8, pot, kind, potOf(theme), 5 + kind * 4);
  },
});

/** Tall case of a clock, without its pendulum: motion adds that. */
function clockCase(c: C, x: number, base: number, w: number, h: number, wood: number, hour: number, smile = true): void {
  F.box(c, x - w * 0.56, base - h * 0.1, w * 1.12, h * 0.1, wood, 3);
  F.box(c, x - w * 0.42, base - h * 0.7, w * 0.84, h * 0.62, wood, 3);
  F.box(c, x - w / 2, base - h * 0.94, w, w * 1.06, mix(wood, WHITE, 0.08), 6);
  F.poly(c, [[x - w * 0.6, base - h * 0.92], [x - w * 0.24, base - h * 0.97], [x, base - h + 1], [x + w * 0.24, base - h * 0.97], [x + w * 0.6, base - h * 0.92]], mix(wood, WHITE, 0.18));
  dial(c, F, x, base - h * 0.94 + w * 0.54, w * 0.42, [hour, 0], BRASS, 0xf8ecdc, smile);
  roundRect(c, x - w * 0.27, base - h * 0.64, w * 0.54, h * 0.5, 5);
  c.fillStyle = gradient(c, 0, base - h * 0.64, 0, base - h * 0.14, [[0, 0x3a2844], [1, 0x6a4450]]);
  c.fill();
  F.stroke(c, wood);
}

function candle(c: C, x: number, y: number, w: number, h: number): void {
  F.box(c, x - w / 2, y - h, w, h, CREAM, 2);
}

/** Small legs under furniture. */
const feet = (c: C, xs: readonly number[], base: number, h: number, colour: number): void => xs.forEach((x) => FINE.box(c, x - 3, base - h, 6, h, colour, 2));

export const MANOR_DECOR = {
  // ----- The entrance hall -----
  portraitCat: hang('cat', 74, 90, 62, 0xa8705a, 0x3f6a84),
  portraitPumpkin: hang('pumpkin', 66, 78, 68, 0x8a5a78, 0x4a6a9c),
  portraitSnowman: hang('snowman', 66, 78, 68, 0xa8705a, 0x5a5090),
  portraitOwl: hang('owl', 60, 70, 74, 0x7a5c68, 0x3f7a74),
  grandfatherClock: { size: [72, 176], paint: (c) => {
    shadow(c, 36, 173, 32);
    clockCase(c, 36, 174, 50, 170, 0x8a4c44, 4);
  } },
  coatStand: { size: [84, 134], paint: (c) => {
    shadow(c, 42, 131, 24);
    F.wire(c, [[42, 126], [42, 14]], WALNUT, 5);
    for (const s of [-1, 1]) {
      F.wire(c, [[42, 112], [42 + s * 20, 130]], WALNUT, 4);
      F.wire(c, [[42, 34], [42 + s * 16, 34], [42 + s * 22, 20]], WALNUT, 4, true);
    }
    // A long scarf, a coat and a bowler hat.
    F.poly(c, [[52, 34], [68, 30], [80, 100], [44, 104]], 0x3f64a4);
    F.wire(c, [[62, 34], [62, 100]], 0x2c4880, 1.6);
    for (const y of [54, 68, 82]) FINE.dot(c, 66, y, 2, 2, CREAM);
    F.wire(c, [[22, 26], [8, 40], [18, 84]], ROSE, 9, true);
    for (const y of [48, 60, 72]) FINE.bar(c, 9, y, 9, 3.4, CREAM);
    F.oval(c, 42, 14, 21, 4.6, 0x4a4470);
    c.beginPath();
    c.ellipse(42, 13, 13, 12, 0, Math.PI, 0);
    c.closePath();
    F.fill(c, 0x5a5488, 29, 26);
    FINE.bar(c, 29.6, 9.4, 25, 3, ROSE);
  } },
  suitOfArmour: { size: [84, 142], paint: (c) => {
    // A very tidy suit of armour. It holds a feather duster, because someone has to.
    shadow(c, 40, 139, 30);
    const steel = 0x8a9cb8;
    F.box(c, 12, 128, 56, 11, 0x9a5c50, 3);
    for (const s of [-1, 1]) {
      F.box(c, 40 + s * 11 - 7, 88, 14, 38, steel, 5);
      F.oval(c, 40 + s * 13, 126, 11, 6, steel);
      F.oval(c, 40 + s * 11, 102, 7, 5, mix(steel, WHITE, 0.24));
      F.wire(c, [[40 + s * 22, 54], [40 + s * 31, 68], [40 + s * 25, 82]], steel, 10, true);
      F.oval(c, 40 + s * 21, 50, 11, 9, mix(steel, WHITE, 0.16));
    }
    F.poly(c, [[20, 48], [60, 48], [55, 82], [58, 94], [22, 94], [25, 82]], steel);
    F.poly(c, [[40, 48], [58, 48], [54, 80], [40, 86]], mix(steel, WHITE, 0.2));
    F.box(c, 23, 80, 34, 6, 0x9a5c50, 2);
    F.oval(c, 40, 30, 17, 18, mix(steel, WHITE, 0.1));
    roundRect(c, 27, 26, 26, 8, 4);
    c.fillStyle = css(0x2c2c50);
    c.fill();
    for (const s of [-1, 1]) circle(c, 40 + s * 6, 30, 2.5, css(0xe8f0ff));
    for (const y of [38, 42]) FINE.bar(c, 34, y, 12, 1.4, 0x55648a);
    F.wire(c, [[40, 13], [46, 2], [58, 8]], ROSE, 6, true);
    F.wire(c, [[66, 100], [70, 44]], OAK, 3.4);
    foliage(c, [[70, 34, 10], [66, 24, 8], [75, 24, 8], [71, 15, 7]], [0x5a3468, 0x9a5088, 0xd080ac, 0xf8ccdc], 4, 3);
  } },
  floorVase: { size: [66, 128], paint: (c) => {
    shadow(c, 33, 125, 22);
    for (const [x, y] of [[14, 44], [26, 24], [42, 18], [54, 40], [36, 40]] as const) {
      c.strokeStyle = css(LEAF[1]);
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(33, 76);
      c.quadraticCurveTo(33, 56, x, y);
      c.stroke();
    }
    foliage(c, [[20, 62, 10], [34, 58, 11], [47, 62, 10]], LEAF, 5, 3.2);
    for (const [x, y, t] of [[14, 40, ROSE], [27, 20, CREAM], [42, 14, 0xd87c98], [54, 36, CREAM], [37, 38, ROSE]] as const) {
      for (let a = 0; a < 6; a++) circle(c, x + Math.cos(a * 1.05) * 5.4, y + Math.sin(a * 1.05) * 5.4, 4.6, css(a % 2 ? t : mix(t, DEEP, 0.14)));
      circle(c, x, y, 3.4, css(0x9a4a60));
    }
    c.beginPath();
    c.moveTo(24, 70);
    c.bezierCurveTo(24, 84, 8, 88, 10, 102);
    c.bezierCurveTo(12, 118, 24, 120, 24, 125);
    c.lineTo(42, 125);
    c.bezierCurveTo(42, 120, 54, 118, 56, 102);
    c.bezierCurveTo(58, 88, 42, 84, 42, 70);
    c.closePath();
    F.fill(c, 0x3f64a4, 10, 46);
    for (let k = 0; k < 5; k++) FINE.dot(c, 15 + k * 9, 100 + (k % 2) * 4, 3, 4.6, CREAM);
    FINE.bar(c, 13, 90, 40, 2, CREAM);
    F.box(c, 21, 66, 24, 6, 0x6a8cc4, 3);
  } },
  velvetBench: { size: [138, 62], paint: (c) => {
    shadow(c, 69, 59, 60);
    feet(c, [16, 48, 90, 122], 60, 16, WALNUT);
    F.box(c, 8, 4, 122, 34, ROSE, 14);
    for (let k = 0; k < 5; k++) FINE.dot(c, 26 + k * 21.5, 20, 2.6, 2.6, 0x7a2c48);
    F.box(c, 4, 30, 130, 17, mix(ROSE, WHITE, 0.12), 8);
    for (const x of [2, 122]) F.box(c, x, 16, 14, 32, mix(ROSE, DEEP, 0.1), 7);
    F.box(c, 6, 45, 126, 5, BRASS, 2);
  } },
  wallLamp: { size: [120, 150], paint: (c) => {
    // Hangs at head height: the flame is added by the motion.
    sconce(c, F, 72, 60, 24);
  } },

  // ----- The clock tower -----
  bigGear: { size: [136, 140], paint: (c) => {
    // A frame for the wheel, which turns: see MOVING.
    shadow(c, 68, 137, 46);
    for (const s of [-1, 1]) F.poly(c, [[68 + s * 6, 62], [68 + s * 15, 62], [68 + s * 46, 138], [68 + s * 32, 138]], 0x3f7484);
    F.box(c, 18, 130, 100, 9, 0x4f8494, 3);
  } },
  pendulumClock: { size: [104, 190], paint: (c) => {
    shadow(c, 52, 187, 44);
    clockCase(c, 52, 188, 74, 184, 0x2f6c78, 10);
    for (const s of [-1, 1]) F.oval(c, 52 + s * 37, 24, 6, 8, BRASS);
  } },
  gearStack: { size: [134, 80], paint: (c) => {
    shadow(c, 67, 77, 58);
    gear(c, F, 36, 46, 31, 11, BRASS, 0.12, 5);
    gear(c, F, 94, 50, 27, 10, TEAL, 0.05, 5);
    gear(c, F, 68, 26, 20, 9, COPPER, 0.2, 4);
    gear(c, F, 122, 68, 11, 8, BRASS, 0, 4);
    gear(c, F, 64, 68, 11, 8, 0x8aa0b4, 0.3, 4);
  } },
  springCoil: { size: [64, 92], paint: (c) => {
    shadow(c, 32, 89, 26);
    F.box(c, 8, 78, 48, 12, 0x3f7484, 3);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 72; i++) pts.push([32 + Math.cos(i * 0.52) * (20 - i * 0.05), 76 - i * 0.74 + Math.sin(i * 0.52) * 4]);
    F.wire(c, pts, COPPER, 4.2);
    // The bird that pops out of clocks, on its day off.
    F.oval(c, 32, 14, 11, 10, 0x4a9ab0);
    F.poly(c, [[42, 12], [52, 15], [42, 18]], 0xe08a58);
    circle(c, 36, 11, 2, css(0x2c2446));
    F.poly(c, [[22, 14], [10, 8], [14, 20]], 0x3a8098);
  } },
  cuckooClock: { size: [86, 158], paint: (c) => {
    F.box(c, 17, 30, 52, 46, 0x9a5c48, 3);
    F.poly(c, [[4, 38], [43, 3], [82, 38], [74, 44], [43, 17], [12, 44]], TEAL);
    dial(c, F, 43, 56, 17, [2, 50], BRASS, CREAM);
    F.box(c, 35, 24, 16, 14, 0x4a2c3c, 5);
    foliage(c, [[16, 70, 8], [70, 70, 8], [26, 78, 6], [60, 78, 6]], LEAF, 4, 2.8);
    for (const [x, y] of [[28, 116], [58, 104]] as const) {
      F.wire(c, [[x, 78], [x, y]], 0x9ab0ac, 1.8);
      F.oval(c, x, y + 8, 5, 10, 0xa8785c);
    }
  } },
  clockBell: { size: [100, 122], paint: (c) => {
    shadow(c, 50, 119, 44);
    for (const x of [12, 88]) F.box(c, x - 5, 12, 10, 108, 0x3f7484, 2);
    F.box(c, 4, 6, 92, 12, 0x4f8494, 3);
    F.oval(c, 50, 92, 8, 8, IRON);
    c.beginPath();
    c.moveTo(38, 26);
    c.bezierCurveTo(24, 40, 30, 68, 18, 86);
    c.lineTo(82, 86);
    c.bezierCurveTo(70, 68, 76, 40, 62, 26);
    c.closePath();
    F.fill(c, BRASS, 18, 64);
    F.box(c, 14, 82, 72, 8, mix(BRASS, WHITE, 0.2), 4);
    F.box(c, 44, 16, 12, 12, IRON, 3);
  } },

  // ----- The attic -----
  trunkPile: { size: [132, 104], paint: (c) => {
    shadow(c, 66, 101, 60);
    trunk(c, F, 62, 102, 108, 54, 0x4f6ca4);
    trunk(c, F, 74, 49, 70, 40, 0xa85850);
    F.box(c, 14, 36, 24, 13, 0x5a8a78, 2);
    for (const [x, y] of [[36, 92], [92, 84]] as const) FINE.box(c, x - 8, y - 6, 16, 11, x < 50 ? CREAM : 0xe0a0a0, 1);
  } },
  sheetChair: { size: [106, 104], paint: (c) => {
    shadow(c, 53, 101, 46);
    feet(c, [22, 84], 102, 10, WALNUT);
    sheeted(c, F, 53, 98, 94, 92, 'chair', 0xe8e0f0);
  } },
  sheetSofa: { size: [170, 92], paint: (c) => {
    shadow(c, 85, 89, 78);
    feet(c, [28, 142], 90, 10, WALNUT);
    sheeted(c, F, 85, 86, 156, 80, 'sofa', 0xdcd8f0);
  } },
  hatStack: { size: [76, 104], paint: (c) => {
    shadow(c, 38, 101, 30);
    for (const [y, w, t] of [[102, 58, 0x4f78b0], [76, 50, 0xb8586c], [52, 42, 0x5a9a84]] as const) {
      F.box(c, 38 - w / 2, y - 25, w, 25, t, 3);
      F.box(c, 38 - w / 2 - 3, y - 27, w + 6, 9, mix(t, WHITE, 0.24), 3);
      FINE.bar(c, 35, y - 18, 6, 17, CREAM, 0.9);
    }
    F.oval(c, 38, 24, 25, 5, 0x6a5488);
    F.box(c, 25, 4, 26, 20, 0x7a6498, 4);
    FINE.bar(c, 25.8, 16, 24.6, 4, 0xe0a0b0);
  } },
  rockingHorse: { size: [124, 106], paint: (c) => {
    shadow(c, 60, 103, 44);
    F.wire(c, [[10, 90], [60, 112], [112, 88]], 0xb8586c, 6, true);
    for (const [x0, x1] of [[36, 26], [44, 42], [78, 82], [86, 98]] as const) F.wire(c, [[x0, 64], [x1, 96]], 0xe0c0a8, 7);
    F.wire(c, [[28, 44], [10, 46], [14, 74]], 0x5a3c58, 8, true);
    F.oval(c, 60, 54, 34, 18, 0xf0d8c0);
    F.poly(c, [[74, 52], [84, 16], [102, 14], [118, 34], [112, 42], [98, 36], [94, 62]], 0xf0d8c0);
    F.poly(c, [[88, 18], [92, 5], [97, 16]], 0xf0d8c0);
    F.wire(c, [[88, 14], [72, 22], [76, 44]], 0x5a3c58, 7, true);
    circle(c, 101, 26, 2.6, css(0x2c2446));
    circle(c, 113, 36, 1.6, css(0x9a5060));
    F.box(c, 46, 34, 28, 13, 0x4f78b0, 6);
    for (const [x, y] of [[40, 56], [76, 60], [84, 48], [50, 64]] as const) FINE.dot(c, x, y, 4, 3, 0xc89a84, 0.8);
  } },
  oldGlobe: { size: [80, 104], paint: (c) => {
    shadow(c, 40, 101, 26);
    F.wire(c, [[40, 98], [40, 78]], WALNUT, 6);
    F.box(c, 20, 94, 40, 8, WALNUT, 4);
    F.oval(c, 40, 42, 30, 30, 0x4f94bc);
    c.save();
    c.beginPath();
    c.arc(40, 42, 29, 0, Math.PI * 2);
    c.clip();
    for (const [x, y, rx, ry] of [[28, 30, 13, 9], [34, 52, 8, 12], [56, 36, 10, 14], [58, 60, 9, 5], [44, 18, 8, 4]] as const) ellipse(c, x, y, rx, ry, css(0x78b088));
    c.fillStyle = css(WHITE, 0.24);
    c.beginPath();
    c.ellipse(54, 26, 8, 13, -0.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
    F.wire(c, [[52, 6], [86, 24], [66, 70], [50, 82], [30, 76]], BRASS, 4, true);
  } },
  dressForm: { size: [70, 134], paint: (c) => {
    shadow(c, 35, 131, 24);
    F.wire(c, [[35, 128], [35, 84]], WALNUT, 5);
    for (const s of [-1, 1]) F.wire(c, [[35, 116], [35 + s * 18, 130]], WALNUT, 4);
    F.poly(c, [[24, 66], [46, 66], [64, 106], [6, 106]], 0x4f78b0);
    for (let k = 0; k < 5; k++) FINE.dot(c, 14 + k * 10.6, 103, 5, 4, CREAM);
    c.beginPath();
    c.moveTo(26, 26);
    c.bezierCurveTo(8, 30, 12, 46, 22, 66);
    c.lineTo(48, 66);
    c.bezierCurveTo(58, 46, 62, 30, 44, 26);
    c.closePath();
    F.fill(c, 0xe0b0a4, 12, 48);
    F.box(c, 29, 14, 12, 14, 0xe0b0a4, 3);
    F.oval(c, 35, 12, 6, 4, WALNUT);
    for (const y of [36, 46, 56]) FINE.dot(c, 35, y, 1.8, 1.8, 0x8a4c58);
    F.wire(c, [[22, 30], [35, 44], [50, 28]], 0x5a9a84, 3, true);
  } },

  // ----- The basement -----
  barrelStack: { size: [150, 120], paint: (c) => {
    shadow(c, 75, 117, 70);
    const lying = (x: number, y: number, r: number): void => {
      F.oval(c, x, y, r * 1.05, r, OAK);
      F.oval(c, x, y, r * 0.8, r * 0.76, mix(OAK, DEEP, 0.16));
      for (const k of [-0.4, 0, 0.4]) FINE.bar(c, x + k * r - 0.8, y - r * 0.62, 1.6, r * 1.24, 0x6a4048, 0.7);
      FINE.box(c, x - 3, y + r * 0.2, 6, r * 0.42, BRASS, 2);
    };
    lying(38, 86, 31);
    lying(112, 86, 31);
    lying(75, 34, 31);
  } },
  jamShelf: { size: [130, 128], paint: (c) => {
    shadow(c, 65, 125, 58);
    for (const x of [5, 115]) F.box(c, x, 8, 10, 118, WALNUT, 2);
    F.box(c, 14, 12, 102, 108, 0x4a3448, 1);
    for (const [r, y] of [46, 82, 118].entries()) {
      for (let k = 0; k < 5; k++) if ((k + r * 2) % 6 !== 4) jar(c, FINE, 26 + k * 19.5, y, 15, 22 + ((k + r) % 2) * 5, [JAM, 0x7a4ab0, 0xc87850, 0x4a9a6a][(k * 3 + r) % 4], (k + r) % 2 ? CREAM : 0xe8a0a0);
      F.box(c, 8, y, 114, 6, OAK, 2);
    }
  } },
  pipeWheel: { size: [120, 138], paint: (c) => {
    shadow(c, 60, 135, 46);
    pipe(c, F, [[18, 136], [18, 62], [92, 62], [92, 10]], 13, COPPER);
    pipe(c, F, [[104, 136], [104, 92], [60, 92], [60, 136]], 10, 0x5fa08c);
    F.oval(c, 54, 24, 15, 15, CREAM);
    F.wire(c, [[54, 25], [62, 17]], ROSE, 2);
    F.wire(c, [[54, 40], [54, 56]], IRON, 4);
  } },
  boiler: { size: [128, 152], paint: (c) => {
    // It hums. It is happy in its work.
    shadow(c, 64, 149, 48);
    pipe(c, F, [[64, 40], [64, 4]], 15, IRON);
    pipe(c, F, [[104, 90], [120, 90], [120, 6]], 9, 0x5fa08c);
    for (const s of [-1, 1]) F.box(c, 64 + s * 28 - 7, 130, 14, 20, IRON, 2);
    F.oval(c, 64, 88, 48, 52, COPPER);
    for (const y of [58, 122]) F.wire(c, [[24, y], [64, y + 10], [104, y]], 0x8a5450, 4, true);
    for (const s of [-1, 1]) {
      F.oval(c, 64 + s * 16, 78, 10, 10, CREAM);
      circle(c, 64 + s * 16 + 2, 80, 4, css(0x2c2446));
      FINE.dot(c, 64 + s * 29, 94, 6, 4, 0xf0a090, 0.9);
    }
    roundRect(c, 46, 98, 36, 22, 10);
    c.fillStyle = gradient(c, 0, 98, 0, 120, [[0, 0xffb478], [1, 0xd8583c]]);
    c.fill();
    F.stroke(c, COPPER);
    for (const x of [55, 63, 71]) FINE.bar(c, x, 98, 2.4, 22, 0x6a3c48);
    glow(c, 64, 110, 30, 0xff9048, 0.36);
  } },
  crateApples: { size: [96, 70], paint: (c) => {
    shadow(c, 48, 67, 42);
    for (const [x, y, t] of [[22, 26, 0xc04858], [38, 20, 0x7ab060], [55, 19, 0xc85a60], [72, 25, 0xc04858], [30, 13, 0xc85a60], [48, 9, 0xb84054], [64, 13, 0x7ab060]] as const) {
      F.oval(c, x, y, 9, 8.6, t);
      FINE.dot(c, x + 3, y - 3, 2.2, 1.8, WHITE, 0.6);
    }
    crate(c, F, 48, 68, 84, 40, OAK);
  } },
  cheeseWheels: { size: [106, 82], paint: (c) => {
    shadow(c, 53, 79, 46);
    F.box(c, 4, 68, 98, 9, WALNUT, 3);
    F.box(c, 10, 42, 84, 26, 0xc8606c, 8);
    F.box(c, 18, 18, 64, 25, 0xf0d8c0, 8);
    F.poly(c, [[36, 18], [66, 18], [72, 2], [44, 4]], 0xf4e0cc);
    for (const [x, y, r] of [[30, 30, 3.4], [52, 34, 4.4], [70, 28, 3], [56, 11, 2.6]] as const) FINE.dot(c, x, y, r, r, 0xc49a90);
    F.oval(c, 90, 62, 7, 6, 0x8a90ac);
    F.oval(c, 84, 57, 4, 4, 0x9aa0bc);
    F.wire(c, [[96, 64], [106, 58]], 0xe0a0b0, 1.6);
    circle(c, 87, 61, 1.2, css(0x2c2446));
  } },

  // ----- The kitchen -----
  giantStove: { size: [180, 172], paint: (c) => {
    shadow(c, 90, 169, 80);
    stove(c, F, 84, 170, 146, 106, 0xb84050);
    F.box(c, 24, 38, 56, 32, COPPER, 6);
    F.box(c, 19, 34, 66, 7, mix(COPPER, WHITE, 0.2), 3);
    F.oval(c, 52, 30, 6, 5, 0x7a3c48);
  } },
  copperPots: { size: [140, 160], paint: (c) => {
    // A rail of pans at head height.
    for (const x of [16, 124]) F.box(c, x - 5, 2, 10, 14, WALNUT, 2);
    F.box(c, 4, 12, 132, 7, IRON, 3);
    for (const [k, s] of [30, 38, 26, 34].entries()) pan(c, F, 24 + k * 31, 18, s, k === 2 ? 0x8a9cb0 : COPPER);
  } },
  cakeStand: { size: [100, 108], paint: (c) => {
    shadow(c, 50, 105, 26);
    F.poly(c, [[44, 84], [56, 84], [70, 106], [30, 106]], CREAM);
    F.oval(c, 50, 80, 46, 7, CREAM);
    for (const [x, t] of [[16, ROSE], [84, 0x7ab4ac]] as const) {
      F.poly(c, [[x - 9, 64], [x + 9, 64], [x + 6, 78], [x - 6, 78]], t);
      F.oval(c, x, 61, 11, 8, 0xfff0e8);
      F.oval(c, x, 52, 3.4, 3.4, ROSE);
    }
    F.poly(c, [[34, 60], [66, 60], [61, 77], [39, 77]], 0x8a62b0);
    F.oval(c, 50, 56, 19, 11, 0xffdce0);
    F.oval(c, 50, 44, 13, 9, 0xfff0ee);
    F.oval(c, 50, 34, 6, 6, ROSE);
  } },
  layerCake: { size: [150, 164], paint: (c) => {
    shadow(c, 75, 161, 68);
    F.oval(c, 75, 154, 72, 9, 0xf0e4dc);
    cake(c, F, 75, 152, 124, 4, 0xc08068, 0xfff0ec, ROSE);
    for (const x of [58, 92]) {
      F.box(c, x - 2, 20, 4, 16, 0x7ab4ac, 1);
      flame(c, x, 19, 4);
    }
  } },
  flourSacks: { size: [120, 84], paint: (c) => {
    shadow(c, 60, 81, 54);
    const sack = (x: number, base: number, w: number, h: number, tone: number): void => {
      c.beginPath();
      c.moveTo(x - w * 0.4, base);
      c.bezierCurveTo(x - w * 0.62, base - h * 0.4, x - w * 0.44, base - h * 0.72, x - w * 0.16, base - h * 0.82);
      c.lineTo(x - w * 0.28, base - h);
      c.lineTo(x + w * 0.28, base - h);
      c.lineTo(x + w * 0.16, base - h * 0.82);
      c.bezierCurveTo(x + w * 0.44, base - h * 0.72, x + w * 0.62, base - h * 0.4, x + w * 0.4, base);
      c.closePath();
      F.fill(c, tone, x - w / 2, w);
      F.wire(c, [[x - w * 0.18, base - h * 0.82], [x + w * 0.18, base - h * 0.82]], ROSE, 3);
      FINE.dot(c, x, base - h * 0.4, w * 0.2, w * 0.17, ROSE, 0.8);
      FINE.dot(c, x, base - h * 0.4, w * 0.11, w * 0.09, tone);
    };
    sack(32, 82, 52, 64, 0xf0e0cc);
    sack(90, 82, 50, 56, 0xe8d4c0);
    sack(62, 82, 48, 78, 0xf8ecdc);
  } },
  fruitBowl: { size: [96, 74], paint: (c) => {
    shadow(c, 48, 71, 28);
    for (const [x, y, t] of [[24, 32, 0xc04858], [42, 24, 0x7ab060], [70, 30, 0xc87858], [56, 20, 0xb84054]] as const) F.oval(c, x, y, 12, 11, t);
    for (const [x, y] of [[78, 24], [84, 31], [76, 33], [82, 18], [72, 17]] as const) F.oval(c, x, y, 5, 5, 0x7a4ab0);
    foliage(c, [[42, 11, 4], [48, 9, 4]], LEAF, 3, 2.2);
    c.beginPath();
    c.moveTo(6, 34);
    c.bezierCurveTo(10, 62, 34, 62, 36, 62);
    c.lineTo(60, 62);
    c.bezierCurveTo(62, 62, 86, 62, 90, 34);
    c.closePath();
    F.fill(c, 0x5fa8a4, 6, 84);
    for (let k = 0; k < 6; k++) FINE.dot(c, 18 + k * 12, 42 + (k % 2) * 6, 3, 3, CREAM);
    F.box(c, 32, 61, 32, 10, 0x5fa8a4, 3);
  } },

  // ----- The ballroom -----
  grandPiano: { size: [190, 156], paint: (c) => {
    shadow(c, 95, 153, 82);
    // The lid is up, so the tune gets out.
    F.poly(c, [[52, 76], [176, 74], [150, 8], [78, 20]], 0x6a3a78);
    F.wire(c, [[116, 76], [126, 34]], BRASS, 3.4);
    feet(c, [44, 98, 164], 154, 48, 0x5a2c60);
    F.poly(c, [[22, 78], [180, 74], [184, 104], [160, 112], [22, 112]], 0x8a4a90);
    F.box(c, 6, 88, 52, 11, 0xf8f0f8, 2);
    for (let k = 0; k < 7; k++) FINE.bar(c, 11 + k * 6.6, 88.6, 3, 6.4, 0x3a2448);
    F.box(c, 4, 98, 58, 12, 0x6a3a78, 3);
    F.box(c, 26, 60, 32, 22, CREAM, 2);
    for (const y of [66, 71, 76]) FINE.bar(c, 30, y, 24, 1.2, 0x8a6a8c);
    F.box(c, 6, 128, 34, 9, ROSE, 4);
    feet(c, [12, 34], 154, 18, 0x5a2c60);
  } },
  harp: { size: [88, 136], paint: (c) => {
    shadow(c, 44, 133, 28);
    c.strokeStyle = css(0xf8e8f8, 0.9);
    c.lineWidth = 1.3;
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      c.moveTo(24 + k * 6.4, 26 + Math.sin(k * 0.55) * 7);
      c.lineTo(28 + k * 5.4, 112 - k * 10);
    }
    c.stroke();
    F.wire(c, [[18, 124], [16, 14]], 0xc090a8, 8);
    F.wire(c, [[16, 16], [40, 46], [80, 12]], 0xc090a8, 8, true);
    F.wire(c, [[80, 14], [66, 72], [24, 124]], 0xa87094, 10, true);
    F.oval(c, 16, 12, 8, 8, 0xd8a8bc);
    F.box(c, 6, 122, 52, 10, 0xa87094, 4);
  } },
  candelabra: { size: [92, 142], paint: (c) => {
    shadow(c, 46, 139, 28);
    F.wire(c, [[46, 134], [46, 40]], BRASS, 6);
    F.oval(c, 46, 84, 7, 9, BRASS);
    F.poly(c, [[36, 126], [56, 126], [68, 139], [24, 139]], BRASS);
    for (const s of [-1, 1]) F.wire(c, [[46, 74], [46 + s * 32, 78], [46 + s * 32, 48]], BRASS, 4.4, true);
    for (const [x, y] of CANDLES) {
      F.box(c, x - 9, y + 14, 18, 5, mix(BRASS, WHITE, 0.2), 2);
      candle(c, x, y + 15, 8, 15);
    }
  } },
  gramophone: { size: [100, 126], paint: (c) => {
    shadow(c, 50, 123, 38);
    feet(c, [24, 72], 124, 34, 0x5a2c60);
    F.box(c, 14, 86, 68, 9, 0x8a4a90, 3);
    F.box(c, 20, 62, 54, 25, 0x7a4270, 4);
    F.oval(c, 48, 60, 24, 5, 0x3a2a54);
    F.wire(c, [[66, 58], [78, 40], [58, 36]], BRASS, 6, true);
    F.poly(c, [[62, 40], [54, 34], [18, 2], [96, 12], [70, 40]], 0xc05c90);
    for (const [x, y] of [[36, 5], [58, 8], [78, 11]] as const) F.wire(c, [[x, y], [62, 36]], 0x9a4478, 1);
    F.oval(c, 57, 8, 39, 9, 0x8a3a6c);
    F.wire(c, [[80, 74], [90, 74], [90, 82]], BRASS, 3);
    // Two notes, still in the air.
    for (const [x, y] of [[10, 28], [24, 40]] as const) {
      F.wire(c, [[x + 4, y], [x + 4, y - 12]], 0xe8d0f4, 1.8);
      F.oval(c, x, y, 4.4, 3.4, 0xe8d0f4);
    }
  } },
  flowerUrn: { size: [90, 128], paint: (c) => {
    shadow(c, 45, 125, 30);
    F.box(c, 20, 88, 50, 37, 0xe0d0e4, 3);
    F.box(c, 14, 82, 62, 9, 0xf0e4f0, 3);
    F.box(c, 15, 118, 60, 7, 0xf0e4f0, 2);
    foliage(c, [[22, 42, 13], [45, 34, 16], [68, 42, 13], [34, 24, 12], [57, 23, 12], [45, 14, 10]], [0x5a2c60, 0xa84a84, 0xe088b4, 0xfcd4e4], 6, 3.6);
    foliage(c, [[12, 50, 7], [78, 50, 7], [30, 50, 7], [60, 50, 7]], LEAF, 9, 2.8);
    F.poly(c, [[18, 52], [72, 52], [60, 74], [52, 82], [38, 82], [30, 74]], 0xd0b4d0);
    F.box(c, 14, 48, 62, 7, 0xf0e4f0, 3);
  } },
  velvetCurtain: { size: [150, 230], paint: (c) => {
    // A pair of long curtains on a rail. The middle is open, so coins behind stay easy to see.
    curtain(c, F, 6, 12, 52, 214, 0xb03c78, -1);
    curtain(c, F, 144, 12, 52, 214, 0xb03c78, 1);
    F.box(c, 2, 4, 146, 9, BRASS, 4);
    for (const x of [4, 146]) F.oval(c, x, 9, 4, 7, BRASS);
  } },

  // ----- The garden front -----
  ivyTrellis: { size: [110, 164], paint: (c) => {
    shadow(c, 55, 161, 46);
    for (const x of [18, 42, 66, 90]) F.box(c, x - 3, 8, 6, 152, 0xc8b8d0, 1);
    for (let y = 22; y < 150; y += 30) F.box(c, 10, y, 90, 6, 0xc8b8d0, 1);
    const clumps: [number, number, number][] = [];
    const rand = random(12);
    for (let i = 0; i < 22; i++) clumps.push([16 + rand() * 78, 152 - rand() * rand() * 140, 8 + rand() * 7]);
    foliage(c, clumps, [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], 6, 3);
    for (const [x, y] of [[26, 104], [60, 126], [82, 90], [40, 66], [70, 50]] as const) for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 4, y + Math.sin(a * 1.26) * 4, 3.2, css(a % 2 ? 0xf0b4cc : 0xe89ab8));
  } },
  gargoyle: { size: [96, 118], paint: (c) => {
    shadow(c, 48, 115, 34);
    F.box(c, 20, 84, 56, 32, 0x8a86b0, 3);
    F.box(c, 14, 78, 68, 9, 0xb0a8cc, 3);
    gargoyle(c, F, 48, 79, 62);
  } },
  gargoyleParty: { size: [96, 134], paint: (c) => {
    shadow(c, 48, 131, 34);
    F.box(c, 20, 100, 56, 32, 0x8a86b0, 3);
    F.box(c, 14, 94, 68, 9, 0xb0a8cc, 3);
    gargoyle(c, F, 48, 95, 62, 0xa49cb4, 2);
  } },
  topiary: { size: [92, 146], paint: (c) => {
    // A hedge clipped into a cat, by someone who likes cats.
    shadow(c, 46, 143, 34);
    const green = [0x1f4450, 0x2c6c5c, 0x5a9c70, 0xbcd89a];
    for (const s of [-1, 1]) F.poly(c, [[44 + s * 5, 34], [44 + s * 17, 10], [44 + s * 22, 40]], green[1]);
    circle(c, 44, 46, 24, css(green[0]));
    foliage(c, [[44, 46, 21], [44, 88, 27], [34, 98, 20], [56, 98, 20], [76, 92, 7], [81, 80, 7], [79, 67, 6]], green, 5, 3.4);
    for (const s of [-1, 1]) circle(c, 44 + s * 8, 44, 3, css(0x1f2c4c));
    F.poly(c, [[40, 51], [48, 51], [44, 56]], 0xe08a98);
    F.poly(c, [[16, 116], [76, 116], [70, 143], [22, 143]], 0xb0a0c4);
    F.box(c, 12, 112, 68, 8, 0xc8bcd8, 3);
  } },
  drainpipe: { size: [70, 210], paint: (c) => {
    // On the wall, with a hopper at the top and a bird's nest in it.
    pipe(c, F, [[40, 34], [40, 180], [18, 200]], 12, 0x5a7c94);
    for (const y of [70, 128]) F.box(c, 28, y, 24, 8, 0x7a98ac, 2);
    F.poly(c, [[20, 16], [60, 16], [50, 40], [30, 40]], 0x5a7c94);
    F.box(c, 16, 12, 48, 7, 0x7a98ac, 2);
    F.oval(c, 40, 10, 13, 8, 0x5a9ab8);
    F.poly(c, [[50, 8], [58, 10], [50, 13]], 0xe08a58);
    circle(c, 45, 8, 1.8, css(0x2c2446));
  } },
  stoneUrn: { size: [78, 108], paint: (c) => {
    shadow(c, 39, 105, 28);
    foliage(c, [[20, 26, 12], [39, 20, 14], [58, 26, 12], [39, 32, 12]], [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], 7, 3);
    for (const [x, y] of [[18, 20], [34, 12], [50, 14], [62, 24], [42, 26]] as const) for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 3.6, y + Math.sin(a * 1.26) * 3.6, 3, css(0xe8a4c4));
    F.poly(c, [[12, 40], [66, 40], [54, 66], [48, 80], [30, 80], [24, 66]], 0xa49cc0);
    F.box(c, 8, 34, 62, 8, 0xc4bcd8, 3);
    F.box(c, 16, 80, 46, 26, 0x8a86b0, 2);
    F.box(c, 11, 76, 56, 7, 0xb4acd0, 2);
  } },
  gardenLamp: { size: [54, 142], paint: (c) => {
    shadow(c, 27, 139, 16);
    F.wire(c, [[27, 134], [27, 40]], 0x4a5478, 5);
    F.box(c, 16, 130, 22, 9, 0x4a5478, 3);
    F.oval(c, 27, 96, 5, 7, 0x5a6488);
    glow(c, 27, 26, 26, 0xff9048, 0.5);
    F.poly(c, [[16, 14], [38, 14], [34, 40], [20, 40]], 0xffc898);
    F.poly(c, [[11, 15], [27, 2], [43, 15]], 0x4a5478);
  } },

  // ----- The indoor forest and the sleeping place: full size, any room -----
  giantPotOak: tree(0, 264, 330, 84),
  giantPotPalm: tree(1, 250, 320, 80),
  giantPotRound: tree(2, 150, 310, 76),
  // Pictures of the elevator that do nothing. The real one is placed by level/manor.ts.
  elevatorShut: { size: [96, 136], paint: (c) => paintLift(c, 0, '5') },
  elevatorOpen: { size: [96, 136], paint: (c) => paintLift(c, 1, 'L') },
  dreamNook: { size: [224, 206], paint: (c, theme) => {
    // A cushioned alcove with a night sky inside. The portal stands in its middle, so that stays plain and dark.
    const look = isManor(theme) ? NOOK[theme] : NOOK.manorLobby;
    shadow(c, 112, 203, 100);
    F.box(c, 10, 28, 204, 176, look.wood, 10);
    const arch = (g: number): void => {
      c.beginPath();
      c.moveTo(34 - g, 198);
      c.lineTo(34 - g, 104);
      c.arc(112, 104, 78 + g, Math.PI, 0);
      c.lineTo(190 + g, 198);
      c.closePath();
    };
    arch(5);
    F.fill(c, look.trim, 30, 164);
    arch(0);
    c.fillStyle = gradient(c, 0, 26, 0, 198, [[0, 0x1f2460], [0.6, 0x3a3f8c], [1, 0x5f5aa8]]);
    c.fill();
    c.save();
    c.clip();
    const rand = random(9);
    for (let i = 0; i < 34; i++) circle(c, 38 + rand() * 148, 32 + rand() * 120, 0.8 + rand() * 1.1, css(0xe4e8ff, 0.8));
    circle(c, 154, 62, 13, css(0xe8ecff));
    circle(c, 148, 58, 12, css(0x262b6a));
    for (const s of [-1, 1] as const) curtain(c, F, 112 + s * 82, 20, 34, 184, look.cloth, s, CREAM);
    c.restore();
    // Stars on threads, and a heap of cushions on each side.
    for (const [x, y] of [[70, 58], [92, 44], [130, 50]] as const) {
      c.fillStyle = css(0xb8bcec, 0.7);
      c.fillRect(x - 0.5, 28, 1, y - 32);
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 2.8 : 6;
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      c.closePath();
      c.fillStyle = css(0xdce0ff);
      c.fill();
    }
    for (const [x, y, rx, t] of [[36, 190, 25, look.cloth], [188, 190, 25, 0x5a74b8], [30, 172, 18, 0x8a7cc8], [196, 173, 18, look.cloth], [60, 195, 15, CREAM], [166, 195, 15, 0xe0a0b8]] as const) {
      F.oval(c, x, y, rx, rx * 0.5, t);
      FINE.dot(c, x, y, 2, 1.6, mix(t, DEEP, 0.4));
    }
    F.box(c, 4, 20, 216, 13, look.trim, 5);
  } },
} satisfies Record<string, Kind>;

const CANDLES: readonly (readonly [number, number])[] = [[14, 34], [46, 22], [78, 34]];

const NOOK: Record<ManorTheme, { wood: number; trim: number; cloth: number }> = {
  manorLobby: { wood: 0x8a5450, trim: 0xc89880, cloth: 0xb04a60 },
  manorClock: { wood: 0x3f7484, trim: 0xb08468, cloth: 0x3f9490 },
  manorAttic: { wood: 0x9a6450, trim: 0xc89878, cloth: 0x5a74a8 },
  manorBasement: { wood: 0x6f8c88, trim: 0xa8bcb0, cloth: 0x4f8c74 },
  manorKitchen: { wood: 0xc85c64, trim: 0xf4e4d4, cloth: 0xb84454 },
  manorBallroom: { wood: 0x7a4270, trim: 0xd8b8d0, cloth: 0xb03c78 },
  manorOutside: { wood: 0x8a86b0, trim: 0xc4bcd8, cloth: 0x7a62ac },
};

/** A part that moves on a decor piece. (x, y) is its pivot in the piece's own picture; ox, oy the pivot inside the part's picture. */
export interface Moving { x: number; y: number; w: number; h: number; ox: number; oy: number; how: 'swing' | 'spin' | 'flicker'; ms: number; paint: (c: C) => void }
const bob = (long: number, r: number): Pick<Moving, 'w' | 'h' | 'ox' | 'oy' | 'paint'> => ({ w: r * 2 + 8, h: long + r + 8, ox: 0.5, oy: 3 / (long + r + 8), paint: (c) => pendulum(c, FINE, r + 4, 3, long, r) });
const fire = (s: number): Pick<Moving, 'w' | 'h' | 'ox' | 'oy' | 'paint'> => ({ w: s * 9, h: s * 9, ox: 0.5, oy: 0.56, paint: (c) => flame(c, s * 4.5, s * 5, s) });
export const MOVING: Partial<Record<keyof typeof MANOR_DECOR, Moving[]>> = {
  grandfatherClock: [{ x: 36, y: 68, how: 'swing', ms: 1000, ...bob(58, 8) }],
  pendulumClock: [{ x: 52, y: 74, how: 'swing', ms: 1200, ...bob(66, 11) }],
  bigGear: [
    { x: 68, y: 62, w: 124, h: 124, ox: 0.5, oy: 0.5, how: 'spin', ms: 24_000, paint: (c) => gear(c, F, 62, 62, 58, 14, BRASS, 0, 6) },
    { x: 68, y: 62, w: 52, h: 52, ox: 0.5, oy: 0.5, how: 'spin', ms: -12_000, paint: (c) => gear(c, F, 26, 26, 23, 9, TEAL, 0, 4) },
  ],
  pipeWheel: [{ x: 54, y: 62, w: 48, h: 48, ox: 0.5, oy: 0.5, how: 'spin', ms: 30_000, paint: (c) => valve(c, F, 24, 24, 20, 0xb84c58) }],
  candelabra: CANDLES.map(([x, y], i) => ({ x, y, how: 'flicker' as const, ms: 520 + i * 90, ...fire(6) })),
  wallLamp: [{ x: 60, y: 50, w: 90, h: 90, ox: 0.5, oy: 0.5, how: 'flicker', ms: 700, paint: (c) => glow(c, 45, 45, 45, 0xff9048, 0.6) }],
};

// ----- Kinds that every world shares, dressed for the Mansion -----

/** Trees, bushes, lamps and signs in a room. Returns false for kinds the common painter should draw. */
export function paintManorForm(c: C, theme: ManorTheme, kind: string): boolean {
  if (kind === 'pine') {
    shadow(c, 40, 127, 24);
    giantPotTree(c, FINE, 40, 128, 124, 36, 2, potOf(theme), 5);
  } else if (kind === 'tree' || kind === 'birch') {
    shadow(c, 44, 117, 26);
    giantPotTree(c, FINE, 44, 118, 114, 36, kind === 'tree' ? 0 : 1, potOf(theme), 7);
  } else if (kind === 'bush') {
    foliage(c, [[20, 16, 11], [36, 11, 11], [51, 16, 11]], potOf(theme).leaves, 5, 2.8);
    F.box(c, 10, 22, 50, 16, potOf(theme).pot, 4);
    FINE.bar(c, 12, 28, 46, 2.4, potOf(theme).band);
  } else if (kind === 'lampPost' && theme === 'manorOutside') {
    // Out of doors it is a street lantern.
    shadow(c, 22, 127, 14);
    F.wire(c, [[22, 122], [22, 36]], 0x4a5478, 4.6);
    F.box(c, 12, 120, 20, 8, 0x4a5478, 3);
    glow(c, 22, 25, 22, 0xff9048, 0.5);
    F.poly(c, [[12, 14], [32, 14], [28, 38], [16, 38]], 0xffc898);
    F.poly(c, [[7, 15], [22, 2], [37, 15]], 0x4a5478);
  } else if (kind === 'lampPost') {
    // A standard lamp with a fringed shade.
    shadow(c, 22, 127, 16);
    F.wire(c, [[22, 124], [22, 36]], theme === 'manorBasement' || theme === 'manorOutside' ? IRON : BRASS, 4.4);
    F.box(c, 11, 121, 22, 7, theme === 'manorBasement' || theme === 'manorOutside' ? IRON : BRASS, 3);
    glow(c, 22, 32, 30, 0xff9048, 0.5);
    F.poly(c, [[13, 6], [31, 6], [42, 36], [2, 36]], theme === 'manorKitchen' ? 0xf0a090 : 0xffb890);
    for (let x = 5; x < 41; x += 5) FINE.bar(c, x, 37, 2, 5, 0xd87c68);
  } else return false;
  return true;
}

/** One tree of the forest that stands around the thief's house, 100 by 138. The pot is taller than the hero at every size the forest uses. */
export function paintManorPottedTree(c: C, theme: ManorTheme): void {
  shadow(c, 50, 134, 30);
  giantPotTree(c, F, 50, 136, 126, 46, 0, potOf(theme), 5);
}

export const MANOR_GROVE = { side: 20, top: 60 };
/** The indoor forest as one backdrop piece: three giant pots, close together. Painted from (0, 0) of a 260 by 290 space. */
export function paintManorGrove(c: C, theme: ManorTheme): void {
  const look = potOf(theme);
  const back = { ...look, pot: mix(look.pot, DEEP, 0.24), band: mix(look.band, DEEP, 0.24), leaves: look.leaves.map((t) => mix(t, DEEP, 0.24)) };
  giantPotTree(c, F, 58, 288, 318, 78, 2, back, 11);
  giantPotTree(c, F, 206, 288, 306, 78, 1, back, 5);
  giantPotTree(c, F, 130, 289, 330, 92, 0, look, 8);
}

export function paintManorStall(c: C, theme: ManorTheme): void {
  // A tea trolley, 156 by 132.
  shadow(c, 78, 129, 66);
  for (const x of [28, 128]) {
    F.wire(c, [[x, 40], [x, 114]], BRASS, 4.6);
    F.oval(c, x, 121, 8, 8, IRON);
  }
  for (const y of [56, 100]) F.box(c, 14, y, 128, 8, theme === 'manorBallroom' ? 0x8a4a90 : WALNUT, 3);
  teapot(c, F, 52, 57, 52, ROSE, CREAM, true);
  cake(c, F, 112, 57, 44, 2);
  for (const [k, t] of [CREAM, 0x7ab4ac, 0xe8a0a4, CREAM].entries()) F.box(c, 26 + k * 27, 86, 18, 14, t, 5);
}

/** A wishing fountain in place of a well, 100 by 122. */
export function paintManorWell(c: C, theme: ManorTheme): void {
  shadow(c, 50, 119, 44);
  const stone = theme === 'manorKitchen' ? 0x7ab4ac : theme === 'manorBasement' ? 0x8caaa2 : 0xc8c0d8;
  F.box(c, 12, 96, 76, 24, stone, 6);
  F.oval(c, 50, 95, 46, 9, mix(stone, WHITE, 0.2));
  ellipse(c, 50, 94, 39, 6, css(0x5aa8cc));
  F.box(c, 45, 42, 10, 50, stone, 3);
  F.oval(c, 50, 42, 24, 7, mix(stone, WHITE, 0.2));
  ellipse(c, 50, 41, 19, 4.4, css(0x7ac4dc));
  c.strokeStyle = css(0xd8f0fc, 0.95);
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(50, 28);
    c.quadraticCurveTo(50 + s * 13, 14, 50 + s * 16, 38);
    c.moveTo(50 + s * 22, 46);
    c.quadraticCurveTo(50 + s * 30, 60, 50 + s * 31, 88);
  }
  c.stroke();
  F.oval(c, 50, 28, 7, 8, stone);
}

/** The small house of each floor, 190 by 180, with its foot at 177. */
export function paintManorCottage(c: C, theme: ManorTheme): void {
  const base = 177;
  const door = (x: number, w: number, h: number, colour: number): void => {
    c.beginPath();
    c.moveTo(x - w / 2, base);
    c.lineTo(x - w / 2, base - h + w / 2);
    c.arc(x, base - h + w / 2, w / 2, Math.PI, 0);
    c.lineTo(x + w / 2, base);
    c.closePath();
    F.fill(c, colour, x - w / 2, w);
    F.oval(c, x + w * 0.28, base - h * 0.42, 2.6, 2.6, CREAM);
  };
  const pane = (x: number, y: number, r: number, frame: number): void => {
    glow(c, x, y, r * 2.2, 0xff9048, 0.35);
    F.oval(c, x, y, r + 3.4, r + 3.4, frame);
    circle(c, x, y, r, gradient(c, 0, y - r, 0, y + r, [[0, 0xffe4cc], [1, EMBER]]));
    c.fillStyle = css(edge(frame, 0.5));
    c.fillRect(x - 1, y - r, 2, r * 2);
    c.fillRect(x - r, y - 1, r * 2, 2);
  };
  if (theme === 'manorClock') {
    // A clock-case house: the dial tells the family when it is tea.
    F.box(c, 34, 66, 122, 111, 0x2f7480, 5);
    F.poly(c, [[18, 72], [95, 4], [172, 72]], 0xa86c58);
    F.poly(c, [[34, 66], [95, 14], [156, 66]], 0xc08468);
    dial(c, F, 95, 62, 31, [3, 0], BRASS, CREAM, true);
    F.box(c, 28, 168, 134, 9, 0x4f94a0, 2);
    door(95, 34, 56, 0xb8505c);
    pane(54, 130, 11, BRASS);
    pane(136, 130, 11, BRASS);
    gear(c, F, 24, 160, 17, 9, COPPER, 0.1, 4);
    F.box(c, 134, 12, 14, 34, 0x4f94a0, 2);
  } else if (theme === 'manorAttic') {
    trunk(c, F, 95, base, 168, 122, 0x4f6ca4);
    door(95, 36, 58, 0xa85850);
    pane(42, 140, 11, OAK);
    pane(148, 140, 11, OAK);
    F.box(c, 128, 22, 16, 36, 0xa85850, 2);
    F.box(c, 124, 18, 24, 8, 0xc88878, 2);
    F.oval(c, 62, 54, 26, 5, 0x6a5488);
    F.box(c, 48, 34, 28, 20, 0x7a6498, 4);
  } else if (theme === 'manorBasement') {
    barrel(c, F, 95, base, 136, 142, OAK);
    door(95, 38, 62, 0x4f8c74);
    pane(58, 104, 12, WALNUT);
    pane(132, 104, 12, WALNUT);
    F.oval(c, 95, 36, 66, 9, mix(OAK, WHITE, 0.2));
    pipe(c, F, [[126, 34], [126, 12], [148, 12]], 11, COPPER);
    foliage(c, [[22, 168, 9], [36, 171, 8], [160, 168, 10]], [0x1f5048, 0x357c58, 0x6cb468, 0xc4e494], 4, 2.8);
  } else if (theme === 'manorKitchen') {
    // A teapot with a front door.
    teapot(c, F, 92, base, 136, 0xc84c5c, CREAM);
    door(92, 34, 54, 0x5fa8a4);
    pane(56, 118, 12, CREAM);
    pane(128, 118, 12, CREAM);
    F.box(c, 22, 170, 142, 8, CREAM, 4);
  } else if (theme === 'manorBallroom') {
    // A music box: the lid is open and somebody is dancing.
    F.poly(c, [[24, 104], [166, 104], [152, 46], [38, 46]], 0x8a4a90);
    F.poly(c, [[36, 100], [154, 100], [143, 54], [47, 54]], 0xd8c4e8);
    F.box(c, 18, 100, 154, 72, 0xa04a84, 6);
    F.box(c, 12, 94, 166, 12, 0xe0c0d8, 4);
    F.box(c, 12, 166, 166, 11, 0xe0c0d8, 3);
    door(95, 34, 54, 0x5a3a8c);
    pane(50, 136, 12, 0xe0c0d8);
    pane(140, 136, 12, 0xe0c0d8);
    F.poly(c, [[80, 84], [110, 84], [99, 60], [91, 60]], 0xf4a8c4);
    F.oval(c, 95, 46, 7, 8, 0xf0c8b0);
    F.wire(c, [[90, 62], [78, 40], [94, 28]], 0xf0c8b0, 3, true);
    F.wire(c, [[100, 62], [112, 40], [96, 28]], 0xf0c8b0, 3, true);
    F.wire(c, [[95, 84], [95, 94]], 0xf0c8b0, 3);
    F.wire(c, [[174, 134], [186, 134], [186, 148]], BRASS, 5);
  } else if (theme === 'manorOutside') {
    // The gardener's lodge.
    F.box(c, 36, 84, 118, 93, 0x9a92b8, 3);
    F.poly(c, [[20, 90], [62, 26], [128, 26], [170, 90]], 0x5a6ca4);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 8 - r; k++) FINE.box(c, 30 + r * 10 + k * 17, 72 - r * 17, 15, 12, k % 2 ? 0x6a7cb4 : 0x54649c, 5);
    F.box(c, 126, 12, 18, 36, 0x8a86b0, 2);
    door(95, 34, 58, 0x4f8c74);
    pane(58, 128, 12, CREAM);
    pane(132, 128, 12, CREAM);
    foliage(c, [[34, 168, 12], [40, 144, 9], [36, 122, 8], [44, 104, 8], [152, 170, 10]], [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], 6, 3);
  } else {
    // A cabinet of drawers with somebody living in it.
    F.box(c, 30, 46, 130, 126, 0x9a5c50, 5);
    F.box(c, 20, 34, 150, 16, 0xc08470, 5);
    for (const [x, y] of [[40, 60], [100, 60]] as const) {
      F.box(c, x, y, 50, 30, 0xb0705c, 3);
      F.oval(c, x + 25, y + 15, 4, 4, CREAM);
    }
    door(95, 36, 62, 0x3f64a4);
    pane(52, 128, 11, CREAM);
    pane(138, 128, 11, CREAM);
    portrait(c, F, 'cat', 74, 2, 34, 34, BRASS, 0x3f6a84);
    F.box(c, 24, 169, 142, 8, 0xc08470, 2);
  }
}

/** The Mansion from outside, 240 by 400: what the hero sees at the end of the road. */
export function paintManorTower(c: C, theme: ManorTheme): void {
  void theme;
  shadow(c, 120, 397, 108);
  const stone = 0x9a92b8;
  F.box(c, 34, 176, 172, 222, stone, 3);
  F.box(c, 70, 104, 100, 80, mix(stone, WHITE, 0.08), 2);
  F.poly(c, [[58, 110], [120, 14], [182, 110]], 0x54649c);
  dial(c, F, 120, 142, 27, [9, 50], BRASS, CREAM, true);
  F.poly(c, [[20, 182], [54, 140], [70, 140], [70, 182]], 0x5a6ca4);
  F.poly(c, [[220, 182], [186, 140], [170, 140], [170, 182]], 0x5a6ca4);
  for (const y of [204, 280]) for (const x of [54, 104, 154]) {
    tallWindow(c, F, x, y, 30, 50, CREAM, [0xffe0c4, EMBER]);
    FINE.box(c, x - 6, y + 50, 42, 6, 0xc4bcd8, 2);
  }
  gargoyle(c, F, 44, 178, 28);
  gargoyle(c, F, 196, 178, 28, 0xa49cb4, 1);
  F.box(c, 92, 340, 56, 58, 0x5a3c58, 20);
  F.box(c, 98, 348, 22, 50, 0xb84c58, 8);
  F.box(c, 120, 348, 22, 50, 0xb84c58, 8);
  F.wire(c, [[120, 14], [120, 2]], IRON, 3);
  lampString(c, 40, 332, 200, 332, 14, EMBER, 0x4a4478, 22, 3.4);
  foliage(c, [[38, 384, 14], [44, 350, 11], [38, 320, 9], [204, 386, 13], [198, 356, 10]], [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], 6, 3.4);
}

/** Small things on the floor, 72 by 48, six to a room. */
export function paintManorScatter(c: C, theme: ManorTheme, variant: number): void {
  const p = FINE;
  if (theme === 'manorOutside') {
    const green = [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c];
    if (variant % 3 === 0) foliage(c, [[18, 40, 9], [34, 37, 11], [52, 40, 9]], green, variant + 2, 2.8);
    else if (variant % 3 === 1) {
      bigPot(c, p, 26, 47, 26, 26, POTS.plain);
      foliage(c, [[20, 19, 7], [32, 18, 7]], green, 4, 2.6);
      p.oval(c, 52, 42, 7, 5, 0x9a92b8);
    } else for (const x of [14, 28, 42, 56]) {
      foliage(c, [[x, 42, 5]], green, x, 2.2);
      for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 3, 32 + (x % 5) + Math.sin(a * 1.26) * 3, 2.4, css(x % 4 ? 0xe8a4c4 : 0xe4dcf4));
    }
    return;
  }
  if (variant === 0) {
    bigPot(c, p, 34, 47, 28, 24, potOf(theme));
    foliage(c, [[26, 20, 8], [40, 18, 9], [34, 11, 8]], potOf(theme).leaves, 4, 2.6);
    return;
  }
  if (variant === 3) {
    // A low skirting of whatever the room is full of: books, everywhere, in the end.
    for (const [k, t] of [0x3f64a4, ROSE, TEAL].entries()) p.box(c, 14 + k * 3, 39 - k * 8, 42 - k * 5, 8, t, 2);
    return;
  }
  const own = variant % 2;
  if (theme === 'manorClock') {
    if (own) gear(c, p, 28, 32, 15, 9, BRASS, 0.1, 4);
    else gear(c, p, 40, 35, 12, 8, TEAL, 0.2, 4);
    p.oval(c, 56, 43, 5, 4, COPPER);
  } else if (theme === 'manorAttic') {
    if (own) trunk(c, p, 36, 47, 48, 28, 0xa85850);
    else crate(c, p, 34, 47, 40, 26, OAK);
  } else if (theme === 'manorBasement') {
    if (own) {
      jar(c, p, 24, 47, 16, 24, JAM);
      jar(c, p, 44, 47, 15, 20, 0x7a4ab0, 0xe8a0a0);
    } else barrel(c, p, 36, 47, 32, 34);
  } else if (theme === 'manorKitchen') {
    if (own) teapot(c, p, 34, 47, 34, 0x5fa8a4);
    else {
      p.poly(c, [[14, 47], [18, 26], [50, 26], [54, 47]], 0xf4e4d4);
      p.oval(c, 34, 25, 18, 7, 0xfff8f0);
    }
  } else if (theme === 'manorBallroom') {
    if (own) {
      p.box(c, 16, 26, 38, 12, ROSE, 5);
      feet(c, [21, 49], 47, 10, 0x8a5a74);
    } else {
      p.box(c, 22, 30, 28, 17, PLUM, 3);
      p.box(c, 19, 26, 34, 7, 0xe0c0d8, 2);
    }
  } else if (own) {
    // Boots by the wall, and an umbrella stand.
    for (const x of [18, 34]) p.poly(c, [[x, 24], [x + 9, 24], [x + 9, 38], [x + 17, 42], [x + 17, 47], [x, 47]], 0x6a4a78);
  } else {
    p.box(c, 26, 22, 20, 25, 0x3f64a4, 3);
    p.wire(c, [[32, 24], [28, 6]], ROSE, 3);
    p.wire(c, [[40, 24], [46, 4]], OAK, 3);
  }
}
