/**
 * Textures for the level itself: ground, platforms, hazards and decor.
 * Made on demand for each theme, following the rules in style.ts.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { SurfaceKind } from '../../levels/types';
import { ensureBackdropTextures } from './backdrop';
import { canvasTexture, circle, css, ellipse, glow, gradient, path, roundRect, type C } from './canvas';
import { decorTexture, snowmanHatTexture } from './decorArt';
import { edge, mix, PALETTES, STYLE, type ThemeId } from './style';
import { PAD, paintTerrain, type PlatformLook } from './terrain';

export { floorColour } from './backdrop';
export { decorTexture, snowmanHatTexture };

/** Widest single platform texture, so phones with small texture limits cope. */
const CHUNK = 512;
const WHITE = 0xffffff;
const DEEP = 0x151638;

export function ensureLevelTextures(scene: Phaser.Scene, theme: ThemeId): void {
  ensureBackdropTextures(scene, theme);
  if (theme !== 'ice') return;
  canvasTexture(scene, 'snow-fall', 256, 256, (c) => {
    for (let i = 0; i < 24; i++) {
      const x = 8 + ((i * 97) % 240);
      const y = 8 + ((i * 151) % 240);
      glow(c, x, y, 3 + (i % 3) * 1.3, WHITE, 0.95);
    }
    // A few sparkles.
    for (const [x, y] of [[60, 40], [188, 130], [96, 214]]) {
      c.fillStyle = css(WHITE, 0.9);
      c.fillRect(x - 4, y - 0.5, 8, 1);
      c.fillRect(x - 0.5, y - 4, 1, 8);
    }
  });
}

/** Draws a platform of any width with its top edge at (x, y), and returns its pieces. */
export function addPlatformImages(
  scene: Phaser.Scene,
  theme: ThemeId,
  look: { style: PlatformLook['style']; surface: SurfaceKind },
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.Image[] {
  const images: Phaser.GameObjects.Image[] = [];
  for (let left = 0; left < w; left += CHUNK) {
    const width = Math.min(CHUNK, w - left);
    const first = left === 0;
    const last = left + width >= w;
    const key = `plat-${theme}-${look.style}-${look.surface}-${width}x${h}-${first ? 1 : 0}${last ? 1 : 0}`;
    canvasTexture(scene, key, width, h + PAD.top + PAD.bottom, (c) => paintTerrain(c, theme, look, width, h, first, last));
    images.push(scene.add.image(x + left, y - PAD.top, key).setOrigin(0));
  }
  return images;
}

/** A thin bridge piece, whole or cracked. */
export function crumbleTexture(scene: Phaser.Scene, theme: ThemeId, w: number, cracked: boolean): string {
  const h = CONFIG.crumble.height;
  const p = PALETTES[theme];
  const colour = theme === 'ice' ? p.block : theme === 'desert' ? 0xe0926a : p.wood;
  return canvasTexture(scene, `crumble-${theme}-${w}-${cracked ? 'cracked' : 'whole'}`, w, h + 10, (c) => {
    // Little icicles or splinters underneath say "this is fragile".
    for (let x = 10; x < w - 14; x += 18) {
      path(c, [[x, h - 2], [x + 5, h + 8], [x + 10, h - 2]]);
      c.fillStyle = css(mix(colour, DEEP, 0.08));
      c.fill();
      c.strokeStyle = css(edge(colour, 0.8));
      c.lineWidth = 2;
      c.stroke();
    }
    roundRect(c, 2, 2, w - 4, h - 3, 6);
    c.fillStyle = gradient(c, 0, 2, 0, h, [[0, mix(colour, WHITE, 0.55)], [0.35, colour], [1, mix(colour, DEEP, 0.3)]]);
    c.fill();
    c.strokeStyle = css(edge(colour, 0.85));
    c.lineWidth = 3;
    c.stroke();
    c.strokeStyle = css(WHITE, 0.9);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(14, h - 7);
    c.lineTo(22, 6);
    c.moveTo(w - 30, h - 7);
    c.lineTo(w - 24, 7);
    c.stroke();
    if (!cracked) return;
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 2.5;
    for (let x = w * 0.18; x < w - 8; x += w * 0.3) {
      c.beginPath();
      c.moveTo(x, 2);
      c.lineTo(x + 7, 7);
      c.lineTo(x - 2, 11);
      c.lineTo(x + 6, h - 1);
      c.moveTo(x + 7, 7);
      c.lineTo(x + 15, 5);
      c.stroke();
    }
  });
}

/** Fills the current path, then gives it a firm outline and a pale halo, so hazards stand out anywhere. */
function hazardShape(c: C, fill: CanvasGradient, line: number): void {
  c.lineJoin = 'round';
  c.strokeStyle = css(WHITE, 0.85);
  c.lineWidth = 6;
  c.stroke();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = css(edge(line, 0.82));
  c.lineWidth = 2.75;
  c.stroke();
}

export function spikesTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  return canvasTexture(scene, `spikes-${theme}`, 24, 20, (c) => {
    path(c, [[2, 18.5], [12, 2], [22, 18.5]]);
    hazardShape(c, gradient(c, 6, 0, 18, 0, [[0, WHITE], [0.55, p.hazard], [1, mix(p.hazard, DEEP, 0.3)]]), p.hazardLight);
    path(c, [[8.2, 8.5], [12, 2.5], [15.8, 8.5]]);
    c.fillStyle = css(p.hazardLight);
    c.fill();
  });
}

export function icicleTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const { icicleWidth: w, icicleHeight: h } = CONFIG.trap;
  return canvasTexture(scene, `icicle-${theme}`, w, h, (c) => {
    path(c, [[2, 2], [w - 2, 2], [w * 0.68, h * 0.45], [w / 2, h - 2], [w * 0.3, h * 0.42]]);
    hazardShape(c, gradient(c, 0, 0, w, h * 0.4, [[0, WHITE], [0.3, p.hazardLight], [1, mix(p.hazardLight, DEEP, 0.35)]]), p.hazardLight);
    c.strokeStyle = css(WHITE);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(7, 6);
    c.lineTo(w / 2 - 2, h * 0.55);
    c.stroke();
  });
}

/** The spiky column of a snow burst. */
export function burstTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const { burstWidth: w, burstHeight: h } = CONFIG.trap;
  return canvasTexture(scene, `burst-${theme}`, w, h, (c) => {
    path(c, [
      [4, h], [8, h * 0.62], [1, h * 0.45], [11, h * 0.36], [7, h * 0.12], [w * 0.42, h * 0.24], [w / 2, 2],
      [w * 0.62, h * 0.22], [w - 6, h * 0.1], [w - 10, h * 0.38], [w - 1, h * 0.5], [w - 9, h * 0.64], [w - 4, h],
    ]);
    hazardShape(c, gradient(c, 0, 0, 0, h, [[0, WHITE], [0.6, p.hazard], [1, p.hazardLight]]), p.hazardLight);
    path(c, [[w * 0.3, h], [w / 2, h * 0.3], [w * 0.7, h]]);
    c.fillStyle = css(p.hazardLight, 0.85);
    c.fill();
  });
}

export function burstVentTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const w = CONFIG.trap.burstWidth + 8;
  return canvasTexture(scene, `vent-${theme}`, w, 18, (c) => {
    roundRect(c, 2, 3, w - 4, 14, 6);
    c.fillStyle = gradient(c, 0, 3, 0, 17, [[0, mix(p.stone, WHITE, 0.35)], [1, mix(p.stone, DEEP, 0.35)]]);
    c.fill();
    c.strokeStyle = css(edge(p.stone, 0.7));
    c.lineWidth = 2;
    c.stroke();
    roundRect(c, 10, 5, w - 20, 5, 2);
    c.fillStyle = css(p.hazardLight);
    c.fill();
  });
}

export function chestTexture(scene: Phaser.Scene, theme: ThemeId, open: boolean): string {
  const p = PALETTES[theme];
  return canvasTexture(scene, `chest-${theme}-${open ? 'open' : 'shut'}`, 56, 54, (c) => {
    const wood = (x: number, y: number, w: number, h: number, r: number, colour: number): void => {
      roundRect(c, x, y, w, h, r);
      c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, mix(colour, WHITE, 0.28)], [0.4, colour], [1, mix(colour, DEEP, 0.35)]]);
      c.fill();
      c.strokeStyle = css(edge(colour, 0.68));
      c.lineWidth = 2.5;
      c.stroke();
    };
    const gold = (x: number, y: number, w: number, h: number): void => {
      c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, STYLE.coinLight], [0.5, STYLE.coinGold], [1, STYLE.coinShade]]);
      c.fillRect(x, y, w, h);
    };
    ellipse(c, 28, 52, 27, 3, css(DEEP, 0.3));
    if (open) {
      wood(6, 2, 44, 18, 8, mix(p.wood, DEEP, 0.15));
      c.fillStyle = css(STYLE.ink);
      c.fillRect(8, 21, 40, 11);
      // Treasure light.
      glow(c, 28, 29, 24, 0xfff1c0, 0.8);
      for (const [x, y] of [[18, 30], [28, 27], [37, 30]]) circle(c, x, y, 5, css(STYLE.coinGold));
    } else {
      wood(4, 16, 48, 18, 9, p.wood);
    }
    wood(4, 30, 48, 22, 5, p.wood);
    gold(10, open ? 32 : 17, 5, open ? 18 : 33);
    gold(41, open ? 32 : 17, 5, open ? 18 : 33);
    if (!open) {
      wood(22, 27, 12, 13, 3, STYLE.coinGold);
      circle(c, 28, 33, 2, css(STYLE.ink));
    }
  });
}
