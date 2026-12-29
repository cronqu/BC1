/**
 * Pictures for safe climbing, drawn in code (see the style sheet in style.ts): the low rail on a tower's
 * outer edges, and the warm winged bubble that catches a long fall.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, circle, css, ellipse, gradient, roundRect, type C } from './canvas';
import { edge, lighten, PALETTES, shade, STYLE, type ThemeId } from './style';

/** How far the rail's decorative bars reach back over its ledge. */
const BARS = 26;

function post(c: C, x: number, top: number, w: number, h: number, colour: number): void {
  roundRect(c, x, top, w, h, 3);
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, lighten(colour)], [0.5, colour], [1, shade(colour)]]);
  c.fill();
  c.strokeStyle = css(edge(colour));
  c.lineWidth = STYLE.thinOutline;
  c.stroke();
}

/**
 * A short railing that ends a ledge: a firm post at the very end (what blocks the way) and two bars
 * running a little way back to a slim post. `inward` is 1 when the ledge lies to the right.
 */
export function railTexture(scene: Phaser.Scene, theme: ThemeId, inward: 1 | -1): string {
  const { railWidth: w, railHeight: h } = CONFIG.climb;
  const wide = w + BARS;
  return canvasTexture(scene, `climb-rail-${theme}-${inward > 0 ? 'left' : 'right'}`, wide, h + 8, (c) => {
    const p = PALETTES[theme];
    if (inward < 0) {
      c.translate(wide, 0);
      c.scale(-1, 1);
    }
    const foot = h + 8;
    post(c, wide - 6, foot - h + 8, 5, h - 8, p.wood);
    for (const y of [foot - h + 10, foot - h + 25]) {
      roundRect(c, w - 4, y, BARS + 3, 6, 3);
      c.fillStyle = gradient(c, 0, y, 0, y + 6, [[0, lighten(p.wood, 0.4)], [1, shade(p.wood)]]);
      c.fill();
      c.strokeStyle = css(edge(p.wood));
      c.lineWidth = 1.5;
      c.stroke();
    }
    post(c, 1, foot - h, w - 2, h, p.wood);
    // A cap in the colour of the ground: snow, sand, grass or felt.
    ellipse(c, w / 2, foot - h, w / 2 + 1, 5, css(p.groundTop));
    ellipse(c, w / 2 - 1, foot - h - 1.5, w / 2 - 2, 2.5, css(lighten(p.groundTop, 0.5)));
  });
}

// Warm peach and cream, with little white wings, so it is never taken for the blue bubble shield.
// No coin gold and no hazard red.
const BUBBLE = { rim: 0xffe4bd, deep: 0xf29a62, glow: 0xffc6a0, shine: 0xffffff, wing: 0xfffaf2 };
const WING = 20; // how far the wings reach out past the bubble

/** Three round feathers on one side of the bubble. `side` is -1 for the left wing, 1 for the right. */
function wing(c: C, x: number, y: number, side: 1 | -1): void {
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  for (const [dx, dy, rx, ry, turn] of [[10, -9, 12, 5.5, -0.55], [9, -1, 11, 5, -0.2], [6, 6, 8, 4.5, 0.15]]) {
    c.beginPath();
    c.ellipse(dx, dy, rx, ry, turn, 0, Math.PI * 2);
    c.fillStyle = css(BUBBLE.wing);
    c.fill();
    c.strokeStyle = css(edge(BUBBLE.deep));
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}

/** A warm winged bubble, clear in the middle so the hero shows through. */
export function rescueBubbleTexture(scene: Phaser.Scene): string {
  const r = CONFIG.climb.bubbleRadius;
  const size = r * 2 + 8;
  return canvasTexture(scene, 'climb-bubble', size + WING * 2, size, (c) => {
    const m = size / 2;
    const mx = m + WING;
    wing(c, mx - r + 2, m, -1);
    wing(c, mx + r - 2, m, 1);
    const fill = c.createRadialGradient(mx, m, r * 0.3, mx, m, r);
    fill.addColorStop(0, css(BUBBLE.rim, 0.08));
    fill.addColorStop(0.7, css(BUBBLE.glow, 0.28));
    fill.addColorStop(1, css(BUBBLE.deep, 0.62));
    circle(c, mx, m, r, fill);
    c.strokeStyle = css(BUBBLE.rim, 0.98);
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(mx, m, r, 0, Math.PI * 2);
    c.stroke();
    c.lineCap = 'round';
    c.strokeStyle = css(BUBBLE.shine, 0.9);
    c.lineWidth = 4;
    c.beginPath();
    c.arc(mx, m, r - 7, Math.PI * 1.08, Math.PI * 1.42);
    c.stroke();
    circle(c, mx + r * 0.45, m + r * 0.5, 3, css(BUBBLE.shine, 0.75));
  });
}
