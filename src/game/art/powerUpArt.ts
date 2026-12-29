/**
 * Pictures for the power-ups, drawn in code (see the style sheet in style.ts): one badge for each,
 * the hero's bubble shield, and the sparkle that goes with a coin the magnet is pulling.
 * No coin gold and no hazard colours. Each badge has its own round colour and shape, so a child
 * can tell them apart without reading.
 */
import type Phaser from 'phaser';
import type { PowerUpId } from '../../rules/powerUps';
import { canvasTexture, circle, css, ellipse, gradient, path, roundRect, type C } from './canvas';
import { edge, lighten, STYLE } from './style';

/** The disc behind each icon. */
const DISC: Record<PowerUpId, number> = {
  bigLantern: 0x2c3a86,
  grip: 0x3f7fd0,
  shield: 0x35a9c4,
  sandShoes: 0xa0684a,
  goggles: 0x7c4f8c,
  spring: 0x3fa05a,
  magnet: 0x5468c0,
  bigLeaf: 0x2f8f8a,
  cloudBoots: 0x8f74e0,
  quickClimb: 0xb8568c,
};

const PALE = 0xf6f8fc;

/** Fills and outlines the path that `shape` traces. */
function part(c: C, shape: () => void, fill: number, width = 2): void {
  shape();
  c.fillStyle = css(fill);
  c.fill();
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.strokeStyle = css(edge(fill, 0.65));
  c.stroke();
}

function line(c: C, points: [number, number][], colour: number, width: number): void {
  c.strokeStyle = css(colour);
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

/** A boot seen from the side, toe to the right, in a 44 by 44 square. */
const boot = (c: C, lift = 0): (() => void) => () =>
  path(c, [[13, 10 - lift], [23, 10 - lift], [23, 21 - lift], [33, 24 - lift], [35, 30 - lift], [13, 30 - lift]]);

const ICONS: Record<PowerUpId, (c: C) => void> = {
  quickClimb(c) {
    // A climbing glove reaching up, with little speed lines under it.
    for (const [x, y] of [[16, 9], [21, 7], [26, 8], [31, 11]] as const) part(c, () => roundRect(c, x - 2.3, y, 4.6, 14, 2.3), 0x8fe0d0, 1.4);
    part(c, () => roundRect(c, 8, 18, 9, 5.5, 2.7), 0x8fe0d0, 1.4);
    part(c, () => roundRect(c, 13.5, 17, 20, 13, 5), 0x8fe0d0);
    part(c, () => roundRect(c, 15, 28, 17, 5, 2), PALE, 1.4);
    for (const [x, y] of [[17, 36], [23.5, 35], [30, 36]] as const) line(c, [[x, y], [x, y + 4]], PALE, 1.8);
  },
  bigLantern(c) {
    // A lantern with a wide ring of light round it.
    circle(c, 22, 24, 17, css(0xffe9c4, 0.28));
    circle(c, 22, 24, 12, css(0xffe9c4, 0.32));
    line(c, [[17, 14], [17, 10], [22, 7], [27, 10], [27, 14]], PALE, 2);
    part(c, () => roundRect(c, 14, 13, 16, 5, 2), 0x8f74c8, 1.6);
    part(c, () => roundRect(c, 15, 18, 14, 15, 5), 0xffb48a, 1.8);
    ellipse(c, 22, 26, 3, 5, css(PALE));
    part(c, () => roundRect(c, 13, 33, 18, 5, 2), 0x8f74c8, 1.6);
    for (const [x0, y0, x1, y1] of [[5, 25, 9, 25], [35, 25, 39, 25], [8, 13, 11, 16], [33, 16, 36, 13]] as const) line(c, [[x0, y0], [x1, y1]], PALE, 1.8);
  },
  grip(c) {
    part(c, boot(c), 0xe8689a);
    for (const x of [15, 21, 27, 33]) part(c, () => path(c, [[x - 3, 30], [x + 2, 30], [x - 0.5, 36]]), PALE, 1.4);
    line(c, [[15, 15], [21, 15]], PALE, 2);
  },
  shield(c) {
    circle(c, 22, 22, 13, css(0xbdf0ff, 0.55));
    c.strokeStyle = css(PALE);
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(22, 22, 13, 0, Math.PI * 2);
    c.stroke();
    ellipse(c, 17, 17, 4.5, 2.8, css(PALE, 0.95));
    circle(c, 27, 28, 1.8, css(PALE, 0.95));
  },
  sandShoes(c) {
    // A wide flat shoe resting on top of the sand.
    part(c, () => roundRect(c, 7, 24, 30, 7, 3.5), 0x6fc7b4);
    part(c, () => path(c, [[14, 14], [22, 14], [23, 19], [30, 21], [31, 24], [14, 24]]), 0xf0d2a0);
    line(c, [[9, 36], [15, 34], [22, 36], [29, 34], [35, 36]], 0xf0d2a0, 2.5);
  },
  goggles(c) {
    line(c, [[6, 20], [10, 21]], PALE, 3);
    line(c, [[34, 21], [38, 20]], PALE, 3);
    for (const x of [15, 29]) {
      part(c, () => roundRect(c, x - 7, 16, 14, 13, 6), 0xf0d2a0, 2);
      part(c, () => roundRect(c, x - 4, 19, 8, 7, 3.5), 0x8fe0f0, 1.4);
      circle(c, x - 1.5, 21, 1.4, css(PALE));
    }
  },
  spring(c) {
    part(c, boot(c, 6), 0x8fe07a);
    line(c, [[14, 26], [32, 29], [14, 32], [32, 35], [16, 37]], PALE, 2.4);
  },
  magnet(c) {
    // A horseshoe magnet, teal with pale tips, and three little pull marks.
    const u = (): void => {
      c.beginPath();
      c.moveTo(12, 30);
      c.lineTo(12, 20);
      c.arc(22, 20, 10, Math.PI, 0);
      c.lineTo(32, 30);
      c.lineTo(26, 30);
      c.lineTo(26, 20);
      c.arc(22, 20, 4, 0, Math.PI, true);
      c.lineTo(18, 30);
      c.closePath();
    };
    part(c, u, 0x6fd6c4);
    for (const x of [12, 26]) part(c, () => roundRect(c, x, 27, 6, 5, 1), PALE, 1.4);
    for (const x of [15, 22, 29]) line(c, [[x, 35], [x, 38]], PALE, 1.8);
  },
  bigLeaf(c) {
    part(c, () => {
      c.beginPath();
      c.moveTo(6, 25);
      c.quadraticCurveTo(10, 6, 22, 7);
      c.quadraticCurveTo(34, 6, 38, 25);
      c.quadraticCurveTo(30, 18, 22, 24);
      c.quadraticCurveTo(14, 18, 6, 25);
      c.closePath();
    }, 0x8fd860);
    line(c, [[22, 9], [22, 23]], 0xd9f5a8, 1.6);
    line(c, [[11, 24], [20, 36]], 0x3f7a46, 1.6);
    line(c, [[33, 24], [24, 36]], 0x3f7a46, 1.6);
  },
  cloudBoots(c) {
    part(c, boot(c, 4), 0xbfa8ff);
    for (const [x, y, r] of [[13, 32, 5], [21, 34, 6], [30, 32, 5.5]] as const) circle(c, x, y, r, css(PALE));
    c.fillStyle = css(PALE);
    c.fillRect(13, 30, 18, 6);
  },
};

/** A round badge with the power-up's picture, `size` pixels across. */
export function badgeTexture(scene: Phaser.Scene, id: PowerUpId, size: number): string {
  return canvasTexture(scene, `powerup-${id}-${size}`, size, size, (c) => {
    const colour = DISC[id];
    c.scale(size / 44, size / 44);
    circle(c, 22, 22, 21, gradient(c, 0, 2, 0, 42, [[0, lighten(colour, 0.22)], [1, edge(colour, 0.25)]]));
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(22, 22, 21, 0, Math.PI * 2);
    c.stroke();
    ICONS[id](c);
  });
}

/** The bubble around the hero: clear in the middle, so the hero's face stays easy to see. */
export function bubbleTexture(scene: Phaser.Scene): string {
  const size = 68;
  return canvasTexture(scene, 'powerup-bubble', size, size, (c) => {
    const mid = size / 2;
    const fill = c.createRadialGradient(mid, mid, 8, mid, mid, mid - 2);
    fill.addColorStop(0, css(0xbdf0ff, 0));
    fill.addColorStop(0.7, css(0x8fe0ff, 0.14));
    fill.addColorStop(1, css(0x8fe0ff, 0.45));
    circle(c, mid, mid, mid - 2, fill);
    c.strokeStyle = css(0xe6fbff, 0.95);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(mid, mid, mid - 2, 0, Math.PI * 2);
    c.stroke();
    ellipse(c, mid - 14, mid - 17, 8, 4.5, css(PALE, 0.8));
    circle(c, mid + 16, mid + 15, 2.6, css(PALE, 0.8));
  });
}

/** A small four-pointed twinkle that rides along with a pulled coin. */
export function magnetSparkleTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'powerup-sparkle', 18, 18, (c) => {
    const star = (r: number, colour: number): void => {
      c.fillStyle = css(colour);
      c.beginPath();
      c.moveTo(9, 9 - r);
      c.quadraticCurveTo(9, 9, 9 + r, 9);
      c.quadraticCurveTo(9, 9, 9, 9 + r);
      c.quadraticCurveTo(9, 9, 9 - r, 9);
      c.quadraticCurveTo(9, 9, 9, 9 - r);
      c.fill();
    };
    star(9, 0x6fd6c4);
    star(5, PALE);
  });
}
