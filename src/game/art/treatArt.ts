/** The two things the shop at the portal sells for Maya: a dog treat and a wheel of cheese, drawn in code. */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, gradient, type C } from './canvas';
import { edge, lighten, shade, STYLE } from './style';

const TURN = Math.PI * 2;

/** The outline of a bone biscuit lying level, about 52 by 30, middle at (0, 0). */
function bone(c: C): void {
  c.beginPath();
  c.moveTo(-14, -6);
  c.lineTo(14, -6);
  c.arc(19, -7.5, 7.5, Math.PI * 0.94, Math.PI * 0.36);
  c.arc(19, 7.5, 7.5, -Math.PI * 0.36, -Math.PI * 0.94);
  c.lineTo(-14, 6);
  c.arc(-19, 7.5, 7.5, -Math.PI * 0.06, -Math.PI * 0.64);
  c.arc(-19, -7.5, 7.5, Math.PI * 0.64, Math.PI * 0.06);
  c.closePath();
}

/** A dog treat, `size` pixels square. */
export function treatTexture(scene: Phaser.Scene, size = 48): string {
  return canvasTexture(scene, `maya-treat-${size}`, size, size, (c) => {
    const biscuit = 0xd99a52;
    c.scale(size / 60, size / 60);
    c.translate(30, 30);
    c.rotate(-0.55);
    bone(c);
    c.lineJoin = 'round';
    c.strokeStyle = css(edge(biscuit, 0.65));
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = gradient(c, 0, -15, 0, 15, [[0, lighten(biscuit, 0.45)], [0.5, biscuit], [1, shade(biscuit, 0.18)]]);
    c.fill();
    for (const [x, y] of [[-9, -1], [0, 2], [9, -1], [-19, -7], [19, 7]] as const) circle(c, x, y, 1.6, css(shade(biscuit, 0.45)));
  });
}

/** A wheel of cheese with a wedge cut out of it, `size` pixels square. */
export function cheeseTexture(scene: Phaser.Scene, size = 48): string {
  return canvasTexture(scene, `maya-cheese-${size}`, size, size, (c) => {
    const cheese = 0xffcb45;
    const rind = 0xd8463c;
    c.scale(size / 60, size / 60);
    c.lineJoin = 'round';
    const line = (): void => {
      c.strokeStyle = css(STYLE.ink);
      c.lineWidth = 2.6;
      c.stroke();
    };
    // The side of the wheel, then its top, both with the wedge missing at the front right.
    const top = 24;
    const depth = 15;
    const [rx, ry] = [26, 14];
    const from = 0.12 * Math.PI;
    const to = 0.42 * Math.PI;
    const at = (a: number, down = 0): [number, number] => [30 + Math.cos(a) * rx, top + down + Math.sin(a) * ry];
    const side = (a0: number, a1: number): void => {
      c.beginPath();
      c.ellipse(30, top, rx, ry, 0, a0, a1);
      c.ellipse(30, top + depth, rx, ry, 0, a1, a0, true);
      c.closePath();
      c.fillStyle = gradient(c, 4, 0, 56, 0, [[0, shade(rind, 0.2)], [0.45, lighten(rind, 0.2)], [1, shade(rind, 0.3)]]);
      c.fill();
      line();
    };
    side(0, from);
    side(to, Math.PI);
    // The two cut faces inside the gap.
    for (const a of [from, to]) {
      c.beginPath();
      c.moveTo(30, top);
      c.lineTo(...at(a));
      c.lineTo(...at(a, depth));
      c.lineTo(30, top + depth);
      c.closePath();
      c.fillStyle = css(a === from ? lighten(cheese, 0.35) : shade(cheese, 0.12));
      c.fill();
      line();
    }
    c.beginPath();
    c.moveTo(30, top);
    c.ellipse(30, top, rx, ry, 0, to, from + TURN);
    c.closePath();
    c.fillStyle = gradient(c, 8, 10, 52, 40, [[0, lighten(cheese, 0.55)], [0.55, cheese], [1, shade(cheese, 0.08)]]);
    c.fill();
    line();
    for (const [x, y, r] of [[19, 20, 4], [34, 16, 2.8], [43, 24, 3.4], [23, 29, 2.4]] as const) {
      ellipse(c, x, y, r, r * 0.68, css(shade(cheese, 0.28)));
      ellipse(c, x, y + r * 0.16, r * 0.78, r * 0.48, css(shade(cheese, 0.12)));
    }
  });
}
