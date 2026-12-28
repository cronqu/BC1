/**
 * Maya the shiba inu: the dog the hero rides in Maya mode, with her red bandana, her countdown icon and the
 * star poof and coin burst for enemies she pops. Painted with the characters' brush, in the light of the level.
 *
 * How to use it
 *  - `new MayaView(scene, theme)` paints every frame once and holds the pictures. Each frame of the game call
 *    `view.show(deltaMs, { action, x, y, facing, ... })`, or `view.hide()`. `x` is Maya's middle, `y` the ground.
 *  - Riding: use `rideAction(hero)` for the action and pass `riderLeg`, the hero's own leg picture
 *    (`ensureHeroTextures(scene, look).leg`). Then `x` is the hero's middle: Maya moves forward so that the hero sits on her
 *    back. Draw the hero as usual, but `riderSeat(action)` pixels higher and at a smaller depth than Maya.
 *  - For anything else, `mayaTexture(scene, theme, frame, facing)` gives the key of a single picture.
 *    Set its origin with `MAYA.originX, MAYA.originY`: that point stands on the ground.
 *  - Never use flipX or a negative scale on her: "Maya" would read backwards. Ask for the other `facing` instead.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { friendRim, Brush, DEFAULT_THEME, inkOf, lightFor, paintCharacter } from './characterPaint';
import { canvasTexture, circle, css, gradient, path, type C } from './canvas';
import { paintName } from './lettering';
import { edge, lighten, mix, shade, STYLE, type ThemeId } from './style';

const W = 148;
const H = 132;
const GROUND = 126; // of the canvas
const MID = W / 2;

export const MAYA = {
  w: W,
  h: H,
  originX: 0.5,
  originY: GROUND / H,
  /** How much higher the hero is drawn while riding, and how far Maya's middle is in front of the hero. */
  seat: 35,
  ahead: 13,
  /** The same on a ladder or a rope, where she stands on her hind legs. */
  climbSeat: 36,
  climbAhead: 24,
  /** What she takes up, for keeping her on a ledge: half her length, and her height standing and sitting. */
  half: 50,
  tall: 88,
  tallSitting: 98,
} as const;

const COAT = 0xde7434;
const CREAM = 0xfff0d8;
const RED = 0xc9203a;
const DARK = 0x2a1626;

type Paw = [dx: number, dy: number];

/** One drawing of Maya from the side. Everything left out is at rest. */
interface Side {
  /** Paws moved from where they rest: far hind, far fore, near hind, near fore. */
  paws?: [Paw, Paw, Paw, Paw];
  pitch?: number; // the body's tilt in degrees, nose up is negative
  rise?: number; // the body lifted off its legs
  head?: [dx: number, dy: number, degrees: number];
  tail?: number; // degrees
  mouth?: Mouth;
  shut?: boolean; // happy closed eyes
}

/** One drawing of Maya sitting, facing us and a little to the right. */
interface Sit {
  tail?: number;
  mouth?: Mouth;
  shut?: boolean;
  tilt?: number;
  lift?: number;
}

type Mouth = 'smile' | 'pant' | 'bark';

const TURN = Math.PI * 2;

/** A stride: each paw goes round, back along the ground and forward through the air. `offsets` are parts of a stride. */
function stride(t: number, offsets: [number, number, number, number], reach: number, lift: number): [Paw, Paw, Paw, Paw] {
  return offsets.map((o): Paw => {
    const a = (t + o) * TURN;
    return [Math.cos(a) * reach, -Math.max(0, -Math.sin(a)) * lift];
  }) as [Paw, Paw, Paw, Paw];
}

const RUN_FRAMES = 8;
const TROT_FRAMES = 8;
const CLIMB_FRAMES = 4;
const WAG_FRAMES = 4;

const each = <T>(n: number, name: string, make: (t: number, i: number) => T): Record<string, T> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i}`, make(i / n, i)]));

const SIDE: Record<string, Side> = {
  ...each(WAG_FRAMES, 'stand', (t, i) => ({ tail: Math.sin(t * TURN) * 14, mouth: 'smile', rise: i % 2 ? 0.6 : 0 })),
  standBlink: { shut: true },
  standBark: { mouth: 'bark', head: [2, -3, -12], shut: true, tail: 12 },
  // A happy gallop: hind legs together, then the front ones.
  ...each(RUN_FRAMES, 'run', (t) => ({
    paws: stride(t, [0.08, 0.6, 0, 0.5], 17, 15),
    pitch: Math.sin(t * TURN) * 5,
    rise: 2.5 + Math.sin(t * TURN * 2) * 2.5,
    head: [1 + Math.sin(t * TURN) * 1.5, Math.cos(t * TURN) * 1.4, Math.sin(t * TURN + 1) * 3],
    tail: Math.sin(t * TURN * 2) * 9,
    mouth: 'pant',
  })),
  // A bouncy trot, legs in crossed pairs.
  ...each(TROT_FRAMES, 'trot', (t) => ({
    paws: stride(t, [0.5, 0, 0, 0.5], 10, 10),
    rise: 1.5 + Math.abs(Math.sin(t * TURN)) * 3,
    head: [0, Math.abs(Math.sin(t * TURN)) * -1.5, -3],
    tail: Math.sin(t * TURN) * 14,
    mouth: 'smile',
  })),
  jump: { paws: [[-13, -9], [15, -15], [-19, -5], [20, -20]], pitch: -13, rise: 5, head: [1, -2, 3], tail: -16, mouth: 'pant' },
  fall: { paws: [[-5, -15], [13, -5], [-1, -17], [18, -3]], pitch: 9, rise: 5, head: [0, -2, -9], tail: -8, mouth: 'pant' },
  // Up a ladder or a rope: standing on her hind legs, paw over paw.
  ...each(CLIMB_FRAMES, 'climb', (t) => {
    const a = Math.sin(t * TURN);
    return {
      paws: [[4 - a * 2, -8 - a * 7], [15, -33 + a * 11], [3 + a * 2, -8 + a * 7], [20, -34 - a * 11]],
      pitch: -26, rise: 2, head: [1, 1, 14], tail: a * 8 - 6, mouth: 'smile',
    } satisfies Side;
  }),
};

const SITTING: Record<string, Sit> = {
  ...each(WAG_FRAMES, 'sit', (t) => ({ tail: Math.sin(t * TURN) * 16, mouth: 'smile' })),
  ...each(WAG_FRAMES, 'happy', (t, i) => ({ tail: Math.sin(t * TURN) * 24, mouth: 'pant', tilt: Math.sin(t * TURN) * 4, lift: i % 2 ? 1.5 : 0 })),
  sitBlink: { shut: true },
  bark0: { mouth: 'bark', shut: true, tilt: -7, lift: 2.5, tail: 20 },
  bark1: { mouth: 'smile', shut: true, tail: -14 },
};

export type MayaFrame = string;
/** Every frame's name: stand0-3, standBlink, standBark, run0-7, trot0-7, jump, fall, climb0-3, sit0-3, happy0-3, sitBlink, bark0, bark1. */
export const MAYA_FRAMES: readonly MayaFrame[] = [...Object.keys(SIDE), ...Object.keys(SITTING)];

// ----- Drawing -----

/** A leg: thick at the hip, slim at the ankle, with a pale sock. */
function leg(b: Brush, [x0, y0]: [number, number], [x1, y1]: [number, number], bend: number, colour: number, w0 = 15, w1 = 8.5): void {
  const left: string[] = [];
  const right: string[] = [];
  const ankle = y1 - 4;
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = [x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend, y0 + (ankle - y0) * t];
    const long = Math.hypot(x1 - x0, ankle - y0) || 1;
    const [nx, ny] = [-(ankle - y0) / long, (x1 - x0) / long];
    const half = (w0 + (w1 - w0) * t ** 0.7) / 2;
    left.push(`${x + nx * half} ${y + ny * half}`);
    right.unshift(`${x - nx * half} ${y - ny * half}`);
  }
  const [bx, by] = [Math.min(x0, x1) - 8, Math.min(y0, ankle)];
  b.shape(`M${left.join(' L')} L${right.join(' L')} Q${x0} ${y0 - w0 * 0.62} ${left[0]}Z`, [bx, by, Math.abs(x1 - x0) + 16, Math.abs(ankle - y0) + 4], colour, { line: 2.4, rim: 0.4 });
  b.oval(x1 + 2.2, y1 - 3.8, 13.5, 8, colour === COAT ? CREAM : shade(CREAM, 0.2), {
    line: 2.2, rim: 0.5, detail: () => b.line(`M${x1 + 4} ${y1 - 3} V${y1 - 0.8} M${x1 + 6.8} ${y1 - 3.4} V${y1 - 1.2}`, inkOf(COAT), 0.8, 0.6),
  });
}

/** The tail curls up over the back and down again, pale on the inside, with a fluffy edge. */
function tail(b: Brush, x: number, y: number, degrees: number, size = 1): void {
  const { c } = b;
  c.save();
  c.translate(x, y);
  c.rotate((degrees * Math.PI) / 180);
  c.scale(size, size);
  b.shape('M4 4 C-10 4 -20 -6 -18 -19 C-16 -31 -2 -35 7 -28 C15 -22 14 -10 5 -8 C-1 -7 -5 -11 -3 -16 C-8 -13 -7 -5 0 -2 C6 0 9 -1 11 -4 L12 3Z', [-19, -34, 33, 40], COAT, {
    line: 2.8,
    detail: () => {
      c.fillStyle = css(CREAM);
      c.fill(new Path2D('M8 -26 C15 -20 13 -10 5 -9 C0 -8 -4 -11 -2 -16 C1 -13 6 -13 7 -18 C8 -22 7 -24 4 -26Z'));
      b.line('M-13 -16 Q-13 -26 -4 -29 M-9 -10 Q-13 -14 -11 -20', inkOf(COAT), 0.9, 0.3);
    },
  });
  c.restore();
}

/** Her head, facing a little to the right. (0, 0) is its middle. */
function head(b: Brush, mouth: Mouth, shut: boolean): void {
  const { c } = b;
  const inner = 0xf0b09c;
  for (const [d, pale, bounds] of [
    ['M10 -14 Q14 -30 22 -36 Q27 -28 25 -10Z', 'M14 -15 Q17 -26 21.4 -30 Q24 -24 22.6 -12Z', [10, -36, 16, 26]],
    ['M-22 -8 Q-24 -28 -18 -37 Q-8 -31 -3 -16Z', 'M-18.4 -12 Q-20 -25 -16.6 -30.4 Q-10.4 -26 -7.4 -16Z', [-23, -37, 20, 29]],
  ] as [string, string, [number, number, number, number]][]) {
    b.shape(d, bounds, COAT, {
      line: 2.6,
      detail: () => {
        c.fillStyle = css(inner);
        c.fill(new Path2D(pale));
      },
    });
  }
  // Wide fluffy cheeks: that is what makes a shiba.
  const skull = 'M-20 -9 C-15 -21 -6 -23 3 -23 C13 -23 21 -20 25 -9 L30 1 L27 4 L29 9 C24 18 14 21 3 21 C-9 21 -19 18 -24 9 L-22 4 L-26 1Z';
  b.shape(skull, [-26, -23, 56, 44], COAT, {
    line: 3,
    detail: () => {
      c.fillStyle = css(CREAM);
      // The pale mask: both cheeks, and the muzzle between them.
      c.fill(new Path2D('M-28 -1 C-18 -3 -13 1 -9 5 C-7 0 -1 -3 4 -3 C5 -10 7 -10 8 -3 C13 -3 17 0 19 4 C22 0 26 -2 32 -2 L32 24 L-28 24Z'));
      for (const [x, y] of [[-5.5, -12.6], [16, -12.6]]) {
        c.beginPath();
        c.ellipse(x, y, 3.8, 2.5, x < 0 ? -0.3 : 0.3, 0, TURN);
        c.fill();
      }
      b.cast(3, 26, 22, 8, 0.35);
      b.blush(-13, 7.4, 4, CREAM);
      b.blush(23.4, 7, 3, CREAM);
    },
  });
  const ink = DARK;
  for (const [x, r] of [[-6, 4.1], [16.4, 3.8]]) {
    if (shut) {
      b.line(`M${x - r} ${-1.4} Q${x} ${-7.4} ${x + r} ${-1.4}`, ink, 2.2);
      continue;
    }
    c.fillStyle = css(ink);
    c.beginPath();
    c.ellipse(x, -3.6, r, r * 1.14, 0, 0, TURN);
    c.fill();
    circle(c, x + 1.3, -5.3, 1.45, css(0xffffff));
    circle(c, x - 1.2, -1.9, 0.75, css(0xffffff, 0.75));
  }
  // Muzzle.
  const grin = (y: number, wide: number, drop: number): void => {
    const d = `M${6 - wide} ${y} Q6 ${y + 2.4} ${6 + wide} ${y} Q${6 + wide * 0.8} ${y + drop} 6 ${y + drop} Q${6 - wide * 0.8} ${y + drop} ${6 - wide} ${y}Z`;
    const p = new Path2D(d);
    c.save();
    c.fillStyle = css(0x6a1a34);
    c.fill(p);
    c.clip(p);
    c.fillStyle = css(0xff8a9c);
    c.beginPath();
    c.ellipse(6, y + drop * 0.86, wide * 0.62, drop * 0.5, 0, 0, TURN);
    c.fill();
    c.restore();
    c.strokeStyle = css(ink);
    c.lineWidth = 1.5;
    c.stroke(p);
  };
  if (mouth === 'bark') grin(7.4, 7, 11);
  if (mouth === 'pant') grin(8, 6, 8);
  b.line('M6 4 V7.4 M-3 6.6 Q0 11 6 7.6 Q12 11 15 6.6', ink, 1.7);
  if (mouth === 'smile') {
    c.fillStyle = css(0xff8a9c);
    c.fill(new Path2D('M3.6 9.4 Q6 7.6 8.6 9.4 Q9 14 6 14 Q3 14 3.6 9.4Z'));
    b.line('M3.6 9.4 Q3 14 6 14 Q9 14 8.6 9.4', 0x9a2c4c, 1);
  }
  b.oval(6, 2.2, 8, 5.6, 0x33202e, { line: 1, rim: 0, shine: 0.7 });
}

/** Writes her name the right way round, whichever way she faces. */
function name(b: Brush, x: number, base: number, cap: number, mirrored: boolean, bow = 0): void {
  const { c } = b;
  c.save();
  if (mirrored) {
    c.translate(x * 2, 0);
    c.scale(-1, 1);
  }
  paintName(c, 'Maya', x, base, cap, { colour: 0xfffaf0, weight: 0.21, bow });
  c.restore();
}

/** The hanging point of her neckerchief, on her shoulder and on her chest: rounded, so that her name fits. */
const SIDE_POINT = 'M7 -40 Q24 -34 41 -41 Q43 -34 38 -28 Q32 -20 24 -16.4 Q14 -20 9.6 -28 Q6 -34 7 -40Z';
const FRONT_POINT = 'M-18.6 -42 Q0 -34 18.6 -42 Q21 -35 16.6 -28.6 Q10 -21 0 -17.6 Q-10 -21 -16.6 -28.6 Q-21 -35 -18.6 -42Z';

function paintSide(b: Brush, pose: Side, mirrored: boolean): void {
  const { c } = b;
  const { paws = [[0, 0], [0, 0], [0, 0], [0, 0]], pitch = 0, rise = 0, tail: wag = 0, mouth = 'smile', shut = false } = pose;
  const [hx, hy, turn] = pose.head ?? [0, 0, 0];
  const angle = (pitch * Math.PI) / 180;
  // The body turns about its hips when it climbs, and about its middle otherwise.
  const [px, py] = pitch < -20 ? [-20, -26] : [0, -30];
  const spin = (x: number, y: number): [number, number] => [
    px + (x - px) * Math.cos(angle) - (y - py) * Math.sin(angle), py + (x - px) * Math.sin(angle) + (y - py) * Math.cos(angle) - rise,
  ];
  const far = shade(COAT, 0.26);
  const hip = spin(-23, -25);
  const shoulder = spin(19, -25);
  leg(b, [hip[0] + 5, hip[1]], [-17 + paws[0][0], paws[0][1] - 1.5], -3, far, 14);
  leg(b, [shoulder[0] + 4, shoulder[1]], [25 + paws[1][0], paws[1][1] - 1.5], 1.5, far, 12);
  c.save();
  c.translate(px, py - rise);
  c.rotate(angle);
  c.translate(-px, -py);
  tail(b, -31, -39, wag);
  b.shape('M-37 -28 C-39 -42 -28 -48 -14 -46 C-4 -45 6 -46 14 -53 L36 -50 C40 -38 36 -22 24 -17 C10 -12 -14 -13 -26 -14 C-34 -15 -36 -20 -37 -28Z', [-39, -53, 78, 41], COAT, {
    detail: () => {
      c.fillStyle = css(CREAM);
      c.fill(new Path2D('M42 -46 C34 -40 30 -30 14 -25 C-2 -20 -14 -20 -30 -17 L-26 -8 L30 -8Z'));
      b.line('M-30 -36 Q-26 -40 -20 -40 M-12 -38 Q-7 -40 -2 -39 M-22 -31 Q-17 -33 -12 -32', inkOf(COAT), 1, 0.28);
    },
  });
  c.restore();
  leg(b, hip, [-24 + paws[2][0], paws[2][1]], -4, COAT, 19);
  leg(b, shoulder, [18 + paws[3][0], paws[3][1]], 1.5, COAT, 14);
  c.save();
  c.translate(px, py - rise);
  c.rotate(angle);
  c.translate(-px, -py);
  // The neckerchief: a band round her neck with a small knot behind it, and a small point on her shoulder.
  b.poly([[9, -50], [0, -56], [-2, -49]], RED, { line: 1.8, rim: 0.4 });
  b.poly([[9, -48], [-1, -46], [3, -40]], shade(RED, 0.16), { line: 1.8, rim: 0.3 });
  b.shape(SIDE_POINT, [6, -42, 36, 26], RED, { line: 2.2, detail: () => b.cast(24, -42, 36, 5, 0.32) });
  name(b, 23.4, -28.6, 8.6, mirrored);
  b.shape('M8 -54 Q14 -42 40 -43 L40.5 -37 Q12 -34 4.6 -49 Q4 -53 8 -54Z', [4, -54, 37, 20], RED, { line: 2.2, rim: 0.6 });
  b.oval(8, -49.6, 7, 7.6, shade(RED, 0.08), { line: 1.8, rim: 0.6 });
  c.translate(36 + hx, -62 + hy);
  c.rotate(((turn - pitch * 0.65) * Math.PI) / 180);
  c.scale(0.88, 0.88);
  head(b, mouth, shut);
  c.restore();
}

function paintSit(b: Brush, pose: Sit, mirrored: boolean): void {
  const { c } = b;
  const { tail: wag = 0, mouth = 'smile', shut = false, tilt = 0, lift = 0 } = pose;
  tail(b, -19, -14, wag - 14, 1.02);
  // Haunches, then a round body with a pale chest.
  for (const s of [-1, 1]) {
    b.oval(s * 19, -13, 26, 27, COAT, { line: 2.8, rim: s < 0 ? 1 : 0.3 });
    b.oval(s * 22 + 1, -4.4, 18, 9, CREAM, { line: 2.2, rim: 0.4 });
  }
  b.shape('M-20 -8 C-27 -26 -22 -52 0 -54 C22 -52 27 -26 20 -8 C14 -1 -14 -1 -20 -8Z', [-24, -54, 48, 53], COAT, {
    detail: () => {
      c.fillStyle = css(CREAM);
      c.fill(new Path2D('M-13 -44 Q0 -50 13 -44 Q18 -20 11 0 L-11 0 Q-18 -20 -13 -44Z'));
    },
  });
  for (const x of [-7.4, 7.8]) {
    b.box(x - 5.6, -25, 11.2, 23, 5, CREAM, { line: 2.2, rim: 0.4 });
    b.oval(x + 0.6, -4.2, 15, 8.8, CREAM, { line: 2.2, rim: 0.5, detail: () => b.line(`M${x - 1.6} -4 V-1 M${x + 2.6} -4 V-1`, inkOf(COAT), 0.9, 0.6) });
  }
  // The neckerchief: a band round her neck, knotted at one side, and a small point on her chest.
  b.poly([[-20, -46], [-29, -45], [-26, -38]], RED, { line: 1.8, rim: 0.4 });
  b.poly([[-20, -45], [-24, -36], [-17, -36]], shade(RED, 0.16), { line: 1.8, rim: 0.3 });
  b.shape(FRONT_POINT, [-19, -43, 38, 25], RED, { line: 2.2, detail: () => b.cast(1, -42, 38, 5, 0.32) });
  name(b, 0.4, -28.8, 9.4, mirrored);
  b.shape('M-21.5 -52 Q0 -42 21.5 -52 Q23.6 -49 22 -45 Q0 -34.6 -22 -45 Q-23.6 -49 -21.5 -52Z', [-23, -52, 46, 14], RED, { line: 2.2, rim: 0.6, detail: () => b.cast(1, -51, 34, 7, 0.4) });
  b.oval(-19.4, -45.4, 7.4, 7.6, shade(RED, 0.08), { line: 1.8, rim: 0.6 });
  c.save();
  c.translate(-2, -67 - lift);
  c.rotate((tilt * Math.PI) / 180);
  c.scale(1.06, 1.06);
  head(b, mouth, shut);
  c.restore();
}

// ----- Pictures -----

const mayaKey = (theme: ThemeId, frame: MayaFrame, facing: 1 | -1): string => `maya-${theme}-${frame}-${facing < 0 ? 'left' : 'right'}`;

/** The picture of one frame, painted the first time it is asked for. Set its origin with MAYA.originX and originY. */
export function mayaTexture(scene: Phaser.Scene, theme: ThemeId, frame: MayaFrame, facing: 1 | -1 = 1): string {
  const mirrored = facing < 0;
  return paintCharacter(scene, mayaKey(theme, frame, facing), W, H, 1, lightFor(theme), (b) => {
    b.c.translate(MID, GROUND);
    if (mirrored) b.c.scale(-1, 1);
    if (SITTING[frame]) paintSit(b, SITTING[frame], mirrored);
    else paintSide(b, SIDE[frame], mirrored);
  }, false, SITTING[frame] ? undefined : friendRim(lightFor(theme))); // none while she sits: that is how she hides
}

/** Every picture there is: each frame, both ways round. */
const PICTURES = MAYA_FRAMES.flatMap((frame) => ([1, -1] as const).map((facing) => ({ frame, facing })));

/** A round badge with her face and her bandana, `size` pixels across: for Maya mode's countdown. */
export function mayaIconTexture(scene: Phaser.Scene, size = 60): string {
  return canvasTexture(scene, `maya-icon-${size}`, size, size, (c) => {
    c.scale(size / 60, size / 60);
    const b = new Brush(c, lightFor(DEFAULT_THEME), true);
    const disc = 0x2f8f9c;
    circle(c, 30, 30, 28.6, gradient(c, 0, 2, 0, 58, [[0, lighten(disc, 0.4)], [1, edge(disc, 0.2)]]));
    c.save();
    c.beginPath();
    c.arc(30, 30, 28.6, 0, TURN);
    c.clip();
    // Shoulders, then the point of the neckerchief with her name, its band, and her head over both.
    b.shape('M6 64 Q6 45 20 41 L40 41 Q54 45 54 64Z', [6, 41, 48, 23], COAT, { line: 2, rim: 0.6 });
    b.shape('M11.4 40 Q30 45 48.6 40 Q51.6 46 48 51 Q41 57 30 59.4 Q19 57 12 51 Q8.4 46 11.4 40Z', [10, 40, 40, 20], RED, { line: 1.8, rim: 0.4 });
    b.shape('M11 35 Q30 44 49 35 Q51.6 38.6 49.6 41.6 Q30 48 10.4 41.6 Q8.4 38.6 11 35Z', [9, 35, 42, 11], RED, { line: 1.8, rim: 0.6 });
    // A small badge, as on the HUD, gets larger letters, set a little higher where the circle is wider.
    const small = size < 45;
    paintName(c, 'Maya', small ? 30 : 30.2, small ? 52 : 53.4, small ? 11.6 : 10.6, { colour: 0xfffaf0, weight: small ? 0.19 : 0.21 });
    c.save();
    c.translate(28.4, 23.4);
    c.scale(0.68, 0.68);
    head(b, 'smile', false);
    c.restore();
    c.restore();
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(30, 30, 28.6, 0, TURN);
    c.stroke();
  });
}

/** A paw print in one colour, for a bar, a sign or a trail. */
export function mayaPawTexture(scene: Phaser.Scene, size = 24, colour: number = RED): string {
  return canvasTexture(scene, `maya-paw-${size}-${colour.toString(16)}`, size, size, (c) => {
    c.scale(size / 24, size / 24);
    const pads = (grow: number): void => {
      c.beginPath();
      for (const [x, y, rx, ry, turn] of [[12, 16.6, 5.6, 4.6, 0], [4.8, 10.6, 2.3, 3, -0.4], [9.3, 6.2, 2.3, 3.2, -0.1], [14.7, 6.2, 2.3, 3.2, 0.1], [19.2, 10.6, 2.3, 3, 0.4]] as const) {
        c.moveTo(x + Math.cos(turn) * (rx + grow), y + Math.sin(turn) * (rx + grow));
        c.ellipse(x, y, rx + grow, ry + grow, turn, 0, TURN);
      }
      c.fill();
    };
    c.fillStyle = css(edge(colour, 0.5));
    pads(1.1);
    c.fillStyle = css(colour);
    pads(0);
  });
}

// ----- Motion -----

/** TODO phase 7: every wag, bob and flourish goes through here, so reduced motion can make it 0. */
const lively = (amount: number): number => amount;

export type MayaAction = 'wait' | 'greet' | 'stand' | 'run' | 'jump' | 'fall' | 'climb' | 'bark' | 'trot';

export interface MayaState {
  action: MayaAction;
  x: number;
  y: number; // the ground under her paws
  facing: 1 | -1;
  /** Speed in pixels per second, so her legs keep time with the ground (up or down for a climb). */
  speed?: number;
  depth?: number;
  alpha?: number;
  /** The hero's leg picture (ensureHeroTextures(...).leg), only while the hero rides: `x` is then the hero's middle. */
  riderLeg?: string;
}

/** What Maya does while she carries this hero. */
export function rideAction(hero: { vx: number; vy: number; onGround: boolean; onLadder: boolean }): MayaAction {
  if (hero.onLadder) return 'climb';
  if (!hero.onGround) return hero.vy < 60 ? 'jump' : 'fall';
  return Math.abs(hero.vx) > 20 ? 'run' : 'stand';
}

/** How much higher the hero is drawn while riding. */
export const riderSeat = (action: MayaAction): number => (action === 'climb' ? MAYA.climbSeat : MAYA.seat);

const STRIDE = { run: 118, trot: 70, climb: 52 } as const; // pixels for one full round of the legs
const IDLE_MS = { wait: 190, greet: 85, stand: 150 } as const; // each picture of a wag
const BLINK = { everyMs: 3100, forMs: 140 };

/** Maya in a level: one picture, changed as she moves, and the rider's leg over her side. */
export class MayaView {
  private dog: Phaser.GameObjects.Image;
  private leg: Phaser.GameObjects.Image | null = null;
  private clock = 0;
  private legs = 0;
  /** The name of the picture showing now. */
  frame: MayaFrame = 'sit0';
  /** How far down PICTURES warm() has got, and the calls made to it. */
  private warmed = 0;
  private calls = 0;

  constructor(private scene: Phaser.Scene, private theme: ThemeId = DEFAULT_THEME) {
    this.dog = scene.add.image(0, 0, mayaTexture(scene, theme, 'sit0')).setOrigin(MAYA.originX, MAYA.originY).setVisible(false);
  }

  get visible(): boolean {
    return this.dog.visible;
  }

  /**
   * Paints one more picture ahead of need, now and then. Call it once a frame: painting them all at once held
   * a level start for about half a second (two on a slow device). A picture wanted before its turn is
   * painted on the spot.
   */
  warm(): void {
    if (this.calls++ % CONFIG.companion.paintEveryFrames !== 0) return;
    while (this.warmed < PICTURES.length) {
      const { frame, facing } = PICTURES[this.warmed++];
      if (this.scene.textures.exists(mayaKey(this.theme, frame, facing))) continue;
      mayaTexture(this.scene, this.theme, frame, facing);
      return;
    }
  }

  /** True once warm() has been through every picture. */
  get ready(): boolean {
    return this.warmed >= PICTURES.length;
  }

  show(deltaMs: number, s: MayaState): void {
    this.clock += deltaMs;
    this.frame = this.pick(deltaMs, s);
    const { y, facing, depth = 20.2, alpha = 1 } = s;
    const ahead = s.action === 'climb' ? MAYA.climbAhead : MAYA.ahead;
    const x = s.riderLeg ? s.x + ahead * facing : s.x;
    this.dog.setTexture(mayaTexture(this.scene, this.theme, this.frame, facing)).setPosition(x, y).setDepth(depth).setAlpha(alpha).setVisible(true);
    if (!s.riderLeg) {
      this.leg?.setVisible(false);
      return;
    }
    // The leg swings a little with her stride, and leans back when she climbs.
    const rest = s.action === 'climb' ? -26 : -16;
    const swing = s.action === 'run' ? lively(Math.sin(this.legs * TURN) * 7) : 0;
    this.leg ??= this.scene.add.image(0, 0, s.riderLeg).setOrigin(0.5, 0.06);
    this.leg.setTexture(s.riderLeg).setScale(facing, 1).setAngle((rest + swing) * facing).setDepth(depth + 0.05).setAlpha(alpha).setVisible(true)
      .setPosition(s.x + 5 * facing, y - riderSeat(s.action) - 13);
  }

  hide(): void {
    this.dog.setVisible(false);
    this.leg?.setVisible(false);
  }

  setTint(colour: number | null): void {
    for (const image of [this.dog, this.leg]) if (colour === null) image?.clearTint();
      else image?.setTint(colour);
  }

  destroy(): void {
    this.dog.destroy();
    this.leg?.destroy();
  }

  private pick(deltaMs: number, { action, speed = 0 }: MayaState): MayaFrame {
    const round = (n: number): number => Math.floor((((this.legs % 1) + 1) % 1) * n);
    if (action === 'run' || action === 'trot' || action === 'climb') {
      this.legs += (Math.abs(speed) * deltaMs) / 1000 / STRIDE[action];
      return `${action}${round(action === 'run' ? RUN_FRAMES : action === 'trot' ? TROT_FRAMES : CLIMB_FRAMES)}`;
    }
    this.legs = 0;
    if (action === 'jump' || action === 'fall') return action;
    if (action === 'bark') return this.clock % 420 < 230 ? 'bark0' : 'bark1';
    const shut = this.clock % BLINK.everyMs < BLINK.forMs;
    if (shut && action !== 'greet') return action === 'stand' ? 'standBlink' : 'sitBlink';
    const wag = lively(1) ? Math.floor(this.clock / IDLE_MS[action]) % WAG_FRAMES : 0;
    return `${action === 'wait' ? 'sit' : action === 'greet' ? 'happy' : 'stand'}${wag}`;
  }
}

// ----- Popping an enemy -----

/** A round-cornered star, in lilac, mint, pink or white: never the gold of coins. */
export function popStarTexture(scene: Phaser.Scene, variant = 0): string {
  const colour = [0xb89cf4, 0x8fe8d4, 0xffa8c8, 0xfff8f0][variant % 4];
  return canvasTexture(scene, `maya-pop-star-${variant % 4}`, 26, 26, (c) => {
    path(c, Array.from({ length: 10 }, (_, i): [number, number] => {
      const [r, a] = [i % 2 ? 5.2 : 10.6, (i / 10) * TURN - Math.PI / 2];
      return [13 + Math.cos(a) * r, 13.6 + Math.sin(a) * r];
    }));
    c.lineJoin = 'round';
    c.strokeStyle = css(edge(colour, 0.55));
    c.lineWidth = 3.6;
    c.stroke();
    c.strokeStyle = css(colour);
    c.lineWidth = 1.6;
    c.fillStyle = gradient(c, 4, 22, 20, 4, [[0, colour], [1, mix(colour, 0xffffff, 0.6)]]);
    c.fill();
    c.stroke();
  });
}

/** A soft round puff of cloud. */
export function popPuffTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'maya-pop-puff', 56, 48, (c: C) => {
    const lumps = [[16, 28, 12], [28, 18, 14], [41, 27, 12], [28, 32, 13]] as const;
    for (const [x, y, r] of lumps) circle(c, x, y, r + 1.4, css(0x8a7ac0, 0.55));
    for (const [x, y, r] of lumps) {
      const g = c.createRadialGradient(x + r * 0.3, y - r * 0.4, 1, x, y, r);
      g.addColorStop(0, css(0xffffff));
      g.addColorStop(1, css(0xe2dafa));
      circle(c, x, y, r, g);
    }
  });
}

/** An enemy goes "poof": a puff that swells and fades, and a ring of tumbling stars. Cleans up after itself. */
export function starPoof(scene: Phaser.Scene, x: number, y: number, depth = 21): void {
  const puff = scene.add.image(x, y, popPuffTexture(scene)).setDepth(depth).setScale(0.6);
  scene.tweens.add({ targets: puff, scale: 1.55, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => puff.destroy() });
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN - Math.PI / 2;
    const far = 40 + (i % 2) * 18;
    const star = scene.add.image(x, y, popStarTexture(scene, i)).setDepth(depth + 0.1).setScale(0.5);
    scene.tweens.add({
      targets: star, x: x + Math.cos(a) * far, y: y + Math.sin(a) * far * 0.85 - 10, angle: lively(i % 2 ? 150 : -150), scale: 1.05 - (i % 3) * 0.16,
      duration: 380, ease: 'Quad.easeOut',
      onComplete: () => scene.tweens.add({ targets: star, alpha: 0, scale: 0.3, y: star.y + 12, duration: 220, onComplete: () => star.destroy() }),
    });
  }
}

/**
 * Coins burst out of a popped enemy, hang for a moment and fly to `target` (read again every frame, so they follow
 * the hero). `onArrive` runs once for each coin that lands. For looks only: the caller counts the coins.
 */
export function coinBurst(scene: Phaser.Scene, x: number, y: number, count: number, target: () => { x: number; y: number }, onArrive?: (index: number) => void, depth = 21): void {
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * TURN - Math.PI / 2;
    const [ox, oy] = [x + Math.cos(a) * (46 + (i % 2) * 14), y + Math.sin(a) * 38 - 22];
    const coin = scene.add.image(x, y, 'coin').setDepth(depth).setScale(0.6);
    scene.tweens.add({
      targets: coin, x: ox, y: oy, scale: 0.95, duration: 240, ease: 'Back.easeOut',
      onComplete: () => {
        const way = { t: 0 };
        scene.tweens.add({
          targets: way, t: 1, delay: i * 35, duration: 360, ease: 'Quad.easeIn',
          onUpdate: () => {
            const to = target();
            coin.setPosition(ox + (to.x - ox) * way.t, oy + (to.y - oy) * way.t).setScale(0.95 - way.t * 0.35);
          },
          onComplete: () => {
            coin.destroy();
            onArrive?.(i);
          },
        });
      },
    });
  }
}
