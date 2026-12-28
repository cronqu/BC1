/** The pictures of the get-ready break, drawn in code: the four choices, the hands close up and the tennis ball. */
import type Phaser from 'phaser';
import type { BreakChoice } from '../../rules/breaks';
import { canvasTexture, circle, css } from './canvas';
import { inkOf } from './characterPaint';
import type { HandsPose } from './breakPoses';
import { STYLE } from './style';

type G = Phaser.GameObjects.Graphics;
const INK = STYLE.ink;

/** The tennis ball, `size` across. */
export function tennisBallTexture(scene: Phaser.Scene, size: number): string {
  return canvasTexture(scene, `tennis-ball-${size}`, size, size, (c) => {
    c.scale(size / 40, size / 40);
    circle(c, 20, 20, 18, css(0xd4ee3a));
    c.save();
    c.beginPath();
    c.arc(20, 20, 18, 0, Math.PI * 2);
    c.clip();
    circle(c, 25, 26, 16, css(0x6f8f10, 0.18));
    circle(c, 14, 13, 8, css(0xffffff, 0.3));
    c.strokeStyle = css(0xffffff);
    c.lineWidth = 3;
    for (const x of [-4, 44]) {
      c.beginPath();
      c.arc(x, 20, 18, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = css(0x4a5a10);
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(20, 20, 18, 0, Math.PI * 2);
    c.stroke();
  });
}

const line = (g: G, x1: number, y1: number, x2: number, y2: number, width: number, colour: number): void => {
  g.lineStyle(width, colour).lineBetween(x1, y1, x2, y2);
  g.fillStyle(colour).fillCircle(x1, y1, width / 2).fillCircle(x2, y2, width / 2);
};

const drop = (g: G, x: number, y: number, r: number): void => {
  g.fillStyle(0x2f9be8).fillCircle(x, y, r).fillTriangle(x - r * 0.93, y - r * 0.38, x + r * 0.93, y - r * 0.38, x, y - r * 2.3);
  g.fillStyle(0xffffff, 0.8).fillCircle(x - r * 0.35, y - r * 0.2, r * 0.25);
};

/** The picture on each choice's button, about 90 across, centred on (x, y). */
export function choiceIcon(g: G, choice: BreakChoice, x: number, y: number): void {
  g.save();
  g.translateCanvas(x, y);
  if (choice === 'move') {
    // Someone with both arms up.
    line(g, 0, -10, 0, 16, 9, 0x2f9e55);
    line(g, 0, -6, -24, -32, 8, 0x2f9e55);
    line(g, 0, -6, 24, -32, 8, 0x2f9e55);
    line(g, 0, 16, -14, 40, 8, INK);
    line(g, 0, 16, 14, 40, 8, INK);
    g.fillStyle(0xf3c9a5).fillCircle(0, -26, 12);
    g.lineStyle(3, INK).strokeCircle(0, -26, 12);
  } else if (choice === 'water') {
    // A glass of water and a drop.
    const glass = [{ x: -26, y: -34 }, { x: 16, y: -34 }, { x: 10, y: 38 }, { x: -20, y: 38 }] as Phaser.Math.Vector2[];
    g.fillStyle(0x8fd3ff).fillPoints([{ x: -23, y: -10 }, { x: 13, y: -10 }, { x: 10, y: 38 }, { x: -20, y: 38 }] as Phaser.Math.Vector2[], true);
    g.lineStyle(4, INK).strokePoints(glass, true, true);
    drop(g, 30, 4, 10);
  } else if (choice === 'bathroom') {
    // A toilet: the tank, the seat and the bowl.
    g.fillStyle(0xffffff).fillRoundedRect(-30, -36, 24, 40, 5);
    g.lineStyle(4, INK).strokeRoundedRect(-30, -36, 24, 40, 5);
    g.fillStyle(0xffffff).slice(2, 4, 30, 0, Math.PI, false).fillPath();
    g.lineStyle(4, INK).slice(2, 4, 30, 0, Math.PI, false).strokePath();
    g.fillStyle(0xffffff).fillRoundedRect(-14, 30, 30, 10, 3);
    g.lineStyle(4, INK).strokeRoundedRect(-14, 30, 30, 10, 3);
    line(g, -30, 2, 34, 2, 6, INK);
    line(g, -24, -28, -16, -28, 5, 0x2f9be8);
  } else {
    // An open window: sky, sun and a tree.
    g.fillStyle(0x9fdcff).fillRect(-34, -36, 68, 72);
    g.fillStyle(0xffd23f).fillCircle(16, -18, 11);
    g.fillStyle(0x58b368).fillEllipse(0, 34, 68, 26);
    line(g, -14, 14, -14, 30, 6, 0x7a4a32);
    g.fillStyle(0x2f9e55).fillCircle(-14, 6, 13);
    g.lineStyle(5, INK).strokeRect(-34, -36, 68, 72);
    line(g, 0, -34, 0, 34, 4, INK);
  }
  g.restore();
}

/** Two large hands side by side, for the wrist, finger and shaking moves. `r` is half the picture's width. */
export function drawHands(g: G, x: number, y: number, r: number, pose: HandsPose, skin: number): void {
  g.fillStyle(0xffffff, 0.94).fillEllipse(x, y, r * 2.5, r * 1.75);
  g.lineStyle(4, INK).strokeEllipse(x, y, r * 2.5, r * 1.75);
  const s = r / 90;
  for (const side of [-1, 1]) {
    g.save();
    g.translateCanvas(x + side * 52 * s + pose.shake * 9 * s, y + 18 * s);
    g.rotateCanvas(Math.sin(pose.spin) * 0.45 * side + pose.shake * 0.12 * side);
    oneHand(g, side, s, pose, skin);
    g.restore();
  }
}

/** A hand seen from the palm, its wrist below the middle. `side` -1 is the left hand, its thumb inwards. */
function oneHand(g: G, side: number, s: number, pose: HandsPose, skin: number): void {
  const ink = inkOf(skin);
  const inward = -side;
  const finger = (x1: number, y1: number, x2: number, y2: number, width: number): void => {
    line(g, x1, y1, x2, y2, width + 4 * s, ink);
    line(g, x1, y1, x2, y2, width, skin);
  };
  line(g, 0, 20 * s, 0, 50 * s, 30 * s, ink);
  line(g, 0, 20 * s, 0, 50 * s, 25 * s, skin);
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
    finger(tip.from.x, tip.from.y, to.x, to.y, 10 * s);
  }
  g.fillStyle(ink).fillRoundedRect(-27 * s, -18 * s, 54 * s, 48 * s, 16 * s);
  g.fillStyle(skin).fillRoundedRect(-25 * s, -16 * s, 50 * s, 44 * s, 14 * s);
  if (pose.spread < 0.35) {
    // The folded fingers, side by side.
    for (const tip of tips.slice(0, 3)) line(g, tip.from.x - inward * 6 * s, -15 * s, tip.from.x - inward * 6 * s, 6 * s, 2 * s, ink);
  }
  const end = touched ? { x: touched.from.x + inward * 8 * s, y: -22 * s } : thumb;
  finger(inward * 18 * s, 14 * s, end.x, end.y, 12 * s);
  if (touched) g.fillStyle(0xffd23f).fillCircle(end.x, end.y, 6 * s);
}
