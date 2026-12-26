/**
 * Shapes shared by everything in the Mansion (World 8): clocks, gears, portraits, curtains, barrels, teapots and so on.
 *
 * Each shape is drawn with a `Pen`. The FRONT pen gives strong colour and a toned outline: it is for what stands with
 * the player. A pen made by `far(air, amount)` mixes every colour towards the air of the room and draws no outline, so
 * the same shape can hang on a wall far behind without ever looking like something to stand on or collect.
 *
 * Light comes from the upper right, as in the other worlds. Brass here is a brown bronze, never the gold of coins.
 */
import { circle, css, ellipse, foliage, glow, gradient, limb, path, random, roundRect, type C } from './canvas';
import { DEEP, WHITE } from './sceneryKit';
import { bat, owl, pumpkin } from './spookyScenery';
import { edge, mix } from './style';

export const MANOR_THEMES = ['manorLobby', 'manorClock', 'manorAttic', 'manorBasement', 'manorKitchen', 'manorBallroom', 'manorOutside'] as const;
export type ManorTheme = (typeof MANOR_THEMES)[number];
export type ManorRoom = Exclude<ManorTheme, 'manorOutside'>;
export const isManor = (theme: string): theme is ManorTheme => theme.startsWith('manor');
export const isRoom = (theme: string): theme is ManorRoom => isManor(theme) && theme !== 'manorOutside';

export type Pts = [number, number][];

// Materials.
export const BRASS = 0xb4825c;
export const COPPER = 0xc87650;
export const TEAL = 0x2f8c8c;
export const WALNUT = 0x8a5140;
export const OAK = 0xb47c56;
export const PLUM = 0x7c3f74;
export const ROSE = 0xc25068;
export const CREAM = 0xf6e6d2;
export const IRON = 0x5a6480;
export const SLATE = 0x7f8ca0;
export const JAM = 0xa83a5c;
export const LEAF = [0x17453f, 0x22704a, 0x4fa04e, 0xb4d877] as const;
export const EMBER = 0xffa860; // lamp and window light: more orange than any coin
const SUN = 0xffe6c4;

export class Pen {
  constructor(
    readonly line: number,
    readonly air = 0,
    readonly veil = 0,
  ) {}

  tone(colour: number): number {
    return this.veil ? mix(colour, this.air, this.veil) : colour;
  }

  /** Fills the current path, lit from the right, and outlines it when this pen has a line. */
  fill(c: C, colour: number, x: number, w: number, deep = 0.42): void {
    const t = this.tone(colour);
    c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(t, mix(DEEP, this.air, this.veil), deep * (1 - this.veil * 0.5))], [0.5, t], [1, mix(t, SUN, 0.34 * (1 - this.veil * 0.6))]]);
    c.fill();
    this.stroke(c, colour);
  }

  flat(c: C, colour: number, alpha = 1): void {
    c.fillStyle = css(this.tone(colour), alpha);
    c.fill();
  }

  stroke(c: C, colour: number, amount = 0.62): void {
    if (!this.line) return;
    c.strokeStyle = css(edge(colour, amount), 0.95);
    c.lineWidth = this.line;
    c.lineJoin = 'round';
    c.stroke();
  }

  box(c: C, x: number, y: number, w: number, h: number, colour: number, r = 3): void {
    roundRect(c, x, y, w, h, r);
    this.fill(c, colour, x, w);
  }

  poly(c: C, points: Pts, colour: number): void {
    const xs = points.map((q) => q[0]);
    path(c, points);
    this.fill(c, colour, Math.min(...xs), Math.max(...xs) - Math.min(...xs));
  }

  oval(c: C, x: number, y: number, rx: number, ry: number, colour: number): void {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    this.fill(c, colour, x - rx, rx * 2);
  }

  /** A plain mark on top of a shape: no outline of its own. */
  dot(c: C, x: number, y: number, rx: number, ry: number, colour: number, alpha = 1): void {
    ellipse(c, x, y, rx, ry, css(this.tone(colour), alpha));
  }

  bar(c: C, x: number, y: number, w: number, h: number, colour: number, alpha = 1): void {
    c.fillStyle = css(this.tone(colour), alpha);
    c.fillRect(x, y, w, h);
  }

  /** A stroke with an outline round it. */
  wire(c: C, points: Pts, colour: number, w: number, bend = false): void {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const run = (): void => {
      c.beginPath();
      c.moveTo(...points[0]);
      if (bend) for (let i = 1; i + 1 < points.length; i += 2) c.quadraticCurveTo(...points[i], ...points[i + 1]);
      else for (const q of points.slice(1)) c.lineTo(...q);
      c.stroke();
    };
    if (this.line) {
      c.strokeStyle = css(edge(colour, 0.62));
      c.lineWidth = w + this.line * 1.7;
      run();
    }
    c.strokeStyle = css(this.tone(colour));
    c.lineWidth = w;
    run();
    c.strokeStyle = css(this.tone(mix(colour, WHITE, 0.45)), 0.7);
    c.lineWidth = Math.max(0.8, w * 0.28);
    c.save();
    c.translate(w * 0.18, -w * 0.18);
    run();
    c.restore();
  }

  glow(c: C, x: number, y: number, r: number, alpha: number, colour = 0xff9048): void {
    glow(c, x, y, r, colour, alpha * (1 - this.veil * 0.5));
  }
}

export const FRONT = new Pen(2);
/** The thinner line of small things. */
export const FINE = new Pen(1.4);
export const far = (air: number, amount: number): Pen => new Pen(0, air, amount);

export const shadow = (c: C, x: number, y: number, rx: number): void => ellipse(c, x, y, rx, 3.6, css(DEEP, 0.42));

/** A lamp flame or a lit pane: a small tall shape in orange cream. */
export function flame(c: C, x: number, y: number, s: number): void {
  glow(c, x, y - s * 0.4, s * 4.4, 0xff9048, 0.5);
  c.beginPath();
  c.moveTo(x, y - s * 1.5);
  c.quadraticCurveTo(x + s * 0.8, y - s * 0.2, x, y + s * 0.3);
  c.quadraticCurveTo(x - s * 0.8, y - s * 0.2, x, y - s * 1.5);
  c.fillStyle = gradient(c, 0, y - s * 1.5, 0, y + s * 0.3, [[0, 0xff9a5a], [1, 0xfff0dc]]);
  c.fill();
}

/** A toothed wheel with round teeth and spokes. */
export function gear(c: C, pen: Pen, x: number, y: number, r: number, teeth: number, colour: number, turn = 0, spokes = 5): void {
  const step = (Math.PI * 2) / teeth;
  c.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = turn + i * step;
    const at = (q: number, k: number): [number, number] => [x + Math.cos(a + q * step) * r * k, y + Math.sin(a + q * step) * r * k];
    if (i === 0) c.moveTo(...at(-0.28, 0.86));
    c.lineTo(...at(-0.28, 0.86));
    c.lineTo(...at(-0.2, 1));
    c.lineTo(...at(0.2, 1));
    c.lineTo(...at(0.28, 0.86));
    c.lineTo(...at(0.72, 0.86));
  }
  c.closePath();
  const hole = (from: number, to: number): void => {
    // The gaps between the spokes.
    c.moveTo(x + Math.cos(from) * r * 0.32, y + Math.sin(from) * r * 0.32);
    c.arc(x, y, r * 0.32, from, to);
    c.arc(x, y, r * 0.66, to, from, true);
    c.closePath();
  };
  if (r > 12) for (let k = 0; k < spokes; k++) hole(turn + (k + 0.16) * ((Math.PI * 2) / spokes), turn + (k + 0.84) * ((Math.PI * 2) / spokes));
  const t = pen.tone(colour);
  c.fillStyle = gradient(c, x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7, [[0, mix(t, DEEP, 0.36 * (1 - pen.veil))], [0.5, t], [1, mix(t, SUN, 0.4 * (1 - pen.veil * 0.6))]]);
  c.fill('evenodd');
  pen.stroke(c, colour);
  circle(c, x, y, r * 0.17, css(pen.tone(mix(colour, DEEP, 0.45))));
  circle(c, x + r * 0.03, y - r * 0.03, r * 0.1, css(pen.tone(mix(colour, WHITE, 0.35))));
}

const NUMERALS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** A clock face. hands: hours and minutes. `smile` gives it sleepy eyes and a mouth. */
export function dial(c: C, pen: Pen, x: number, y: number, r: number, hands: [number, number], rim = BRASS, face = 0xf8ecdc, smile = false): void {
  circle(c, x, y, r, css(pen.tone(rim)));
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  pen.fill(c, rim, x - r, r * 2);
  c.beginPath();
  c.arc(x, y, r * 0.84, 0, Math.PI * 2);
  pen.fill(c, face, x - r, r * 2, 0.2);
  const ink = 0x4a3860;
  if (r > 34) {
    c.save();
    c.fillStyle = css(pen.tone(ink));
    c.font = `bold ${Math.round(r * 0.17)}px Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    NUMERALS.forEach((word, i) => {
      const a = (i / 12) * Math.PI * 2;
      c.save();
      c.translate(x + Math.sin(a) * r * 0.69, y - Math.cos(a) * r * 0.69);
      c.rotate(a);
      c.fillText(word, 0, 0);
      c.restore();
    });
    c.restore();
  } else for (let i = 0; i < 12; i++) pen.dot(c, x + Math.sin((i * Math.PI) / 6) * r * 0.68, y - Math.cos((i * Math.PI) / 6) * r * 0.68, r * (i % 3 ? 0.04 : 0.075), r * (i % 3 ? 0.04 : 0.075), ink);
  if (smile) {
    for (const s of [-1, 1]) {
      pen.dot(c, x + s * r * 0.26, y - r * 0.12, r * 0.07, r * 0.1, ink);
      pen.dot(c, x + s * r * 0.42, y + r * 0.12, r * 0.1, r * 0.07, 0xf09a98, 0.7);
    }
    c.strokeStyle = css(pen.tone(ink));
    c.lineWidth = Math.max(1.2, r * 0.05);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, y + r * 0.06, r * 0.24, 0.4, Math.PI - 0.4);
    c.stroke();
  }
  c.lineCap = 'round';
  c.strokeStyle = css(pen.tone(smile ? 0x2f7880 : ink));
  for (const [turn, long, wide] of [[(hands[0] + hands[1] / 60) / 12, 0.4, 0.08], [hands[1] / 60, 0.6, 0.055]] as const) {
    c.lineWidth = Math.max(1.4, r * wide);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(turn * Math.PI * 2) * r * long, y - Math.cos(turn * Math.PI * 2) * r * long);
    c.stroke();
  }
  circle(c, x, y, r * 0.075, css(pen.tone(rim)));
}

/** A pendulum: rod and bob. (x, y) is where it hangs from. */
export function pendulum(c: C, pen: Pen, x: number, y: number, long: number, bob: number, colour = BRASS): void {
  pen.wire(c, [[x, y], [x, y + long]], mix(colour, CREAM, 0.2), Math.max(1.6, bob * 0.18));
  pen.oval(c, x, y + long, bob, bob, colour);
  pen.oval(c, x, y + long, bob * 0.6, bob * 0.6, TEAL);
}

export type Sitter = 'cat' | 'pumpkin' | 'snowman' | 'cactus' | 'owl' | 'hen' | 'cube' | 'balloon' | 'bat' | 'ladder';

/** Whoever sat for a portrait, in a space about s wide. (x, y) is the middle of the foot. */
function sitter(c: C, pen: Pen, who: Sitter, x: number, y: number, s: number): void {
  const small = new Pen(pen.line ? 1.2 : 0, pen.air, pen.veil);
  const eyes = (ex: number, ey: number, gap: number, r: number): void => {
    for (const d of [-1, 1]) pen.dot(c, ex + d * gap, ey, r, r * 1.2, 0x2c2446);
  };
  const smile = (mx: number, my: number, r: number): void => {
    c.strokeStyle = css(pen.tone(0x2c2446));
    c.lineWidth = Math.max(0.9, s * 0.03);
    c.beginPath();
    c.arc(mx, my, r, 0.3, Math.PI - 0.3);
    c.stroke();
  };
  if (who === 'cat') {
    // A round ginger cat in a lace collar, very pleased with itself.
    const fur = 0xd88a5c;
    small.oval(c, x, y - s * 0.12, s * 0.42, s * 0.3, fur);
    for (const d of [-1, 1]) small.poly(c, [[x + d * s * 0.05, y - s * 0.78], [x + d * s * 0.3, y - s * 0.98], [x + d * s * 0.32, y - s * 0.6]], fur);
    small.oval(c, x, y - s * 0.56, s * 0.33, s * 0.28, mix(fur, WHITE, 0.1));
    small.oval(c, x, y - s * 0.28, s * 0.3, s * 0.08, CREAM);
    for (const k of [-0.12, 0, 0.12]) pen.bar(c, x + k * s - s * 0.02, y - s * 0.83, s * 0.04, s * 0.13, mix(fur, 0x6a3040, 0.5));
    eyes(x, y - s * 0.58, s * 0.14, s * 0.045);
    pen.dot(c, x, y - s * 0.48, s * 0.04, s * 0.03, 0xe87890);
    smile(x - s * 0.05, y - s * 0.45, s * 0.05);
    smile(x + s * 0.05, y - s * 0.45, s * 0.05);
  } else if (who === 'pumpkin') {
    pumpkin(c, x, y - s * 0.04, s * 0.84, 2);
    small.box(c, x - s * 0.22, y - s * 0.86, s * 0.44, s * 0.07, 0x3a3466, 1);
    small.box(c, x - s * 0.13, y - s * 1.08, s * 0.26, s * 0.24, 0x3a3466, 1);
  } else if (who === 'snowman') {
    small.oval(c, x, y - s * 0.14, s * 0.38, s * 0.3, 0xe4eefc);
    small.oval(c, x, y - s * 0.58, s * 0.26, s * 0.25, 0xf4f8ff);
    small.box(c, x - s * 0.28, y - s * 0.4, s * 0.56, s * 0.1, 0xc2506c, 3);
    small.poly(c, [[x, y - s * 0.6], [x + s * 0.26, y - s * 0.53], [x, y - s * 0.52]], 0xe08a58);
    eyes(x, y - s * 0.66, s * 0.09, s * 0.035);
    small.box(c, x - s * 0.15, y - s * 1, s * 0.3, s * 0.2, 0x45507a, 1);
    small.box(c, x - s * 0.24, y - s * 0.82, s * 0.48, s * 0.05, 0x45507a, 1);
  } else if (who === 'cactus') {
    for (const d of [-1, 1]) small.box(c, x + d * s * 0.28 - s * 0.08, y - s * (d > 0 ? 0.72 : 0.6), s * 0.16, s * 0.34, 0x3f9a70, 9);
    small.box(c, x - s * 0.18, y - s * 0.92, s * 0.36, s * 0.92, 0x4fae7c, 12);
    eyes(x, y - s * 0.6, s * 0.08, s * 0.035);
    smile(x, y - s * 0.52, s * 0.08);
    for (let a = 0; a < 5; a++) pen.dot(c, x + Math.cos(a * 1.26) * s * 0.07, y - s * 0.95 + Math.sin(a * 1.26) * s * 0.07, s * 0.06, s * 0.06, 0xe87ca0);
  } else if (who === 'owl') owl(c, x, y, s * 0.72, pen.tone(0x8a78b8), true);
  else if (who === 'bat') bat(c, x, y - s * 0.48, s * 0.46, pen.tone(0x8672c0), 0.3);
  else if (who === 'hen') {
    small.oval(c, x - s * 0.04, y - s * 0.28, s * 0.36, s * 0.3, 0xf4e6dc);
    small.oval(c, x + s * 0.18, y - s * 0.62, s * 0.17, s * 0.2, 0xfaf0e6);
    small.poly(c, [[x + s * 0.32, y - s * 0.66], [x + s * 0.5, y - s * 0.58], [x + s * 0.32, y - s * 0.53]], 0xe08a58);
    for (const k of [0.08, 0.17, 0.26]) pen.dot(c, x + s * k, y - s * 0.84, s * 0.06, s * 0.08, 0xc8485c);
    pen.dot(c, x + s * 0.22, y - s * 0.66, s * 0.035, s * 0.045, 0x2c2446);
  } else if (who === 'cube') {
    small.box(c, x - s * 0.36, y - s * 0.72, s * 0.72, s * 0.72, 0x5a86c4, 4);
    pen.bar(c, x - s * 0.36, y - s * 0.72, s * 0.72, s * 0.1, 0xa8c8ec);
    eyes(x, y - s * 0.4, s * 0.14, s * 0.05);
    smile(x, y - s * 0.3, s * 0.13);
  } else if (who === 'balloon') {
    small.oval(c, x, y - s * 0.62, s * 0.32, s * 0.36, 0xd86a80);
    pen.dot(c, x, y - s * 0.62, s * 0.13, s * 0.35, CREAM, 0.8);
    small.box(c, x - s * 0.11, y - s * 0.16, s * 0.22, s * 0.16, OAK, 2);
  } else {
    // A ladder in its best bow tie.
    for (const d of [-1, 1]) small.box(c, x + d * s * 0.2 - s * 0.04, y - s * 0.94, s * 0.08, s * 0.94, 0xd89a68, 2);
    for (let k = 1; k < 6; k++) small.box(c, x - s * 0.2, y - k * s * 0.16, s * 0.4, s * 0.06, 0xe4b48c, 2);
    small.poly(c, [[x - s * 0.2, y - s * 0.62], [x, y - s * 0.52], [x + s * 0.2, y - s * 0.62], [x + s * 0.2, y - s * 0.42], [x, y - s * 0.5], [x - s * 0.2, y - s * 0.42]], 0xc2506c);
  }
}

/** A framed portrait. (x, y) is its top left corner. */
export function portrait(c: C, pen: Pen, who: Sitter, x: number, y: number, w: number, h: number, frame = BRASS, ground = 0x3f5a78): void {
  if (pen.line) ellipse(c, x + w / 2 + 3, y + h + 3, w * 0.5, 4, css(DEEP, 0.3));
  const r = pen.line ? 4 : 3;
  pen.box(c, x, y, w, h, frame, r);
  const rim = Math.max(3, w * 0.1);
  roundRect(c, x + rim, y + rim, w - rim * 2, h - rim * 2, 2);
  const g = pen.tone(ground);
  c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, mix(g, WHITE, 0.2)], [1, mix(g, DEEP, 0.26 * (1 - pen.veil))]]);
  c.fill();
  c.save();
  c.clip();
  sitter(c, pen, who, x + w / 2, y + h - rim, Math.min(w - rim * 2, (h - rim * 2) * 0.86));
  c.restore();
  roundRect(c, x + rim, y + rim, w - rim * 2, h - rim * 2, 2);
  pen.stroke(c, frame);
  // Corners of the frame.
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pen.dot(c, x + rim * 0.5 + dx * (w - rim), y + rim * 0.5 + dy * (h - rim), rim * 0.42, rim * 0.42, mix(frame, WHITE, 0.4));
}

/** A curtain that is held back. side: -1 hangs on the left of its window, 1 on the right. x is the outer edge. */
export function curtain(c: C, pen: Pen, x: number, y: number, w: number, h: number, colour: number, side: 1 | -1, tie = BRASS): void {
  const n = 5;
  const waist = 0.62;
  for (let i = n - 1; i >= 0; i--) {
    const [a, b] = [i / n, (i + 1) / n];
    const at = (t: number, k: number): number => x - side * w * t * k;
    c.beginPath();
    c.moveTo(at(a, 1), y);
    c.lineTo(at(b, 1), y);
    c.quadraticCurveTo(at(b, 0.96), y + h * waist * 0.7, at(b, 0.34), y + h * waist);
    c.quadraticCurveTo(at(b, 0.52), y + h * 0.84, at(b, 0.56), y + h);
    c.lineTo(at(a, 0.56), y + h);
    c.quadraticCurveTo(at(a, 0.52), y + h * 0.84, at(a, 0.34), y + h * waist);
    c.quadraticCurveTo(at(a, 0.96), y + h * waist * 0.7, at(a, 1), y);
    c.closePath();
    const t = pen.tone(mix(colour, i % 2 ? DEEP : WHITE, i % 2 ? 0.2 : 0.1));
    c.fillStyle = gradient(c, at(b, 1), 0, at(a, 1), 0, [[0, mix(t, DEEP, 0.3 * (1 - pen.veil))], [0.6, t], [1, mix(t, WHITE, 0.16)]]);
    c.fill();
  }
  if (pen.line) {
    c.beginPath();
    c.moveTo(x - side * w, y);
    c.quadraticCurveTo(x - side * w * 0.96, y + h * waist * 0.7, x - side * w * 0.34, y + h * waist);
    c.quadraticCurveTo(x - side * w * 0.52, y + h * 0.84, x - side * w * 0.56, y + h);
    pen.stroke(c, colour);
  }
  const tx = side > 0 ? x - w * 0.36 : x - 2;
  pen.box(c, tx, y + h * waist - h * 0.014, w * 0.36 + 2, Math.max(4, h * 0.03), tie, 2);
}

/** A tall window. top: 'arch' or 'flat'. night colours by default; `on` lights it from inside. */
export function tallWindow(c: C, pen: Pen, x: number, y: number, w: number, h: number, frame: number, sky: [number, number], round = true): void {
  const shape = (g: number): void => {
    c.beginPath();
    c.moveTo(x - g, y + h + g);
    c.lineTo(x - g, y + (round ? w / 2 : 0));
    if (round) c.arc(x + w / 2, y + w / 2, w / 2 + g, Math.PI, 0);
    else {
      c.lineTo(x - g, y - g);
      c.lineTo(x + w + g, y - g);
    }
    c.lineTo(x + w + g, y + h + g);
    c.closePath();
  };
  const f = Math.max(2.4, w * 0.07);
  shape(f);
  pen.fill(c, frame, x - f, w + f * 2);
  shape(0);
  c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, sky[0]], [1, sky[1]]]);
  c.fill();
  c.save();
  c.clip();
  // A slant of light on the glass, then the bars.
  path(c, [[x - w * 0.1, y + h * 0.7], [x + w * 0.8, y], [x + w * 1.1, y], [x - w * 0.1, y + h * 0.94]]);
  c.fillStyle = css(WHITE, 0.12);
  c.fill();
  const bar = Math.max(1.4, w * 0.035);
  for (const t of [1 / 3, 2 / 3]) pen.bar(c, x + w * t - bar / 2, y, bar, h, frame);
  for (let py = y + (round ? w / 2 : h * 0.25); py < y + h - 4; py += w * 0.46) pen.bar(c, x, py, w, bar, frame);
  c.restore();
}

/** A hanging lamp of many flames. (x, y) is the ring; the chain goes up to `top`. */
export function chandelier(c: C, pen: Pen, x: number, y: number, w: number, top: number, metal = BRASS, drops = 0xd8c8ec): void {
  pen.wire(c, [[x, top], [x, y - w * 0.4]], metal, 2.4);
  pen.glow(c, x, y - w * 0.06, w * 0.9, 0.34);
  for (const k of [-1, -0.5, 0.5, 1]) pen.wire(c, [[x, y - w * 0.4], [x + k * w * 0.16, y - w * 0.1], [x + k * w * 0.46, y]], metal, 2, true);
  pen.oval(c, x, y - w * 0.36, w * 0.07, w * 0.08, metal);
  pen.box(c, x - w * 0.48, y - 2, w * 0.96, Math.max(5, w * 0.05), metal, 3);
  // Strings of glass drops, violet and never yellow.
  for (let i = 0; i < 6; i++) {
    const [a, b] = [x - w * 0.46 + (w * 0.92 * i) / 6, x - w * 0.46 + (w * 0.92 * (i + 1)) / 6];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      pen.dot(c, a + (b - a) * t, y + w * 0.05 + Math.sin(t * Math.PI) * w * 0.07, w * 0.012 + 0.6, w * 0.016 + 0.8, drops, 0.95);
    }
  }
  pen.dot(c, x, y + w * 0.16, w * 0.022, w * 0.04, drops);
  for (const k of [-0.44, -0.22, 0, 0.22, 0.44]) {
    pen.box(c, x + k * w - w * 0.018, y - w * 0.1, w * 0.036, w * 0.1, CREAM, 1);
    flame(c, x + k * w, y - w * 0.11, w * 0.036);
  }
}

/** A wall lamp on a bracket, with a little shade. */
export function sconce(c: C, pen: Pen, x: number, y: number, s: number, metal = BRASS): void {
  pen.wire(c, [[x, y + s], [x - s * 0.7, y + s * 0.8], [x - s * 0.5, y]], metal, Math.max(1.6, s * 0.16), true);
  pen.oval(c, x, y + s, s * 0.2, s * 0.34, metal);
  pen.glow(c, x - s * 0.5, y - s * 0.3, s * 3.4, 0.5);
  pen.poly(c, [[x - s * 0.78, y - s * 0.9], [x - s * 0.22, y - s * 0.9], [x, y], [x - s, y]], 0xffb888);
}

export function barrel(c: C, pen: Pen, x: number, base: number, w: number, h: number, colour = OAK, hoop = IRON): void {
  const shape = (): void => {
    c.beginPath();
    c.moveTo(x - w * 0.4, base - h);
    c.quadraticCurveTo(x - w * 0.6, base - h / 2, x - w * 0.4, base);
    c.lineTo(x + w * 0.4, base);
    c.quadraticCurveTo(x + w * 0.6, base - h / 2, x + w * 0.4, base - h);
    c.closePath();
  };
  shape();
  pen.fill(c, colour, x - w / 2, w, 0.5);
  c.save();
  shape();
  c.clip();
  c.strokeStyle = css(pen.tone(mix(colour, DEEP, 0.5)), 0.55);
  c.lineWidth = Math.max(0.8, w * 0.02);
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.moveTo(x + k * w * 0.17, base - h);
    c.quadraticCurveTo(x + k * w * 0.24, base - h / 2, x + k * w * 0.17, base);
    c.stroke();
  }
  for (const t of [0.12, 0.34, 0.68, 0.9]) pen.bar(c, x - w, base - h * t - h * 0.035, w * 2, h * 0.07, hoop);
  for (const t of [0.12, 0.34, 0.68, 0.9]) pen.bar(c, x - w, base - h * t - h * 0.035, w * 2, h * 0.018, mix(hoop, WHITE, 0.45), 0.8);
  c.restore();
  shape();
  pen.stroke(c, colour);
}

export function jar(c: C, pen: Pen, x: number, base: number, w: number, h: number, jam: number, cloth = CREAM): void {
  pen.box(c, x - w / 2, base - h * 0.86, w, h * 0.86, mix(jam, 0xc8dce0, 0.12), w * 0.24);
  pen.bar(c, x + w * 0.18, base - h * 0.7, w * 0.12, h * 0.5, WHITE, 0.55);
  pen.box(c, x - w * 0.3, base - h * 0.5, w * 0.44, h * 0.26, CREAM, 1);
  pen.poly(c, [[x - w * 0.56, base - h * 0.78], [x - w * 0.36, base - h], [x + w * 0.36, base - h], [x + w * 0.56, base - h * 0.78]], cloth);
}

export function crate(c: C, pen: Pen, x: number, base: number, w: number, h: number, colour = OAK): void {
  pen.box(c, x - w / 2, base - h, w, h, colour, 2);
  for (let k = 1; k < 3; k++) pen.bar(c, x - w / 2 + 2, base - (h * k) / 3, w - 4, 1.6, mix(colour, DEEP, 0.55));
  for (const s of [-1, 1]) pen.box(c, x + s * (w / 2 - w * 0.08) - w * 0.08, base - h, w * 0.16, h, mix(colour, WHITE, 0.12), 1);
}

/** A round-lidded trunk. */
export function trunk(c: C, pen: Pen, x: number, base: number, w: number, h: number, colour = 0x9a5a48, strap = BRASS): void {
  c.beginPath();
  c.moveTo(x - w / 2, base - h * 0.6);
  c.quadraticCurveTo(x - w / 2, base - h, x - w * 0.34, base - h);
  c.lineTo(x + w * 0.34, base - h);
  c.quadraticCurveTo(x + w / 2, base - h, x + w / 2, base - h * 0.6);
  c.closePath();
  pen.fill(c, mix(colour, WHITE, 0.08), x - w / 2, w);
  pen.box(c, x - w / 2, base - h * 0.62, w, h * 0.62, colour, 3);
  pen.bar(c, x - w / 2 + 1, base - h * 0.62, w - 2, h * 0.07, strap);
  for (const k of [-0.3, 0.3]) {
    pen.box(c, x + k * w - w * 0.05, base - h, w * 0.1, h, strap, 1);
    for (const t of [0.12, 0.42, 0.8]) pen.dot(c, x + k * w, base - h * t, w * 0.018, w * 0.018, CREAM);
  }
  pen.box(c, x - w * 0.08, base - h * 0.68, w * 0.16, h * 0.2, mix(strap, WHITE, 0.2), 2);
  pen.dot(c, x, base - h * 0.57, w * 0.02, h * 0.04, 0x3a2840);
}

/** A teapot that might be smiling. */
export function teapot(c: C, pen: Pen, x: number, base: number, w: number, colour: number, dots = CREAM, face = false): void {
  const h = w * 0.72;
  pen.wire(c, [[x - w * 0.36, base - h * 0.72], [x - w * 0.68, base - h * 0.8], [x - w * 0.62, base - h * 0.42], [x - w * 0.56, base - h * 0.2], [x - w * 0.34, base - h * 0.2]], colour, w * 0.075, true);
  c.beginPath();
  c.moveTo(x + w * 0.3, base - h * 0.18);
  c.quadraticCurveTo(x + w * 0.54, base - h * 0.3, x + w * 0.55, base - h * 0.78);
  c.lineTo(x + w * 0.7, base - h * 0.82);
  c.quadraticCurveTo(x + w * 0.7, base - h * 0.2, x + w * 0.3, base - h * 0.5);
  c.closePath();
  pen.fill(c, colour, x + w * 0.25, w * 0.4);
  pen.oval(c, x, base - h * 0.42, w * 0.44, h * 0.42, colour);
  pen.box(c, x - w * 0.24, base - h * 0.05, w * 0.48, h * 0.06, mix(colour, WHITE, 0.2), 2);
  c.beginPath();
  c.ellipse(x, base - h * 0.78, w * 0.25, h * 0.14, 0, Math.PI, 0);
  c.closePath();
  pen.fill(c, mix(colour, WHITE, 0.18), x - w * 0.25, w * 0.5);
  pen.oval(c, x, base - h * 0.96, w * 0.05, w * 0.05, dots);
  if (face) {
    for (const s of [-1, 1]) {
      pen.dot(c, x + s * w * 0.13, base - h * 0.48, w * 0.03, w * 0.045, 0x3a2446);
      pen.dot(c, x + s * w * 0.23, base - h * 0.36, w * 0.05, w * 0.032, 0xffc0b8, 0.8);
    }
    c.strokeStyle = css(pen.tone(0x3a2446));
    c.lineWidth = Math.max(1.4, w * 0.022);
    c.beginPath();
    c.arc(x, base - h * 0.42, w * 0.08, 0.3, Math.PI - 0.3);
    c.stroke();
  } else for (const [dx, dy] of [[-0.24, 0.5], [0, 0.32], [0.2, 0.54], [-0.1, 0.62], [-0.3, 0.28], [0.26, 0.28]]) pen.dot(c, x + dx * w, base - dy * h, w * 0.045, w * 0.045, dots);
}

/** A saucepan hung by its handle. (x, y) is the hook. */
export function pan(c: C, pen: Pen, x: number, y: number, s: number, colour = COPPER): void {
  pen.wire(c, [[x, y], [x, y + s * 0.8]], mix(colour, IRON, 0.5), Math.max(1.6, s * 0.1));
  pen.oval(c, x, y + s * 1.25, s * 0.5, s * 0.5, colour);
  pen.oval(c, x, y + s * 1.25, s * 0.37, s * 0.37, mix(colour, 0x5a2c44, 0.34));
  pen.dot(c, x + s * 0.12, y + s * 1.12, s * 0.12, s * 0.07, 0xffd8c0, 0.7);
}

/** A cake of several tiers. */
export function cake(c: C, pen: Pen, x: number, base: number, w: number, tiers: number, sponge = 0xc88a70, icing = 0xfbeae6, berry = ROSE): void {
  const high = w * 0.24;
  for (let k = 0; k < tiers; k++) {
    const wide = w * (1 - k * 0.27);
    const y = base - k * high;
    pen.box(c, x - wide / 2, y - high, wide, high, sponge, 3);
    const n = Math.max(4, Math.round(wide / (w * 0.11)));
    c.beginPath();
    c.moveTo(x - wide / 2 - 1, y - high + 3);
    c.lineTo(x - wide / 2 - 1, y - high * 0.66);
    for (let i = 0; i < n; i++) {
      const [a, b] = [x - wide / 2 + (wide * i) / n, x - wide / 2 + (wide * (i + 1)) / n];
      c.quadraticCurveTo((a + b) / 2, y - high * (i % 2 ? 0.3 : 0.05), b, y - high * 0.66);
    }
    c.lineTo(x + wide / 2 + 1, y - high + 3);
    c.quadraticCurveTo(x, y - high - w * 0.035, x - wide / 2 - 1, y - high + 3);
    c.closePath();
    pen.fill(c, icing, x - wide / 2, wide, 0.2);
    for (let i = 0; i < n; i += 2) pen.dot(c, x - wide / 2 + (wide * (i + 0.5)) / n, y - high * 0.86, w * 0.022, w * 0.022, berry);
  }
  const top = base - tiers * high;
  pen.oval(c, x, top - w * 0.05, w * 0.06, w * 0.06, berry);
}

/** A round-bellied stove with an oven door, a pipe and something on the boil. */
export function stove(c: C, pen: Pen, x: number, base: number, w: number, h: number, colour = 0xb84454): void {
  pen.box(c, x + w * 0.2, base - h * 1.55, w * 0.14, h * 0.7, IRON, 2);
  for (const k of [-0.42, 0.42]) pen.box(c, x + k * w - w * 0.05, base - h * 0.12, w * 0.1, h * 0.12, IRON, 2);
  pen.box(c, x - w / 2, base - h * 0.86, w, h * 0.78, colour, 7);
  pen.box(c, x - w * 0.55, base - h * 0.96, w * 1.1, h * 0.12, mix(IRON, WHITE, 0.12), 3);
  pen.box(c, x - w * 0.36, base - h * 0.62, w * 0.44, h * 0.42, CREAM, 6);
  const gx = x - w * 0.29;
  roundRect(c, gx, base - h * 0.55, w * 0.3, h * 0.27, 5);
  c.fillStyle = gradient(c, 0, base - h * 0.55, 0, base - h * 0.28, [[0, pen.tone(0xffb478)], [1, pen.tone(0xd8583c)]]);
  c.fill();
  pen.stroke(c, IRON);
  pen.glow(c, x - w * 0.14, base - h * 0.42, w * 0.34, 0.4);
  for (let k = 1; k < 3; k++) pen.bar(c, gx + (w * 0.3 * k) / 3 - 1, base - h * 0.55, 2, h * 0.27, IRON);
  pen.wire(c, [[x - w * 0.3, base - h * 0.68], [x + w * 0.02, base - h * 0.68]], BRASS, Math.max(2, h * 0.025));
  for (const [dx, t] of [[0.22, 0.6], [0.38, 0.6], [0.3, 0.36]] as const) {
    pen.oval(c, x + dx * w, base - h * t, w * 0.055, w * 0.055, CREAM);
    pen.bar(c, x + dx * w - 1, base - h * t - w * 0.045, 2, w * 0.05, 0x5a3c50);
  }
}

/** Sheet-covered furniture. Every sheet has a friendly fold or two, and nobody under it. */
export function sheeted(c: C, pen: Pen, x: number, base: number, w: number, h: number, kind: 'chair' | 'sofa' | 'lamp', colour = 0xe4dcec): void {
  c.beginPath();
  if (kind === 'chair') {
    c.moveTo(x - w * 0.46, base);
    c.quadraticCurveTo(x - w * 0.44, base - h * 0.5, x - w * 0.34, base - h * 0.88);
    c.quadraticCurveTo(x - w * 0.18, base - h * 1.06, x, base - h * 0.9);
    c.quadraticCurveTo(x + w * 0.08, base - h * 0.62, x + w * 0.34, base - h * 0.5);
    c.quadraticCurveTo(x + w * 0.46, base - h * 0.4, x + w * 0.5, base);
  } else if (kind === 'sofa') {
    c.moveTo(x - w * 0.5, base);
    c.quadraticCurveTo(x - w * 0.52, base - h * 0.6, x - w * 0.4, base - h * 0.62);
    c.quadraticCurveTo(x - w * 0.34, base - h, x, base - h * 0.94);
    c.quadraticCurveTo(x + w * 0.34, base - h * 1.02, x + w * 0.4, base - h * 0.62);
    c.quadraticCurveTo(x + w * 0.52, base - h * 0.6, x + w * 0.5, base);
  } else {
    c.moveTo(x - w * 0.3, base);
    c.quadraticCurveTo(x - w * 0.1, base - h * 0.4, x - w * 0.42, base - h * 0.64);
    c.quadraticCurveTo(x - w * 0.24, base - h * 1.02, x, base - h);
    c.quadraticCurveTo(x + w * 0.24, base - h * 1.02, x + w * 0.42, base - h * 0.64);
    c.quadraticCurveTo(x + w * 0.1, base - h * 0.4, x + w * 0.3, base);
  }
  // A wavy hem.
  const [l, r] = kind === 'lamp' ? [x - w * 0.3, x + w * 0.3] : [x - w * 0.5, x + w * 0.5];
  const n = Math.max(3, Math.round(w / 18));
  for (let i = 0; i < n; i++) {
    const b = r + ((l - r) * (i + 1)) / n;
    c.quadraticCurveTo(b - (l - r) / n / 2, base - h * 0.07, b, base);
  }
  c.closePath();
  pen.fill(c, colour, x - w / 2, w, 0.3);
  c.save();
  c.clip();
  const rand = random(Math.round(w * 3 + h));
  for (let i = 0; i < n + 2; i++) {
    const fx = l + ((r - l) * (i + 0.4)) / (n + 2);
    c.beginPath();
    c.moveTo(fx, base);
    c.quadraticCurveTo(fx + (rand() - 0.5) * w * 0.1, base - h * 0.3, fx + (x - fx) * 0.24, base - h * (0.4 + rand() * 0.3));
    c.lineTo(fx + w * 0.05, base);
    c.closePath();
    c.fillStyle = css(pen.tone(mix(colour, 0x5a4a80, 0.42)), 0.5);
    c.fill();
  }
  c.restore();
}

/** A round window with a crossing frame and moonlight in it. */
export function moonWindow(c: C, pen: Pen, x: number, y: number, r: number, frame = OAK, sky: [number, number] = [0x3a4f92, 0x7a9cd0]): void {
  c.beginPath();
  c.arc(x, y, r * 1.16, 0, Math.PI * 2);
  pen.fill(c, frame, x - r, r * 2);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = gradient(c, 0, y - r, 0, y + r, [[0, pen.tone(sky[0])], [1, pen.tone(sky[1])]]);
  c.fill();
  c.save();
  c.clip();
  circle(c, x + r * 0.3, y - r * 0.26, r * 0.36, css(0xeef2ff));
  circle(c, x + r * 0.22, y - r * 0.32, r * 0.07, css(0xc4ccec));
  circle(c, x + r * 0.42, y - r * 0.12, r * 0.05, css(0xc4ccec));
  for (const [dx, dy] of [[-0.5, -0.4], [-0.26, 0.1], [-0.62, 0.24], [0.1, 0.5], [0.6, 0.34], [-0.1, -0.66]]) circle(c, x + dx * r, y + dy * r, Math.max(0.8, r * 0.022), css(0xe8eeff, 0.9));
  const bar = Math.max(2, r * 0.09);
  pen.bar(c, x - bar / 2, y - r, bar, r * 2, frame);
  pen.bar(c, x - r, y - bar / 2, r * 2, bar, frame);
  c.restore();
}

/** A run of pipe with joints. Points are joined by straight lines and round corners. */
export function pipe(c: C, pen: Pen, points: Pts, w: number, colour = COPPER): void {
  pen.wire(c, points, colour, w);
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0 || i === points.length - 1) {
      const [nx] = points[i === 0 ? 1 : i - 1];
      const upright = Math.abs(nx - x) < 1;
      pen.box(c, x - (upright ? w * 0.8 : w * 0.3), y - (upright ? w * 0.3 : w * 0.8), upright ? w * 1.6 : w * 0.6, upright ? w * 0.6 : w * 1.6, mix(colour, WHITE, 0.14), 1.5);
    } else pen.oval(c, x, y, w * 0.74, w * 0.74, mix(colour, WHITE, 0.1));
  }
}

export function valve(c: C, pen: Pen, x: number, y: number, r: number, colour = 0x3f8c74): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.arc(x, y, r * 0.68, 0, Math.PI * 2, true);
  pen.fill(c, colour, x - r, r * 2);
  for (let k = 0; k < 3; k++) {
    const a = 0.4 + (k * Math.PI) / 3;
    pen.wire(c, [[x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7], [x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7]], colour, Math.max(1.6, r * 0.18));
  }
  pen.oval(c, x, y, r * 0.24, r * 0.24, CREAM);
}

/** A marble or plaster column. x is the middle. */
export function column(c: C, pen: Pen, x: number, top: number, base: number, w: number, colour: number, trim = colour): void {
  pen.box(c, x - w / 2, top, w, base - top, colour, 1);
  c.fillStyle = css(pen.tone(mix(colour, DEEP, 0.5)), 0.22);
  for (const k of [-0.32, -0.1, 0.12, 0.32]) c.fillRect(x + k * w - w * 0.03, top, w * 0.06, base - top);
  pen.box(c, x - w * 0.72, top, w * 1.44, w * 0.26, trim, 2);
  pen.box(c, x - w * 0.6, top + w * 0.26, w * 1.2, w * 0.18, mix(trim, WHITE, 0.2), 2);
  pen.box(c, x - w * 0.62, base - w * 0.5, w * 1.24, w * 0.22, mix(trim, WHITE, 0.2), 2);
  pen.box(c, x - w * 0.74, base - w * 0.28, w * 1.48, w * 0.28, trim, 2);
}

/** Shelves full of books. */
export function bookcase(c: C, pen: Pen, x: number, base: number, w: number, h: number, wood = WALNUT, rows = 4, seed = 3): void {
  const rand = random(seed);
  pen.box(c, x - w / 2, base - h, w, h, wood, 3);
  const [bw, bh] = [w - 10, (h - 10) / rows];
  for (let r = 0; r < rows; r++) {
    const y = base - h + 6 + r * bh;
    pen.bar(c, x - bw / 2, y, bw, bh - 5, mix(wood, DEEP, 0.62));
    for (let px = x - bw / 2 + 2; px < x + bw / 2 - 5; ) {
      const wide = 4 + rand() * 5;
      const tall = (bh - 8) * (0.62 + rand() * 0.36);
      const tone = [0x2f7f84, 0xa84a5c, 0x5a64a4, 0xc49070, 0x7a4a7c, 0x4a8a64][Math.floor(rand() * 6)];
      if (rand() > 0.1) {
        pen.bar(c, px, y + bh - 5 - tall, wide, tall, tone);
        pen.bar(c, px + wide * 0.72, y + bh - 5 - tall, wide * 0.2, tall, mix(tone, WHITE, 0.4), 0.7);
        pen.bar(c, px, y + bh - 5 - tall * 0.8, wide, 1.4, CREAM, 0.6);
      }
      px += wide + 0.8;
    }
    pen.bar(c, x - bw / 2 - 2, y + bh - 5, bw + 4, 3.4, mix(wood, WHITE, 0.2));
  }
}

export interface PotLook { pot: number; band: number; leaves: readonly number[]; fruit?: number }
export const POTS: Record<ManorRoom | 'plain', PotLook> = {
  plain: { pot: 0x3a7f94, band: CREAM, leaves: LEAF },
  manorLobby: { pot: 0x3f64a4, band: CREAM, leaves: LEAF },
  manorClock: { pot: 0xb06a50, band: 0x7fd0c4, leaves: [0x143f44, 0x1f6c5c, 0x4ca070, 0xb8e08c] },
  manorAttic: { pot: 0x5a6ca8, band: 0xe8d0c0, leaves: [0x24403c, 0x3f6c44, 0x7a9a4c, 0xd0d68c] },
  manorBasement: { pot: 0xb06850, band: 0xe4c0a4, leaves: [0x12403c, 0x1f7050, 0x52a85c, 0xb8e484] },
  manorKitchen: { pot: 0xf0e0cc, band: 0xb84454, leaves: [0x1a4a3c, 0x2a7a4a, 0x62a848, 0xc4e078], fruit: 0xe08a58 },
  manorBallroom: { pot: 0xe4d4e0, band: 0x9a5088, leaves: [0x143f48, 0x1f6a5c, 0x4a9a70, 0xb0dc9c], fruit: 0xec9cc0 },
};

/** A big glazed pot with a painted band, standing on little feet. h is the pot's own height. */
export function bigPot(c: C, pen: Pen, x: number, base: number, w: number, h: number, look: PotLook): void {
  for (const k of [-0.24, 0.24]) pen.oval(c, x + k * w, base - 2, w * 0.09, 4, mix(look.pot, DEEP, 0.2));
  const shape = (): void => {
    c.beginPath();
    c.moveTo(x - w * 0.46, base - h * 0.88);
    c.bezierCurveTo(x - w * 0.56, base - h * 0.5, x - w * 0.42, base - h * 0.14, x - w * 0.28, base - h * 0.05);
    c.lineTo(x + w * 0.28, base - h * 0.05);
    c.bezierCurveTo(x + w * 0.42, base - h * 0.14, x + w * 0.56, base - h * 0.5, x + w * 0.46, base - h * 0.88);
    c.closePath();
  };
  shape();
  pen.fill(c, look.pot, x - w / 2, w, 0.5);
  c.save();
  shape();
  c.clip();
  pen.bar(c, x - w, base - h * 0.66, w * 2, h * 0.05, look.band);
  pen.bar(c, x - w, base - h * 0.34, w * 2, h * 0.05, look.band);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const px = x - w * 0.42 + (w * 0.84 * i) / (n - 1);
    path(c, [[px, base - h * 0.6], [px + w * 0.055, base - h * 0.475], [px, base - h * 0.35], [px - w * 0.055, base - h * 0.475]]);
    pen.flat(c, look.band);
  }
  c.fillStyle = css(WHITE, 0.32);
  c.beginPath();
  c.ellipse(x + w * 0.27, base - h * 0.5, w * 0.045, h * 0.28, -0.08, 0, Math.PI * 2);
  c.fill();
  c.restore();
  shape();
  pen.stroke(c, look.pot);
  pen.box(c, x - w * 0.54, base - h, w * 1.08, h * 0.15, mix(look.pot, WHITE, 0.16), 5);
}

/**
 * A giant tree in a pot, for the forest indoors. kind 0 is a round crown, 1 a palm-like fan, 2 a tall clipped tree in
 * three balls. h is the whole height, potH the pot's.
 */
export function giantPotTree(c: C, pen: Pen, x: number, base: number, h: number, potH: number, kind: 0 | 1 | 2, look: PotLook, seed: number): void {
  const mouth = base - potH + 2;
  const top = base - h;
  const potW = potH * 1.12;
  const tones = look.leaves.map((t) => pen.tone(t));
  const [dark, light] = [pen.tone(0x4a3044), pen.tone(0xb08068)];
  const fruit = (list: Pts): void => {
    if (look.fruit !== undefined) for (const [fx, fy] of list) pen.dot(c, fx, fy, h * 0.014, h * 0.014, look.fruit);
  };
  if (kind === 1) {
    limb(c, x, mouth + 4, h * 0.075, x + h * 0.03, top + h * 0.3, h * 0.045, h * 0.035, dark, light);
    // Broad leaves in a fan, back ones first.
    for (const [row, k] of [[0, 1.08], [1, 0.94], [2, 0.74]] as const) for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.06 + (0.88 * (i + row * 0.33)) / 6.8);
      const long = h * 0.36 * k;
      const [sx, sy] = [x + h * 0.03, top + h * 0.3];
      const [ex, ey] = [sx + Math.cos(a) * long, sy + Math.sin(a) * long * 0.78 + long * 0.1 + Math.abs(Math.cos(a)) * long * 0.24];
      const [mx, my] = [sx + Math.cos(a) * long * 0.55, sy + Math.sin(a) * long * 0.96];
      const fat = h * 0.052;
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(mx - Math.sin(a) * fat, my + Math.cos(a) * fat - fat, ex, ey);
      c.quadraticCurveTo(mx + Math.sin(a) * fat, my - Math.cos(a) * fat + fat, sx, sy);
      c.closePath();
      c.fillStyle = gradient(c, sx, sy, ex, ey, [[0, tones[row]], [1, tones[Math.min(3, row + 1)]]]);
      c.fill();
      c.strokeStyle = css(mix(tones[0], DEEP, 0.3), 0.7);
      c.lineWidth = 1.4;
      c.stroke();
      c.strokeStyle = css(tones[Math.min(3, row + 1)], 0.8);
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(mx, my, ex, ey);
      c.stroke();
    }
    fruit([[x - h * 0.02, top + h * 0.33], [x + h * 0.06, top + h * 0.34], [x + h * 0.02, top + h * 0.36]]);
  } else if (kind === 2) {
    limb(c, x, mouth + 4, h * 0.05, x, top + h * 0.1, h * 0.03, 2, dark, light);
    for (const [t, r] of [[0.13, 0.115], [0.34, 0.145], [0.575, 0.17]] as const) {
      const [y, q] = [top + h * t, h * r];
      circle(c, x, y, q * 1.05, css(mix(tones[0], DEEP, 0.3)));
      foliage(c, [[x, y, q], [x - q * 0.45, y + q * 0.2, q * 0.6], [x + q * 0.45, y + q * 0.1, q * 0.6]], tones, seed + Math.round(t * 50), Math.max(2.4, h * 0.014));
    }
    fruit([[x - h * 0.1, top + h * 0.56], [x + h * 0.08, top + h * 0.62], [x + h * 0.03, top + h * 0.35], [x - h * 0.05, top + h * 0.14]]);
  } else {
    limb(c, x, mouth + 4, h * 0.085, x + h * 0.015, top + h * 0.34, h * 0.05, h * 0.03, dark, light);
    limb(c, x, top + h * 0.5, h * 0.04, x - h * 0.16, top + h * 0.3, 5, -4, dark, light);
    limb(c, x, top + h * 0.46, h * 0.04, x + h * 0.18, top + h * 0.28, 5, 4, dark, light);
    const crown: Pts = [[0, 0.17], [-0.17, 0.25], [0.17, 0.24], [-0.08, 0.34], [0.1, 0.34], [-0.25, 0.35], [0.25, 0.34]];
    for (const [dx, t] of crown) circle(c, x + dx * h, top + t * h, h * 0.13, css(mix(tones[0], DEEP, 0.35)));
    foliage(c, crown.map(([dx, t], i) => [x + dx * h, top + t * h, h * (i ? 0.115 : 0.145)] as const), tones, seed, Math.max(2.6, h * 0.0155));
    fruit([[x - h * 0.2, top + h * 0.3], [x - h * 0.05, top + h * 0.2], [x + h * 0.12, top + h * 0.28], [x + h * 0.22, top + h * 0.38], [x - h * 0.12, top + h * 0.4]]);
  }
  bigPot(c, pen, x, base, potW, potH, look);
  // Moss and leaves at the lip of the pot.
  foliage(c, [[x - potW * 0.34, mouth, potW * 0.09], [x - potW * 0.12, mouth - 2, potW * 0.1], [x + potW * 0.14, mouth - 1, potW * 0.1], [x + potW * 0.36, mouth, potW * 0.08]], tones, seed + 9, Math.max(2, h * 0.012));
}

/** A gargoyle nobody could be afraid of: round, chubby, tongue out. (x, y) is where it sits. */
export function gargoyle(c: C, pen: Pen, x: number, y: number, s: number, colour = 0x9a96b0, mood = 0): void {
  for (const d of [-1, 1]) {
    // Wings far too small to fly with.
    pen.poly(c, [[x + d * s * 0.28, y - s * 0.62], [x + d * s * 0.62, y - s * 0.86], [x + d * s * 0.58, y - s * 0.6], [x + d * s * 0.68, y - s * 0.5], [x + d * s * 0.3, y - s * 0.38]], mix(colour, 0x6a6a94, 0.3));
    pen.oval(c, x + d * s * 0.24, y - s * 0.07, s * 0.17, s * 0.09, colour);
  }
  pen.oval(c, x, y - s * 0.34, s * 0.36, s * 0.32, colour);
  pen.oval(c, x, y - s * 0.26, s * 0.22, s * 0.2, mix(colour, WHITE, 0.3));
  for (const d of [-1, 1]) pen.poly(c, [[x + d * s * 0.16, y - s * 0.96], [x + d * s * 0.4, y - s * 1.1], [x + d * s * 0.36, y - s * 0.78]], colour);
  pen.oval(c, x, y - s * 0.76, s * 0.33, s * 0.27, mix(colour, WHITE, 0.08));
  const ink = 0x3a3458;
  for (const d of [-1, 1]) {
    pen.dot(c, x + d * s * 0.13, y - s * 0.82, s * 0.085, s * 0.095, 0xfbf8ff);
    pen.dot(c, x + d * s * 0.13 + (mood === 1 ? d * -0.03 * s : s * 0.02), y - s * 0.81, s * 0.042, s * 0.05, ink);
    pen.dot(c, x + d * s * 0.23, y - s * 0.68, s * 0.055, s * 0.035, 0xf0a0b4, 0.8);
  }
  c.strokeStyle = css(pen.tone(ink));
  c.lineWidth = Math.max(1.2, s * 0.035);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x, y - s * 0.7, s * 0.13, 0.25, Math.PI - 0.25);
  c.stroke();
  if (mood !== 1) {
    pen.oval(c, x + s * 0.05, y - s * 0.545, s * 0.055, s * 0.075, 0xe8788c);
  }
  if (mood === 2) {
    // A party hat.
    pen.poly(c, [[x - s * 0.15, y - s * 0.98], [x + s * 0.02, y - s * 1.36], [x + s * 0.17, y - s * 0.98]], ROSE);
    pen.oval(c, x + s * 0.02, y - s * 1.36, s * 0.06, s * 0.06, CREAM);
  } else pen.dot(c, x, y - s * 1.02, s * 0.05, s * 0.03, LEAF[2]);
}
