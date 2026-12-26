/**
 * Pieces of the Ladder and Scary worlds that are neither decor nor terrain: the thief's house, the little home in the
 * stories, the dark shapes that frame the view, what is seen down a gap, the storeys of the tall town, the timber that
 * props up ledges, and small things in the air.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, foliage, glow, gradient, grain, path, roundRect, strand, tintDown, type C } from './canvas';
import { beam, BREEZE, CLAY, deck, lit, NAVY, PAINTS, paintStorey, potTree, POT_LEAVES, RUNG_AIR, STOREY_W, STOREYS, tileRoof, TILES, TEAL, townHouse, washing, type StoreyKind } from './rungScenery';
import { DEEP, WHITE } from './sceneryKit';
import { bat, crookedHouse, DUSKLEAF, GLOWCAP, glowCap, HATS, MOONLIT, MOSS, NIGHT, pumpkin, twistyTree, WALLS, web, webBunting } from './spookyScenery';
import { edge, mix } from './style';

export type Own = 'rung' | 'spooky';
export const isOwn = (theme: string): theme is Own => theme === 'rung' || theme === 'spooky';

/** The walls and the back wall of the thief's house. */
export const THIEF_HOUSE = { rung: { wall: 0x3f8a92, inside: 0x5a4a5c }, spooky: { wall: 0x7a6aac, inside: 0x4a3468 } } as const;

/** What hangs on the back wall: climbing gear and washing, or cobwebs and a sleepy bat. */
export function paintThiefBack(c: C, theme: Own, w: number): void {
  if (theme === 'rung') {
    c.fillStyle = css(0xc8a08c, 0.26);
    c.fillRect(0, 22, w, 56);
    for (const y of [20, 78]) beam(c, 0, y, w, y, 5, 0x9a6a5c);
    // A coil of rope, and a small line of socks.
    c.strokeStyle = css(0xe4c4a8, 0.95);
    c.lineWidth = 3;
    for (const r of [6, 10, 14]) {
      c.beginPath();
      c.ellipse(w * 0.1 + 4, 58, r * 0.8, r, 0, 0, Math.PI * 2);
      c.stroke();
    }
    washing(c, w * 0.42, 27, w * 0.55, 27, 2, 15, 1);
    return;
  }
  for (const [x, y, a] of [[w * 0.12, 60, 0.12], [w * 0.47, 92, -0.1]] as const) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    roundRect(c, -16, -6, 32, 12, 2);
    c.fillStyle = css(0x6a7ab0, 0.75);
    c.fill();
    for (const d of [-12, 12]) circle(c, d, 0, 1.4, css(0x2a1e44));
    c.restore();
  }
  web(c, 2, 2, 30, 1, 1, 0.55);
  web(c, w - 2, 2, 22, -1, 1, 0.5);
  webBunting(c, w * 0.42, 14, w * 0.9, 12, 5, 11);
  bat(c, w * 0.47, 44, 13, 0x8a78c0, 0.1);
}

/** The roof of the thief's house, w by h and a fringe below: teal tiles, or patched shingles with moss and web. */
export function paintThiefRoof(c: C, theme: Own, w: number, h: number): void {
  const rung = theme === 'rung';
  const colour = rung ? 0x8a5a9c : 0x54408c;
  c.save();
  roundRect(c, 2, 2, w, h + 8, 7);
  c.clip();
  c.fillStyle = css(mix(colour, NIGHT, 0.6));
  c.fillRect(2, 2, w, h - 2);
  const n = Math.round(w / 20);
  const step = w / n;
  const rows = Math.max(2, Math.round(h / 13));
  const high = (h - 2) / rows;
  for (let row = rows - 1; row >= 0; row--) for (let i = -1; i <= n; i++) {
    const x = 2 + i * step + (row % 2) * step * 0.5;
    const y = 4 + row * high;
    const patch = !rung && (i * 5 + row * 3) % 11 === 4;
    const tone = patch ? 0x6a8ab4 : mix(colour, (i + row) % 3 === 1 ? 0xb890d0 : (i + row) % 3 === 2 ? NIGHT : colour, 0.2);
    c.beginPath();
    c.moveTo(x + 0.6, y - 4);
    c.lineTo(x + step - 0.6, y - 4);
    c.lineTo(x + step - 0.6, y + high * 0.5);
    if (rung) c.arc(x + step / 2, y + high * 0.5, step / 2 - 0.6, 0, Math.PI);
    else c.quadraticCurveTo(x + step * 0.5, y + high * 1.6 + ((i * 3 + row) % 3), x + 0.6, y + high * 0.5);
    c.closePath();
    c.fillStyle = gradient(c, x, 0, x + step, 0, [[0, mix(tone, NIGHT, 0.4)], [0.6, tone], [1, mix(tone, WHITE, 0.32)]]);
    c.fill();
    c.strokeStyle = css(edge(colour, 0.62), 0.9);
    c.lineWidth = 1.3;
    c.stroke();
  }
  c.restore();
  roundRect(c, 2, 2, w, 8, 4);
  c.fillStyle = gradient(c, 0, 2, 0, 10, [[0, rung ? 0xf8e4f4 : 0xe4dcff], [1, mix(colour, WHITE, 0.42)]]);
  c.fill();
  c.strokeStyle = css(edge(colour, 0.6), 0.9);
  c.lineWidth = 1.6;
  c.stroke();
  if (rung) return;
  foliage(c, [[w * 0.12, 8, 7], [w * 0.17, 10, 6], [w * 0.7, 8, 6], [w * 0.75, 10, 7], [w * 0.8, 8, 5]], MOSS, 5, 2.6);
  web(c, w - 4, h - 1, 14, -1, 1, 0.8);
}

/** The thief's home far away in a story, 230 by 202, on a rise of its own that reaches the ground. */
export function paintStoryHome(c: C, theme: Own, w: number, h: number): void {
  if (theme === 'rung') {
    // A small house at the top of a pile of decks.
    for (const [x0, x1, y] of [[54, 176, h], [68, 162, 160]] as const) for (const x of [x0 + 8, (x0 + x1) / 2, x1 - 8]) beam(c, x, y - 44, x, y, 6);
    deck(c, 44, 186, 156, 10, 8);
    townHouse(c, 92, 156, 40, 30, { wall: PAINTS[3], roof: TILES[1], paint: CLAY, flat: true }, 4);
    potTree(c, 150, 156, 34, 5);
    deck(c, 62, 170, 117, 0, 8);
    townHouse(c, 110, 117, 62, 42, { wall: PAINTS[0], roof: 0x8a5a9c, paint: TEAL, door: true }, 9);
    potTree(c, 156, 117, 30, 7);
    foliage(c, [[40, h - 6, 13], [62, h - 3, 11], [116, h - 2, 9], [170, h - 4, 12], [190, h - 5, 11]], POT_LEAVES, 8, 3);
    return;
  }
  const slope = (shift: number, top: number, fill: CanvasGradient): void => {
    c.beginPath();
    c.moveTo(0, h);
    c.bezierCurveTo(62 + shift, h - 14, 58 + shift, top, 115 + shift, top);
    c.bezierCurveTo(172 + shift, top, 168 + shift, h - 14, w, h);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  slope(0, 110, gradient(c, 30, 0, 200, 0, [[0, 0x2a4a74], [0.55, 0x4a8c88], [1, 0x9ad0a0]]));
  slope(-26, 150, gradient(c, 0, 150, 0, h, [[0, 0x3f7484], [1, 0x27466c]]));
  twistyTree(c, 164, 126, 62, 6, false, DUSKLEAF);
  crookedHouse(c, 110, 120, 58, 46, { wall: WALLS[0], roof: HATS[0], lean: 0.1, door: true, bend: 0.6 }, 12);
  foliage(c, [[66, 132, 7], [58, 176, 11], [76, 184, 11], [148, 184, 12], [170, 188, 11]], MOSS, 8, 2.8);
  pumpkin(c, 88, 160, 17);
  glowCap(c, 132, 172, 15, GLOWCAP[0]);
}

/** The dark, soft shapes in the corners of the view. Low ones are 330 by 62, high ones 360 by 92. */
export function paintFrame(c: C, theme: Own, where: 'low' | 'high', variant: number, w: number, h: number): void {
  if (theme === 'rung') {
    const leaves = POT_LEAVES.map((tone) => mix(tone, 0x173a54, 0.42));
    if (where === 'low') {
      // A planter on a sill, in the shade.
      const clumps: [number, number, number][] = [];
      for (let i = 0; i < 10; i++) clumps.push([44 + i * 27, h - 24 - ((i * 7) % 5) * 2, 15 + ((i * 5) % 3) * 2]);
      foliage(c, clumps, leaves, 7 + variant, 5.4);
      for (let i = 0; i < 9; i++) {
        const [x, y] = [52 + i * 28, h - 28 - ((i * 11) % 4) * 5];
        for (let a = 0; a < 5; a++) circle(c, x + Math.cos(a * 1.26) * 4, y + Math.sin(a * 1.26) * 4, 3.4, css([0xa86a86, 0xb8b0cc, 0x6a74b0][(i + variant) % 3]));
      }
      roundRect(c, 24, h - 18, w - 48, 24, 4);
      c.fillStyle = gradient(c, 0, h - 18, 0, h, [[0, 0x8a5058], [1, 0x4a3048]]);
      c.fill();
      return;
    }
    if (variant) {
      // The underside of an awning.
      for (let i = 0; i < 12; i++) {
        const [x, drop] = [i * 30, 6 + Math.sin(((i + 0.5) / 12) * Math.PI) * 36];
        c.beginPath();
        c.moveTo(x, -4);
        c.lineTo(x + 30, -4);
        c.lineTo(x + 30, drop);
        c.arc(x + 15, drop, 15, 0, Math.PI);
        c.closePath();
        c.fillStyle = gradient(c, 0, 0, 0, 58, [[0, i % 2 ? 0x1c4a62 : 0x6a6a84], [1, i % 2 ? 0x2a7480 : 0xa8a0a8]]);
        c.fill();
      }
      return;
    }
    const clumps: [number, number, number][] = [];
    for (let i = 0; i < 11; i++) clumps.push([28 + i * 30, 2 + ((i * 7) % 4), 11 + Math.sin(((i + 0.6) / 11.2) * Math.PI) * 20]);
    for (let i = 0; i < 12; i++) strand(c, 24 + i * 27, 16, 24 + ((i * 29) % 38), 0x24505c, i + 3, mix(POT_LEAVES[1], 0x173a54, 0.35));
    foliage(c, clumps, leaves, 6, 5.6);
    return;
  }
  const dusk = DUSKLEAF.map((tone) => mix(tone, 0x1a1444, 0.45));
  const moss = MOSS.map((tone) => mix(tone, 0x1a2450, 0.5));
  if (where === 'low') {
    const clumps: [number, number, number][] = [];
    for (let i = 0; i < 10; i++) clumps.push([30 + i * 30, h - 4 - Math.sin((i / 9) * Math.PI) * 14, 16 + ((i * 7) % 4) * 2]);
    foliage(c, clumps, variant ? moss : dusk, 9 + variant, 5.6);
    // Pumpkins and toadstools in the shade, soft at the edges.
    c.save();
    pumpkin(c, w * (variant ? 0.66 : 0.32), h + 8, 58);
    c.globalAlpha = 0.5;
    ellipse(c, w * (variant ? 0.66 : 0.32), h - 14, 32, 24, css(0x2a1c50));
    c.restore();
    for (const [dx, k] of [[0.18, 0], [0.24, 2]] as const) glowCap(c, w * (variant ? dx : 1 - dx), h + 4, 30, mix(GLOWCAP[k], 0x2a2c70, 0.4));
    return;
  }
  // A crooked bough with leaves on it, and a web in its corner.
  c.strokeStyle = css(0x2a2052);
  c.lineCap = 'round';
  for (const [x1, y1, x2, y2, wide] of [[w * 0.46, 40, w * 0.92, 14, 11], [w * 0.4, 20, w * 0.58, 46, 6], [w * 0.7, 26, w * 0.8, 52, 5]] as const) {
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(wide > 10 ? -10 : x1, wide > 10 ? -8 : y1 + 4);
    c.quadraticCurveTo(x1, y1, x2, y2);
    c.stroke();
  }
  const clumps: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) clumps.push([20 + i * 36, 3 + ((i * 7) % 5), 14 + Math.sin(((i + 0.6) / 9.2) * Math.PI) * 14]);
  foliage(c, clumps, variant ? moss : dusk, 5 + variant, 5.6);
  web(c, w * 0.6, 24, 40, variant ? 1 : -1, 1, 0.45);
}

/** Down a gap in the street of the Ladder world: more roofs, lower and lower, in a cool blue shade. */
export function paintRungDepths(c: C, w: number, h: number, back: number, air: number): void {
  for (let row = 0; row < 3; row++) {
    for (let x = (row % 2) * -44 + 14, i = row * 3; x < w + 60; x += 88, i++) {
      const y = 62 + row * 30 + ((i * 7) % 3) * 5;
      const tone = 0.34 + row * 0.2;
      c.fillStyle = css(mix(mix(PAINTS[(i * 2) % 5], back, 0.66), air, tone * 0.6));
      c.fillRect(x - 30, y, 60, h);
      c.fillStyle = css(mix(back, DEEP, 0.2), 0.8);
      for (const dx of [-15, 9]) c.fillRect(x + dx, y + 8, 8, 12);
      tileRoof(c, x, y, 38, 20, mix(mix(TILES[(i * 3) % 4], back, 0.48), air, tone), 0.55);
    }
    c.fillStyle = gradient(c, 0, 40 + row * 30, 0, h, [[0, air, 0], [1, air, 0.4]]);
    c.fillRect(0, 0, w, h);
  }
  for (const [x0, x1] of [[0, 34], [w, w - 34]] as const) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, DEEP, 0.55], [1, DEEP, 0]]);
    c.fillRect(Math.min(x0, x1), 0, 34, h);
  }
  c.globalCompositeOperation = 'source-over';
}

/** One storey of the stacks that stand behind a tall level of the Ladder world. Its foot is STOREY_FOOT above the bottom edge. */
export function storeyTexture(scene: Phaser.Scene, kind: StoreyKind, variant: number): string {
  const base = STOREYS[kind] + STOREY_ROOM;
  const h = base + STOREY_FOOT;
  return canvasTexture(scene, `rung-storey-${kind}-${variant % 3}`, STOREY_W, h, (c) => {
    paintStorey(c, kind, base, variant % 3);
    c.setTransform(1, 0, 0, 1, 0, 0);
    grain(c, STOREY_W, h, 0.08);
    tintDown(c, STOREY_W, h, [[0, RUNG_AIR, 0.3], [1, RUNG_AIR, 0.34]]);
  });
}
/** Things on a storey may stick up this far past it. */
export const STOREY_ROOM = 24;
/** The deck a storey stands on hangs this far below its foot. */
export const STOREY_FOOT = 16;

/** A squared post, or a knee brace, that holds up a ledge of the Ladder world. Quiet and without rungs. */
export function propTexture(scene: Phaser.Scene, kind: 'post' | 'knee'): string {
  const [w, h] = kind === 'post' ? [12, 96] : [40, 40];
  return canvasTexture(scene, `rung-prop-${kind}`, w, h, (c) => {
    const tone = 0x8f7a80;
    if (kind === 'knee') {
      beam(c, 6, 0, 6, 36, 5, tone);
      beam(c, 8, 32, 36, 3, 4.4, tone);
      return;
    }
    c.fillStyle = lit(c, 1, 10, tone, 0.5);
    c.fillRect(1, 0, 10, h);
    c.fillStyle = css(edge(tone, 0.6), 0.9);
    c.fillRect(0, 0, 1.4, h);
    c.fillRect(10.6, 0, 1.4, h);
    c.fillStyle = gradient(c, 0, 0, 0, 30, [[0, DEEP, 0.5], [1, DEEP, 0]]);
    c.fillRect(0, 0, w, 30);
  });
}

/** Small things in the air: scraps of cloth and paper, bats, and specks of glowing pollen. */
export function ensureAirTextures(scene: Phaser.Scene, theme: Own): void {
  if (theme === 'rung') {
    for (const [i, colour] of [BREEZE[0], BREEZE[2], BREEZE[3]].entries()) canvasTexture(scene, `breeze-bit-${i}`, 14, 10, (c) => {
      path(c, [[1, 3], [9, 1], [13, 6], [5, 9]]);
      c.fillStyle = gradient(c, 0, 0, 14, 0, [[0, mix(colour, NAVY, 0.1)], [1, mix(colour, WHITE, 0.4)]]);
      c.fill();
    });
    return;
  }
  for (const [key, lift] of [['bat-up', 0.62], ['bat-down', -0.1]] as const) canvasTexture(scene, key, 44, 36, (c) => bat(c, 22, 19, 17, 0x7a6cc0, lift));
  canvasTexture(scene, 'firefly', 16, 16, (c) => {
    glow(c, 8, 8, 8, GLOWCAP[0], 0.8);
    circle(c, 8, 8, 1.7, css(0xe4fff4));
  });
  canvasTexture(scene, 'hollow-mist', 420, 70, (c) => {
    c.scale(1, 70 / 420);
    glow(c, 210, 210, 210, mix(0x9c98e8, MOONLIT, 0.3), 0.6);
  });
}

/** Thin cloth tone used for prints in the stories. */
export const PRINTS = { rung: 0x4a3a58, spooky: 0x2c5a68 } as const;
