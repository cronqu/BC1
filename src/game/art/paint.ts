/** Small drawing helpers that apply the rules of the style sheet: outline, shade and highlight. */
import type Phaser from 'phaser';
import { finishSprite } from './canvas';
import { STYLE, edge, lighten, shade } from './style';

export type G = Phaser.GameObjects.Graphics;
export type Pt = [number, number];

/** Draws a texture once, `k` times larger than the design size. Lines scale with it. */
export function paintTexture(scene: Phaser.Scene, key: string, w: number, h: number, k: number, draw: (g: G) => void): string {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  g.scaleCanvas(k, k);
  draw(g);
  g.generateTexture(key, Math.ceil(w * k), Math.ceil(h * k));
  g.destroy();
  finishSprite(scene, key, k);
  return key;
}

const points = (list: Pt[]) => list.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[];

export function poly(g: G, list: Pt[], colour: number, line: number = STYLE.outline): void {
  g.fillStyle(colour).fillPoints(points(list), true);
  if (line > 0) g.lineStyle(line, edge(colour)).strokePoints(points(list), true, true);
}

/** A round shape with a shade crescent on the lower right and a highlight on the upper left. */
export function oval(g: G, x: number, y: number, w: number, h: number, colour: number, line: number = STYLE.outline): void {
  g.fillStyle(shade(colour)).fillEllipse(x, y, w, h);
  g.fillStyle(colour).fillEllipse(x - w * 0.06, y - h * 0.07, w * 0.86, h * 0.84);
  g.fillStyle(lighten(colour)).fillEllipse(x - w * 0.2, y - h * 0.26, w * 0.24, h * 0.14);
  if (line > 0) g.lineStyle(line, edge(colour)).strokeEllipse(x, y, w, h);
}

export const ball = (g: G, x: number, y: number, r: number, colour: number, line: number = STYLE.outline): void =>
  oval(g, x, y, r * 2, r * 2, colour, line);

/** A rounded box. `x` and `y` are the top left corner. */
export function box(
  g: G, x: number, y: number, w: number, h: number, colour: number,
  radius: number = STYLE.radius, line: number = STYLE.outline,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  g.fillStyle(colour).fillRoundedRect(x, y, w, h, r);
  const band = h * 0.3;
  g.fillStyle(shade(colour)).fillRoundedRect(x, y + h - band, w, band, {
    tl: 0, tr: 0, bl: Math.min(r, band), br: Math.min(r, band),
  });
  g.fillStyle(lighten(colour)).fillRoundedRect(x + w * 0.14, y + h * 0.12, w * 0.24, Math.max(2, h * 0.1), 1);
  if (line > 0) g.lineStyle(line, edge(colour)).strokeRoundedRect(x, y, w, h, r);
}

/** Overlapping circles drawn as one outlined shape: hair, beards, puffy hats. */
export function lumps(g: G, circles: [number, number, number][], colour: number, line: number = STYLE.outline): void {
  g.fillStyle(edge(colour));
  for (const [x, y, r] of circles) g.fillCircle(x, y, r + line / 2);
  g.fillStyle(colour);
  for (const [x, y, r] of circles) g.fillCircle(x, y, r - line / 2);
}

/** A big simple eye looking right. Closed eyes are a happy curve. */
export function eye(g: G, x: number, y: number, r: number, closed = false): void {
  if (closed) {
    g.lineStyle(STYLE.thinOutline, STYLE.ink).beginPath().arc(x, y + r * 0.5, r * 0.8, Math.PI * 1.15, Math.PI * 1.85).strokePath();
    return;
  }
  g.fillStyle(STYLE.ink).fillCircle(x, y, r + 0.9);
  g.fillStyle(STYLE.white).fillCircle(x, y, r);
  g.fillStyle(STYLE.ink).fillCircle(x + r * 0.28, y + r * 0.08, r * 0.58);
  g.fillStyle(STYLE.white).fillCircle(x + r * 0.45, y - r * 0.2, r * 0.18);
}

export function smile(g: G, x: number, y: number, r: number, line: number = STYLE.thinOutline): void {
  g.lineStyle(line, STYLE.ink).beginPath().arc(x, y, r, 0.25, Math.PI - 0.25).strokePath();
}

/** An open grin with a little tongue. */
export function grin(g: G, x: number, y: number, r: number): void {
  g.fillStyle(0x6b2232).slice(x, y, r, 0, Math.PI, false).fillPath();
  g.fillStyle(0xff8fa3).fillEllipse(x, y + r * 0.62, r * 1.05, r * 0.55);
  g.lineStyle(STYLE.thinOutline, STYLE.ink).slice(x, y, r, 0, Math.PI, false).strokePath();
}

export const cheek = (g: G, x: number, y: number, r: number): void => {
  g.fillStyle(0xff6f7d, 0.45).fillEllipse(x, y, r * 2, r * 1.3);
};
