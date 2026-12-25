/** The helper creature, coin, heart and particles, under the texture keys the level uses. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { ball, box, eye, oval, paintTexture, poly, type G } from './paint';
import { canvasTexture, circle, css, ellipse, glow, gradient, path, type C } from './canvas';
import { STYLE, edge, shade } from './style';

function coin(c: C): void {
  const r = CONFIG.effects.coinRadius;
  const m = r + 2;
  const rim = 0x8a4a14;
  circle(c, m, m, r + 1.5, css(rim));
  circle(c, m, m, r, gradient(c, m - r, m - r, m + r, m + r, [[0, STYLE.coinLight], [0.35, STYLE.coinGold], [1, STYLE.coinShade]]));
  circle(c, m, m, r - 3.6, css(STYLE.coinShade));
  circle(c, m, m, r - 5, gradient(c, m, m - r + 5, m, m + r - 5, [[0, STYLE.coinShade], [1, STYLE.coinGold]]));
  // Light caught inside the lower rim, and a bright streak on the upper left.
  c.strokeStyle = css(STYLE.coinLight, 0.75);
  c.lineWidth = 1.3;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(m, m, r - 1.6, 0.35, 1.5);
  c.stroke();
  c.strokeStyle = css(0xffffff, 0.95);
  c.lineWidth = 2;
  c.beginPath();
  c.arc(m, m, r - 2.1, Math.PI * 1.02, Math.PI * 1.42);
  c.stroke();
  // A four point sparkle.
  path(c, [[m + 4, m - 8.5], [m + 5.2, m - 4.7], [m + 9, m - 3.5], [m + 5.2, m - 2.3], [m + 4, m + 1.5], [m + 2.8, m - 2.3], [m - 1, m - 3.5], [m + 2.8, m - 4.7]]);
  c.fillStyle = css(STYLE.white);
  c.fill();
}

/** A Snibbet: a small, funny purple creature in a tiny hat. */
function helper(g: G): void {
  const w = CONFIG.helper.width;
  const h = CONFIG.helper.height;
  const purple = 0x9b6be0;
  const cx = w / 2 + 2;
  const cy = 13 + h / 2;
  oval(g, cx - 9, cy + h / 2 - 2, 13, 7, shade(purple), STYLE.thinOutline);
  oval(g, cx + 9, cy + h / 2 - 2, 13, 7, shade(purple), STYLE.thinOutline);
  oval(g, cx, cy - 1, w, h - 3, purple);
  eye(g, cx - 3, cy - 5, 6);
  eye(g, cx + 10, cy - 5, 5);
  // A wide silly mouth with two buck teeth.
  g.lineStyle(STYLE.thinOutline, STYLE.ink).beginPath().arc(cx + 4, cy + 2, 7, 0.2, Math.PI - 0.2).strokePath();
  box(g, cx + 0.5, cy + 8, 3.6, 4.5, STYLE.white, 1, 1.4);
  box(g, cx + 4.5, cy + 8, 3.6, 4.5, STYLE.white, 1, 1.4);
  // Tiny hat, tipped to one side.
  poly(g, [[13, 13], [14, 3], [25, 4], [25, 13]], 0x2fb8ac, STYLE.thinOutline);
  box(g, 8, 11, 22, 4, 0x2fb8ac, 2, STYLE.thinOutline);
  ball(g, 20, 3.5, 3, STYLE.white, 1.5);
}

function heart(g: G): void {
  const shape = (colour: number, r: number, inset: number): void => {
    g.fillStyle(colour).fillCircle(9, 9, r).fillCircle(21, 9, r);
    g.fillTriangle(1 + inset, 12.5, 29 - inset, 12.5, 15, 27.5 - inset * 1.2);
  };
  shape(edge(STYLE.heart), 9, 0);
  shape(shade(STYLE.heart), 6.4, 2.6);
  g.fillStyle(STYLE.heart).fillCircle(8.6, 8.6, 5.4).fillCircle(20, 8.6, 5.4).fillTriangle(4, 11, 24, 11, 14, 21);
  g.fillStyle(0xffc2cd).fillEllipse(7.5, 7, 4.5, 3);
}

export function paintPropTextures(scene: Phaser.Scene): void {
  const r = CONFIG.effects.coinRadius;
  canvasTexture(scene, 'coin', r * 2 + 4, r * 2 + 4, coin);
  paintTexture(scene, 'helper', CONFIG.helper.width + 4, CONFIG.helper.height + 14, 1, helper);
  paintTexture(scene, 'heart', 30, 28, 1, heart);
  paintTexture(scene, 'dust', 12, 12, 1, (g) => g.fillStyle(0xf4ead5).fillCircle(6, 6, 6));
  paintTexture(scene, 'spark', 10, 10, 1, (g) => g.fillStyle(STYLE.coinLight).fillCircle(5, 5, 5));
  paintAtmosphereTextures(scene);
}

/** Soft lights and drifting things used by the level atmosphere. */
export function paintAtmosphereTextures(scene: Phaser.Scene): void {
  canvasTexture(scene, 'soft-glow', 128, 128, (c) => glow(c, 64, 64, 64, 0xffffff, 0.9));
  canvasTexture(scene, 'ground-shadow', 40, 12, (c) => {
    c.scale(1, 0.3);
    glow(c, 20, 20, 20, 0x0e1038, 0.95);
  });
  canvasTexture(scene, 'glint', 14, 14, (c) => {
    glow(c, 7, 7, 7, 0xffe9a8, 0.8);
    path(c, [[7, 0], [8.2, 5.8], [14, 7], [8.2, 8.2], [7, 14], [5.8, 8.2], [0, 7], [5.8, 5.8]]);
    c.fillStyle = css(0xffffff);
    c.fill();
  });
  canvasTexture(scene, 'mote', 10, 10, (c) => glow(c, 5, 5, 5, 0xfff2c0, 1));
  canvasTexture(scene, 'leaf', 12, 8, (c) => {
    ellipse(c, 6, 4, 5.5, 3, css(0x5fae5a));
    ellipse(c, 5, 3, 3.5, 1.5, css(0x9fd873));
    c.fillStyle = css(0x2f6f4a);
    c.fillRect(1, 3.7, 10, 0.8);
  });
  for (const [key, lift] of [['bird-up', -5], ['bird-down', 2]] as const) {
    canvasTexture(scene, key, 22, 14, (c) => {
      c.strokeStyle = css(0x4a3a66, 0.8);
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(2, 8 + lift);
      c.quadraticCurveTo(7, 3 + lift * 0.6, 11, 9);
      c.quadraticCurveTo(15, 3 + lift * 0.6, 20, 8 + lift);
      c.stroke();
    });
  }
  canvasTexture(scene, 'smoke', 32, 32, (c) => glow(c, 16, 16, 16, 0xf6e4ee, 0.8));
}

/** A larger coin for menus and cutscenes. */
export function largeCoin(scene: Phaser.Scene, k: number): string {
  const size = CONFIG.effects.coinRadius * 2 + 4;
  return canvasTexture(scene, `coin@${k}`, size * k, size * k, (c) => {
    c.scale(k, k);
    coin(c);
  });
}
