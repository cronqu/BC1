/** Coin, heart and particles, under the texture keys the level uses. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { paintTexture, type G } from './paint';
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
  paintTexture(scene, 'heart', 30, 28, 1, heart);
  paintTexture(scene, 'dust', 12, 12, 1, (g) => g.fillStyle(0xf4ead5).fillCircle(6, 6, 6));
  paintTexture(scene, 'spark', 10, 10, 1, (g) => g.fillStyle(STYLE.coinLight).fillCircle(5, 5, 5));
  paintAtmosphereTextures(scene);
}

/** Soft lights and drifting things used by the level atmosphere. */
export function paintAtmosphereTextures(scene: Phaser.Scene): void {
  canvasTexture(scene, 'soft-glow', 128, 128, (c) => glow(c, 64, 64, 64, 0xffffff, 0.9));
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
  canvasTexture(scene, 'sand-mote', 10, 10, (c) => glow(c, 5, 5, 5, 0xffe0b0, 1));
  canvasTexture(scene, 'seed', 12, 14, (c) => {
    // A dandelion seed under its parasol.
    c.strokeStyle = css(0xffffff, 0.95);
    c.lineWidth = 1;
    c.beginPath();
    for (let i = -3; i <= 3; i++) {
      c.moveTo(6, 7);
      c.lineTo(6 + i * 1.8, 1.4 + Math.abs(i) * 0.9);
    }
    c.moveTo(6, 7);
    c.lineTo(6, 13);
    c.stroke();
    ellipse(c, 6, 12.6, 1, 1.4, css(0x8a6a58));
  });
  canvasTexture(scene, 'butterfly', 16, 14, (c) => {
    for (const s of [-1, 1]) {
      ellipse(c, 8 + s * 4, 5, 4, 4.4, css(0x5a6fd8));
      ellipse(c, 8 + s * 4.4, 4.6, 2.2, 2.6, css(0xb4c4ff));
      ellipse(c, 8 + s * 3, 10, 2.8, 3, css(0x7a5fd0));
    }
    c.fillStyle = css(0x2a2a50);
    c.fillRect(7.3, 2, 1.4, 11);
  });
  canvasTexture(scene, 'cloud-shadow', 480, 70, (c) => {
    c.scale(1, 70 / 480);
    glow(c, 170, 260, 168, 0x174a5a, 0.42);
    glow(c, 300, 230, 176, 0x174a5a, 0.42);
  });
  // The Falling world: thin cloud and blossom petals. The Cube world: scraps of felt.
  canvasTexture(scene, 'wisp', 420, 64, (c) => {
    c.scale(1, 64 / 420);
    glow(c, 150, 230, 148, 0xfff0ec, 0.5);
    glow(c, 270, 190, 148, 0xfff0ec, 0.5);
    glow(c, 210, 280, 130, 0xe8c8e4, 0.4);
  });
  canvasTexture(scene, 'petal', 12, 9, (c) => {
    ellipse(c, 6, 4.5, 5.4, 3.4, css(0xc8649c));
    ellipse(c, 6.6, 3.9, 4.4, 2.4, css(0xf8b8d0));
  });
  canvasTexture(scene, 'felt-bit', 9, 9, (c) => {
    c.fillStyle = css(0x8f88cc);
    c.fillRect(1, 1, 7, 7);
    c.fillStyle = css(0xe4dcf4);
    c.fillRect(1.8, 1.8, 5.4, 4.6);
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
