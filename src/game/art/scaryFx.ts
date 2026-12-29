/**
 * Pictures for the Scary world's mechanics, drawn in code (see the style sheet in style.ts): the soft
 * light used to lift the dark, lantern posts, and three silly ghosts in bedsheets. Everything here is
 * round, soft and funny. Nothing is meant to frighten, and no coin gold or hazard colours are used.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { eraseAt } from '../level/darkPlan';
import { canvasTexture, circle, css, ellipse, glow, gradient, roundRect, type C } from './canvas';
import { edge, lighten, STYLE } from './style';
import { lightRim } from './tiers';

export const LIGHT_SIZE = 256;

/** A round soft light: full in the middle, gone at the rim. Stretched to any size. */
export function lightTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'scary-light', LIGHT_SIZE, LIGHT_SIZE, (c) => {
    const mid = LIGHT_SIZE / 2;
    const g = c.createRadialGradient(mid, mid, 0, mid, mid, mid);
    const core = CONFIG.dark.core;
    g.addColorStop(0, css(0xffffff, 1));
    for (let i = 0; i <= 10; i++) {
      const at = core + ((1 - core) * i) / 10;
      g.addColorStop(at, css(0xffffff, eraseAt(at)));
    }
    circle(c, mid, mid, mid, g);
  });
}

// ----- Lanterns -----

const IRON = 0x4a3f78;
const GLASS_DARK = 0x5a6aa8;

/** The size of a lantern post. Its flame is CONFIG.dark.lanternHeight above the foot. */
export const LANTERN_SIZE = { w: 40, h: 82 };

function lanternHead(c: C, x: number, y: number, w: number, h: number, lit: boolean): void {
  const line = (): void => {
    c.lineWidth = 2;
    c.strokeStyle = css(edge(IRON, 0.6));
    c.stroke();
  };
  // Glass.
  roundRect(c, x - w / 2, y - h / 2, w, h, w * 0.34);
  c.fillStyle = lit
    ? gradient(c, 0, y - h / 2, 0, y + h / 2, [[0, 0xfff6e2], [1, STYLE.lamplight]])
    : gradient(c, 0, y - h / 2, 0, y + h / 2, [[0, lighten(GLASS_DARK, 0.25)], [1, GLASS_DARK]]);
  c.fill();
  line();
  // A small friendly flame, or its wick.
  if (lit) {
    ellipse(c, x, y + h * 0.08, w * 0.15, h * 0.27, css(0xffffff, 0.95));
  } else {
    ellipse(c, x - w * 0.2, y - h * 0.18, w * 0.09, h * 0.18, css(0xdfe8ff, 0.7));
    c.fillStyle = css(edge(IRON, 0.6));
    c.fillRect(x - 1, y + h * 0.16, 2, h * 0.2);
  }
  // Frame, cap and base.
  c.fillStyle = css(edge(IRON, 0.3));
  c.fillRect(x - 1, y - h / 2, 2, 3);
  for (const [top, wide, tall] of [[y - h / 2 - 5, w + 8, 7], [y + h / 2 - 1, w + 4, 6]] as const) {
    roundRect(c, x - wide / 2, top, wide, tall, 3);
    c.fillStyle = gradient(c, 0, top, 0, top + tall, [[0, lighten(IRON, 0.3)], [1, IRON]]);
    c.fill();
    line();
  }
  c.beginPath();
  c.arc(x, y - h / 2 - 8, 3, 0, Math.PI * 2);
  c.fillStyle = css(IRON);
  c.fill();
  line();
}

/** A lantern on its post, standing on its foot. */
export function lanternTexture(scene: Phaser.Scene, lit: boolean): string {
  const { w, h } = LANTERN_SIZE;
  return canvasTexture(scene, `scary-lantern-${lit ? 'lit' : 'dark'}`, w, h, (c) => {
    const x = w / 2;
    const flame = h - CONFIG.dark.lanternHeight;
    roundRect(c, x - 3.5, flame + 10, 7, h - flame - 12, 3);
    c.fillStyle = gradient(c, x - 4, 0, x + 4, 0, [[0, lighten(IRON, 0.3)], [1, edge(IRON, 0.3)]]);
    c.fill();
    roundRect(c, x - 10, h - 8, 20, 8, 3);
    c.fillStyle = css(IRON);
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = css(edge(IRON, 0.6));
    c.stroke();
    lanternHead(c, x, flame, 20, 24, lit);
  });
}

/** The little lantern a racer carries. */
export function handLanternTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'scary-hand-lantern', 24, 30, (c) => {
    glow(c, 12, 17, 12, STYLE.lamplight, 0.55);
    c.strokeStyle = css(IRON);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(12, 9, 5, Math.PI, 0);
    c.stroke();
    lanternHead(c, 12, 18, 11, 13, true);
  });
}

// ----- Ghosts -----

export type GhostPose = 'float' | 'tongue' | 'shy';
export const GHOST_SIZE = { w: 60, h: 68 };

const SHEET = 0xf1ecff;
const SHADE = 0xb9a8e6;
const PUPIL = 0x2a2260;
const BLUSH = 0xff9ec0;

function sheetBody(c: C): void {
  c.beginPath();
  c.moveTo(12, 58);
  c.bezierCurveTo(12, 40, 11, 17, 30, 16);
  c.bezierCurveTo(49, 17, 48, 40, 48, 58);
  // A wavy hem, three soft scallops.
  c.quadraticCurveTo(44, 67, 39, 60);
  c.quadraticCurveTo(34.5, 54, 30, 61);
  c.quadraticCurveTo(25.5, 68, 21, 60);
  c.quadraticCurveTo(16, 54, 12, 58);
  c.closePath();
}

function arm(c: C, x: number, y: number, angle: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  ellipse(c, 0, 0, 8, 4.6, css(SHEET));
  c.lineWidth = 1.8;
  c.strokeStyle = css(edge(SHADE, 0.45));
  c.stroke();
  c.restore();
}

function face(c: C, pose: GhostPose): void {
  const shy = pose === 'shy';
  for (const x of [23, 37]) {
    ellipse(c, x, 33, 6, 7.2, css(STYLE.white));
    c.lineWidth = 1.5;
    c.strokeStyle = css(edge(SHADE, 0.45));
    c.stroke();
    // Sheepish eyes look down and away.
    ellipse(c, x + (shy ? -2 : 0.5), 33 + (shy ? 3 : 1), 3.2, shy ? 2.8 : 3.9, css(PUPIL));
    circle(c, x + (shy ? -1 : 1.8), shy ? 35 : 31.8, 1.3, css(STYLE.white));
  }
  if (shy) {
    // Eyelids half down, rosy cheeks and a wobbly mouth.
    for (const x of [23, 37]) {
      c.beginPath();
      c.ellipse(x, 33, 6, 7.2, 0, Math.PI, 0);
      c.closePath();
      c.fillStyle = css(SHEET);
      c.fill();
      c.beginPath();
      c.moveTo(x - 6, 33);
      c.lineTo(x + 6, 33);
      c.lineWidth = 1.6;
      c.strokeStyle = css(edge(SHADE, 0.55));
      c.stroke();
    }
    for (const x of [17, 43]) ellipse(c, x, 42, 4.6, 3, css(BLUSH, 0.85));
    c.strokeStyle = css(PUPIL);
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(24, 46);
    c.quadraticCurveTo(27, 43, 30, 46);
    c.quadraticCurveTo(33, 49, 36, 46);
    c.stroke();
    return;
  }
  for (const x of [17, 43]) ellipse(c, x, 41, 3.6, 2.4, css(BLUSH, 0.55));
  if (pose === 'tongue') {
    // A big cheeky grin with the tongue out.
    c.beginPath();
    c.moveTo(22, 42);
    c.quadraticCurveTo(30, 45, 38, 42);
    c.quadraticCurveTo(36, 51, 30, 51);
    c.quadraticCurveTo(24, 51, 22, 42);
    c.closePath();
    c.fillStyle = css(PUPIL);
    c.fill();
    c.beginPath();
    c.moveTo(27, 47);
    c.lineTo(37, 47);
    c.quadraticCurveTo(38, 58, 32.5, 58);
    c.quadraticCurveTo(26.5, 58, 27, 47);
    c.fillStyle = css(BLUSH);
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = css(edge(BLUSH, 0.4));
    c.stroke();
    c.beginPath();
    c.moveTo(32, 49);
    c.lineTo(32.3, 54);
    c.stroke();
    return;
  }
  c.strokeStyle = css(PUPIL);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(25, 44);
  c.quadraticCurveTo(30, 49, 35, 44);
  c.stroke();
}

/** What each of the three wears. */
function dress(c: C, variant: number): void {
  const outline = (colour: number): void => {
    c.lineWidth = 1.8;
    c.lineJoin = 'round';
    c.strokeStyle = css(edge(colour, 0.45));
    c.stroke();
  };
  if (variant === 0) {
    // A striped nightcap that flops to one side.
    const cap = (): void => {
      c.beginPath();
      c.moveTo(17, 21);
      c.bezierCurveTo(19, 3, 40, 1, 52, 15);
      c.bezierCurveTo(45, 12, 43, 15, 43, 21);
      c.quadraticCurveTo(30, 15, 17, 21);
      c.closePath();
    };
    cap();
    c.fillStyle = css(0x3fb6b0);
    c.fill();
    c.save();
    cap();
    c.clip();
    c.fillStyle = css(0xd6f6ef);
    for (const x of [22, 33, 44]) {
      c.save();
      c.translate(x, 12);
      c.rotate(0.5);
      c.fillRect(-2.5, -14, 5, 30);
      c.restore();
    }
    c.restore();
    cap();
    outline(0x3fb6b0);
    circle(c, 52, 17, 4.4, css(STYLE.white));
    c.beginPath();
    c.arc(52, 17, 4.4, 0, Math.PI * 2);
    outline(SHADE);
  } else if (variant === 1) {
    // A big bow and a curl of hair.
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(39, 17);
      c.quadraticCurveTo(39 + side * 13, 6, 39 + side * 11, 17);
      c.quadraticCurveTo(39 + side * 12, 27, 39, 19);
      c.closePath();
      c.fillStyle = css(0xe57fc4);
      c.fill();
      outline(0xe57fc4);
    }
    circle(c, 39, 18, 3.6, css(lighten(0xe57fc4, 0.3)));
    c.beginPath();
    c.arc(39, 18, 3.6, 0, Math.PI * 2);
    outline(0xe57fc4);
    c.beginPath();
    c.moveTo(27, 17);
    c.quadraticCurveTo(20, 6, 28, 7);
    c.quadraticCurveTo(33, 9, 28, 12);
    outline(SHADE);
  } else {
    // A very small top hat, worn crooked.
    c.save();
    c.translate(24, 17);
    c.rotate(-0.28);
    roundRect(c, -8, -15, 16, 15, 3);
    c.fillStyle = css(0x6a4aa8);
    c.fill();
    outline(0x6a4aa8);
    c.fillStyle = css(0x8fe0d0);
    c.fillRect(-8, -6, 16, 4);
    roundRect(c, -13, -2, 26, 5, 2.5);
    c.fillStyle = css(0x6a4aa8);
    c.fill();
    outline(0x6a4aa8);
    c.restore();
  }
}

/** One of the three ghosts, in one of three moods. */
export function ghostTexture(scene: Phaser.Scene, variant: number, pose: GhostPose): string {
  const { w, h } = GHOST_SIZE;
  return canvasTexture(scene, `scary-ghost-${variant}-${pose}`, w, h, (c) => {
    // Little arms behind the sheet: up and waving when cheeky, held together when shy.
    if (pose !== 'shy') {
      arm(c, 11, pose === 'tongue' ? 37 : 44, pose === 'tongue' ? 0.6 : -0.35);
      arm(c, 49, pose === 'tongue' ? 37 : 44, pose === 'tongue' ? -0.6 : 0.35);
    }
    sheetBody(c);
    c.fillStyle = gradient(c, 40, 16, 18, 62, [[0, STYLE.white], [0.5, SHEET], [1, SHADE]]);
    c.fill();
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.strokeStyle = css(edge(SHADE, 0.45));
    c.stroke();
    face(c, pose);
    if (pose === 'shy') {
      arm(c, 24, 53, 0.45);
      arm(c, 36, 53, -0.45);
    }
    dress(c, variant);
    lightRim(c, STYLE.warning);
  });
}

/** A four-pointed twinkle for the tell, before a ghost turns solid. */
export function shimmerTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'scary-shimmer', 20, 20, (c) => {
    const star = (r: number, colour: number): void => {
      c.fillStyle = css(colour);
      c.beginPath();
      c.moveTo(10, 10 - r);
      c.quadraticCurveTo(10, 10, 10 + r, 10);
      c.quadraticCurveTo(10, 10, 10, 10 + r);
      c.quadraticCurveTo(10, 10, 10 - r, 10);
      c.quadraticCurveTo(10, 10, 10, 10 - r);
      c.fill();
    };
    star(10, 0x9ff0e4);
    star(5.5, 0xffffff);
  });
}
