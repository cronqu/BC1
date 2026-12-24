/**
 * The building climbed in a race: wall, windows, roof, door, bridge rails and the finish.
 * It sits behind the course, so it follows the background rule: muted and low in contrast,
 * with warm light in some windows and firm edges only on the finish banner.
 */
import type Phaser from 'phaser';
import type { LevelData } from '../../levels/types';
import { canvasTexture, css, glow, gradient, path, roundRect } from './canvas';
import type { G } from './paint';
import { edge, lighten, PALETTES, shade, STYLE, type ThemeId } from './style';

interface Look {
  wall: number;
  brick: number;
  trim: number;
  trimShade: number;
  frame: number;
  glass: number;
  lit: number;
  roof: number;
  snow: boolean;
}

const LOOKS: Record<ThemeId, Look> = {
  town: {
    wall: 0x94718f, brick: 0x846486, trim: 0xc9a0a6, trimShade: 0x67507a, frame: 0x574170, glass: 0x5f7fa0,
    lit: 0xffd8a0, roof: 0x4d4272, snow: false,
  },
  meadow: {
    wall: 0x8c8a78, brick: 0x7d7c6e, trim: 0xc7c2a4, trimShade: 0x62665e, frame: 0x50584f, glass: 0x5f8f9a,
    lit: 0xffdca0, roof: 0x5d6672, snow: false,
  },
  ice: {
    wall: 0x486497, brick: 0x3f598a, trim: 0x7f9cc8, trimShade: 0x34487a, frame: 0x2c3d6a, glass: 0x5f86bc,
    lit: 0xffd296, roof: 0x34446f, snow: true,
  },
};

const TILE = 128;
const WINDOW = { w: 56, h: 74 };
const WINDOW_SPACING = 200;
const WINDOW_GLOW = 30;
const DEPTH = -9; // behind decor and tracks, in front of the far scenery

function wallTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const look = LOOKS[theme];
  return canvasTexture(scene, `facade-${theme}`, TILE, TILE, (c) => {
    c.fillStyle = css(look.wall);
    c.fillRect(0, 0, TILE, TILE);
    for (let row = 0; row < 8; row++) {
      for (let x = row % 2 === 0 ? 0 : -16; x < TILE; x += 32) {
        const tone = (row * 7 + x + 160) % 5;
        roundRect(c, x + 1, row * 16 + 1, 30, 13, 3);
        c.fillStyle = css(tone === 0 ? look.brick : tone === 3 ? lighten(look.wall, 0.07) : look.wall);
        c.fill();
        c.fillStyle = css(0xffffff, 0.07);
        c.fillRect(x + 3, row * 16 + 2, 26, 2);
      }
      c.fillStyle = css(look.brick);
      c.fillRect(0, row * 16 + 14, TILE, 2);
    }
  });
}

function windowTexture(scene: Phaser.Scene, theme: ThemeId, lit: boolean): string {
  const look = LOOKS[theme];
  const warm = PALETTES[theme].warm;
  const w = WINDOW.w + 16 + WINDOW_GLOW * 2;
  const h = WINDOW.h + 20 + WINDOW_GLOW * 2;
  return canvasTexture(scene, `window-${theme}-${lit ? 'lit' : 'dark'}`, w, h, (c) => {
    if (lit) glow(c, w / 2, h / 2, w / 2, warm, 0.5);
    c.translate(WINDOW_GLOW, WINDOW_GLOW);
    const mid = WINDOW.w / 2 + 8;
    const arch = (x: number, y: number, aw: number, ah: number): void => {
      c.beginPath();
      c.moveTo(x, y + ah);
      c.lineTo(x, y + aw / 2);
      c.arc(x + aw / 2, y + aw / 2, aw / 2, Math.PI, 0);
      c.lineTo(x + aw, y + ah);
      c.closePath();
    };
    arch(8, 4, WINDOW.w, WINDOW.h);
    c.fillStyle = css(look.frame);
    c.fill();
    arch(13, 9, WINDOW.w - 10, WINDOW.h - 10);
    c.fillStyle = gradient(c, 0, 9, 0, WINDOW.h, lit ? [[0, 0xfff0cc], [1, warm]] : [[0, lighten(look.glass, 0.25)], [1, shade(look.glass, 0.35)]]);
    c.fill();
    c.fillStyle = css(look.frame);
    c.fillRect(mid - 2, 8, 4, WINDOW.h - 8);
    c.fillRect(12, 42, WINDOW.w - 8, 4);
    if (!lit) {
      path(c, [[17, 38], [17, 24], [27, 16]]);
      c.fillStyle = css(0xffffff, 0.28);
      c.fill();
    }
    roundRect(c, 2, WINDOW.h + 3, WINDOW.w + 12, 10, 3);
    c.fillStyle = css(look.trim);
    c.fill();
    c.fillStyle = css(look.trimShade);
    c.fillRect(4, WINDOW.h + 10, WINDOW.w + 8, 3);
    if (look.snow) {
      roundRect(c, 3, WINDOW.h - 1, WINDOW.w + 10, 7, 3);
      c.fillStyle = css(0xd8e8fb);
      c.fill();
    }
  });
}

/** Room around the building in the baked picture, for the roof's overhang and chimneys. */
const MARGIN = { side: 36, top: 132 };

/**
 * Draws the building behind a race course. It never changes, so it is baked into one picture:
 * cheaper on a phone than a few hundred shapes drawn every frame.
 */
export function buildRaceScenery(scene: Phaser.Scene, level: LevelData): void {
  const race = level.race;
  if (!race) return;
  const theme = level.theme;
  const look = LOOKS[theme];
  const { x, y, w, h } = race.building;
  const left = x - MARGIN.side;
  const top = y - MARGIN.top;
  const picture = scene.add
    .renderTexture(left, top, w + MARGIN.side * 2, h + MARGIN.top)
    .setOrigin(0)
    .setDepth(DEPTH);
  const shapes = (): G => scene.make.graphics({}, false);
  const stamp = (g: G): void => {
    picture.draw(g, -left, -top);
    g.destroy();
  };

  const wall = wallTexture(scene, theme);
  for (let row = 0; row < h; row += TILE) {
    for (let column = 0; column < w; column += TILE) {
      picture.drawFrame(wall, undefined, MARGIN.side + column, MARGIN.top + row);
    }
  }

  // Floors: one window row above each ledge height, with a trim band marking the storey.
  const floors = [...new Set(level.oneWay.map((p) => p.y))].filter((fy) => fy > y + 40).sort((a, b) => a - b);
  floors.push(level.spawn.y);
  const trim = shapes();
  const lightsOn = theme === 'ice' ? 0.28 : 0.35; // share of windows with a light on
  floors.forEach((floorY, row) => {
    const columns = Math.floor((w - 120) / WINDOW_SPACING) + 1;
    const first = x + (w - (columns - 1) * WINDOW_SPACING) / 2;
    for (let i = 0; i < columns; i++) {
      if (row === floors.length - 1 && i === 1) continue; // the front door goes here
      const lit = ((i * 7 + row * 3) % 10) / 10 < lightsOn;
      const key = windowTexture(scene, theme, lit);
      const wx = first + i * WINDOW_SPACING - (WINDOW.w + 16) / 2 - WINDOW_GLOW;
      const wy = floorY - 84 - (WINDOW.h + 20) / 2 - WINDOW_GLOW;
      picture.drawFrame(key, undefined, wx - left, wy - top);
    }
    // A soft shadow under each storey band gives the wall some depth.
    trim.fillStyle(0x151638, 0.18).fillRect(x, floorY + 35, w, 8);
    trim.fillStyle(look.trim).fillRect(x, floorY + 22, w, 9);
    trim.fillStyle(look.trimShade).fillRect(x, floorY + 31, w, 4);
    if (row === floors.length - 1) {
      const doorX = first + WINDOW_SPACING;
      trim.fillStyle(look.frame).fillRoundedRect(doorX - 42, floorY - 108, 84, 108, { tl: 40, tr: 40, bl: 0, br: 0 });
      trim.fillStyle(look.roof).fillRoundedRect(doorX - 34, floorY - 100, 68, 100, { tl: 32, tr: 32, bl: 0, br: 0 });
      trim.fillStyle(PALETTES[theme].warm).fillCircle(doorX + 18, floorY - 46, 5);
    }
  });

  // Corner stones, so the sides read as the edges of a building.
  for (const side of [x, x + w]) {
    for (let cy = y; cy < y + h; cy += 28) {
      const wide = ((cy - y) / 28) % 2 === 0 ? 30 : 22;
      const sx = side === x ? x - 6 : x + w + 6 - wide;
      trim.fillStyle(look.trim).fillRect(sx, cy + 1, wide, 25);
      trim.fillStyle(look.trimShade).fillRect(sx, cy + 22, wide, 4);
    }
  }
  // Light from one side and shade from the other.
  // Built from thin strips that fade out, so neither side ends in a visible line.
  const strip = w * 0.015;
  for (let i = 0; i < 16; i++) {
    const fade = 1 - i / 16;
    trim.fillStyle(0xffe2c0, 0.11 * fade).fillRect(x + i * strip, y, strip, h);
    trim.fillStyle(0x151638, 0.18 * fade).fillRect(x + w - (i + 1) * strip, y, strip, h);
  }
  stamp(trim);

  const roof = shapes();
  drawRoof(roof, level, look);
  stamp(roof);
  const rails = shapes();
  drawRails(rails, level);
  stamp(rails);
  drawFinish(scene, level);
}

/** A cornice, a parapet and a few chimneys along the top edge. */
function drawRoof(g: G, level: LevelData, look: Look): void {
  const { x, y, w } = level.race!.building;
  // Chimneys and a water tank stand on the roof, behind the runners.
  for (const [at, height] of [[0.27, 86], [0.55, 62], [0.72, 104]] as const) {
    const cx = x + w * at;
    g.fillStyle(look.roof).fillRect(cx - 22, y - height, 44, height);
    g.fillStyle(look.trim).fillRect(cx - 28, y - height - 12, 56, 14);
    if (look.snow) g.fillStyle(0xffffff).fillRoundedRect(cx - 30, y - height - 20, 60, 12, 6);
  }
  g.fillStyle(look.roof).fillRect(x - 24, y - 6, w + 48, 30);
  g.fillStyle(look.trim).fillRect(x - 30, y - 12, w + 60, 10);
  g.fillStyle(look.trimShade).fillRect(x - 24, y + 24, w + 48, 6);
  for (let px = x - 14; px < x + w + 10; px += 34) g.fillStyle(look.trimShade).fillRect(px, y + 4, 14, 14);
  if (look.snow) {
    g.fillStyle(0xffffff).fillRoundedRect(x - 32, y - 18, w + 64, 12, 6);
    for (let px = x - 20; px < x + w; px += 41) g.fillCircle(px, y - 7, 5 + (Math.abs(px) % 5));
  }
}

/** Wooden ledges are balconies and bridges: give them posts and a hand rope. */
function drawRails(g: G, level: LevelData): void {
  const wood = 0x7d5446;
  for (const p of level.oneWay.filter((q) => q.style === 'slab' && q.w <= 340)) {
    const posts = Math.max(2, Math.round(p.w / 70) + 1);
    const step = (p.w - 12) / (posts - 1);
    for (let i = 0; i < posts; i++) {
      const px = p.x + 6 + i * step;
      g.fillStyle(wood).fillRoundedRect(px - 4, p.y - 34, 8, 36, 3);
      g.fillCircle(px, p.y - 34, 5);
      if (i === posts - 1) continue;
      // The rope sags between posts.
      g.lineStyle(3, wood).beginPath();
      for (let k = 0; k <= 8; k++) {
        const sx = px + (step * k) / 8;
        const sy = p.y - 30 + Math.sin((k / 8) * Math.PI) * 9;
        if (k === 0) g.moveTo(sx, sy);
        else g.lineTo(sx, sy);
      }
      g.strokePath();
    }
  }
}

/** Two poles and a chequered banner over the finish. */
function drawFinish(scene: Phaser.Scene, level: LevelData): void {
  const f = level.race!.finish;
  const floor = f.y + f.h;
  const g = scene.add.graphics().setDepth(2);
  const top = floor - 150;
  const dark = 0x1f2a5c;
  const { accent, warm } = PALETTES[level.theme];
  for (const px of [f.x - 6, f.x + f.w + 6]) {
    g.lineStyle(10, dark).lineBetween(px, floor, px, top);
    g.lineStyle(6, 0xdfe6f6).lineBetween(px, floor, px, top);
    g.lineStyle(2, 0xffffff).lineBetween(px - 1, floor - 2, px - 1, top + 2);
    g.fillStyle(accent).fillCircle(px, top - 4, 9);
    g.fillStyle(lighten(accent, 0.55)).fillCircle(px - 3, top - 7, 3);
    g.lineStyle(STYLE.outline, edge(accent)).strokeCircle(px, top - 4, 9);
    scene.add.image(px, top - 4, 'soft-glow').setDisplaySize(64, 64).setTint(warm).setAlpha(0.45).setDepth(2).setBlendMode(1);
  }
  const w = f.w + 12;
  const cell = w / 8;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      g.fillStyle((i + j) % 2 === 0 ? dark : 0xffffff).fillRect(f.x - 6 + i * cell, top + 8 + j * 11, cell, 11);
    }
  }
  g.lineStyle(STYLE.outline, dark).strokeRect(f.x - 6, top + 8, w, 33);
}
