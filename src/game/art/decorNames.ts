/**
 * Something to look for: in every world two ordinary things have the word "cinnamon" and a little cinnamon bun
 * painted on them, very small. They are scenery only. Feet stand on the bottom edge, in the middle, like all decor.
 * Never flip one of these in level data (`flip: true`): the word would read backwards.
 */
import { circle, css, ellipse, foliage, glow, gradient, path, roundRect, type C } from './canvas';
import { APPLE, LEAVES } from './countryScenery';
import { blockShadow, DIM, paintMark, TOY, toyBlock } from './cubeScenery';
import { nameWidth, paintName } from './lettering';
import { BRASS, CREAM, Pen, ROSE, shadow, type Pts } from './manorKit';
import { BREEZE, CLAY, NAVY, POT_LEAVES } from './rungScenery';
import { DEEP, WHITE } from './sceneryKit';
import { SAILS, TURF } from './skyScenery';
import { bat, DUSKLEAF, HATS, hatRoof, MOONLIT, MOSS, NIGHT } from './spookyScenery';
import { mix, type ThemeId } from './style';

type Paint = (c: C, theme: ThemeId, w: number, h: number) => void;
/** `label` is where the word goes: the middle of word and bun, the line the letters stand on, and their colour. */
type Thing = { size: [number, number]; label: [x: number, base: number, colour: number]; paint: Paint };

const WORD = 'cinnamon';
/** From the line to the dot of the "i", in pixels: small enough to have to look for, and readable on a phone. */
const LETTER_PX = 7.5;
const BUN_PX = 11;

const P = new Pen(1.7);
const FINE = new Pen(1.2);
const PALE = 0xfff4e4;
const SNOW = 0xe6f2ff;
const SNOW_SHADE = 0x88b0e8;

/** Fills the current path like the pens do, but lit from above, for wide flat things. */
function fillDown(c: C, pen: Pen, colour: number, y: number, h: number): void {
  c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, mix(colour, WHITE, 0.24)], [0.35, colour], [1, mix(colour, DEEP, 0.32)]]);
  c.fill();
  pen.stroke(c, colour);
}

function stitched(c: C, trace: () => void, colour: number, alpha = 0.75, width = 1.3): void {
  c.save();
  c.setLineDash([4, 3]);
  trace();
  c.strokeStyle = css(colour, alpha);
  c.lineWidth = width;
  c.stroke();
  c.restore();
}

function snowCap(c: C, x: number, y: number, rx: number, ry: number): void {
  ellipse(c, x, y + 1.4, rx, ry, css(SNOW_SHADE));
  ellipse(c, x, y, rx * 0.95, ry * 0.85, css(SNOW));
}

/** A six-armed snowflake. */
function snowflake(c: C, x: number, y: number, r: number, colour: number): void {
  c.strokeStyle = css(colour);
  c.lineWidth = Math.max(1.4, r * 0.17);
  c.lineCap = 'round';
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const at = (d: number, turn: number): [number, number] => [x + Math.cos(k * 1.047 + 0.524 + turn) * d, y + Math.sin(k * 1.047 + 0.524 + turn) * d];
    c.moveTo(x, y);
    c.lineTo(...at(r, 0));
    c.moveTo(...at(r * 0.9, 0.4));
    c.lineTo(...at(r * 0.55, 0));
    c.lineTo(...at(r * 0.9, -0.4));
  }
  c.stroke();
}

function wheel(c: C, x: number, y: number, r: number, tyre: number, hub: number): void {
  P.oval(c, x, y, r, r, tyre);
  FINE.oval(c, x, y, r * 0.58, r * 0.58, hub);
  FINE.dot(c, x, y, r * 0.2, r * 0.2, mix(tyre, DEEP, 0.3));
}

/** A small flower with five petals. */
function flower(c: C, x: number, y: number, r: number, petal: number, heart = 0xc87a8a): void {
  for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26 - 0.3) * r, y + Math.sin(a * 1.26 - 0.3) * r, r * 0.82, css(a < 2 ? mix(petal, DEEP, 0.12) : petal));
  circle(c, x, y, r * 0.6, css(heart));
}

/** A cinnamon bun seen from above, `d` across: a golden spiral under white icing. */
function bun(c: C, x: number, y: number, d: number): void {
  c.save();
  c.translate(x, y);
  c.scale(d / 20, d / 20);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  circle(c, 0, 0, 10, css(0x6e3420));
  circle(c, 0, 0, 8.7, css(0xd98a3e));
  const coil = (from: number, to: number): void => {
    c.beginPath();
    for (let a = from; a <= to; a += 0.2) c.lineTo(Math.cos(a) * (0.6 + a * 0.62), Math.sin(a) * (0.6 + a * 0.62));
    c.stroke();
  };
  c.strokeStyle = css(0x8a4422);
  c.lineWidth = 1.9;
  coil(0, 12.4);
  // Icing on the lit side, running down in two drips.
  c.fillStyle = css(0xfffaf2);
  c.fill(new Path2D('M-6.6 -4.6 C-4 -9.4 5.4 -9.6 7.8 -3.6 C9 0 6.8 1.6 6.2 4.4 C5.8 6 3.8 5.8 3.8 4 C3.8 1.6 1.8 1.2 0.8 2.6 C-0.2 4 -2.2 3.4 -2.2 1.6 C-2.4 -0.8 -8.2 -1 -6.6 -4.6Z'));
  c.strokeStyle = css(0xc87a3c);
  c.lineWidth = 1.5;
  coil(2.4, 7.4);
  c.restore();
}

/** The word with its bun beside it. */
function paintLabel(c: C, [x, base, colour]: Thing['label']): void {
  const look = { colour, weight: 0.19 };
  const word = nameWidth(WORD, LETTER_PX, look.weight);
  const gap = 3;
  const left = x - (word + gap + BUN_PX) / 2;
  paintName(c, WORD, left + word / 2, base, LETTER_PX, look);
  bun(c, left + word + gap + BUN_PX / 2, base - LETTER_PX * 0.44, BUN_PX);
}

const THINGS = {
  // ----- World 1, ice -----
  cinnamonSled: { size: [156, 92], label: [80, 53, PALE], paint: (c) => {
    shadow(c, 74, 88, 66);
    const wood = 0xb8704a;
    // The far runner, then the rope lying in the snow.
    P.wire(c, [[22, 80], [70, 80], [120, 80], [146, 78], [142, 56], [139, 40], [126, 44]], mix(wood, DEEP, 0.4), 4, true);
    P.wire(c, [[134, 46], [154, 60], [150, 84], [138, 92], [126, 88]], 0xe8c8b0, 1.8, true);
    for (const x of [30, 66, 102]) P.box(c, x, 54, 8, 32, wood, 2);
    P.wire(c, [[8, 86], [60, 86], [112, 86], [140, 84], [138, 60], [134, 40], [120, 46]], wood, 5.4, true);
    // The painted side board under a plank seat.
    roundRect(c, 8, 26, 118, 34, 9);
    fillDown(c, P, 0xb23c64, 26, 34);
    stitched(c, () => roundRect(c, 12, 30, 110, 26, 6), 0xffd0dc, 0.55);
    P.box(c, 3, 17, 126, 10, wood, 4);
    FINE.bar(c, 8, 19, 116, 1.8, 0xf0bc94, 0.8);
    snowCap(c, 26, 16, 21, 5);
    snowCap(c, 108, 16, 13, 4);
    for (const x of [28, 54, 80, 106]) snowflake(c, x, 36.5, 4.6, 0xffd0dc);
    snowCap(c, 12, 88, 12, 4);
    snowCap(c, 78, 89, 17, 3.4);
  } },
  cinnamonFlag: { size: [132, 156], label: [96, 148, 0x33559c], paint: (c) => {
    shadow(c, 66, 152, 60);
    // A flag flies over a wall of snow blocks.
    P.box(c, 17, 8, 6, 116, 0xa4613a, 3);
    P.oval(c, 20, 8, 5, 5, 0xc87aa8);
    const cloth = (g: number): void => {
      c.beginPath();
      c.moveTo(23, 14 + g);
      c.bezierCurveTo(42, 6 + g, 62, 22 + g, 88 - g, 13 + g);
      c.lineTo(80 - g, 34);
      c.lineTo(88 - g, 53 - g);
      c.bezierCurveTo(62, 63 - g, 42, 46 - g, 23, 54 - g);
      c.closePath();
    };
    cloth(0);
    P.fill(c, 0x1f8c94, 23, 66);
    stitched(c, () => cloth(4), 0xc8f4ec, 0.6);
    snowflake(c, 51, 34.5, 12, PALE);
    const block = (x: number, y: number, w: number, h: number): void => {
      roundRect(c, x, y, w, h, 5);
      c.fillStyle = gradient(c, x, y + h, x + w, y, [[0, 0x7a9cda], [0.5, 0xc4dcf8], [1, 0xf8fcff]]);
      c.fill();
      c.strokeStyle = css(0x4a6cb0, 0.8);
      c.lineWidth = 1.5;
      c.stroke();
    };
    for (const x of [4, 54, 100]) block(x, 102, 27, 18);
    for (let k = 0; k < 4; k++) block(3 + k * 32, 118, 30, 18);
    for (const [x, w] of [[1, 42], [45, 86]] as const) block(x, 135, w, 19);
    for (const [x, y] of [[38, 111], [47, 111], [42.5, 104]] as const) {
      circle(c, x, y, 6, css(0x6f94d4));
      circle(c, x + 0.5, y - 0.5, 5, css(0xeef6ff));
    }
  } },

  // ----- World 2, desert -----
  cinnamonJar: { size: [112, 126], label: [56, 85, 0x6a2050], paint: (c) => {
    shadow(c, 56, 122, 42);
    const clay = 0xb8583f;
    for (const s of [-1, 1]) P.wire(c, [[56 + s * 18, 18], [56 + s * 48, 16], [56 + s * 40, 48]], mix(clay, DEEP, s < 0 ? 0.24 : 0), 7, true);
    const belly = (): void => {
      c.beginPath();
      c.moveTo(36, 122);
      c.bezierCurveTo(16, 104, 2, 88, 4, 66);
      c.bezierCurveTo(6, 44, 32, 40, 38, 24);
      c.lineTo(74, 24);
      c.bezierCurveTo(80, 40, 106, 44, 108, 66);
      c.bezierCurveTo(110, 88, 96, 104, 76, 122);
      c.closePath();
    };
    belly();
    P.fill(c, clay, 4, 104);
    c.save();
    belly();
    c.clip();
    // A glazed shoulder, a pale band with flowers and a row of painted waves.
    c.fillStyle = gradient(c, 4, 0, 108, 0, [[0, 0x155f68], [0.55, 0x1f9490], [1, 0x7ad4c0]]);
    c.fillRect(0, 22, 112, 26);
    c.fillStyle = gradient(c, 4, 0, 108, 0, [[0, 0xc8947c], [0.4, 0xf8dcb8], [1, 0xfff4dc]]);
    c.fillRect(0, 54, 112, 34);
    c.fillStyle = css(0x5e2c50, 0.75);
    for (const y of [51, 88]) c.fillRect(0, y, 112, 2.6);
    for (let x = 14; x < 104; x += 14) {
      path(c, [[x, 98], [x + 6, 93], [x + 12, 98], [x + 6, 103]]);
      c.fillStyle = css(0x1d8f8c);
      c.fill();
    }
    c.restore();
    belly();
    P.stroke(c, clay);
    P.box(c, 32, 14, 48, 11, mix(clay, WHITE, 0.14), 5);
    ellipse(c, 56, 15, 19, 3.4, css(0x4a2446));
    for (let x = 20; x < 100; x += 18) flower(c, x, 64, 3, x % 4 ? 0xc05a68 : 0x1d8f8c, 0xe8a878);
  } },
  cinnamonCamel: { size: [160, 142], label: [65, 124, 0xffe8d0], paint: (c) => {
    // A wooden camel on wheels, to pull along on a string.
    shadow(c, 74, 138, 68);
    const wood = 0xcf9468;
    for (const x of [36, 92]) P.box(c, x, 82, 12, 36, mix(wood, DEEP, 0.28), 3);
    P.wire(c, [[12, 58], [2, 68], [6, 84]], mix(wood, DEEP, 0.2), 4, true);
    c.beginPath();
    c.moveTo(12, 92);
    c.bezierCurveTo(6, 70, 10, 48, 34, 44);
    c.bezierCurveTo(44, 14, 74, 14, 84, 44);
    c.bezierCurveTo(98, 46, 104, 52, 112, 42);
    c.bezierCurveTo(116, 34, 112, 26, 114, 16);
    c.bezierCurveTo(118, 6, 134, 8, 140, 16);
    c.bezierCurveTo(154, 16, 158, 24, 154, 32);
    c.bezierCurveTo(148, 38, 138, 36, 134, 38);
    c.bezierCurveTo(136, 64, 126, 88, 104, 94);
    c.lineTo(20, 96);
    c.closePath();
    P.fill(c, wood, 8, 148);
    P.oval(c, 117, 10, 4, 6, mix(wood, DEEP, 0.12));
    circle(c, 133, 20, 3.2, css(0x2c1c3a));
    circle(c, 134, 19, 1.1, css(WHITE));
    c.strokeStyle = css(0x6a3a40);
    c.lineWidth = 1.7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(153, 26);
    c.quadraticCurveTo(148, 32, 141, 28);
    c.stroke();
    ellipse(c, 138, 27, 3, 2, css(0xe87a78, 0.6));
    P.wire(c, [[116, 34], [126, 40], [135, 34]], 0xb8476a, 4.4, true);
    for (const x of [22, 104]) P.box(c, x - 6, 86, 13, 33, wood, 3);
    // The saddle cloth, with tassels.
    const cloth = (g: number): void => {
      c.beginPath();
      c.moveTo(17 + g, 55 + g * 0.6);
      c.quadraticCurveTo(40, 45 + g, 58, 45 + g);
      c.quadraticCurveTo(84, 45 + g, 102 - g, 55 + g * 0.6);
      c.lineTo(104 - g, 88 - g);
      c.lineTo(15 + g, 88 - g);
      c.closePath();
    };
    for (let x = 20; x < 104; x += 10) FINE.box(c, x, 86, 4, 8, x % 20 ? 0xb8476a : 0xeac4a4, 2);
    cloth(0);
    P.fill(c, 0x17807f, 15, 90);
    stitched(c, () => cloth(3.6), 0xf0d0a8, 0.8);
    for (const x of [32, 60, 88]) {
      FINE.poly(c, [[x, 57], [x + 10, 69], [x, 81], [x - 10, 69]], x === 60 ? 0xeac4a4 : 0xb8476a);
      FINE.poly(c, [[x, 64], [x + 4, 69], [x, 74], [x - 4, 69]], x === 60 ? 0xb8476a : 0xeac4a4);
    }
    FINE.oval(c, 59, 41, 12, 5, 0xb8476a);
    P.box(c, 6, 113, 118, 15, 0x7c3f60, 4);
    for (const x of [16, 114]) wheel(c, x, 129, 11, 0x5b4a9c, 0xeac4a4);
    c.strokeStyle = css(0xf0d8b8);
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(124, 121);
    c.quadraticCurveTo(140, 140, 154, 134);
    c.stroke();
    circle(c, 155, 133, 4, css(0xb8476a));
  } },

  // ----- World 3, countryside -----
  cinnamonMailbox: { size: [118, 134], label: [62, 54, WHITE], paint: (c) => {
    shadow(c, 56, 130, 30);
    P.box(c, 50, 58, 12, 72, 0xb0703f, 2);
    P.poly(c, [[62, 66], [84, 58], [84, 64], [62, 78]], 0xa0623a);
    // The box: a round top, a door on the left with a letter peeping out, and a little flag.
    P.box(c, 87, 4, 4, 34, 0xf4ecd8, 1);
    P.poly(c, [[88, 4], [112, 4], [106, 11], [112, 18], [88, 18]], 0xc04e3e);
    FINE.poly(c, [[0, 34], [20, 26], [24, 40], [4, 48]], PALE);
    c.beginPath();
    c.moveTo(6, 60);
    c.lineTo(6, 40);
    c.bezierCurveTo(6, 20, 20, 16, 30, 16);
    c.lineTo(88, 16);
    c.bezierCurveTo(100, 16, 110, 24, 110, 40);
    c.lineTo(110, 60);
    c.closePath();
    fillDown(c, P, 0x2470b8, 16, 44);
    FINE.box(c, 4, 57, 108, 6, 0x8fc4e8, 2);
    c.strokeStyle = css(WHITE, 0.45);
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(24, 21);
    c.lineTo(86, 21);
    c.stroke();
    FINE.box(c, 34, 27, 52, 5, 0x173f78, 2);
    foliage(c, [[34, 124, 10], [50, 120, 11], [68, 122, 11], [82, 126, 8]], LEAVES, 7, 2.8);
    for (const [x, y, t] of [[32, 116, 0xe8648a], [46, 110, 0xfaf4ff], [60, 118, 0xe8648a], [74, 113, 0x8a78e0], [84, 121, 0xfaf4ff]] as const) flower(c, x, y, 3.2, t);
  } },
  cinnamonBarrow: { size: [172, 98], label: [92, 60.5, WHITE], paint: (c) => {
    shadow(c, 88, 94, 72);
    const wood = 0xa86c44;
    P.wire(c, [[50, 64], [44, 92]], wood, 6);
    P.wire(c, [[126, 60], [146, 78]], wood, 6);
    // Apples from the orchard, heaped up.
    for (const [x, y] of [[44, 24], [60, 22], [77, 21], [94, 22], [111, 24], [52, 12], [69, 9], [86, 9], [102, 13]] as const) {
      const skin = (x + y) % 3 ? APPLE : 0x8ab83c;
      P.oval(c, x, y, 9.5, 9, skin);
      circle(c, x + 3, y - 3.4, 2, css(WHITE, 0.65));
      FINE.bar(c, x - 0.8, y - 11, 1.8, 4, 0x6a4634);
    }
    P.poly(c, [[24, 25], [142, 25], [122, 66], [48, 66]], 0x2f6fa8);
    c.strokeStyle = css(DEEP, 0.28);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(33, 42);
    c.lineTo(135, 42);
    c.stroke();
    P.box(c, 18, 21, 130, 8, 0x5fa0d0, 4);
    P.wire(c, [[56, 66], [26, 52], [4, 46]], wood, 6);
    P.wire(c, [[14, 49], [3, 45]], 0xc04e3e, 7);
    wheel(c, 146, 79, 16, 0x4a4a64, 0xe8dcc8);
    foliage(c, [[40, 95, 5], [66, 96, 4], [118, 95, 5]], LEAVES, 3, 2.4);
  } },

  // ----- World 4, the Falling world -----
  cinnamonKite: { size: [136, 232], label: [68, 71.5, 0x54308a], paint: (c) => {
    shadow(c, 68, 229, 14);
    // A big kite on a line, tied to a peg in the grass.
    c.strokeStyle = css(0xfff0f4, 0.95);
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(68, 60);
    c.quadraticCurveTo(112, 170, 68, 222);
    c.stroke();
    const [x, top, wide, foot] = [68, 4, 58, 136];
    const at = (t: number): [number, number] => [x - Math.sin(t * 6.4) * 17 - t * 26, foot + t * 66];
    c.strokeStyle = css(0x5a4a80);
    c.lineWidth = 1.8;
    c.beginPath();
    for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
    c.stroke();
    for (let i = 1; i <= 4; i++) {
      const [px, py] = at(i / 4.1);
      for (const d of [-1, 1]) FINE.poly(c, [[px, py], [px + d * 11, py - 6], [px + d * 11, py + 6]], [SAILS[0], 0xe88cb0, SAILS[1], SAILS[2]][i % 4]);
    }
    const frame: Pts = [[x, top], [x + 64, wide], [x, foot], [x - 64, wide]];
    for (const [shape, colour] of [
      [[[x, top], [x, wide], [x - 64, wide]], 0xb04c84], [[[x, top], [x + 64, wide], [x, wide]], 0xe084a8],
      [[[x - 64, wide], [x, wide], [x, foot]], 0x276f98], [[[x, wide], [x + 64, wide], [x, foot]], 0x46a4c4],
    ] as [Pts, number][]) {
      path(c, shape);
      c.fillStyle = css(colour);
      c.fill();
    }
    // A pale stripe over the widest part.
    c.save();
    path(c, frame);
    c.clip();
    c.fillStyle = gradient(c, 4, 0, 132, 0, [[0, 0xe4cce0], [0.5, 0xfff4ee], [1, WHITE]]);
    c.fillRect(0, 43, 136, 31);
    c.fillStyle = css(0x5c3a88, 0.65);
    c.fillRect(0, 41, 136, 2.2);
    c.fillRect(0, 74, 136, 2.2);
    c.restore();
    path(c, frame);
    c.strokeStyle = css(0x4c3a74);
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.stroke();
    for (const px of [22, 38, 53, 83, 98, 114]) circle(c, px, 52.4, 2.6, css([0xb04c84, 0x276f98, 0x8a6cc4][px % 3]));
    flower(c, 68, 53, 4, 0xe084a8, 0x54308a);
    for (const [px, py] of [[68, 24], [68, 100]] as const) flower(c, px, py, 6, 0xfff0f6, 0xb05c94);
    P.box(c, 65, 214, 6, 15, 0xa8704e, 2);
    foliage(c, [[56, 227, 5], [70, 228, 5], [82, 228, 4]], TURF, 4, 2.4);
  } },
  cinnamonAirship: { size: [190, 184], label: [107, 123, 0xfff0dc], paint: (c) => {
    shadow(c, 100, 181, 16);
    // The mooring line, down to a ring in the grass.
    c.strokeStyle = css(0xfff0f4, 0.95);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(108, 124);
    c.quadraticCurveTo(122, 150, 100, 176);
    c.stroke();
    const hull = (): void => {
      c.beginPath();
      c.moveTo(12, 50);
      c.bezierCurveTo(34, 8, 78, 6, 108, 6);
      c.bezierCurveTo(152, 6, 184, 26, 184, 50);
      c.bezierCurveTo(184, 74, 152, 94, 108, 94);
      c.bezierCurveTo(78, 94, 34, 92, 12, 50);
      c.closePath();
    };
    P.poly(c, [[34, 32], [8, 4], [2, 10], [12, 46]], SAILS[2]);
    P.poly(c, [[34, 68], [8, 96], [2, 90], [12, 54]], mix(SAILS[2], DEEP, 0.2));
    hull();
    P.fill(c, 0xc8649c, 12, 172);
    c.save();
    hull();
    c.clip();
    // Seams, and a broad pale side with a painted sun and clouds.
    c.fillStyle = gradient(c, 0, 26, 0, 76, [[0, WHITE], [0.5, 0xfdf0ee], [1, 0xdcc4e0]]);
    c.fillRect(0, 28, 190, 44);
    c.fillStyle = css(0x5c3a88, 0.7);
    c.fillRect(0, 26, 190, 2.4);
    c.fillRect(0, 72, 190, 2.4);
    c.strokeStyle = css(0x6a2c68, 0.3);
    c.lineWidth = 1.4;
    for (const [x, bend] of [[44, -20], [152, 18]] as const) {
      c.beginPath();
      c.moveTo(x, 6);
      c.quadraticCurveTo(x + bend, 50, x, 94);
      c.stroke();
    }
    c.fillStyle = gradient(c, 0, 6, 0, 94, [[0, WHITE, 0.34], [0.24, WHITE, 0], [0.7, 0x3a2c6c, 0], [1, 0x3a2c6c, 0.42]]);
    c.fillRect(0, 0, 190, 100);
    c.restore();
    hull();
    P.stroke(c, 0xc8649c);
    P.poly(c, [[36, 44], [4, 44], [0, 50], [4, 56], [36, 56]], SAILS[0]);
    for (let a = 0; a < 10; a++) {
      const [ux, uy] = [Math.cos(a * 0.628), Math.sin(a * 0.628)];
      FINE.poly(c, [[108 + ux * 18 - uy * 3, 50 + uy * 18 + ux * 3], [108 + ux * 12 - uy * 5, 50 + uy * 12 + ux * 5], [108 + ux * 12 + uy * 5, 50 + uy * 12 - ux * 5], [108 + ux * 18 + uy * 3, 50 + uy * 18 - ux * 3]], 0xe88cb0);
    }
    FINE.oval(c, 108, 50, 11, 11, 0xf0a890);
    for (const [px, py] of [[64, 56], [150, 46]] as const) for (const [dx, r] of [[-9, 5], [0, 7.5], [9, 5]] as const) circle(c, px + dx, py - (r - 5), r, css(0xb8a4dc));
    // The cabin, with round windows and a propeller.
    for (const px of [78, 134]) FINE.box(c, px, 88, 3, 14, 0x6a4a78, 1);
    c.beginPath();
    c.moveTo(62, 97);
    c.lineTo(152, 97);
    c.quadraticCurveTo(152, 127, 140, 128);
    c.lineTo(74, 128);
    c.quadraticCurveTo(62, 127, 62, 97);
    c.closePath();
    P.fill(c, 0x8a5a58, 62, 90);
    for (const px of [86, 106, 126]) {
      FINE.oval(c, px, 104.5, 5, 5, 0x5a3f68);
      circle(c, px, 104.5, 3.6, css(0xffd0a4));
    }
    P.oval(c, 52, 108, 3.4, 13, SAILS[1]);
    FINE.box(c, 52, 105, 11, 6, 0x6a4a78, 2);
    c.strokeStyle = css(0x6a4a78);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(100, 178, 4.4, Math.PI, 0);
    c.stroke();
    foliage(c, [[88, 180, 5], [104, 181, 4], [114, 180, 5]], TURF, 6, 2.4);
  } },

  // ----- World 5, the Cube world -----
  cinnamonBlocks: { size: [184, 92], label: [92, 81, 0x3a2c58], paint: (c) => {
    blockShadow(c, 92, 88, 84);
    // A little gate somebody built, on one long block.
    toyBlock(c, 40, 68, 104, 20, TOY.cream, { back: 0.3 });
    toyBlock(c, 12, 62, 26, 26, TOY.blue, { mark: 'leaf' });
    toyBlock(c, 147, 62, 26, 26, 0x3f8c74, { mark: 'moon' });
    toyBlock(c, 48, 37, 26, 26, TOY.rose, { mark: 'star' });
    toyBlock(c, 110, 37, 26, 26, 0x7a68c0, { mark: 'heart' });
    toyBlock(c, 44, 20, 96, 15, TOY.blue, { back: 0.34 });
    toyBlock(c, 81, 5, 14, 11, TOY.rose, { back: 0.24 });
  } },
  cinnamonTrain: { size: [198, 104], label: [62, 73, 0xfffaf2], paint: (c) => {
    blockShadow(c, 98, 100, 92);
    // A wagon full of blocks and balls, and its engine.
    for (const x of [26, 80]) wheel(c, x, 90, 11.5, DIM, TOY.cream);
    toyBlock(c, 16, 36, 22, 24, TOY.lilac, { mark: 'star' });
    toyBlock(c, 72, 40, 20, 20, TOY.cream, { mark: 'dots' });
    P.oval(c, 55, 46, 12, 12, TOY.rose);
    paintMark(c, 55, 46, 7, 'ring', TOY.cream, 0.8);
    toyBlock(c, 10, 56, 92, 26, 0x3f6f9c, { back: 0.18 });
    P.box(c, 100, 72, 16, 6, 0x6a5a88, 2);
    toyBlock(c, 118, 60, 66, 22, 0x3f8c74, { back: 0.16 });
    toyBlock(c, 118, 22, 30, 40, TOY.rose, { back: 0.16 });
    roundRect(c, 125, 29, 16, 15, 4);
    c.fillStyle = gradient(c, 0, 29, 0, 44, [[0, 0xffe8cc], [1, 0xffb884]]);
    c.fill();
    c.strokeStyle = css(mix(TOY.rose, DIM, 0.6));
    c.lineWidth = 1.6;
    c.stroke();
    toyBlock(c, 114, 14, 38, 9, TOY.cream, { back: 0.3 });
    toyBlock(c, 148, 44, 36, 28, 0x3f8c74, { back: 0.12 });
    P.box(c, 164, 26, 12, 20, TOY.lilac, 3);
    P.box(c, 161, 20, 18, 8, TOY.cream, 3);
    // A smile on the front.
    for (const dx of [0, 9]) circle(c, 168 + dx, 54, 2.2, css(DIM));
    c.strokeStyle = css(DIM);
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(172.5, 57, 5, 0.4, Math.PI - 0.4);
    c.stroke();
    for (const x of [132, 168]) wheel(c, x, 90, 11.5, DIM, 0xf0b0b0);
    for (const [x, y, r] of [[172, 11, 5], [182, 6, 4]] as const) circle(c, x, y, r, css(0xfdf4ea, 0.85));
  } },

  // ----- World 6, the Ladder world -----
  cinnamonWateringCan: { size: [160, 112], label: [62, 101.5, 0xfdf4e0], paint: (c) => {
    shadow(c, 66, 108, 56);
    const tin = BREEZE[0];
    P.wire(c, [[40, 40], [66, -18], [98, 40]], mix(tin, DEEP, 0.18), 6, true);
    P.wire(c, [[18, 90], [-10, 70], [20, 48]], mix(tin, DEEP, 0.24), 6, true);
    P.poly(c, [[100, 92], [104, 72], [136, 32], [146, 38]], tin);
    P.poly(c, [[126, 32], [134, 22], [158, 40], [150, 48]], mix(tin, WHITE, 0.2));
    for (const [x, y] of [[152, 54], [146, 62], [156, 66]] as const) ellipse(c, x, y, 1.8, 3, css(0xdaf6fa));
    P.poly(c, [[18, 40], [106, 40], [112, 106], [12, 106]], tin);
    c.fillStyle = gradient(c, 12, 0, 112, 0, [[0, 0xd4b89c], [0.5, 0xfbecd2], [1, 0xfffaec]]);
    path(c, [[16.4, 56], [107.6, 56], [110.4, 90], [13.6, 90]]);
    c.fill();
    c.fillStyle = css(NAVY, 0.6);
    c.fillRect(16.4, 54.6, 91.4, 2);
    c.fillRect(13.6, 89, 97, 2);
    P.box(c, 14, 35, 96, 8, mix(tin, WHITE, 0.26), 4);
    for (const x of [30, 62, 94]) {
      P.wire(c, [[x, 86], [x, 74]], 0x4f9a6a, 2);
      flower(c, x, 70, 5, x === 62 ? 0x8a90e0 : 0xe88aa8);
    }
    foliage(c, [[126, 102, 8], [140, 104, 7], [152, 105, 6]], POT_LEAVES, 5, 2.6);
    for (const [x, y, t] of [[124, 92, 0xe88aa8], [138, 95, 0xfdf6ff], [150, 98, 0x8a90e0]] as const) flower(c, x, y, 3.4, t);
  } },
  cinnamonLunchBox: { size: [154, 104], label: [72, 91.5, 0x1b5674], paint: (c) => {
    shadow(c, 74, 100, 68);
    const tin = CLAY;
    // A flask, for the builders' tea.
    P.box(c, 122, 34, 26, 66, BREEZE[3], 5);
    FINE.bar(c, 123, 52, 24, 5, 0xf6ead4);
    FINE.bar(c, 123, 84, 24, 4, 0xf6ead4);
    P.box(c, 125, 20, 20, 16, 0xf6ead4, 4);
    P.wire(c, [[42, 26], [44, 4], [64, 4], [84, 4], [86, 26]], 0x6a4a50, 6, true);
    c.beginPath();
    c.moveTo(8, 52);
    c.lineTo(8, 44);
    c.quadraticCurveTo(10, 22, 34, 22);
    c.lineTo(94, 22);
    c.quadraticCurveTo(118, 22, 120, 44);
    c.lineTo(120, 52);
    c.closePath();
    fillDown(c, P, mix(tin, WHITE, 0.08), 22, 30);
    roundRect(c, 6, 46, 116, 54, 6);
    fillDown(c, P, tin, 46, 54);
    for (const x of [26, 92]) FINE.box(c, x, 41, 11, 12, 0xd8dce0, 2);
    // Two stickers, and a small label low down.
    paintMark(c, 40, 66, 9, 'star', 0xfbecd2, 0.95);
    paintMark(c, 88, 66, 8, 'heart', BREEZE[3], 0.95);
    FINE.box(c, 38, 81.5, 68, 14, 0xfbecd2, 4);
    P.oval(c, 13, 92, 9, 9, 0x5fa04a);
    circle(c, 16, 89, 2, css(WHITE, 0.7));
    FINE.bar(c, 12, 80, 2, 5, 0x6a4634);
  } },

  // ----- World 7, the Scary world -----
  cinnamonTreatBag: { size: [122, 128], label: [60, 111, 0xf6eeff], paint: (c) => {
    shadow(c, 60, 124, 46);
    // Lollipops, a wrapped sweet and a candy cane, peeping out of a treat bag.
    for (const [x, y, r, t] of [[34, 22, 14, 0xe08cc0], [94, 25, 12, 0x5fdcc8]] as const) {
      FINE.wire(c, [[x, y], [x + (60 - x) * 0.24, 62]], 0xfbf6ff, 3);
      P.oval(c, x, y, r, r, t);
      c.strokeStyle = css(0xfbf6ff, 0.9);
      c.lineWidth = 2.4;
      c.beginPath();
      for (let a = 0; a < 11; a += 0.4) c.lineTo(x + Math.cos(a) * a * r * 0.074, y + Math.sin(a) * a * r * 0.074);
      c.stroke();
    }
    P.wire(c, [[58, 60], [58, 30], [58, 12], [70, 14], [70, 22]], 0xfbf0f4, 6, true);
    for (const y of [24, 33, 42]) FINE.bar(c, 55, y, 6, 4, 0xc8508c);
    const bag = (): void => {
      c.beginPath();
      c.moveTo(13, 46);
      for (let k = 0; k < 8; k++) c.quadraticCurveTo(19 + k * 11.8, 36, 24.8 + k * 11.8, 46);
      c.lineTo(112, 124);
      c.quadraticCurveTo(60, 130, 8, 124);
      c.closePath();
    };
    bag();
    P.fill(c, 0x7a54b8, 8, 104);
    // A moon with a bat flying past.
    FINE.oval(c, 60, 76, 19, 19, 0xf2ecff);
    bat(c, 62, 78, 15, 0x6a48a8, 0.3, false);
    for (const [x, y, s] of [[30, 54, 2.6], [52, 56, 1.8], [92, 54, 2.6], [26, 82, 2.6], [96, 78, 2], [90, 94, 1.8]] as const) {
      path(c, [[x, y - s * 2], [x + s * 0.6, y - s * 0.6], [x + s * 2, y], [x + s * 0.6, y + s * 0.6], [x, y + s * 2], [x - s * 0.6, y + s * 0.6], [x - s * 2, y], [x - s * 0.6, y - s * 0.6]]);
      c.fillStyle = css(MOONLIT, 0.85);
      c.fill();
    }
    for (const [x, y, t] of [[17, 118, 0x5fdcc8], [108, 118, 0xe08cc0]] as const) {
      for (const d of [-1, 1]) FINE.poly(c, [[x, y], [x + d * 12, y - 5], [x + d * 12, y + 5]], mix(t, WHITE, 0.3));
      P.oval(c, x, y, 7, 6, t);
    }
  } },
  cinnamonBatHouse: { size: [132, 168], label: [66, 104.5, 0x4a2480], paint: (c) => {
    shadow(c, 66, 164, 26);
    // A house for bats, on a crooked post, with one at home.
    P.poly(c, [[60, 108], [73, 108], [77, 166], [58, 166]], 0x8a6c9c);
    P.poly(c, [[72, 122], [98, 108], [100, 114], [74, 134]], 0x7a5e90);
    P.poly(c, [[18, 50], [114, 50], [109, 113], [24, 113]], 0x8f78b0);
    c.strokeStyle = css(NIGHT, 0.32);
    c.lineWidth = 1.4;
    c.beginPath();
    for (const x of [36, 54, 72, 90]) {
      c.moveTo(x, 52);
      c.lineTo(x + 1, 112);
    }
    c.stroke();
    roundRect(c, 38, 56, 56, 30, 14);
    c.fillStyle = css(0x2a1c50);
    c.fill();
    c.strokeStyle = css(MOONLIT, 0.6);
    c.lineWidth = 1.5;
    c.stroke();
    glow(c, 66, 72, 28, 0xffa868, 0.4);
    bat(c, 66, 72, 22, 0xb08ce0, 0.2);
    // A small plate under the door.
    FINE.box(c, 32, 94, 68, 14, 0xe8dcec, 4);
    hatRoof(c, 66, 48, 62, 42, HATS[1], 0.5);
    foliage(c, [[52, 161, 7], [68, 162, 8], [84, 163, 6]], MOSS, 4, 2.6);
    foliage(c, [[26, 114, 5], [38, 116, 4]], DUSKLEAF, 6, 2.2);
  } },

  // ----- World 8, the Mansion: the ballroom and the kitchen -----
  cinnamonMusicBox: { size: [142, 146], label: [67, 128, 0xfff0ec], paint: (c) => {
    shadow(c, 68, 142, 60);
    // The lid stands open behind a little dancer.
    P.poly(c, [[14, 40], [22, 8], [112, 8], [120, 40], [120, 92], [14, 92]], 0x8a3c6c);
    path(c, [[21, 41], [28, 14], [106, 14], [113, 41], [113, 90], [21, 90]]);
    c.fillStyle = gradient(c, 20, 90, 110, 14, [[0, 0x54386c], [0.55, 0x9a78c0], [1, 0xe4cef0]]);
    c.fill();
    c.fillStyle = css(WHITE, 0.3);
    path(c, [[34, 90], [70, 14], [82, 14], [46, 90]]);
    c.fill();
    FINE.wire(c, [[67, 88], [67, 74]], BRASS, 3);
    for (const s of [-1, 1]) FINE.wire(c, [[67, 52], [67 + s * 15, 46], [67 + s * 9, 32]], 0xf0c0a4, 3.2, true);
    c.beginPath();
    c.moveTo(62, 50);
    c.lineTo(72, 50);
    c.quadraticCurveTo(78, 64, 90, 74);
    c.quadraticCurveTo(67, 82, 44, 74);
    c.quadraticCurveTo(56, 64, 62, 50);
    P.fill(c, 0xf4b8d0, 44, 46);
    P.oval(c, 67, 41, 8, 8, 0xf0c0a4);
    c.beginPath();
    c.arc(67, 40, 8.4, Math.PI * 0.98, Math.PI * 2.02);
    c.closePath();
    P.fill(c, 0x7a4a58, 58, 18);
    FINE.oval(c, 67, 29.5, 4, 3.6, 0x7a4a58);
    for (const s of [-1, 1]) circle(c, 68 + s * 3, 42, 1.1, css(0x2c1c3a));
    // The box itself, with a winding key.
    P.wire(c, [[122, 112], [132, 112], [132, 126]], BRASS, 4);
    P.oval(c, 132, 128, 6, 5, ROSE);
    P.box(c, 8, 86, 118, 50, 0xa03c74, 5);
    P.box(c, 3, 82, 128, 9, BRASS, 4);
    P.box(c, 3, 132, 128, 9, BRASS, 4);
    for (const x of [24, 45, 67, 89, 110]) flower(c, x, 103, 4.6, x % 2 ? 0xf4b8d0 : 0xe4cef0, BRASS);
    for (const [x, y] of [[8, 60], [128, 66], [130, 30]] as const) {
      c.strokeStyle = css(0xfbe4f4);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x + 3, y);
      c.lineTo(x + 3, y - 13);
      c.lineTo(x + 8, y - 10);
      c.stroke();
      ellipse(c, x, y, 3.6, 2.8, css(0xfbe4f4));
    }
  } },
  cinnamonMug: { size: [142, 124], label: [62, 92.5, PALE], paint: (c) => {
    shadow(c, 62, 120, 58);
    // Cocoa in the biggest mug in the kitchen, with a biscuit on the saucer.
    c.lineCap = 'round';
    for (const [x, s] of [[40, 1], [60, -1], [78, 1]] as const) {
      c.strokeStyle = css(0xfff6ee, 0.6);
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x, 26);
      c.bezierCurveTo(x + s * 8, 20, x - s * 8, 12, x + s * 2, 4);
      c.stroke();
    }
    P.oval(c, 64, 114, 60, 7.4, CREAM);
    FINE.dot(c, 64, 113, 46, 4, 0xd8a8a0, 0.7);
    P.wire(c, [[102, 50], [136, 46], [132, 72], [128, 94], [100, 92]], 0x24787c, 10, true);
    c.beginPath();
    c.moveTo(13, 36);
    c.lineTo(111, 36);
    c.bezierCurveTo(112, 74, 108, 98, 96, 113);
    c.quadraticCurveTo(62, 119, 28, 113);
    c.bezierCurveTo(16, 98, 12, 74, 13, 36);
    c.closePath();
    P.fill(c, 0x2a8488, 13, 98);
    c.fillStyle = css(CREAM, 0.9);
    c.fillRect(14.5, 49, 95, 3);
    c.fillRect(19, 96, 86, 3);
    P.oval(c, 62, 36, 49, 9, 0x8cd0c8);
    ellipse(c, 62, 37, 43, 6.4, css(0x6a3a38));
    for (const [x, y] of [[44, 34], [58, 38], [74, 33]] as const) FINE.box(c, x, y - 6, 13, 9, 0xfdf0ee, 4);
    for (const x of [30, 51, 73, 94]) paintMark(c, x, 67, 7, 'heart', x % 2 ? 0xe8a0a0 : CREAM, 0.95);
    P.oval(c, 112, 107, 14, 9, 0xc88a5c);
    for (const [x, y] of [[106, 105], [114, 103], [118, 109], [110, 111]] as const) circle(c, x, y, 1.8, css(0x6a3a38));
  } },
} satisfies Record<string, Thing>;

export type CinnamonKind = keyof typeof THINGS;
export const CINNAMON_KINDS = Object.keys(THINGS) as CinnamonKind[];

/** Every thing with its label on, and what the label reads. */
export const CINNAMON_DECOR = Object.fromEntries(
  Object.entries(THINGS as Record<string, Thing>).map(([kind, { size, label, paint }]) => [kind, {
    size,
    reads: WORD,
    paint: (c: C, theme: ThemeId, w: number, h: number): void => {
      paint(c, theme, w, h);
      paintLabel(c, label);
    },
  }]),
) as Record<CinnamonKind, { size: [number, number]; reads: string; paint: Paint }>;
