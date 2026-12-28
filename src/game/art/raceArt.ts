/**
 * The building climbed in a race: wall, windows, roof, door, bridge rails and the finish.
 * It sits behind the course, so it follows the background rule: muted and low in contrast,
 * with warm light in some windows and firm edges only on the finish banner.
 */
import type Phaser from 'phaser';
import type { LevelData } from '../../levels/types';
import { canvasTexture, css, ellipse, foliage, glow, gradient, grain, lampString, path, random, roundRect, strand, type C } from './canvas';
import { CLOTHS } from './countryScenery';
import { pointed, pot, rug, RUGS } from './desertScenery';
import { awning, bunting } from './landmarks';
import type { G } from './paint';
import {
  feltGarland, paintBlockDressing, paintBlockRoof, paintBlockWall, paintBlockWindow, paintPorthole, paintRibbons, paintWindDressing, paintWindRoof,
} from './raceSkyCube';
import { paintRungSpookyDressing, paintRungSpookyRoof, paintRungSpookyWall, paintRungSpookyWindow } from './raceRungSpooky';
import { isManor } from './manorKit';
import { MANOR_FLAGS } from './manorScenery';
import { paintManorDressing, paintManorRoof, paintManorWall, paintManorWindow } from './raceManor';
import { BREEZE } from './rungScenery';
import { SAILS } from './skyScenery';
import { webBunting } from './spookyScenery';
import { edge, lighten, mix, PALETTES, STYLE, type ThemeId } from './style';
import { fadeColour, faded } from './tiers';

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

// The Mansion from outside. Its rooms have no outside of their own.
const MANOR: Look = {
  wall: 0x7c74a0, brick: 0x6e6896, trim: 0xb8a8c8, trimShade: 0x544c80, frame: 0x3c3468, glass: 0x55689c,
  lit: 0xffb080, roof: 0x5a5c94, snow: false,
};

const LOOKS: Record<ThemeId, Look> = {
  manorLobby: MANOR, manorClock: MANOR, manorAttic: MANOR, manorBasement: MANOR, manorKitchen: MANOR, manorBallroom: MANOR, manorOutside: MANOR,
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
  // A sandstone tower in the evening light, with cloth, tiles and hanging lanterns.
  desert: {
    wall: 0x9c5466, brick: 0x84446a, trim: 0xe09a78, trimShade: 0x6a3460, frame: 0x3a2050, glass: 0x35527e,
    lit: 0xffb868, roof: 0x1f7f86, snow: false,
  },
  // A tall timbered bell tower: blue-green plaster, oak beams and red tiles.
  countryside: {
    wall: 0x6f9fa6, brick: 0x5f8f9c, trim: 0xb07a54, trimShade: 0x5a3a3c, frame: 0x4a3038, glass: 0x3f7fae,
    lit: 0xffcf88, roof: 0xb84a40, snow: false,
  },
  // A wind tower where balloons tie up: violet stone with painted ribbons.
  sky: {
    wall: 0x75639c, brick: 0x655690, trim: 0xd0a4b4, trimShade: 0x54406e, frame: 0x3a2c5c, glass: 0x4a70ac,
    lit: 0xffb878, roof: 0x4a7f9a, snow: false,
  },
  // A tower of big toy blocks.
  cube: {
    wall: 0x6a6c9c, brick: 0x5c6494, trim: 0xc8a094, trimShade: 0x5a4470, frame: 0x3c346c, glass: 0x5c94b4,
    lit: 0xffbc80, roof: 0x5c84a8, snow: false,
  },
  // A stack of painted houses inside its own scaffolding.
  rung: {
    wall: 0x5f8094, brick: 0x587890, trim: 0xd4b8a4, trimShade: 0x5a4a5c, frame: 0x2f4460, glass: 0x4f8ca8,
    lit: 0xffbc80, roof: 0xa85c50, snow: false,
  },
  // A crooked tower of old boards, with somebody small behind every lit window.
  spooky: {
    wall: 0x54488a, brick: 0x4a427c, trim: 0xa894c4, trimShade: 0x332a5c, frame: 0x2c2452, glass: 0x44589c,
    lit: 0xffb080, roof: 0x54408c, snow: false,
  },
};

const TILE = 128;
const WINDOW = { w: 56, h: 74 };
const WINDOW_SPACING = 200;
const WINDOW_GLOW = 30;
const DEEP = 0x0e1038;
const WHITE = 0xffffff;
const SHADOW = 0x1c3a6a;
const DEPTH = -9; // behind decor and tracks, in front of the far scenery

function wallTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const look = LOOKS[theme];
  const size = TILE * 4;
  return canvasTexture(scene, `facade-${theme}`, size, size, (c) => {
    if (theme === 'desert') return paintSandstone(c, look, size);
    if (theme === 'countryside') return paintTimberWall(c, look, size);
    if (theme === 'cube') return paintBlockWall(c, size);
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyWall(c, theme, size);
    if (isManor(theme)) return paintManorWall(c, size);
    if (theme === 'sky') {
      const tones = [look.wall, look.wall, look.brick, mix(look.wall, 0x8a6a9c, 0.5), mix(look.wall, look.trim, 0.14), mix(look.brick, 0x4a5a94, 0.4)];
      paintSandstone(c, look, size, tones, [0x33285e, 0xb088b8]);
      return paintRibbons(c, size);
    }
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

/** Big sandstone blocks in uneven courses, with a band of glazed tiles. The picture repeats both ways. */
function paintSandstone(
  c: C, look: Look, size: number,
  tints = [look.wall, look.wall, look.brick, mix(look.wall, 0xc07060, 0.4), mix(look.wall, look.trim, 0.2), mix(look.brick, 0x5a3a7a, 0.35)],
  stains: readonly [number, number] = [0x3a1c58, 0xe08a6a],
): void {
  const rand = random(77);
  c.fillStyle = css(mix(look.brick, DEEP, 0.4));
  c.fillRect(0, 0, size, size);
  const heights = [30, 22, 34, 26, 30, 24, 32, 28, 30]; // 256 in all, twice over
  let y = 0;
  for (let row = 0; row < heights.length * 2; row++) {
    const high = heights[row % heights.length];
    // Widths come in a fixed sum, so each course meets itself at the edges.
    const cuts = [0];
    while (cuts[cuts.length - 1] < size - 90) cuts.push(cuts[cuts.length - 1] + 40 + Math.round(rand() * 34));
    const shift = rand() * 60;
    cuts.forEach((at, i) => {
      const wide = (cuts[i + 1] ?? size) - at;
      const tone = tints[Math.floor(rand() * tints.length)];
      for (const dx of [0, -size]) {
        const x = at + shift + dx;
        if (x > size || x + wide < 0) continue;
        roundRect(c, x + 1, y + 1, wide - 2, high - 2, 4);
        c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, look.trim, 0.24)], [0.3, tone], [1, mix(tone, DEEP, 0.2)]]);
        c.fill();
        // Layers inside the stone.
        c.fillStyle = css(i % 2 ? look.trim : DEEP, 0.1);
        c.fillRect(x + 4, y + high * 0.42, wide - 8, 3);
        c.fillRect(x + 8, y + high * 0.66, wide - 20, 2);
      }
    });
    y += high;
  }
  for (let i = 0; i < 16; i++) {
    const [x, gy, r] = [70 + rand() * (size - 140), 60 + rand() * (size - 120), 34 + rand() * 38];
    glow(c, x, gy, r, i % 2 ? stains[0] : stains[1], i % 2 ? 0.3 : 0.14);
  }
  grain(c, size, size, 0.12);
}

/** Painted plaster between oak posts. The storey bands finish the frame. */
function paintTimberWall(c: C, look: Look, size: number): void {
  const rand = random(31);
  c.fillStyle = css(look.wall);
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const [x, y, r] = [60 + rand() * (size - 120), 50 + rand() * (size - 100), 20 + rand() * 40];
    glow(c, x, y, r, i % 3 ? 0x3f6a90 : 0xd8e8d0, i % 3 ? 0.13 : 0.16);
  }
  // Brick showing where the plaster has worn away.
  for (const [x, y] of [[92, 84], [352, 210], [220, 392], [460, 430]] as const) {
    for (let row = 0; row < 4; row++) for (let i = 0; i < 3 - (row % 2); i++) {
      if (rand() < 0.2) continue;
      c.fillStyle = css(mix(0xa86458, 0x5a5a88, rand() * 0.5), 0.8);
      c.fillRect(x - 24 + i * 17 + (row % 2) * 8, y - 16 + row * 8, 15, 6.4);
    }
  }
  const beam = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    for (const [d, colour, wide] of [[2.5, DEEP, w], [0, mix(0x7c5244, DEEP, 0.12), w], [-w * 0.24, 0xa8765a, w * 0.3]] as const) {
      c.strokeStyle = css(colour, d === 2.5 ? 0.24 : 0.95);
      c.lineWidth = wide;
      c.beginPath();
      c.moveTo(x0 + d, y0 + (x0 === x1 ? 0 : d));
      c.lineTo(x1 + d, y1 + (x0 === x1 ? 0 : d));
      c.stroke();
    }
  };
  // Long braces lean from post to post. A storey band may cross one anywhere and it still looks built.
  for (const [x, y, s] of [[20, 14, 1], [276, 150, -1], [148, 300, 1], [404, 330, -1]] as const) {
    for (const dx of [0, -size]) beam(x + dx + (s > 0 ? 0 : 128), y, x + dx + (s > 0 ? 128 : 0), y + 170, 9);
  }
  for (const x of [20, 148, 276, 404]) beam(x, -10, x, size + 10, 13);
  for (const x of [20, 148, 276, 404]) for (let y = 40; y < size; y += 128) ellipse(c, x, y, 2.2, 2.2, css(0x3f2a34));
  grain(c, size, size, 0.1);
}

function windowTexture(scene: Phaser.Scene, theme: ThemeId, lit: boolean): string {
  const look = LOOKS[theme];
  const warm = look.lit;
  const w = WINDOW.w + 16 + WINDOW_GLOW * 2;
  const h = WINDOW.h + 20 + WINDOW_GLOW * 2;
  return canvasTexture(scene, `window-${theme}-${lit ? 'lit' : 'dark'}`, w, h, (c) => {
    if (lit) glow(c, w / 2, h / 2, w / 2, STYLE.lamplight, theme === 'countryside' ? 0.3 : theme === 'sky' || theme === 'cube' || theme === 'spooky' ? 0.44 : theme === 'rung' || isManor(theme) ? 0.3 : 0.62);
    c.translate(WINDOW_GLOW, WINDOW_GLOW);
    if (theme === 'desert') return paintLatticeWindow(c, look, lit);
    if (theme === 'countryside') return paintShutterWindow(c, look, lit);
    if (theme === 'sky') return paintPorthole(c, lit, warm);
    if (theme === 'cube') return paintBlockWindow(c, lit, warm);
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyWindow(c, theme, lit, warm);
    if (isManor(theme)) return paintManorWindow(c, lit, warm);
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

/** A pointed window behind a carved lattice, with a cloth awning when somebody is home. */
function paintLatticeWindow(c: C, look: Look, lit: boolean): void {
  const mid = WINDOW.w / 2 + 8;
  const foot = WINDOW.h + 4;
  pointed(c, mid, foot, WINDOW.w + 4, WINDOW.h + 2);
  c.fillStyle = gradient(c, 6, 0, 66, 0, [[0, mix(look.trimShade, DEEP, 0.2)], [0.5, mix(look.trim, look.trimShade, 0.45)], [1, look.trim]]);
  c.fill();
  pointed(c, mid, foot, WINDOW.w - 10, WINDOW.h - 10);
  c.fillStyle = gradient(c, 0, 14, 0, foot, lit ? [[0, 0xffe2a8], [0.5, look.lit], [1, 0xd8705a]] : [[0, mix(look.glass, WHITE, 0.14)], [1, mix(look.glass, DEEP, 0.55)]]);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = css(look.frame, lit ? 0.85 : 0.6);
  c.lineWidth = 2;
  c.beginPath();
  for (let d = -80; d < 160; d += 13) {
    c.moveTo(d, foot);
    c.lineTo(d + 80, foot - 80);
    c.moveTo(d, foot - 80);
    c.lineTo(d + 80, foot);
  }
  c.stroke();
  // The lower half opens on to the sill, with a pot in it.
  c.fillStyle = lit ? gradient(c, 0, foot - 34, 0, foot, [[0, look.lit], [1, 0xe07a58]]) : css(mix(look.glass, DEEP, 0.5));
  c.fillRect(mid - 15, foot - 34, 30, 36);
  c.restore();
  c.strokeStyle = css(look.frame);
  c.lineWidth = 2.6;
  c.strokeRect(mid - 15, foot - 34, 30, 36);
  pot(c, mid + 4, foot, 20, lit ? 0xa8505a : 0x3a6f88, lit ? 1 : 2);
  if (lit) awning(c, 0, 6, WINDOW.w + 16, 15, 0x1d8f8c, 0xe8c0a0);
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(4, WINDOW.h + 12, WINDOW.w + 8, 6);
  roundRect(c, 0, WINDOW.h + 3, WINDOW.w + 16, 10, 3);
  c.fillStyle = gradient(c, 0, 0, WINDOW.w + 16, 0, [[0, look.trimShade], [1, look.trim]]);
  c.fill();
}

/** A square window with painted shutters and a flower box. */
function paintShutterWindow(c: C, look: Look, lit: boolean): void {
  const paint = lit ? 0xb84a48 : 0x3a6f9c;
  for (const [x, tone] of [[-13, mix(paint, DEEP, 0.24)], [60, mix(paint, WHITE, 0.12)]] as const) {
    roundRect(c, x, 8, 25, 68, 2);
    c.fillStyle = css(tone);
    c.fill();
    c.fillStyle = css(DEEP, 0.22);
    for (let y = 13; y < 72; y += 6) c.fillRect(x + 4, y, 17, 2);
    c.fillStyle = css(WHITE, 0.22);
    c.fillRect(x, 8, 25, 2);
  }
  c.fillStyle = css(0xf6e8d0);
  c.fillRect(12, 6, 48, 72);
  c.fillStyle = gradient(c, 16, 10, 56, 74, lit ? [[0, 0xffeac0], [0.5, look.lit], [1, 0xf0a06a]] : [[0, 0x2f5f94], [0.55, 0x5a9cc4], [1, 0xb4dcea]]);
  c.fillRect(16, 10, 40, 64);
  if (lit) {
    for (const s of [-1, 1]) {
      c.fillStyle = css(0xf4ecdc, 0.85);
      c.beginPath();
      c.moveTo(36 + s * 20, 10);
      c.quadraticCurveTo(36 + s * 4, 24, 36 + s * 15, 54);
      c.lineTo(36 + s * 20, 54);
      c.fill();
    }
  } else {
    path(c, [[16, 50], [44, 10], [54, 10], [16, 64]]);
    c.fillStyle = css(WHITE, 0.3);
    c.fill();
  }
  c.fillStyle = css(0xf6e8d0);
  c.fillRect(34.5, 8, 3, 68);
  c.fillRect(14, 36, 44, 3);
  c.fillStyle = css(DEEP, 0.3);
  c.fillRect(6, WINDOW.h + 14, 60, 5);
  roundRect(c, 4, WINDOW.h - 1, 64, 15, 3);
  c.fillStyle = gradient(c, 0, WINDOW.h - 1, 0, WINDOW.h + 14, [[0, 0xb07a54], [1, 0x5f3d3a]]);
  c.fill();
  foliage(c, [[12, 71, 7], [22, 70, 8], [34, 72, 7], [46, 70, 8], [59, 71, 7]], [0x1b5a40, 0x2c8a3e, 0x66b838, 0xb4dc58], lit ? 3 : 8, 2.6);
  for (let i = 0; i < 11; i++) ellipse(c, 9 + i * 5.4, 66 + ((i * 7) % 8), 2.7, 2.5, css([0xe8648a, 0xfaf4ff, 0xb87ad8][(i + (lit ? 0 : 1)) % 3]));
}

/** What dresses the wall between windows: awnings, ivy, lamps, flags and frost. */
function paintDressing(c: C, theme: ThemeId, w: number, seed: number): void {
  const p = PALETTES[theme];
  if (theme === 'cube') return paintBlockDressing(c, seed, p.warm);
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
  if (theme === 'sky') return paintWindDressing(c, seed);
  if (theme === 'rung' || theme === 'spooky') return paintRungSpookyDressing(c, theme, seed);
  if (isManor(theme)) return paintManorDressing(c, seed);
  if (theme === 'desert') {
    // Rugs hung out from a pole, and a band of glazed tiles above them.
    for (let i = 0; i < 8; i++) {
      const tx = w * 0.18 + i * 13;
      path(c, [[tx, 6], [tx + 6, 13], [tx, 20], [tx - 6, 13]]);
      c.fillStyle = css(i % 2 ? 0x1f8a8c : 0xc87a78, 0.9);
      c.fill();
    }
    c.fillStyle = css(mix(0xc07a5a, DEEP, 0.2));
    c.fillRect(w * 0.18, 27, 88, 4);
    const pick = seed % RUGS.length;
    rug(c, w * 0.21, 30, 32, 68, RUGS[pick], RUGS[3], seed);
    rug(c, w * 0.4, 30, 25, 50, RUGS[(pick + 1) % 3], 0xe8c0a0, seed + 1);
    return;
  }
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
  // The building is only a wall to climb in front of: all of it is faded, so that the ledges stand out.
  const wallTier = (key: string): string => faded(scene, key, 'wall', theme);
  const look = Object.fromEntries(
    Object.entries(LOOKS[theme]).map(([part, value]) => [part, typeof value === 'number' ? fadeColour(value, 'wall', theme) : value]),
  ) as unknown as Look;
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

  const wall = wallTier(wallTexture(scene, theme));
  const area = scene.make.tileSprite({ x: MARGIN.side, y: MARGIN.top, width: w, height: h, key: wall }, false).setOrigin(0);
  picture.draw(area);
  area.destroy();

  // Floors: one window row above each ledge height, with a trim band marking the storey.
  const floors = [...new Set(level.oneWay.map((p) => p.y))].filter((fy) => fy > y + 40).sort((a, b) => a - b);
  floors.push(level.spawn.y);
  const trim = shapes();
  const lightsOn = theme === 'ice' ? 0.28 : theme === 'countryside' || theme === 'sky' || theme === 'rung' ? 0.3 : 0.38; // share of windows with a light on
  floors.forEach((floorY, row) => {
    const columns = Math.floor((w - 120) / WINDOW_SPACING) + 1;
    const first = x + (w - (columns - 1) * WINDOW_SPACING) / 2;
    for (let i = 0; i < columns; i++) {
      if (row === floors.length - 1 && i === 1) continue; // the front door goes here
      const lit = ((i * 7 + row * 3) % 10) / 10 < lightsOn;
      const key = wallTier(windowTexture(scene, theme, lit));
      const wx = first + i * WINDOW_SPACING - (WINDOW.w + 16) / 2 - WINDOW_GLOW;
      const wy = floorY - 84 - (WINDOW.h + 20) / 2 - WINDOW_GLOW;
      picture.drawFrame(key, undefined, wx - left, wy - top);
    }
    // Awnings, lamps and ivy fill the wall between the windows.
    for (let i = 0; i < columns; i += 2) {
      const at = first + (i + 0.5 + (row % 2)) * WINDOW_SPACING;
      if (at > x + w - 130 || row === 0) continue;
      const variant = (i + row) % 3;
      const key = wallTier(canvasTexture(scene, `dressing-${theme}-${variant}`, 220, 130, (c) => paintDressing(c, theme, 220, variant * 31 + 5)));
      picture.drawFrame(key, undefined, at - 110 - left, floorY - 150 - top);
    }
    // Each storey ends in a flat, darker band. It has no light top edge: only ledges have that.
    trim.fillStyle(look.trimShade, 0.55).fillRect(x, floorY + 24, w, 8);
    if (row === floors.length - 1) {
      const doorX = first + WINDOW_SPACING;
      trim.fillStyle(look.frame).fillRoundedRect(doorX - 42, floorY - 108, 84, 108, { tl: 40, tr: 40, bl: 0, br: 0 });
      trim.fillStyle(theme === 'rung' ? 0x2f7f86 : theme === 'spooky' ? 0x7c4a72 : isManor(theme) ? 0x9a4a64 : PALETTES[theme].wood).fillRoundedRect(doorX - 34, floorY - 100, 68, 100, { tl: 32, tr: 32, bl: 0, br: 0 });
      trim.fillStyle(look.lit).fillRoundedRect(doorX - 20, floorY - 88, 40, 34, { tl: 18, tr: 18, bl: 4, br: 4 });
      trim.fillStyle(look.frame).fillRect(doorX - 1.5, floorY - 88, 3, 88);
      trim.fillStyle(look.trim).fillCircle(doorX + 10, floorY - 40, 4);
    }
  });

  // Corner stones, so the sides read as the edges of a building.
  for (const side of [x, x + w]) {
    if (theme === 'rung' || theme === 'spooky') {
      // A timber building has a corner post, with a collar at each storey.
      const sx = side === x ? x - 7 : x + w - 11;
      trim.fillStyle(look.frame).fillRect(sx, y, 18, h);
      trim.fillStyle(look.trim).fillRect(sx + 2, y, 14, h);
      trim.fillStyle(look.trimShade, 0.5).fillRect(sx + 2, y, 5, h);
      trim.fillStyle(lighten(look.trim, 0.3)).fillRect(sx + 12, y, 2.5, h);
      for (const fy of floors) trim.fillStyle(look.frame).fillRect(sx - 2, fy + 20, 22, 17).fillStyle(look.trim).fillRect(sx, fy + 22, 18, 13);
      continue;
    }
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
        if (theme === 'cube' && i % 2 === 0) feltGarland(c, a, b, 8, 24);
        else if (theme === 'spooky' && i % 2 === 0) webBunting(c, a, 8, b, 8, 22, 17);
        else if (theme === 'ice' || i % 2) lampString(c, a, 8, b, 8, 26, PALETTES[theme].warm, look.frame, 30, 4);
        else bunting(c, a, 8, b, 8, 24, theme === 'countryside' ? CLOTHS : theme === 'sky' ? SAILS : theme === 'rung' ? BREEZE : isManor(theme) ? MANOR_FLAGS : [0x2fa39a, 0xd8557c, 0x8a5fc0, 0xe58a72], 13);
      }
    });
    picture.drawFrame(wallTier(key), undefined, MARGIN.side, floorY + 30 - top);
  });

  if (theme === 'sky' || theme === 'cube' || theme === 'rung' || theme === 'spooky' || isManor(theme)) {
    const wide = w + 60;
    const key = canvasTexture(scene, `race-roof-${theme}-${w}`, wide, MARGIN.top + 34, (c) =>
      theme === 'sky' ? paintWindRoof(c, wide, MARGIN.top) : theme === 'cube' ? paintBlockRoof(c, wide, MARGIN.top) : isManor(theme) ? paintManorRoof(c, wide, MARGIN.top) : paintRungSpookyRoof(c, theme, wide, MARGIN.top),
    );
    picture.drawFrame(wallTier(key), undefined, MARGIN.side - 30, 0);
  } else {
    const roof = shapes();
    drawRoof(roof, level, look);
    stamp(roof);
  }
  const rails = shapes();
  drawRails(rails, level);
  stamp(rails);
  drawFinish(scene, level);
}

/** A cornice, a parapet and a few chimneys along the top edge. */
function drawRoof(g: G, level: LevelData, look: Look): void {
  const { x, y, w } = level.race!.building;
  const dim = (colour: number): number => fadeColour(colour, 'wall', level.theme);
  if (level.theme === 'desert') return drawDomes(g, x, y, w, look);
  if (level.theme === 'countryside') drawBelfry(g, x + w * 0.5, y);
  // Chimneys and a water tank stand on the roof, behind the runners.
  for (const [at, height] of level.theme === 'countryside' ? ([[0.2, 78], [0.76, 92]] as const) : ([[0.27, 86], [0.55, 62], [0.72, 104]] as const)) {
    const cx = x + w * at;
    const own = level.theme === 'countryside';
    const brick = own ? dim(0x8a4a4c) : look.brick;
    const face = own ? dim(0xb0645a) : look.wall;
    // Brick courses, shaded on the left and catching the light on the right.
    g.fillStyle(brick).fillRect(cx - 22, y - height, 44, height);
    for (let by = y - height + 2, row = 0; by < y; by += 12, row++) {
      for (let bx = cx - 21 - (row % 2) * 7; bx < cx + 20; bx += 15) {
        const from = Math.max(cx - 21, bx);
        const to = Math.min(cx + 21, bx + 13);
        g.fillStyle((row + bx) % 3 < 1 ? lighten(face, 0.08) : face).fillRect(from, by, to - from, 10);
      }
    }
    g.fillStyle(DEEP, 0.34).fillRect(cx - 22, y - height, 12, height).fillRect(cx - 22, y - height, 44, 7);
    g.fillStyle(dim(PALETTES[level.theme].sunGlow), 0.34).fillRect(cx + 15, y - height, 7, height);
    g.fillStyle(look.trim).fillRect(cx - 28, y - height - 12, 56, 14);
    g.fillStyle(lighten(look.trim, 0.35)).fillRect(cx - 28, y - height - 12, 56, 3);
    if (look.snow) g.fillStyle(dim(0xdcebff)).fillRoundedRect(cx - 30, y - height - 20, 60, 12, 6);
  }
  g.fillStyle(look.roof).fillRect(x - 24, y - 6, w + 48, 30);
  g.fillStyle(look.trim).fillRect(x - 30, y - 12, w + 60, 10);
  g.fillStyle(look.trimShade).fillRect(x - 24, y + 24, w + 48, 6);
  for (let px = x - 14; px < x + w + 10; px += 34) g.fillStyle(look.trimShade).fillRect(px, y + 4, 14, 14);
  if (look.snow) {
    g.fillStyle(dim(0xdcebff)).fillRoundedRect(x - 32, y - 18, w + 64, 12, 6);
    for (let px = x - 20; px < x + w; px += 41) g.fillCircle(px, y - 7, 5 + (Math.abs(px) % 5));
  }
}

/** The bell and clock at the top of the timbered tower. */
function drawBelfry(g: G, cx: number, y: number): void {
  const dim = (colour: number): number => fadeColour(colour, 'wall', 'countryside');
  const wall = dim(0xf0e2cc);
  const oak = dim(0x7c5244);
  g.fillStyle(wall).fillRect(cx - 56, y - 74, 112, 74);
  g.fillStyle(SHADOW, 0.3).fillRect(cx - 56, y - 74, 34, 74).fillRect(cx - 56, y - 74, 112, 9);
  g.fillStyle(oak);
  for (const px of [cx - 56, cx - 34, cx + 28, cx + 50]) g.fillRect(px, y - 74, 6, 74);
  g.fillRect(cx - 58, y - 76, 116, 6);
  g.fillCircle(cx, y - 36, 27);
  g.fillStyle(dim(0xfbf4e4)).fillCircle(cx, y - 36, 23);
  g.fillStyle(dim(0x3a4a70));
  for (let i = 0; i < 12; i++) g.fillCircle(cx + Math.cos((i * Math.PI) / 6) * 19, y - 36 + Math.sin((i * Math.PI) / 6) * 19, 1.6);
  g.lineStyle(3, dim(0x3a4a70)).lineBetween(cx, y - 36, cx, y - 51).lineBetween(cx, y - 36, cx + 10, y - 30);
  // Skirt roof, the open bell chamber, and the cap.
  const slope = (top: number, foot: number, half0: number, half1: number): void => {
    g.fillStyle(dim(0xb84a40)).fillPoints([{ x: cx - half0, y: top }, { x: cx + half0, y: top }, { x: cx + half1, y: foot }, { x: cx - half1, y: foot }] as Phaser.Math.Vector2[], true);
    g.fillStyle(dim(0x7c3048), 0.6).fillPoints([{ x: cx - half0, y: top }, { x: cx - half0 * 0.2, y: top }, { x: cx - half1 * 0.3, y: foot }, { x: cx - half1, y: foot }] as Phaser.Math.Vector2[], true);
    g.fillStyle(dim(0xf09a74)).fillRect(cx - half1, foot - 2, half1 * 2, 2);
  };
  g.fillStyle(dim(0x24406c)).fillRect(cx - 22, y - 108, 44, 26);
  g.fillStyle(dim(0xa8704e)).fillPoints([{ x: cx - 6, y: y - 104 }, { x: cx + 6, y: y - 104 }, { x: cx + 11, y: y - 86 }, { x: cx - 11, y: y - 86 }] as Phaser.Math.Vector2[], true);
  g.fillStyle(wall).fillRect(cx - 26, y - 108, 6, 26).fillRect(cx + 20, y - 108, 6, 26);
  slope(y - 86, y - 72, 30, 68);
  slope(y - 130, y - 106, 3, 36);
}

/** A roof terrace with stepped battlements, glazed domes and a pennant. */
function drawDomes(g: G, x: number, y: number, w: number, look: Look): void {
  const dim = (colour: number): number => fadeColour(colour, 'wall', 'desert');
  for (const [at, half, rise] of [[0.24, 42, 86], [0.52, 58, 112], [0.76, 34, 74]] as const) {
    const cx = x + w * at;
    const wallH = 34;
    g.fillStyle(look.brick).fillRect(cx - half, y - wallH, half * 2, wallH);
    g.fillStyle(look.wall).fillRect(cx - half * 0.4, y - wallH, half * 1.4, wallH);
    g.fillStyle(look.trim).fillRect(cx + half * 0.7, y - wallH, half * 0.3, wallH);
    // The dome in slices, lit from the right.
    const slices = 44;
    for (let i = 0; i < slices; i++) {
      const u0 = -1 + (2 * i) / slices;
      const u1 = -1 + (2 * (i + 1)) / slices;
      const top = (u: number): number => y - wallH - Math.sqrt(Math.max(0, 1 - u * u)) * (rise - wallH) * 0.86 - Math.max(0, 1 - Math.abs(u) * 5) * 10;
      const t = i / (slices - 1);
      const tone = t < 0.6 ? mix(0x1b3560, 0x258088, t / 0.6) : mix(0x258088, 0xf0c49a, (t - 0.6) / 0.5);
      g.fillStyle(dim(tone)).fillPoints([{ x: cx + u0 * half, y: y - wallH + 1 }, { x: cx + u0 * half, y: top(u0) }, { x: cx + u1 * half + 0.6, y: top(u1) }, { x: cx + u1 * half + 0.6, y: y - wallH + 1 }] as Phaser.Math.Vector2[], true);
    }
    g.fillStyle(look.trim).fillRect(cx - half - 5, y - wallH - 4, half * 2 + 10, 8);
    g.fillStyle(look.trimShade).fillRect(cx - half, y - wallH + 4, half * 2, 3);
    g.fillStyle(lighten(look.trim, 0.3)).fillRect(cx - 1.5, y - rise - 14, 3, 20);
    g.fillStyle(dim(0xb8476a)).fillTriangle(cx + 1, y - rise - 14, cx + 20, y - rise - 8, cx + 1, y - rise - 2);
  }
  g.fillStyle(look.brick).fillRect(x - 24, y - 6, w + 48, 30);
  g.fillStyle(look.trim).fillRect(x - 30, y - 12, w + 60, 9);
  g.fillStyle(lighten(look.trim, 0.4)).fillRect(x - 30, y - 12, w + 60, 2);
  g.fillStyle(look.trimShade).fillRect(x - 24, y + 24, w + 48, 6);
  // A frieze of glazed tiles.
  for (let px = x - 14, i = 0; px < x + w + 10; px += 26, i++) {
    g.fillStyle(i % 2 ? look.roof : dim(0xb8476a)).fillPoints([{ x: px, y: y + 10 }, { x: px + 9, y: y + 1 }, { x: px + 18, y: y + 10 }, { x: px + 9, y: y + 19 }] as Phaser.Math.Vector2[], true);
  }
  for (let px = x - 26; px < x + w + 14; px += 38) {
    g.fillStyle(look.wall).fillRect(px, y - 22, 20, 11).fillRect(px + 5, y - 29, 10, 8);
    g.fillStyle(look.trim).fillRect(px + 15, y - 22, 5, 11).fillRect(px, y - 23, 20, 2);
  }
}

/** Wooden ledges are balconies and bridges: give them posts and a hand rope. */
function drawRails(g: G, level: LevelData): void {
  // Behind the runners and only for show, so they are quieter than the ledge they stand on.
  const wood = fadeColour(level.theme === 'rung' ? 0xa8735c : level.theme === 'spooky' ? 0x8c78a8 : isManor(level.theme) ? 0xb0a4c8 : 0x7d5446, 'soft', level.theme);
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
