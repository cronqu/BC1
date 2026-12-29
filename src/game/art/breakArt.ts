/** The pictures of the get-ready break, drawn in code: the choices, the basin, the hands close up and the tennis ball. */
import type Phaser from 'phaser';
import type { BreakChoice } from '../../rules/breaks';
import { canvasTexture, circle, css, ellipse, gradient, random } from './canvas';
import { Brush, DEFAULT_THEME, inkOf, lightFor } from './characterPaint';
import { limbPath, tube } from './handArt';
import type { HandsPose } from './breakPoses';
import { STYLE, lighten, mix, shade } from './style';

type G = Phaser.GameObjects.Graphics;
const INK = STYLE.ink;
const WATER = 0x3aa5ec;
const CHINA = 0xf1f4ff;
const TURN = Math.PI * 2;

/** The tennis ball, `size` across: yellow-green felt with a fuzzy edge and one white seam curling round it. */
export function tennisBallTexture(scene: Phaser.Scene, size: number): string {
  return canvasTexture(scene, `tennis-ball-${size}`, size, size, (c) => {
    const felt = 0xcfe832;
    const small = size < 60;
    c.scale(size / 40, size / 40);
    c.translate(20, 20);
    c.lineCap = 'round';
    const rand = random(41);
    const r = small ? 17.8 : 17;
    // The fuzz stands out past the edge, in the outline and then in the felt. On the HUD it would only look like teeth.
    const fuzz = (reach: number, width: number, colour: number): void => {
      c.strokeStyle = css(colour);
      c.lineWidth = width;
      c.beginPath();
      const n = 130;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TURN + rand() * 0.05;
        const out = r + reach * (0.45 + rand() * 0.55);
        c.moveTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
        c.lineTo(Math.cos(a + 0.05) * out, Math.sin(a + 0.05) * out);
      }
      c.stroke();
    };
    if (!small) fuzz(1, 1.1, 0x55691a);
    circle(c, 0, 0, r + 1, css(0x55691a));
    if (!small) fuzz(-0.1, 0.8, shade(felt, 0.08));
    circle(c, 0, 0, r - 0.6, css(felt));
    c.save();
    c.beginPath();
    c.arc(0, 0, r - 0.6, 0, TURN);
    c.clip();
    const light = c.createRadialGradient(5.5, -7.5, 1, 1, -1, 21);
    light.addColorStop(0, css(0xfbff9e));
    light.addColorStop(0.4, css(felt));
    light.addColorStop(0.72, css(0xb4cf26));
    light.addColorStop(1, css(0x7d9a1c));
    circle(c, 0, 0, r, light);
    if (!small) {
      // Nap: short hairs all over.
      for (let i = 0; i < 420; i++) {
        const [a, d, turn] = [rand() * TURN, Math.sqrt(rand()) * r, rand() * TURN];
        const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
        c.strokeStyle = css(i % 2 ? 0xf6ff9a : 0x7f9a1e, i % 2 ? 0.5 : 0.32);
        c.lineWidth = 0.35;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(turn) * 1.1, y + Math.sin(turn) * 1.1);
        c.stroke();
      }
    }
    // The seam, seen as two curves bending away from each other, with a little shade beside it.
    c.rotate(-0.5);
    for (const [colour, width, alpha] of [[0x6f8a16, small ? 5 : 4, 0.55], [0xffffff, small ? 3.4 : 2.7, 1]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = width;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(side * 23.5, side * 1.5, 16.6, 0, TURN);
        c.stroke();
      }
    }
    c.restore();
  });
}

const line = (g: G, x1: number, y1: number, x2: number, y2: number, width: number, colour: number): void => {
  g.lineStyle(width, colour).lineBetween(x1, y1, x2, y2);
  g.fillStyle(colour).fillCircle(x1, y1, width / 2).fillCircle(x2, y2, width / 2);
};

function waterGlass(b: Brush): void {
  const { c } = b;
  const glass = 'M-30 -38 Q-9 -33 14 -38 L8 35 Q7 41 0 41.6 H-16 Q-23 41 -24 35Z';
  b.shape(glass, [-30, -38, 44, 80], 0xdff3ff, {
    line: 3.4,
    rim: 0,
    detail: () => {
      c.fillStyle = gradient(c, 0, -14, 0, 38, [[0, 0x86d2fb], [1, WATER]]);
      c.fill(new Path2D('M-34 -12 H18 L12 30 Q9 35 0 35.4 H-16 Q-22 35 -24 30Z'));
      ellipse(c, -8, -12, 21, 4.6, css(0xc3ebff));
      b.line('M-28 -12 Q-8 -5 12 -12', 0x5fbdf3, 1.4, 0.8);
      for (const [x, y, r] of [[-2, 16, 2.2], [-11, 4, 1.6], [3, 1, 1.4]] as const) circle(c, x, y, r, css(0xffffff, 0.65));
      b.line('M-23 -26 L-18.6 27', 0xffffff, 4, 0.75);
      b.line('M7.4 -26 L4.4 12', 0xffffff, 1.8, 0.5);
    },
  });
  ellipse(c, -8, -37.4, 21.4, 3.2, css(0xffffff, 0.75));
  b.line('M-29.4 -37.6 Q-8 -43 13.4 -37.6', inkOf(0xdff3ff), 2.6);
  // A drop beside it.
  b.shape('M31 -12 Q42 4 42 11 A11 11 0 0 1 20 11 Q20 4 31 -12Z', [20, -12, 22, 34], WATER, { line: 3, rim: 0.4, detail: () => b.gloss(35, 8, 2.6, 4, 0.9, 0.3) });
}

function toilet(b: Brush): void {
  const { c } = b;
  // The tank and its lid, the foot, the bowl, and the seat with water in it.
  b.box(-26, -37, 46, 34, 6, CHINA, { line: 3.2, rim: 0.4 });
  b.box(-29, -43, 52, 10, 4, CHINA, { line: 3, rim: 0.4 });
  b.box(-20, -27, 11, 5, 2.4, WATER, { line: 2, rim: 0 });
  b.shape('M-17 16 H11 L15 37 Q16 42 11 42 H-17 Q-22 42 -21 37Z', [-22, 16, 38, 26], CHINA, { line: 3.2, rim: 0.4, detail: () => b.cast(-3, 18, 22, 9, 0.35) });
  b.shape('M-34 2 H28 Q28 27 7 29 H-13 Q-34 27 -34 2Z', [-34, 2, 62, 27], CHINA, { line: 3.2, rim: 0.4 });
  b.oval(-3, 3, 66, 23, CHINA, { line: 3.2, rim: 0.3 });
  b.oval(-3, 4, 45, 13, 0xbfe6fb, { line: 2.4, rim: 0, detail: () => {
    ellipse(c, -3, 8, 18, 5, css(WATER, 0.85));
    ellipse(c, -9, 7, 5, 1.2, css(0xffffff, 0.8));
  } });
  // A roll of paper on the wall beside it.
  b.box(27, -30, 17, 17, 4, 0xffffff, { line: 2.6, rim: 0, detail: () => b.line('M30 -17 H41', 0xaab4d8, 1, 0.8) });
  b.oval(35.5, -29.5, 17, 7, 0xffffff, { line: 2.4, rim: 0 });
  b.oval(35.5, -29.5, 5.4, 2.4, 0x9a7350, { line: 0.8, rim: 0 });
}

function openWindow(b: Brush): void {
  const { c } = b;
  const wood = 0xc07a45;
  b.box(-41, -41, 82, 80, 6, wood, { line: 3.2, rim: 0.4 });
  c.save();
  c.beginPath();
  c.rect(-33, -33, 66, 65);
  c.clip();
  c.fillStyle = gradient(c, 0, -33, 0, 32, [[0, 0x4fb4ea], [0.7, 0xc4ecfb]]);
  c.fillRect(-33, -33, 66, 65);
  circle(c, 16, -17, 14, css(0xfff3b0, 0.5));
  circle(c, 16, -17, 9, css(0xffd23f));
  for (const [x, y, r] of [[-20, -18, 6], [-13, -21, 7], [-6, -17, 5]] as const) circle(c, x, y, r, css(0xffffff));
  ellipse(c, 18, 33, 34, 18, css(0x3f9e5c));
  ellipse(c, -16, 34, 34, 14, css(0x62be66));
  b.box(-17.4, 5, 6, 20, 2, 0x86532f, { line: 1.8, rim: 0 });
  b.puffs([[-21, 4, 8], [-8, 4, 8], [-14.5, -5, 9], [-14.5, 5, 8]], 0x2f9e55, { line: 2.2, rim: 0.3 });
  // The breeze coming in.
  b.line('M2 4 Q10 -1 17 3 Q24 7 29 2 M7 12 Q14 8 20 11 Q24 13 27 11', 0xffffff, 2.2, 0.85);
  c.restore();
  c.strokeStyle = css(inkOf(wood));
  c.lineWidth = 2.4;
  c.strokeRect(-33, -33, 66, 65);
  // Curtains drawn back, and the sill.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    b.shape('M46 -42 H18 Q20 -20 34 -4 Q38 12 36 30 H46Z', [18, -42, 28, 72], 0xe86a5a, {
      line: 2.8, rim: 0.3, detail: () => b.line('M38 -40 Q36 -18 41 -2 M30 -40 Q30 -22 38 -8 M41 4 V28', inkOf(0xe86a5a), 1.2, 0.5),
    });
    b.line('M32 -3 Q38 -1 46 -4', 0xffd98a, 3.4);
    c.restore();
  }
  b.box(-47, 33, 94, 10, 3, lighten(wood, 0.15), { line: 3, rim: 0.4 });
  b.box(-47, -47, 94, 7, 3, shade(wood, 0.1), { line: 2.8, rim: 0.4 });
}

const PICTURES = { water: waterGlass, bathroom: toilet, air: openWindow };

/** The picture of a choice, on its button and beside the hero while away. `size` pixels square. "Move" has the hero instead. */
export function choiceTexture(scene: Phaser.Scene, choice: Exclude<BreakChoice, 'move'>, size: number): string {
  return canvasTexture(scene, `break-choice-${choice}-${size}`, size, size, (c) => {
    c.scale(size / 100, size / 100);
    c.translate(50, 50);
    PICTURES[choice](new Brush(c, lightFor(DEFAULT_THEME)));
  });
}

export const BASIN = { w: 160, h: 130, x: 80, y: 34 } as const;

/** The wash basin with its tap, for standing in front of the hero. (x, y) of BASIN is the middle of the rim's top edge. */
export function basinTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'break-basin', BASIN.w, BASIN.h, (c) => {
    const b = new Brush(c, lightFor(DEFAULT_THEME));
    c.translate(BASIN.x, BASIN.y);
    // The tap stands at the side, so the hands stay in view.
    const metal = 0xb9c4da;
    b.box(49, -20, 9, 26, 3, metal, { line: 3, rim: 0.4 });
    b.shape('M56 -14 V-24 Q56 -29 50 -29 H33 Q27 -29 27 -23 V-18 H34 V-21 H48 V-14Z', [27, -29, 29, 15], metal, { line: 3, rim: 0.3 });
    b.box(44, -34, 18, 6, 3, 0xe25548, { line: 2.6, rim: 0.3 });
    b.box(-13, 24, 26, 56, 5, CHINA, { line: 4, rim: 0.4, detail: () => b.cast(0, 24, 20, 14, 0.45) });
    b.shape('M-60 6 H60 Q56 36 22 38 H-22 Q-56 36 -60 6Z', [-60, 6, 120, 32], CHINA, { line: 4, rim: 0.4 });
    b.box(-67, 0, 134, 14, 7, CHINA, { line: 4, rim: 0.4 });
  });
}

/** A soap bubble. */
export function bubble(g: G, x: number, y: number, r: number): void {
  g.fillStyle(0xe8f8ff, 0.72).fillCircle(x, y, r);
  g.lineStyle(1.8, mix(WATER, 0xffffff, 0.15), 0.95).strokeCircle(x, y, r);
  g.fillStyle(0xffffff).fillCircle(x + r * 0.32, y - r * 0.36, r * 0.26);
}

/** Two large hands side by side, for the wrist, finger and shaking moves. `r` is half the picture's width. */
export function drawHands(g: G, x: number, y: number, r: number, pose: HandsPose, skin: number, sleeve: number): void {
  g.fillStyle(INK, 0.18).fillEllipse(x, y + 5, r * 2.5, r * 1.75);
  g.fillStyle(0xffffff, 0.96).fillEllipse(x, y, r * 2.5, r * 1.75);
  g.fillStyle(0xdcebfb, 0.9).fillEllipse(x, y + r * 0.1, r * 2.3, r * 1.5);
  g.fillStyle(0xffffff).fillEllipse(x, y - r * 0.02, r * 2.24, r * 1.42);
  g.lineStyle(4, INK).strokeEllipse(x, y, r * 2.5, r * 1.75);
  const s = r / 90;
  for (const side of [-1, 1]) {
    g.save();
    g.translateCanvas(x + side * 52 * s + pose.shake * 9 * s, y + 18 * s);
    g.rotateCanvas(Math.sin(pose.spin) * 0.45 * side + pose.shake * 0.12 * side);
    oneHand(g, side, s, pose, skin, sleeve);
    g.restore();
  }
}

/** A hand seen from the palm, its wrist below the middle. `side` -1 is the left hand, its thumb inwards. */
function oneHand(g: G, side: number, s: number, pose: HandsPose, skin: number, sleeve: number): void {
  const ink = inkOf(skin);
  const inward = -side;
  const finger = (path: { x: number; y: number }[], width: number): void => tube(g, path, width, width * 0.92, 4 * s, skin);
  tube(g, [{ x: 0, y: 20 * s }, { x: 0, y: 36 * s }], 25 * s, 24 * s, 4.5 * s, skin);
  // The end of the sleeve.
  g.fillStyle(inkOf(sleeve)).fillRoundedRect(-18 * s, 37 * s, 36 * s, 18 * s, 6 * s);
  g.fillStyle(mix(sleeve, inkOf(sleeve), 0.25)).fillRoundedRect(-15.5 * s, 39.5 * s, 31 * s, 13 * s, 4 * s);
  g.fillStyle(sleeve).fillRoundedRect(-13 * s, 39.5 * s, 28.5 * s, 9.5 * s, 4 * s);
  // Four fingers, first finger beside the thumb.
  const tips = [0, 1, 2, 3].map((i) => {
    const across = inward * (18 - i * 12) * s;
    const fan = inward * (1.5 - i) * 0.24 * pose.spread;
    const long = (12 + pose.spread * (i === 3 ? 26 : 34)) * s;
    return { from: { x: across, y: -8 * s }, x: across + Math.sin(fan) * long, y: -8 * s - Math.cos(fan) * long };
  });
  // Spread wide the thumb sticks out; in a fist it lies across the outside of the fingers, never under them.
  const thumb = { x: inward * (1 + pose.spread * 41) * s, y: -6 * s };
  const touched = pose.tap >= 0 ? tips[pose.tap] : null;
  for (const tip of tips) {
    // The finger being tapped bends to meet the thumb.
    const to = tip === touched ? { x: tip.from.x + inward * 8 * s, y: -22 * s } : tip;
    finger([tip.from, to], 10.4 * s);
  }
  g.fillStyle(ink).fillRoundedRect(-27 * s, -18 * s, 54 * s, 48 * s, 16 * s);
  g.fillStyle(mix(skin, ink, 0.2)).fillRoundedRect(-25 * s, -16 * s, 50 * s, 44 * s, 14 * s);
  g.fillStyle(skin).fillRoundedRect(-22 * s, -16 * s, 47 * s, 39 * s, 13 * s);
  g.fillStyle(lighten(skin, 0.07)).fillEllipse(6 * s, -4 * s, 26 * s, 15 * s);
  if (pose.spread < 0.35) {
    // The folded fingers, side by side.
    for (const tip of tips.slice(0, 3)) line(g, tip.from.x - inward * 6 * s, -15 * s, tip.from.x - inward * 6 * s, 6 * s, 2 * s, ink);
  } else {
    // The creases of the palm.
    const crease = mix(skin, ink, 0.42);
    line(g, -inward * 18 * s, 1 * s, inward * 5 * s, -5 * s, 1.6 * s, crease);
    line(g, -inward * 12 * s, 10 * s, inward * 4 * s, 4 * s, 1.6 * s, crease);
  }
  const end = touched ? { x: touched.from.x + inward * 8 * s, y: -22 * s } : thumb;
  const root = { x: inward * 18 * s, y: 14 * s };
  finger(limbPath(root, { x: (root.x + end.x) / 2 + inward * 5 * s, y: (root.y + end.y) / 2 }, end), 12.4 * s);
  if (touched) {
    // Where they touch.
    g.fillStyle(ink).fillCircle(end.x, end.y, 7.4 * s);
    g.fillStyle(0xffd23f).fillCircle(end.x, end.y, 5.6 * s);
    g.fillStyle(0xfff3b0).fillCircle(end.x + 1.6 * s, end.y - 1.8 * s, 2 * s);
  }
}
