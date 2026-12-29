/**
 * Textures for the level itself: ground, platforms, hazards and decor.
 * Made on demand for each theme, following the rules in style.ts.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { SurfaceKind } from '../../levels/types';
import { ensureBackdropTextures } from './backdrop';
import { canvasTexture, circle, css, ellipse, glow, gradient, path, roundRect, type C } from './canvas';
import { DIM, TOY, toyBlock } from './cubeScenery';
import { decorPicture, decorTexture, snowmanHatTexture } from './decorArt';
import { isManor } from './manorKit';
import { edge, mix, PALETTES, STYLE, type ThemeId } from './style';
import { PAD, paintTerrain, type PlatformLook } from './terrain';
import { paintManorCrumble } from './terrainManor';
import { paintRungSpookyCrumble } from './terrainRungSpooky';
import { brokenLip, ledgeShadow, standHere, usableRim } from './tiers';

export { floorColour } from './backdrop';
export { decorPicture, decorTexture, snowmanHatTexture };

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
    canvasTexture(scene, key, width, h + PAD.top + PAD.bottom, (c) => {
      paintTerrain(c, theme, look, width, h, first, last);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (look.style !== 'ground') {
        c.globalCompositeOperation = 'destination-over'; // on the air below, never on the ledge
        ledgeShadow(c, PAD.top, width, h, first, last);
        c.globalCompositeOperation = 'source-over';
      }
      standHere(c, theme, PAD.top, width, first, last, { h, slim: look.surface === 'ice' });
    });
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
    paintCrumble(c, theme, w, h, colour, cracked);
    c.setTransform(1, 0, 0, 1, 0, 0);
    brokenLip(c, theme, 2, w);
  });
}

function paintCrumble(c: C, theme: ThemeId, w: number, h: number, colour: number, cracked: boolean): void {
  if (theme === 'sky') return paintCrust(c, w, h, cracked);
  if (theme === 'cube') return paintLooseBlocks(c, w, h, cracked);
  if (theme === 'rung' || theme === 'spooky') return paintRungSpookyCrumble(c, theme, w, h, cracked);
  if (isManor(theme)) return paintManorCrumble(c, theme, w, h, cracked);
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
}

/** A row of dry cloud-rock crusts held together by a few roots, with crumbs already falling. */
function paintCrust(c: C, w: number, h: number, cracked: boolean): void {
  const n = Math.max(2, Math.round(w / 27));
  const step = (w - 4) / n;
  // Crumbs below, rounded, so they never look like spikes.
  for (let i = 0; i < n * 2; i++) {
    const x = 9 + ((i * 41) % Math.max(1, w - 18));
    circle(c, x, h + 1 + (i % 3) * 2.8, 2.6 - (i % 3) * 0.6, css(0x5c4680));
    circle(c, x + 0.4, h + 0.4 + (i % 3) * 2.8, 1.8 - (i % 3) * 0.5, css(0xc49ab8));
  }
  c.strokeStyle = css(0x6a4a68);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(6, 11);
  for (let i = 1; i <= n; i++) c.quadraticCurveTo(2 + (i - 0.5) * step, i % 2 ? 16 : 8, Math.min(w - 6, 2 + i * step), 11);
  c.stroke();
  for (let i = 0; i < n; i++) {
    const gap = cracked ? 2.6 : 1.1;
    const [x, wide] = [2 + i * step + gap, step - gap * 2];
    const dip = cracked ? (i % 2 ? 2.4 : 0) : 0;
    const low = h - 2 - (i % 3);
    const shape = (): void => {
      c.beginPath();
      c.moveTo(x + 3, 2 + dip);
      c.lineTo(x + wide - 3, 2 + dip);
      c.quadraticCurveTo(x + wide + 0.5, 3 + dip, x + wide - 0.5, 8 + dip);
      c.quadraticCurveTo(x + wide - 2, low + 1, x + wide * 0.62, low);
      c.quadraticCurveTo(x + wide * 0.4, low + 3, x + wide * 0.24, low - 2);
      c.quadraticCurveTo(x, low - 3, x + 0.5, 7 + dip);
      c.quadraticCurveTo(x - 0.5, 3 + dip, x + 3, 2 + dip);
      c.closePath();
    };
    shape();
    c.fillStyle = gradient(c, 0, 2, 0, h, [[0, 0xfbe4dc], [0.35, i % 2 ? 0xdcaebc : 0xd0a4bc], [1, 0x8464a0]]);
    c.fill();
    c.strokeStyle = css(0x54407c);
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = css(WHITE, 0.8);
    roundRect(c, x + 4, 3.4 + dip, wide - 8, 2, 1);
    c.fill();
    // Hairline cracks at first, deep ones once it has been stepped on.
    c.strokeStyle = css(0x54407c, cracked ? 1 : 0.65);
    c.lineWidth = cracked ? 2.2 : 1.3;
    c.beginPath();
    const [side, at] = [i % 2 ? 1 : -1, x + wide * (0.5 + ((i * 3) % 5) * 0.06 - 0.12)];
    c.moveTo(at, 3 + dip);
    c.lineTo(at + side * 2, 7 + dip);
    c.lineTo(at - side * 1.4, 10 + dip);
    c.lineTo(at + side * 1.6, h - (cracked ? 4 : 8));
    if (i % 3 !== 1) {
      c.moveTo(at + side * 2, 7 + dip);
      c.lineTo(at + side * 6.5, 9.4 + dip);
    }
    c.stroke();
  }
}

/** Small blocks set down in a loose row on a cord, each a little askew: nobody has glued these. */
function paintLooseBlocks(c: C, w: number, h: number, cracked: boolean): void {
  const n = Math.max(2, Math.round((w - 4) / (h + 1)));
  const step = (w - 4) / n;
  const s = h - 3;
  c.strokeStyle = css(mix(DIM, TOY.bark, 0.4));
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(3, h * 0.5);
  c.lineTo(w - 3, h * 0.5);
  c.stroke();
  for (let i = 0; i < n; i++) {
    const tilt = (((i * 5) % 7) / 6 - 0.5) * (cracked ? 0.42 : 0.17);
    const drop = cracked ? ((i * 3) % 4) * 1.3 : (i % 2) * 0.7;
    c.save();
    c.translate(2 + (i + 0.5) * step, 2 + s / 2 + drop);
    c.rotate(tilt);
    toyBlock(c, -s / 2, -s / 2, s, s, [0xe8c4b4, 0xd8a8b0, 0xc8b4d8][i % 3], { back: 0 });
    c.strokeStyle = css(mix(TOY.plum, DIM, 0.4), 0.95);
    c.lineWidth = 1.8;
    c.strokeRect(-s / 2 + 0.6, -s / 2 + 0.6, s - 1.2, s - 1.2);
    // A split runs across each face.
    c.lineWidth = cracked ? 2 : 1.2;
    c.beginPath();
    const side = i % 2 ? 1 : -1;
    const at = s * (((i * 3) % 5) * 0.09 - 0.18);
    c.moveTo(at, -s / 2);
    c.lineTo(at + side * s * 0.14, -s * 0.18);
    c.lineTo(at - side * s * 0.08, s * 0.08);
    c.lineTo(at + side * s * 0.1, cracked ? s / 2 : s * 0.28);
    if (i % 3 !== 1) {
      c.moveTo(at + side * s * 0.14, -s * 0.18);
      c.lineTo(at + side * s * 0.36, -s * 0.06);
    }
    c.stroke();
    c.restore();
  }
  // Chips and dust under the row.
  for (let i = 0; i < n * 2; i++) {
    const q = 3.4 - (i % 3) * 0.8;
    c.fillStyle = css([0xd8a8b0, 0xc8b4d8, 0xb08c9c][i % 3], 0.95);
    c.fillRect(8 + ((i * 37) % Math.max(1, w - 16)), h + 1 + (i % 3) * 2.4, q, q);
  }
}

/** Fills the current path, then gives it a firm outline inside the warm ring that everything harmful has. */
function hazardShape(c: C, fill: CanvasGradient, line: number): void {
  c.lineJoin = 'round';
  c.strokeStyle = css(STYLE.warning);
  c.lineWidth = 6.5;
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
    usableRim(c);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 28, 52, 27, 3, css(DEEP, 0.3));
  });
}
