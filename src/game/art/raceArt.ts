/**
 * The building climbed in a race: wall, windows, roof, door, bridge rails and the finish.
 * It sits behind the course, so it follows the background rule: pale, with soft edges, no ink outlines
 * except on the finish banner.
 */
import type Phaser from 'phaser';
import type { LevelData } from '../../levels/types';
import { paintTexture, type G } from './paint';
import { STYLE, type ThemeId } from './style';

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
    wall: 0xf3dcc0, brick: 0xe8c9a8, trim: 0xfff0dc, trimShade: 0xc9a287, frame: 0xb98a72, glass: 0x8fb4c9,
    lit: 0xffe6a3, roof: 0x9c6b78, snow: false,
  },
  meadow: {
    wall: 0xf3dcc0, brick: 0xe8c9a8, trim: 0xfff0dc, trimShade: 0xc9a287, frame: 0xb98a72, glass: 0x8fb4c9,
    lit: 0xffe6a3, roof: 0x9c6b78, snow: false,
  },
  ice: {
    wall: 0x6e86b4, brick: 0x647aa8, trim: 0xa9bddf, trimShade: 0x566a96, frame: 0x4d5f8a, glass: 0x8fb2d8,
    lit: 0xffdf9a, roof: 0x44557d, snow: true,
  },
};

const TILE = 128;
const WINDOW = { w: 56, h: 74 };
const WINDOW_SPACING = 200;
const DEPTH = -9; // behind decor and tracks, in front of the far scenery

function wallTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const look = LOOKS[theme];
  return paintTexture(scene, `facade-${theme}`, TILE, TILE, 1, (g: G) => {
    g.fillStyle(look.wall).fillRect(0, 0, TILE, TILE);
    g.fillStyle(look.brick);
    for (let row = 0; row < 8; row++) {
      for (let x = row % 2 === 0 ? 0 : -16; x < TILE; x += 32) {
        if ((row * 7 + x) % 5 === 0) g.fillRoundedRect(x + 2, row * 16 + 2, 28, 12, 3);
      }
      g.fillRect(0, row * 16 + 14, TILE, 2);
    }
  });
}

function windowTexture(scene: Phaser.Scene, theme: ThemeId, lit: boolean): string {
  const look = LOOKS[theme];
  const w = WINDOW.w + 16;
  const h = WINDOW.h + 20;
  return paintTexture(scene, `window-${theme}-${lit ? 'lit' : 'dark'}`, w, h, 1, (g: G) => {
    // Arched frame, panes, a glint and a sill.
    g.fillStyle(look.frame).fillRoundedRect(8, 4, WINDOW.w, WINDOW.h, { tl: 26, tr: 26, bl: 4, br: 4 });
    g.fillStyle(lit ? look.lit : look.glass).fillRoundedRect(13, 9, WINDOW.w - 10, WINDOW.h - 10, { tl: 21, tr: 21, bl: 2, br: 2 });
    g.fillStyle(look.frame).fillRect(w / 2 - 2, 8, 4, WINDOW.h - 8).fillRect(12, 42, WINDOW.w - 8, 4);
    g.fillStyle(0xffffff, 0.4).fillTriangle(17, 38, 17, 24, 27, 16);
    g.fillStyle(look.trim).fillRoundedRect(2, WINDOW.h + 3, w - 4, 10, 3);
    g.fillStyle(look.trimShade).fillRect(4, WINDOW.h + 10, w - 8, 3);
    if (look.snow) g.fillStyle(0xffffff).fillRoundedRect(3, WINDOW.h - 1, w - 6, 7, 3);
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
      const wx = first + i * WINDOW_SPACING - (WINDOW.w + 16) / 2;
      const wy = floorY - 84 - (WINDOW.h + 20) / 2;
      picture.drawFrame(key, undefined, wx - left, wy - top);
    }
    trim.fillStyle(look.trim).fillRect(x, floorY + 22, w, 9);
    trim.fillStyle(look.trimShade).fillRect(x, floorY + 31, w, 4);
    if (row === floors.length - 1) {
      const doorX = first + WINDOW_SPACING;
      trim.fillStyle(look.frame).fillRoundedRect(doorX - 42, floorY - 108, 84, 108, { tl: 40, tr: 40, bl: 0, br: 0 });
      trim.fillStyle(look.roof).fillRoundedRect(doorX - 34, floorY - 100, 68, 100, { tl: 32, tr: 32, bl: 0, br: 0 });
      trim.fillStyle(STYLE.coinGold).fillCircle(doorX + 18, floorY - 46, 5);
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
  const wood = 0x9a6a48;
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
  for (const px of [f.x - 6, f.x + f.w + 6]) {
    g.lineStyle(10, STYLE.ink).lineBetween(px, floor, px, top);
    g.lineStyle(5, 0xf6f8fc).lineBetween(px, floor, px, top);
    g.fillStyle(STYLE.coinGold).fillCircle(px, top - 4, 9);
    g.lineStyle(STYLE.outline, STYLE.ink).strokeCircle(px, top - 4, 9);
  }
  const w = f.w + 12;
  const cell = w / 8;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      g.fillStyle((i + j) % 2 === 0 ? STYLE.ink : 0xffffff).fillRect(f.x - 6 + i * cell, top + 8 + j * 11, cell, 11);
    }
  }
  g.lineStyle(STYLE.outline, STYLE.ink).strokeRect(f.x - 6, top + 8, w, 33);
}
