/**
 * The two things the shop at the portal sells for Maya: a dog treat and a wheel of cheese, painted with the
 * characters' brush so that they sit beside her badge on the HUD and in the shop.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, gradient } from './canvas';
import { Brush, DEFAULT_THEME, inkOf, lightFor } from './characterPaint';
import { lighten, shade } from './style';

const TURN = Math.PI * 2;
/** On the HUD: firmer outlines and fewer details. */
const isSmall = (size: number): boolean => size < 45;

/** The outline of a bone biscuit lying level, about 52 by 30, middle at (0, 0). */
function bone(): Path2D {
  const p = new Path2D();
  p.moveTo(-14, -6);
  p.quadraticCurveTo(0, -4.6, 14, -6);
  p.arc(19, -7.5, 7.5, Math.PI * 0.94, Math.PI * 0.36);
  p.arc(19, 7.5, 7.5, -Math.PI * 0.36, -Math.PI * 0.94);
  p.quadraticCurveTo(0, 4.6, -14, 6);
  p.arc(-19, 7.5, 7.5, -Math.PI * 0.06, -Math.PI * 0.64);
  p.arc(-19, -7.5, 7.5, Math.PI * 0.64, Math.PI * 0.06);
  p.closePath();
  return p;
}

/** A dog treat, `size` pixels square. */
export function treatTexture(scene: Phaser.Scene, size = 48): string {
  return canvasTexture(scene, `maya-treat-${size}`, size, size, (c) => {
    const biscuit = 0xdc9a50;
    const small = isSmall(size);
    c.scale(size / 56, size / 56);
    c.translate(28, 28);
    c.rotate(-0.55);
    const b = new Brush(c, lightFor(DEFAULT_THEME), small);
    b.form(bone(), [-26, -15, 52, 30], biscuit, {
      line: 3,
      rim: 0.7,
      detail: () => {
        if (!small) {
          // Baked: a paler line pressed inside the edge, and crumbs.
          b.line('M-13 -2.6 Q0 -1.4 13 -2.6', lighten(biscuit, 0.6), 1.6, 0.6);
          for (const [x, y] of [[-22, -3], [17, 11], [23, -10], [-4, 3.6], [6, -3.4], [-17, 11]] as const) circle(c, x, y, 0.8, css(shade(biscuit, 0.3), 0.7));
        }
        for (const [x, y] of [[-9, 0.6], [0, 1], [9, 0.6]] as const) {
          circle(c, x, y, small ? 1.9 : 1.7, css(inkOf(biscuit), 0.85));
          circle(c, x + 0.3, y + 0.8, 1, css(lighten(biscuit, 0.35), 0.6));
        }
        b.gloss(-19, -9.5, 3.6, 2, 0.75);
        b.gloss(20, -9.5, 3.6, 2, 0.75);
      },
    });
  });
}

/** A wheel of cheese with a wedge cut out of it, `size` pixels square. */
export function cheeseTexture(scene: Phaser.Scene, size = 48): string {
  return canvasTexture(scene, `maya-cheese-${size}`, size, size, (c) => {
    const cheese = 0xffcb45;
    const rind = 0xdd4a3c;
    const small = isSmall(size);
    c.scale(size / 60, size / 60);
    const b = new Brush(c, lightFor(DEFAULT_THEME), small);
    // The side of the wheel, then its top, both with the wedge missing at the front right.
    const top = 23;
    const depth = 17;
    const [rx, ry] = [26, 14];
    const from = 0.1 * Math.PI;
    const to = 0.42 * Math.PI;
    const at = (a: number, down = 0): [number, number] => [30 + Math.cos(a) * rx, top + down + Math.sin(a) * ry];
    const side = (a0: number, a1: number): void => {
      const p = new Path2D();
      p.ellipse(30, top, rx, ry, 0, a0, a1);
      p.ellipse(30, top + depth, rx, ry, 0, a1, a0, true);
      p.closePath();
      b.form(p, [4, top, 52, depth + ry], rind, { line: 2.8, rim: 0.6, detail: () => b.gloss(18, top + ry + 3, 5, 2.4, 0.35, 0.3) });
    };
    const hole = (x: number, y: number, r: number, flat = 0.68): void => {
      ellipse(c, x, y, r, r * flat, css(shade(cheese, 0.34)));
      ellipse(c, x + r * 0.08, y + r * 0.2, r * 0.76, r * flat * 0.68, css(shade(cheese, 0.16)));
    };
    side(0, from);
    side(to, Math.PI);
    // The two cut faces inside the gap, with the rind along their outer edge.
    for (const a of [from, to]) {
      const p = new Path2D();
      p.moveTo(30, top);
      p.lineTo(...at(a));
      p.lineTo(...at(a, depth));
      p.lineTo(30, top + depth);
      p.closePath();
      const lit = a === from;
      const [ex, ey] = at(a);
      b.form(p, [30, top, ex - 30, ey + depth - top], lit ? lighten(cheese, 0.3) : shade(cheese, 0.1), {
        line: 2.4,
        rim: 0,
        detail: () => {
          b.line(`M${ex} ${ey} V${ey + depth}`, rind, small ? 4 : 3.4);
          if (lit) hole(42, top + 11, small ? 2.6 : 2.2, 1);
          else hole(33.6, top + 15, 1.7, 1.2);
        },
      });
    }
    const face = new Path2D();
    face.moveTo(30, top);
    face.ellipse(30, top, rx, ry, 0, to, from + TURN);
    face.closePath();
    b.form(face, [4, top - ry, 52, ry * 2], cheese, {
      line: 2.8,
      rim: 0,
      bounce: 0,
      detail: () => {
        c.fillStyle = gradient(c, 46, 8, 10, 36, [[0, 0xfff2a8, 0.9], [0.45, 0xffdc6a, 0.35], [1, 0xffb52e, 0.25]]);
        c.fillRect(0, 0, 60, 60);
        c.strokeStyle = css(rind);
        c.lineWidth = small ? 4.6 : 4.2;
        c.beginPath();
        c.ellipse(30, top, rx, ry, 0, to, from + TURN);
        c.stroke();
        for (const [x, y, r] of small ? ([[19, 19, 4.4], [37, 16, 3.6], [22, 28, 2.6]] as const) : ([[18, 19, 4], [34, 15, 3], [44, 21, 3], [23, 29, 2.6], [27, 21, 1.4], [12, 25, 1.5]] as const)) hole(x, y, r);
      },
    });
  });
}
