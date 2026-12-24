/**
 * Textures for the level itself: sky, backgrounds, ground, platforms, hazards and decor.
 * Made on demand for each theme, following the rules in style.ts.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { DecorKind, PlatformStyle, SurfaceKind } from '../../levels/types';
import { lighten, PALETTES, shade, STYLE, type Palette, type ThemeId } from './style';

type G = Phaser.GameObjects.Graphics;

/** Widest single platform texture, so phones with small texture limits cope. */
const CHUNK = 512;
/** Background layers repeat every this many pixels. */
const LAYER_W = 512;
const LAYER_H = 256;

function paint(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: G) => void): string {
  if (!scene.textures.exists(key)) {
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, Math.ceil(width), Math.ceil(height));
    g.destroy();
  }
  return key;
}

const ink = (g: G, width: number = STYLE.outline, alpha = 1): G => g.lineStyle(width, STYLE.ink, alpha);

/** A filled, outlined rounded box with a shade along the bottom and a highlight along the top. */
function box(g: G, x: number, y: number, w: number, h: number, colour: number, radius: number = STYLE.radius): void {
  const r = Math.min(radius, w / 2, h / 2);
  g.fillStyle(colour).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(shade(colour)).fillRoundedRect(x, y + h * 0.66, w, h * 0.34, { tl: 0, tr: 0, bl: r, br: r });
  if (w > r * 2) g.fillStyle(lighten(colour)).fillRect(x + r, y + 3, w - r * 2, 3);
  ink(g).strokeRoundedRect(x, y, w, h, r);
}

// ----- Sky and background -----

export function ensureLevelTextures(scene: Phaser.Scene, theme: ThemeId): void {
  const p = PALETTES[theme];
  paint(scene, `sky-${theme}`, 16, CONFIG.view.height, (g) => {
    const bands = 90;
    const h = CONFIG.view.height / bands;
    const top = Phaser.Display.Color.ValueToColor(p.skyTop);
    const bottom = Phaser.Display.Color.ValueToColor(p.skyBottom);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, bands, i);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, i * h, 16, h + 1);
    }
  });
  paint(scene, `cloud-${theme}`, 120, 60, (g) => {
    g.fillStyle(p.cloud);
    g.fillCircle(34, 38, 20).fillCircle(62, 28, 26).fillCircle(90, 40, 18).fillRoundedRect(20, 38, 82, 20, 10);
  });
  if (theme === 'ice') drawIceLayers(scene, p);
  else if (theme === 'town') drawTownLayers(scene, p);
  else drawHillLayers(scene, theme, p);
  if (theme === 'ice') {
    paint(scene, 'snow-fall', 256, 256, (g) => {
      for (let i = 0; i < 26; i++) {
        const x = 6 + ((i * 97) % 244);
        const y = 6 + ((i * 151) % 244);
        g.fillStyle(0xffffff, 0.85).fillCircle(x, y, 1.5 + (i % 3) * 0.7);
      }
    });
  }
}

/** Colour used to fill below the near layer, so pits show scenery and not sky. */
export const floorColour = (theme: ThemeId): number =>
  theme === 'ice' ? lighten(PALETTES.ice.hillNear, 0.15) : PALETTES[theme].hillNear;

function wave(g: G, colour: number, base: number, amp: number, waves: number): void {
  const points: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(0, LAYER_H)];
  for (let x = 0; x <= LAYER_W; x += 4) {
    const t = (x / LAYER_W) * Math.PI * 2;
    const y = base - Math.sin(t * waves) * amp - Math.sin(t * (waves * 2 + 1)) * amp * 0.35;
    points.push(new Phaser.Math.Vector2(x, y));
  }
  points.push(new Phaser.Math.Vector2(LAYER_W, LAYER_H));
  g.fillStyle(colour).fillPoints(points, true);
}

function drawHillLayers(scene: Phaser.Scene, theme: ThemeId, p: Palette): void {
  paint(scene, `hills-far-${theme}`, LAYER_W, LAYER_H, (g) => wave(g, p.hillFar, 110, 38, 2));
  paint(scene, `hills-near-${theme}`, LAYER_W, LAYER_H, (g) => wave(g, p.hillNear, 150, 30, 3));
}

function drawIceLayers(scene: Phaser.Scene, p: Palette): void {
  paint(scene, 'hills-far-ice', LAYER_W, LAYER_H, (g) => {
    // Snowy peaks. The first and last share a base line, so the layer repeats cleanly.
    const peaks: [number, number, number][] = [
      [70, 40, 120],
      [200, 80, 100],
      [330, 20, 140],
      [450, 70, 90],
    ];
    for (const [x, top, half] of peaks) {
      g.fillStyle(p.hillFar).fillTriangle(x - half, 190, x, top, x + half, 190);
      g.fillStyle(shade(p.hillFar, 0.08)).fillTriangle(x, top, x + half, 190, x + half * 0.2, 190);
      const cap = 0.34;
      const h = (190 - top) * cap;
      const w = half * cap;
      g.fillStyle(0xf4f9ff).fillTriangle(x - w, top + h, x, top, x + w, top + h);
      g.fillTriangle(x - w, top + h - 1, x - w * 0.5, top + h + 9, x, top + h - 1);
      g.fillTriangle(x, top + h - 1, x + w * 0.5, top + h + 9, x + w, top + h - 1);
    }
    g.fillStyle(p.hillFar).fillRect(0, 186, LAYER_W, LAYER_H - 186);
  });
  paint(scene, 'hills-near-ice', LAYER_W, LAYER_H, (g) => {
    const pine = lighten(p.foliage, 0.42);
    for (let i = 0; i < 11; i++) {
      const x = 24 + i * 46;
      const h = 56 + ((i * 29) % 42);
      const base = 170;
      g.fillStyle(pine);
      g.fillTriangle(x - 20, base, x, base - h * 0.7, x + 20, base);
      g.fillTriangle(x - 15, base - h * 0.35, x, base - h, x + 15, base - h * 0.35);
      g.fillStyle(0xeef6ff).fillTriangle(x - 6, base - h * 0.74, x, base - h, x + 6, base - h * 0.74);
    }
    wave(g, lighten(p.hillNear, 0.15), 160, 14, 3);
  });
}

function drawTownLayers(scene: Phaser.Scene, p: Palette): void {
  const roofs = (key: string, colour: number, base: number, step: number): void => {
    paint(scene, key, LAYER_W, LAYER_H, (g) => {
      for (let i = 0; i < LAYER_W / step; i++) {
        const x = i * step;
        const top = base - 20 - ((i * 37) % 50);
        g.fillStyle(colour).fillRect(x, top, step, LAYER_H - top);
        g.fillTriangle(x, top, x + step / 2, top - step * 0.3, x + step, top);
        if (i % 2 === 0) g.fillRect(x + step * 0.68, top - step * 0.34, step * 0.14, step * 0.3);
      }
    });
  };
  roofs('hills-far-town', p.hillFar, 130, 64);
  roofs('hills-near-town', p.hillNear, 180, 128);
}

// ----- Ground and platforms -----

interface PlatformLook {
  style: PlatformStyle;
  surface: SurfaceKind;
}

function drawPlatform(g: G, p: Palette, look: PlatformLook, w: number, h: number, first: boolean, last: boolean): void {
  const half = STYLE.outline / 2;
  // A side that carries on into the next piece is drawn past the edge, where it is cut off.
  const x = first ? half : -24;
  const right = last ? w - half : w + 24;
  const width = right - x;
  const height = h - STYLE.outline;
  const fill =
    look.style === 'ground' ? p.groundFill : look.style === 'slab' ? p.wood : look.style === 'block' ? p.block : p.stone;
  const r = Math.min(STYLE.radius, height / 2);
  g.fillStyle(fill).fillRoundedRect(x, half, width, height, r);

  if (look.style === 'ground') {
    g.fillStyle(p.groundSpot);
    for (let i = 0; i * 34 < w; i++) g.fillCircle(i * 34 + 16, 30 + ((i * 41) % Math.max(1, h - 40)), 4 + (i % 3) * 2);
    g.fillStyle(lighten(p.groundFill, 0.18));
    for (let i = 0; i * 58 < w; i++) g.fillCircle(i * 58 + 40, 28 + ((i * 23) % 50), 3);
  } else if (look.style === 'slab') {
    g.lineStyle(2, shade(p.wood));
    for (let px = 32; px < w; px += 32) g.lineBetween(px, 3, px, h - 3);
  } else {
    g.lineStyle(2, shade(fill));
    for (let row = 0; row * 18 < h; row++) {
      for (let px = row % 2 === 0 ? 32 : 16; px < w; px += 32) g.lineBetween(px, row * 18 + 2, px, row * 18 + 18);
      g.lineBetween(3, row * 18 + 18, w - 3, row * 18 + 18);
    }
  }
  g.fillStyle(shade(fill)).fillRect(Math.max(x, half), h - 8, Math.min(right, w - half) - Math.max(x, half), 5);

  const ice = look.surface === 'ice';
  if (look.style === 'ground' || ice) {
    const cap = ice ? p.block : p.groundTop;
    const capH = look.style === 'ground' ? 15 : Math.min(9, height);
    g.fillStyle(cap).fillRoundedRect(x, half, width, capH, { tl: r, tr: r, bl: 0, br: 0 });
    if (ice) {
      // Flat, glossy ice with slanting glints, clearly unlike snow or grass.
      g.fillStyle(shade(cap, 0.14)).fillRect(x, half + capH - 3, width, 3);
      g.lineStyle(3, 0xffffff, 0.95);
      for (let px = 10; px < w - 14; px += 38) {
        g.lineBetween(px, capH - 3, px + 8, 4);
        g.lineBetween(px + 8, capH - 3, px + 12, capH - 7);
      }
    } else {
      g.fillStyle(cap);
      for (let px = 10; px < w - 4; px += 17) g.fillCircle(px, half + capH, 6);
      // A snow cap gets its second tone below; grass gets a highlight above.
      g.fillStyle(lighten(cap, 0.4)).fillRect(Math.max(x, 6), 3, Math.min(right, w - 6) - Math.max(x, 6), 3);
    }
    g.lineStyle(2, shade(cap), 0.7);
    if (look.style === 'ground') g.lineBetween(x, half + capH + 7, right, half + capH + 7);
  } else {
    g.fillStyle(lighten(fill)).fillRect(Math.max(x, 8), 4, Math.min(right, w - 8) - Math.max(x, 8), 3);
  }
  ink(g).strokeRoundedRect(x, half, width, height, r);
}

/** Draws a platform of any width at (x, y), top left, and returns its pieces. */
export function addPlatformImages(
  scene: Phaser.Scene,
  theme: ThemeId,
  look: PlatformLook,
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
    paint(scene, key, width, h, (g) => drawPlatform(g, PALETTES[theme], look, width, h, first, last));
    images.push(scene.add.image(x + left, y, key).setOrigin(0));
  }
  return images;
}

/** A thin bridge piece, whole or cracked. */
export function crumbleTexture(scene: Phaser.Scene, theme: ThemeId, w: number, cracked: boolean): string {
  const h = CONFIG.crumble.height;
  const p = PALETTES[theme];
  const colour = theme === 'ice' ? p.block : p.wood;
  return paint(scene, `crumble-${theme}-${w}-${cracked ? 'cracked' : 'whole'}`, w, h + 10, (g) => {
    box(g, 2, 2, w - 4, h - 3, colour, 6);
    // Little icicles or splinters underneath say "this is fragile".
    g.fillStyle(shade(colour, 0.1));
    for (let x = 10; x < w - 14; x += 18) {
      g.fillTriangle(x, h - 1, x + 5, h + 8, x + 10, h - 1);
      ink(g, STYLE.thinOutline).strokeTriangle(x, h - 1, x + 5, h + 8, x + 10, h - 1);
    }
    if (!cracked) {
      g.lineStyle(2, 0xffffff, 0.9).lineBetween(14, h - 7, 22, 6).lineBetween(w - 30, h - 7, w - 24, 7);
      return;
    }
    g.lineStyle(3, STYLE.ink, 1);
    for (let x = w * 0.18; x < w - 8; x += w * 0.3) {
      g.beginPath();
      g.moveTo(x, 2).lineTo(x + 7, 7).lineTo(x - 2, 11).lineTo(x + 6, h - 1);
      g.strokePath();
      g.lineBetween(x + 7, 7, x + 15, 5);
    }
  });
}

export function spikesTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  return paint(scene, `spikes-${theme}`, 24, 20, (g) => {
    g.fillStyle(p.hazard).fillTriangle(2, 19, 12, 2, 22, 19);
    g.fillStyle(shade(p.hazard)).fillTriangle(12, 2, 22, 19, 13, 19);
    ink(g, STYLE.thinOutline).strokeTriangle(2, 19, 12, 2, 22, 19);
    g.fillStyle(p.hazardLight).fillTriangle(9, 7, 12, 2, 15, 7);
  });
}

export function icicleTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const { icicleWidth: w, icicleHeight: h } = CONFIG.trap;
  return paint(scene, `icicle-${theme}`, w, h, (g) => {
    g.fillStyle(p.hazard).fillTriangle(2, 2, w - 2, 2, w / 2, h - 2);
    g.fillStyle(p.hazardLight).fillTriangle(w / 2 + 2, 2, w - 2, 2, w / 2, h - 2);
    ink(g, STYLE.thinOutline).strokeTriangle(2, 2, w - 2, 2, w / 2, h - 2);
    g.lineStyle(2, 0xffffff).lineBetween(7, 7, w / 2 - 2, h * 0.55);
  });
}

/** The spiky column of a snow burst. */
export function burstTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const { burstWidth: w, burstHeight: h } = CONFIG.trap;
  return paint(scene, `burst-${theme}`, w, h, (g) => {
    const points = [
      [4, h], [8, h * 0.62], [1, h * 0.45], [11, h * 0.36], [7, h * 0.12], [w * 0.42, h * 0.24], [w / 2, 2],
      [w * 0.62, h * 0.22], [w - 6, h * 0.1], [w - 10, h * 0.38], [w - 1, h * 0.5], [w - 9, h * 0.64], [w - 4, h],
    ].map(([x, y]) => new Phaser.Math.Vector2(x, y));
    g.fillStyle(p.hazard).fillPoints(points, true);
    g.fillStyle(p.hazardLight).fillTriangle(w * 0.3, h, w / 2, h * 0.3, w * 0.7, h);
    ink(g, STYLE.thinOutline).strokePoints(points, true);
  });
}

export function burstVentTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const w = CONFIG.trap.burstWidth + 8;
  return paint(scene, `vent-${theme}`, w, 18, (g) => {
    box(g, 2, 3, w - 4, 14, p.stone, 6);
    g.fillStyle(p.hazardLight).fillRoundedRect(10, 5, w - 20, 5, 2);
  });
}

export function chestTexture(scene: Phaser.Scene, theme: ThemeId, open: boolean): string {
  const p = PALETTES[theme];
  return paint(scene, `chest-${theme}-${open ? 'open' : 'shut'}`, 56, 54, (g) => {
    if (open) {
      box(g, 6, 2, 44, 18, shade(p.wood, 0.15), 8);
      g.fillStyle(STYLE.ink).fillRect(8, 22, 40, 10);
    } else {
      box(g, 4, 16, 48, 18, p.wood, 9);
    }
    box(g, 4, 30, 48, 22, p.wood, 5);
    g.fillStyle(STYLE.coinGold).fillRect(10, 32, 5, 18).fillRect(41, 32, 5, 18);
    if (!open) {
      box(g, 22, 27, 12, 13, STYLE.coinGold, 3);
      g.fillStyle(STYLE.ink).fillCircle(28, 33, 2);
    }
  });
}

// ----- Decor -----

/** Decor texture: feet on the bottom edge, centred. Softer outlines than play objects. */
export function decorTexture(scene: Phaser.Scene, theme: ThemeId, kind: DecorKind): string {
  const p = PALETTES[theme];
  const snowy = theme === 'ice';
  const line = (g: G): G => ink(g, STYLE.thinOutline, 0.6);
  const key = `decor-${theme}-${kind}`;
  const blob = (g: G, circles: [number, number, number][], colour: number): void => {
    // Outline first, then fill on top, so only the outer edge keeps a line.
    for (const [x, y, r] of circles) g.fillStyle(STYLE.ink, 0.6).fillCircle(x, y, r + 2);
    for (const [x, y, r] of circles) g.fillStyle(shade(colour, 0.15)).fillCircle(x, y, r);
    for (const [x, y, r] of circles) g.fillStyle(colour).fillCircle(x - 2, y - 3, r - 3);
    for (const [x, y, r] of circles) g.fillStyle(lighten(colour, 0.2)).fillCircle(x - r * 0.35, y - r * 0.4, r * 0.25);
  };
  const trunk = (g: G, x: number, y: number, w: number, h: number, colour: number): void => {
    g.fillStyle(colour).fillRoundedRect(x, y, w, h, 3);
    g.fillStyle(shade(colour)).fillRect(x + w * 0.6, y + 2, w * 0.4, h - 3);
    line(g).strokeRoundedRect(x, y, w, h, 3);
  };

  if (kind === 'pine') {
    return paint(scene, key, 80, 130, (g) => {
      trunk(g, 33, 100, 14, 29, p.trunk);
      const tiers: [number, number, number][] = [
        [112, 66, 37],
        [82, 40, 30],
        [54, 4, 23],
      ];
      for (const [base, top, half] of tiers) {
        g.fillStyle(p.foliage).fillTriangle(40 - half, base, 40, top, 40 + half, base);
        g.fillStyle(shade(p.foliage, 0.18)).fillTriangle(40, top, 40 + half, base, 46, base);
        line(g).strokeTriangle(40 - half, base, 40, top, 40 + half, base);
        if (snowy) {
          const w = half * 0.45;
          const h = (base - top) * 0.45;
          g.fillStyle(0xffffff).fillTriangle(40 - w, top + h, 40, top + 1, 40 + w, top + h);
          g.fillCircle(40 - w * 0.5, top + h, 4).fillCircle(40 + w * 0.5, top + h, 4);
        }
      }
    });
  }
  if (kind === 'tree' || kind === 'birch') {
    const birch = kind === 'birch';
    return paint(scene, key, 88, 120, (g) => {
      trunk(g, birch ? 39 : 36, 58, birch ? 10 : 16, 61, birch ? 0xe9e6dc : p.trunk);
      if (birch) g.fillStyle(STYLE.ink, 0.6).fillRect(40, 72, 5, 2).fillRect(43, 90, 5, 2).fillRect(40, 104, 4, 2);
      blob(
        g,
        birch ? [[44, 26, 22], [34, 46, 18], [55, 48, 17]] : [[44, 30, 27], [25, 50, 21], [63, 50, 21], [44, 56, 20]],
        birch ? lighten(p.foliage, 0.2) : p.foliage,
      );
      if (snowy) g.fillStyle(0xffffff).fillEllipse(44, birch ? 10 : 9, 28, 10);
    });
  }
  if (kind === 'bush') {
    return paint(scene, key, 70, 40, (g) => {
      blob(g, [[20, 27, 14], [36, 20, 17], [52, 28, 13]], p.foliage);
      g.fillStyle(p.accent).fillCircle(28, 24, 3).fillCircle(46, 30, 3).fillCircle(40, 14, 3);
      if (snowy) g.fillStyle(0xffffff).fillEllipse(36, 7, 22, 8);
    });
  }
  if (kind === 'snowPile') {
    return paint(scene, key, 80, 34, (g) => {
      const c = snowy ? 0xffffff : p.stone;
      blob(g, [[22, 30, 15], [42, 24, 20], [61, 30, 13]], c);
    });
  }
  if (kind === 'sign') {
    return paint(scene, key, 56, 60, (g) => {
      trunk(g, 24, 26, 8, 33, p.trunk);
      box(g, 3, 6, 50, 28, p.wood, 6);
      g.fillStyle(p.accent).fillTriangle(34, 12, 45, 20, 34, 28).fillRect(14, 17, 22, 6);
    });
  }
  if (kind === 'snowman') {
    return paint(scene, key, 70, 84, (g) => {
      // Twig arm, then body, head and face. The hat is a separate picture so it can be tipped.
      g.lineStyle(3, p.trunk).lineBetween(18, 52, 3, 40).lineBetween(8, 45, 4, 48);
      blob(g, [[35, 62, 20]], 0xffffff);
      blob(g, [[35, 30, 14]], 0xffffff);
      g.fillStyle(STYLE.ink).fillCircle(30, 27, 2.4).fillCircle(41, 27, 2.4);
      g.fillStyle(0xff8a3d).fillTriangle(35, 31, 48, 34, 35, 36);
      g.lineStyle(2, STYLE.ink).beginPath().arc(34, 34, 7, 0.5, Math.PI - 0.8).strokePath();
      g.fillStyle(p.accent).fillRoundedRect(22, 41, 27, 7, 3).fillRoundedRect(40, 44, 8, 17, 3);
      g.fillStyle(STYLE.ink).fillCircle(33, 56, 2.5).fillCircle(33, 66, 2.5);
    });
  }
  if (kind === 'grove') {
    // A wall of pale pines that darkens the forest without competing with anything in play.
    return paint(scene, key, 260, 290, (g) => {
      const trees: [number, number, number][] = [[40, 230, 40], [96, 286, 48], [160, 204, 38], [214, 262, 46]];
      const back = shade(p.foliage, 0.2);
      for (const [x, h, half] of trees) {
        g.fillStyle(shade(p.trunk, 0.2)).fillRect(x - 5, 266, 10, 24);
        for (let tier = 0; tier < 4; tier++) {
          const base = 270 - (tier * h) / 5.5;
          const top = base - h * 0.4;
          const w = half * (1 - tier * 0.17);
          g.fillStyle(lighten(back, 0.12)).fillTriangle(x - w, base, x, top, x + w, base);
          g.fillStyle(back).fillTriangle(x, top, x + w, base, x + w * 0.1, base);
          g.fillStyle(0xdcecff).fillTriangle(x - w * 0.3, top + h * 0.12, x, top, x + w * 0.3, top + h * 0.12);
        }
      }
    });
  }
  if (kind === 'tower') {
    // The tall building that leads on to the next world.
    return paint(scene, key, 240, 400, (g) => {
      box(g, 30, 66, 180, 332, p.stone, 10);
      g.lineStyle(2, shade(p.stone, 0.14));
      for (let y = 94; y < 390; y += 26) g.lineBetween(34, y, 206, y);
      g.fillStyle(p.accent).fillTriangle(14, 72, 120, 12, 226, 72);
      g.fillStyle(0xffffff).fillTriangle(78, 36, 120, 12, 162, 36);
      ink(g).strokeTriangle(14, 72, 120, 12, 226, 72);
      g.lineStyle(3, STYLE.ink).lineBetween(120, 12, 120, 0);
      g.fillStyle(STYLE.heart).fillTriangle(121, 0, 146, 6, 121, 12);
      for (const y of [96, 170, 244]) {
        for (const x of [56, 148]) {
          box(g, x, y, 36, 48, 0xffe9a8, 16);
          g.lineStyle(2, STYLE.ink).lineBetween(x + 18, y, x + 18, y + 48).lineBetween(x, y + 26, x + 36, y + 26);
          box(g, x - 6, y + 48, 48, 9, 0xffffff, 4);
        }
      }
      box(g, 86, 318, 68, 80, p.wood, 30);
      g.lineStyle(2, shade(p.wood)).lineBetween(120, 322, 120, 396);
      g.fillStyle(STYLE.ink).fillCircle(111, 362, 3).fillCircle(129, 362, 3);
    });
  }
  return paint(scene, key, 44, 130, (g) => {
    g.fillStyle(0xfff1c4, 0.35).fillCircle(22, 22, 21);
    g.fillStyle(0x56627a).fillRect(19, 30, 6, 99).fillRoundedRect(13, 120, 18, 9, 3);
    line(g).strokeRect(19, 30, 6, 90).strokeRoundedRect(13, 120, 18, 9, 3);
    box(g, 12, 12, 20, 22, 0xfff1c4, 6);
    g.fillStyle(snowy ? 0xffffff : p.accent).fillRoundedRect(9, 6, 26, 9, 4);
    line(g).strokeRoundedRect(9, 6, 26, 9, 4);
  });
}

/** The snowman's hat, drawn on its own so he can tip it. */
export function snowmanHatTexture(scene: Phaser.Scene): string {
  return paint(scene, 'snowman-hat', 34, 26, (g) => {
    box(g, 8, 2, 18, 18, 0x56627a, 3);
    g.fillStyle(PALETTES.ice.accent).fillRect(9, 13, 16, 4);
    box(g, 2, 18, 30, 6, 0x56627a, 3);
  });
}
