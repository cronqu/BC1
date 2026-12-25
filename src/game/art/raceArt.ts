/**
 * The building climbed in a race: wall, windows, roof, door, bridge rails and the finish.
 * It sits behind the course, so it follows the background rule: muted and low in contrast,
 * with warm light in some windows and firm edges only on the finish banner.
 */
import type Phaser from 'phaser';
import type { LevelData } from '../../levels/types';
import { canvasTexture, css, ellipse, foliage, glow, gradient, grain, lampString, path, random, roundRect, strand, type C } from './canvas';
import { awning, bunting } from './landmarks';
import type { G } from './paint';
import { edge, lighten, mix, PALETTES, STYLE, type ThemeId } from './style';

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
    wall: 0x5b3f78, brick: 0x4a3268, trim: 0xb8788e, trimShade: 0x4a2f62, frame: 0x35204e, glass: 0x35578a,
    lit: 0xffc070, roof: 0x2a5a72, snow: false,
  },
  meadow: {
    wall: 0x5f6f66, brick: 0x4e5e58, trim: 0xa8a884, trimShade: 0x43524c, frame: 0x32403c, glass: 0x2f6f80,
    lit: 0xffc878, roof: 0x4a5668, snow: false,
  },
  ice: {
    wall: 0x2c4688, brick: 0x233a78, trim: 0x6488c8, trimShade: 0x1f2f6a, frame: 0x18265a, glass: 0x2f5aa4,
    lit: 0xffc078, roof: 0x2a3a78, snow: true,
  },
};

const TILE = 128;
const WINDOW = { w: 56, h: 74 };
const WINDOW_SPACING = 200;
const WINDOW_GLOW = 30;
const DEEP = 0x0e1038;
const DEPTH = -9; // behind decor and tracks, in front of the far scenery

function wallTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const look = LOOKS[theme];
  const size = TILE * 4;
  return canvasTexture(scene, `facade-${theme}`, size, size, (c) => {
    const rand = random(theme.length * 13);
    c.fillStyle = css(mix(look.brick, DEEP, 0.28));
    c.fillRect(0, 0, size, size);
    const tints = [look.wall, look.wall, look.brick, mix(look.wall, look.trim, 0.12), mix(look.wall, 0x9a5a90, 0.16), mix(look.brick, DEEP, 0.16)];
    for (let row = 0; row < size / 16; row++) {
      for (let i = 0; i < size / 32; i++) {
        const tone = tints[Math.floor(rand() * tints.length)];
        for (const x of [i * 32 - (row % 2) * 16, i * 32 - (row % 2) * 16 + size]) {
          if (x >= size) continue;
          roundRect(c, x + 1, row * 16 + 1, 30, 14, 3);
          c.fillStyle = gradient(c, 0, row * 16, 0, row * 16 + 15, [[0, mix(tone, look.trim, 0.12)], [0.35, tone], [1, mix(tone, DEEP, 0.16)]]);
          c.fill();
        }
      }
    }
    // Weathered patches, so the wall does not look like a plain grid.
    for (let i = 0; i < 16; i++) {
      const [x, y, r] = [70 + rand() * (size - 140), 60 + rand() * (size - 120), 34 + rand() * 34];
      glow(c, x, y, r, i % 2 ? DEEP : look.trim, i % 2 ? 0.22 : 0.1);
    }
    grain(c, size, size, 0.1);
  });
}

function windowTexture(scene: Phaser.Scene, theme: ThemeId, lit: boolean): string {
  const look = LOOKS[theme];
  const warm = look.lit;
  const w = WINDOW.w + 16 + WINDOW_GLOW * 2;
  const h = WINDOW.h + 20 + WINDOW_GLOW * 2;
  return canvasTexture(scene, `window-${theme}-${lit ? 'lit' : 'dark'}`, w, h, (c) => {
    if (lit) glow(c, w / 2, h / 2, w / 2, STYLE.lamplight, 0.62);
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
    c.fillStyle = gradient(c, 8, 0, 8 + WINDOW.w, 0, [[0, look.frame], [1, mix(look.frame, look.trim, 0.45)]]);
    c.fill();
    arch(13, 9, WINDOW.w - 10, WINDOW.h - 10);
    c.fillStyle = gradient(c, 0, 9, 0, WINDOW.h, lit ? [[0, 0xffe6b4], [0.5, warm], [1, 0xf08a4a]] : [[0, mix(look.glass, 0xffffff, 0.16)], [1, mix(look.glass, DEEP, 0.55)]]);
    c.fill();
    c.save();
    c.clip();
    if (lit) {
      // Curtains, and a pot plant on the sill.
      for (const s of [-1, 1]) {
        c.fillStyle = css(0xc4586a, 0.75);
        c.beginPath();
        c.moveTo(mid + s * 30, 6);
        c.quadraticCurveTo(mid + s * 8, 30, mid + s * 24, 64);
        c.lineTo(mid + s * 30, WINDOW.h);
        c.fill();
      }
      ellipse(c, mid + 9, 60, 8, 8, css(mix(PALETTES[theme].foliage, DEEP, 0.2)));
      c.fillStyle = css(0x8a4a3a);
      c.fillRect(mid + 4, 65, 11, 10);
    } else {
      path(c, [[10, 52], [40, 8], [52, 8], [12, 68]]);
      c.fillStyle = css(0xffffff, 0.12);
      c.fill();
    }
    c.restore();
    c.fillStyle = css(look.frame);
    c.fillRect(mid - 2, 8, 4, WINDOW.h - 8);
    c.fillRect(12, 42, WINDOW.w - 8, 4);
    // Homes with a light on have their awning out.
    if (lit) awning(c, 1, 0, WINDOW.w + 14, 13, ...(theme === 'ice' ? [0x3f5fae, 0x9fb4e4] : [0xa84068, 0xe0b0a0]) as [number, number]);
    c.fillStyle = css(DEEP, 0.45);
    c.fillRect(4, WINDOW.h + 13, WINDOW.w + 8, 5);
    roundRect(c, 2, WINDOW.h + 3, WINDOW.w + 12, 10, 3);
    c.fillStyle = gradient(c, 2, 0, WINDOW.w + 14, 0, [[0, look.trimShade], [1, look.trim]]);
    c.fill();
    if (look.snow) {
      roundRect(c, 3, WINDOW.h - 1, WINDOW.w + 10, 7, 3);
      c.fillStyle = css(0xa8c6f0);
      c.fill();
    }
  });
}

/** What dresses the wall between windows: awnings, ivy, lamps, flags and frost. */
function paintDressing(c: C, theme: ThemeId, w: number, seed: number): void {
  const p = PALETTES[theme];
  const rand = random(seed);
  // A lantern on a bracket, with its light on the brick.
  const lx = w * 0.72;
  glow(c, lx, 62, 62, STYLE.lamplight, 0.6);
  c.strokeStyle = css(DEEP);
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(lx + 16, 44);
  c.quadraticCurveTo(lx + 10, 38, lx, 48);
  c.stroke();
  roundRect(c, lx - 6, 50, 12, 18, 4);
  c.fillStyle = gradient(c, 0, 50, 0, 68, [[0, 0xffeac4], [1, p.warm]]);
  c.fill();
  c.fillStyle = css(DEEP);
  c.fillRect(lx - 7, 48, 14, 4);
  c.fillRect(lx - 7, 66, 14, 3);
  if (theme === 'ice') {
    // Frost gathered in the corner of the wall, and slim blunt icicles.
    for (let i = 0; i < 15; i++) {
      const x = w * 0.42 + i * 6;
      c.strokeStyle = gradient(c, 0, 4, 0, 30, [[0, 0x7fa6e2, 0.75], [1, 0x7fa6e2, 0.05]]);
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, 4);
      c.lineTo(x, 8 + rand() * 20);
      c.stroke();
    }
    return;
  }
  // Ivy climbing down from the storey above.
  const x = w * 0.5;
  for (let i = 0; i < 7; i++) strand(c, x - 34 + i * 11, 2, 26 + rand() * 66, mix(p.foliage, DEEP, 0.5), seed + i, mix(p.foliage, DEEP, 0.15));
  foliage(c, [[x - 28, 6, 15], [x, 8, 19], [x + 28, 6, 14]], [mix(p.foliage, DEEP, 0.6), mix(p.foliage, DEEP, 0.3), p.foliage, mix(p.foliage, 0xd8c070, 0.4)], seed, 3.2);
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
  const area = scene.make.tileSprite({ x: MARGIN.side, y: MARGIN.top, width: w, height: h, key: wall }, false).setOrigin(0);
  picture.draw(area);
  area.destroy();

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
    // Awnings, lamps and ivy fill the wall between the windows.
    for (let i = 0; i < columns; i += 2) {
      const at = first + (i + 0.5 + (row % 2)) * WINDOW_SPACING;
      if (at > x + w - 130 || row === 0) continue;
      const variant = (i + row) % 3;
      const key = canvasTexture(scene, `dressing-${theme}-${variant}`, 220, 130, (c) => paintDressing(c, theme, 220, variant * 31 + 5));
      picture.drawFrame(key, undefined, at - 110 - left, floorY - 150 - top);
    }
    // Each storey band catches light on top and throws a soft shadow down the wall.
    for (let k = 0; k < 6; k++) trim.fillStyle(DEEP, 0.13).fillRect(x, floorY + 34, w, 6 + k * 7);
    trim.fillStyle(look.trim).fillRect(x, floorY + 22, w, 9);
    trim.fillStyle(lighten(look.trim, 0.35)).fillRect(x, floorY + 22, w, 2);
    trim.fillStyle(look.trimShade).fillRect(x, floorY + 31, w, 4);
    if (row === floors.length - 1) {
      const doorX = first + WINDOW_SPACING;
      trim.fillStyle(look.frame).fillRoundedRect(doorX - 42, floorY - 108, 84, 108, { tl: 40, tr: 40, bl: 0, br: 0 });
      trim.fillStyle(PALETTES[theme].wood).fillRoundedRect(doorX - 34, floorY - 100, 68, 100, { tl: 32, tr: 32, bl: 0, br: 0 });
      trim.fillStyle(look.lit).fillRoundedRect(doorX - 20, floorY - 88, 40, 34, { tl: 18, tr: 18, bl: 4, br: 4 });
      trim.fillStyle(look.frame).fillRect(doorX - 1.5, floorY - 88, 3, 88);
      trim.fillStyle(look.trim).fillCircle(doorX + 10, floorY - 40, 4);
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
    trim.fillStyle(DEEP, 0.4 * fade).fillRect(x + i * strip, y, strip, h);
    trim.fillStyle(PALETTES[theme].sunGlow, 0.2 * fade).fillRect(x + w - (i + 1) * strip, y, strip, h);
  }
  stamp(trim);

  // Strings of lamps and flags loop across the front, one storey in three.
  floors.forEach((floorY, row) => {
    if (row % 3 !== 1) return;
    const key = canvasTexture(scene, `garland-${theme}-${w}`, w, 74, (c) => {
      for (let i = 0; i < 4; i++) {
        const [a, b] = [(w * i) / 4 + 6, (w * (i + 1)) / 4 - 6];
        if (theme === 'ice' || i % 2) lampString(c, a, 8, b, 8, 26, PALETTES[theme].warm, look.frame, 30, 4);
        else bunting(c, a, 8, b, 8, 24, [0x2fa39a, 0xd8557c, 0x8a5fc0, 0xe58a72], 13);
      }
    });
    picture.drawFrame(key, undefined, MARGIN.side, floorY + 30 - top);
  });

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
    // Brick courses, shaded on the left and catching the light on the right.
    g.fillStyle(look.brick).fillRect(cx - 22, y - height, 44, height);
    for (let by = y - height + 2, row = 0; by < y; by += 12, row++) {
      for (let bx = cx - 21 - (row % 2) * 7; bx < cx + 20; bx += 15) {
        const from = Math.max(cx - 21, bx);
        const to = Math.min(cx + 21, bx + 13);
        g.fillStyle((row + bx) % 3 < 1 ? lighten(look.wall, 0.08) : look.wall).fillRect(from, by, to - from, 10);
      }
    }
    g.fillStyle(DEEP, 0.34).fillRect(cx - 22, y - height, 12, height).fillRect(cx - 22, y - height, 44, 7);
    g.fillStyle(PALETTES[level.theme].sunGlow, 0.34).fillRect(cx + 15, y - height, 7, height);
    g.fillStyle(look.trim).fillRect(cx - 28, y - height - 12, 56, 14);
    g.fillStyle(lighten(look.trim, 0.35)).fillRect(cx - 28, y - height - 12, 56, 3);
    if (look.snow) g.fillStyle(0xdcebff).fillRoundedRect(cx - 30, y - height - 20, 60, 12, 6);
  }
  g.fillStyle(look.roof).fillRect(x - 24, y - 6, w + 48, 30);
  g.fillStyle(look.trim).fillRect(x - 30, y - 12, w + 60, 10);
  g.fillStyle(look.trimShade).fillRect(x - 24, y + 24, w + 48, 6);
  for (let px = x - 14; px < x + w + 10; px += 34) g.fillStyle(look.trimShade).fillRect(px, y + 4, 14, 14);
  if (look.snow) {
    g.fillStyle(0xdcebff).fillRoundedRect(x - 32, y - 18, w + 64, 12, 6);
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
