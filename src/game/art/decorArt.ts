/** Decor textures: feet on the bottom edge, centred. Toned outlines, softer than play objects. */
import type Phaser from 'phaser';
import type { DecorKind } from '../../levels/types';
import { canvasTexture, circle, css, ellipse, fir, foliage, glow, gradient, grain, lampString, path, random, roundRect, type C } from './canvas';
import { paintBlockForm, paintBlockScatter, paintSkyScatter } from './decorSkyCube';
import { paintManorForm, paintManorScatter } from './decorManor';
import { isManor } from './manorKit';
import { paintRungSpookyForm, paintRungSpookyScatter } from './decorRungSpooky';
import { groveSize, paintGrove, paintTower, WORLD_DECOR, type WorldDecorKind } from './decorWorlds';
import { cactus, pot } from './desertScenery';
import { edge, mix, PALETTES, type Palette, type ThemeId } from './style';
import { faded } from './tiers';

const WHITE = 0xffffff;
const DEEP = 0x0e1038;
const SNOW = 0xe6f2ff;
const SNOW_SHADE = 0x88b0e8;

/** Fills and outlines the current path. */
function finish(c: C, fill: string | CanvasGradient, line: number, width = 1.6): void {
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = css(edge(line, 0.5), 0.85);
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
}

const shadow = (c: C, x: number, y: number, rx: number): void => ellipse(c, x, y, rx, 3.4, css(DEEP, 0.42));

/** A leafy canopy in four tones, lit from the upper right. */
function canopy(c: C, circles: [number, number, number][], colour: number, seed: number, light = 0xd8ec70): void {
  for (const [x, y, r] of circles) circle(c, x, y, r + 1.2, css(mix(colour, DEEP, 0.72)));
  foliage(c, circles, [mix(colour, DEEP, 0.52), mix(colour, DEEP, 0.16), mix(colour, light, 0.26), mix(colour, light, 0.66)], seed, 3.1);
}

function trunk(c: C, x: number, y: number, w: number, h: number, colour: number): void {
  path(c, [[x, y], [x + w, y], [x + w + 1, y + h - 6], [x + w + 6, y + h], [x - 6, y + h], [x - 1, y + h - 6]]);
  finish(c, gradient(c, x, 0, x + w, 0, [[0, mix(colour, DEEP, 0.5)], [0.55, colour], [1, mix(colour, 0xffd8a0, 0.35)]]), colour);
}

function snowCap(c: C, x: number, y: number, rx: number, ry: number): void {
  ellipse(c, x, y + 1.5, rx, ry, css(SNOW_SHADE));
  ellipse(c, x - rx * 0.06, y, rx * 0.94, ry * 0.85, css(SNOW));
}

function pineTree(c: C, p: Palette, snowy: boolean): void {
  shadow(c, 40, 127, 28);
  trunk(c, 35, 104, 10, 24, p.trunk);
  fir(c, 41, 119, 117, mix(p.foliage, DEEP, 0.74), mix(p.foliage, DEEP, 0.7), 12, undefined, 0.325);
  fir(c, 40, 117, 114, mix(p.foliage, DEEP, 0.42), mix(p.foliage, 0x8fe0d0, 0.3), 12, snowy ? SNOW : undefined, 0.32);
}

function lantern(c: C, x: number, y: number, warm: number): void {
  glow(c, x, y, 14, warm, 0.6);
  roundRect(c, x - 4, y - 5, 8, 10, 3);
  finish(c, css(0xffe6bd), 0x6a4a3a, 1.2);
}

const SIZES: Record<Exclude<DecorKind, WorldDecorKind>, [number, number]> = {
  pine: [80, 130], tree: [88, 120], birch: [88, 120], bush: [70, 40], snowPile: [80, 34],
  sign: [56, 60], snowman: [70, 84], grove: [260, 290], tower: [240, 400], lampPost: [44, 130],
};

const isWorldKind = (kind: DecorKind): kind is WorldDecorKind => kind in WORLD_DECOR;
const ownWorld = (theme: ThemeId): boolean => theme === 'desert' || theme === 'countryside' || theme === 'sky' || theme === 'cube' || theme === 'rung' || theme === 'spooky' || isManor(theme);
const sizeOf = (theme: ThemeId, kind: DecorKind): [number, number] => {
  if (isWorldKind(kind)) return WORLD_DECOR[kind].size;
  return kind === 'grove' && ownWorld(theme) ? groveSize(theme) : SIZES[kind];
};

function paintDecor(c: C, theme: ThemeId, kind: DecorKind): void {
  if (isWorldKind(kind)) return WORLD_DECOR[kind].paint(c, theme, ...WORLD_DECOR[kind].size);
  if (ownWorld(theme) && kind === 'grove') return paintGrove(c, theme);
  if (ownWorld(theme) && kind === 'tower') return paintTower(c, theme);
  const p = PALETTES[theme];
  if (theme === 'cube' && paintBlockForm(c, kind, p.warm)) return;
  if ((theme === 'rung' || theme === 'spooky') && paintRungSpookyForm(c, theme, kind)) return;
  if (isManor(theme) && paintManorForm(c, theme, kind)) return;
  const snowy = theme === 'ice';
  if (kind === 'pine') {
    pineTree(c, p, snowy);
  } else if (kind === 'tree' || kind === 'birch') {
    const birch = kind === 'birch';
    shadow(c, 44, 117, 24);
    trunk(c, birch ? 39 : 37, 58, birch ? 10 : 14, 60, birch ? 0xd9d6d0 : p.trunk);
    if (birch) {
      c.fillStyle = css(0x4a4452, 0.8);
      for (const [x, y] of [[40, 72], [44, 90], [40, 103]]) c.fillRect(x, y, 5, 2);
    } else {
      c.strokeStyle = css(mix(p.trunk, DEEP, 0.3));
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(42, 76);
      c.lineTo(30, 60);
      c.moveTo(48, 70);
      c.lineTo(60, 58);
      c.stroke();
    }
    canopy(
      c,
      birch ? [[44, 26, 21], [33, 46, 17], [56, 47, 17], [44, 45, 16]] : [[44, 30, 26], [24, 50, 20], [65, 49, 20], [45, 56, 19]],
      birch ? mix(p.foliage, snowy ? 0x6fb0d8 : 0xb6e58a, 0.25) : p.foliage,
      birch ? 7 : 3,
      snowy ? 0xb8dcf0 : undefined,
    );
    if (snowy) {
      snowCap(c, 44, birch ? 9 : 8, 17, 6);
      snowCap(c, birch ? 29 : 20, birch ? 36 : 37, 10, 4);
      snowCap(c, birch ? 59 : 68, birch ? 37 : 36, 9, 4);
    }
  } else if (kind === 'bush') {
    shadow(c, 36, 38, 32);
    canopy(c, [[20, 27, 13], [36, 21, 16], [52, 28, 12]], p.foliage, 11, snowy ? 0xa8d4e8 : undefined);
    for (const [x, y] of [[26, 24], [47, 30], [39, 13], [15, 30]]) {
      circle(c, x, y, 3, css(p.accent));
      circle(c, x - 0.8, y - 0.8, 1.1, css(0xfff0f6));
    }
    if (snowy) snowCap(c, 36, 7, 13, 4.5);
  } else if (kind === 'snowPile') {
    const colour = snowy ? SNOW : p.stone;
    shadow(c, 42, 32, 36);
    for (const [x, y, r] of [[22, 30, 15], [42, 25, 19], [61, 30, 13]]) {
      c.beginPath();
      c.arc(x, y, r, Math.PI, Math.PI * 2);
      c.closePath();
      finish(c, gradient(c, x - r, y - r, x + r, y + 4, [[0, mix(colour, WHITE, 0.3)], [0.5, colour], [1, snowy ? SNOW_SHADE : mix(colour, DEEP, 0.4)]]), snowy ? 0x7fa6d8 : colour);
    }
  } else if (kind === 'sign') {
    shadow(c, 28, 58, 14);
    trunk(c, 24, 26, 8, 32, p.trunk);
    roundRect(c, 3, 6, 50, 28, 6);
    finish(c, gradient(c, 0, 6, 0, 34, [[0, mix(p.wood, WHITE, 0.3)], [0.4, p.wood], [1, mix(p.wood, DEEP, 0.3)]]), p.wood, 2);
    path(c, [[14, 17], [34, 17], [34, 12], [45, 20], [34, 28], [34, 23], [14, 23]]);
    finish(c, css(p.accent), p.accent, 1.2);
    if (snowy) snowCap(c, 28, 6, 24, 4);
  } else if (kind === 'snowman') {
    shadow(c, 35, 81, 24);
    // Twig arm, then body, head and face. The hat is a separate picture so it can be tipped.
    c.strokeStyle = css(p.trunk);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(18, 52);
    c.lineTo(3, 40);
    c.moveTo(8, 45);
    c.lineTo(4, 48);
    c.stroke();
    for (const [x, y, r] of [[35, 62, 20], [35, 30, 14]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      const body = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r * 1.15);
      body.addColorStop(0, css(WHITE));
      body.addColorStop(0.6, css(SNOW));
      body.addColorStop(1, css(0x9fc0e6));
      finish(c, body, 0x6f8fc4, 2);
    }
    circle(c, 30, 27, 2.4, css(0x1d2433));
    circle(c, 41, 27, 2.4, css(0x1d2433));
    path(c, [[35, 31], [48, 34], [35, 36]]);
    finish(c, css(0xff8a3d), 0xc4602c, 1);
    c.strokeStyle = css(0x1d2433);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(34, 34, 7, 0.5, Math.PI - 0.8);
    c.stroke();
    for (const [x, y, w, h] of [[22, 41, 27, 7], [40, 44, 8, 17]]) {
      roundRect(c, x, y, w, h, 3);
      finish(c, gradient(c, 0, y, 0, y + h, [[0, mix(p.accent, WHITE, 0.2)], [1, mix(p.accent, DEEP, 0.2)]]), p.accent, 1.2);
    }
    circle(c, 33, 56, 2.5, css(0x2b3a5c));
    circle(c, 33, 66, 2.5, css(0x2b3a5c));
  } else if (kind === 'grove') {
    // A wall of dusky pines that deepens the forest without competing with anything in play.
    const back = mix(mix(p.foliage, DEEP, 0.5), p.hillNear, 0.35);
    for (const [x, h, i] of [[128, 285, 3], [30, 232, 1], [222, 262, 4], [84, 200, 2], [176, 190, 5]] as const) {
      fir(c, x, 290, h, mix(back, DEEP, 0.25), mix(back, 0x5fc0c8, 0.28), i * 9, snowy ? 0x7fa2d6 : undefined, 0.31);
    }
    lampString(c, 24, 196, 130, 206, 22, p.warm, 0x1a2350, 25);
    lampString(c, 130, 206, 236, 190, 22, p.warm, 0x1a2350, 25);
  } else if (kind === 'tower') {
    // The tall building that leads on to the next world.
    shadow(c, 120, 397, 108);
    roundRect(c, 30, 66, 180, 332, 10);
    const wall = mix(p.stone, DEEP, 0.28);
    finish(c, gradient(c, 30, 0, 210, 0, [[0, mix(wall, DEEP, 0.5)], [0.6, wall], [1, mix(wall, p.sunGlow, 0.45)]]), p.stone, 3);
    for (let y = 68, row = 0; y < 394; y += 13, row++) {
      for (let x = 34 + (row % 2) * 11; x < 184; x += 22) {
        const tone = (x * 3 + row * 7) % 5;
        c.fillStyle = css(tone < 2 ? DEEP : p.sunGlow, tone < 2 ? 0.14 : 0.08);
        c.fillRect(x + 1, y + 1, 20, 11);
      }
    }
    c.strokeStyle = css(mix(p.stone, DEEP, 0.35), 0.55);
    c.lineWidth = 2;
    for (let y = 94, row = 0; y < 390; y += 26, row++) {
      c.beginPath();
      c.moveTo(34, y);
      c.lineTo(206, y);
      for (let x = 56 + (row % 2) * 22; x < 206; x += 44) {
        c.moveTo(x, y);
        c.lineTo(x, y + 26);
      }
      c.stroke();
    }
    path(c, [[14, 72], [70, 44], [120, 12], [170, 44], [226, 72]]);
    finish(c, gradient(c, 40, 0, 220, 0, [[0, mix(p.accent, WHITE, 0.25)], [0.5, p.accent], [1, mix(p.accent, DEEP, 0.35)]]), p.accent, 3);
    if (snowy) {
      path(c, [[74, 41], [120, 12], [166, 41], [150, 39], [140, 50], [122, 40], [104, 52], [92, 40]]);
      finish(c, css(SNOW), 0x7fa6d8, 1.5);
    }
    c.fillStyle = css(edge(p.stone));
    c.fillRect(119, 0, 3, 14);
    path(c, [[122, 0], [146, 6], [122, 12]]);
    c.fillStyle = css(p.accent);
    c.fill();
    for (const y of [96, 170, 244]) {
      for (const x of [56, 148]) {
        glow(c, x + 18, y + 24, 46, 0xff8a42, 0.6);
        roundRect(c, x, y, 36, 48, 16);
        finish(c, gradient(c, 0, y, 0, y + 48, [[0, 0xfff3d6], [1, p.warm]]), 0x5a4a6a, 3);
        c.fillStyle = css(0x6a4f6a);
        c.fillRect(x + 17, y, 2.5, 48);
        c.fillRect(x, y + 25, 36, 2.5);
        roundRect(c, x - 6, y + 48, 48, 9, 4);
        finish(c, css(snowy ? SNOW : mix(p.stone, WHITE, 0.4)), p.stone, 1.5);
      }
    }
    roundRect(c, 86, 318, 68, 80, 30);
    finish(c, gradient(c, 86, 0, 154, 0, [[0, mix(p.wood, WHITE, 0.15)], [1, mix(p.wood, DEEP, 0.35)]]), p.wood, 3);
    c.fillStyle = css(mix(p.wood, DEEP, 0.45));
    c.fillRect(119, 322, 2, 74);
    circle(c, 111, 362, 3, css(0xfff0d0));
    circle(c, 129, 362, 3, css(0xfff0d0));
  } else {
    shadow(c, 22, 128, 14);
    glow(c, 22, 22, 22, 0xff9a4a, 0.8);
    const iron = 0x3d4466;
    roundRect(c, 19, 30, 6, 92, 2);
    finish(c, gradient(c, 19, 0, 25, 0, [[0, mix(iron, WHITE, 0.3)], [1, iron]]), iron, 1.2);
    roundRect(c, 13, 120, 18, 9, 3);
    finish(c, css(iron), iron);
    roundRect(c, 12, 12, 20, 22, 6);
    finish(c, gradient(c, 0, 12, 0, 34, [[0, 0xfff6e0], [1, p.warm]]), iron, 2);
    path(c, [[8, 14], [15, 7], [29, 7], [36, 14]]);
    finish(c, css(snowy ? SNOW : p.accent), snowy ? 0x7fa6d8 : p.accent);
  }
}

export function decorTexture(scene: Phaser.Scene, theme: ThemeId, kind: DecorKind): string {
  const [w, h] = sizeOf(theme, kind);
  return canvasTexture(scene, `decor-${theme}-${kind}`, w, h, (c) => {
    paintDecor(c, theme, kind);
    grain(c, w, h, 0.09);
  });
}

/** Decor that tells the way, can be used or talks to the hero: it stays as clear as the play layer. */
const CLEAR: ReadonlySet<string> = new Set(['sign', 'tower', 'elevatorOpen', 'elevatorShut', 'lantern', 'lanternLit', 'dreamNook', 'snowman']);

/** Decor as it stands in a level: only for show, so it is faded to its own tier. Things to search for less so. */
export function decorPicture(scene: Phaser.Scene, theme: ThemeId, kind: DecorKind): string {
  const key = decorTexture(scene, theme, kind);
  return CLEAR.has(kind) ? key : faded(scene, key, kind.startsWith('cinnamon') ? 'hidden' : 'soft', theme);
}

/** The snowman's hat, drawn on its own so he can tip it. */
export function snowmanHatTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'snowman-hat', 34, 26, (c) => {
    const felt = 0x45507a;
    const fill = (): CanvasGradient => gradient(c, 4, 0, 30, 0, [[0, mix(felt, WHITE, 0.25)], [1, mix(felt, DEEP, 0.2)]]);
    roundRect(c, 8, 2, 18, 18, 3);
    finish(c, fill(), felt);
    c.fillStyle = css(PALETTES.ice.accent);
    c.fillRect(9, 13, 16, 4);
    roundRect(c, 2, 18, 30, 6, 3);
    finish(c, fill(), felt);
  });
}

/** Small scenery scattered along the ground: all low, and none in hazard or coin colours. */
export const SCATTER = 6;

export function scatterTexture(scene: Phaser.Scene, theme: ThemeId, variant: number): string {
  const p = PALETTES[theme];
  const snowy = theme === 'ice';
  return canvasTexture(scene, `scatter-${theme}-${variant}`, 72, 48, (c) => {
    if (theme === 'cube') return paintBlockScatter(c, variant, p.warm);
    if (theme === 'sky' && paintSkyScatter(c, variant)) return;
    if (theme === 'rung' || theme === 'spooky') return paintRungSpookyScatter(c, theme, variant);
    if (isManor(theme)) return paintManorScatter(c, theme, variant);
    const rand = random(variant * 101 + 5);
    const tuft = (x: number, tall: number, colour: number): void => {
      for (let i = -3; i <= 3; i++) {
        path(c, [[x + i * 2.4 - 2, 48], [x + i * 4.2, 48 - tall + Math.abs(i) * 3 + rand() * 4], [x + i * 2.4 + 2, 48]]);
        c.fillStyle = css(mix(colour, i < 0 ? WHITE : DEEP, 0.12));
        c.fill();
      }
    };
    const green = snowy ? 0x3f8794 : p.foliage;
    if (theme === 'desert' && (variant === 1 || variant === 3)) {
      // Little flowering cacti, or pots set down by the path.
      shadow(c, 36, 46, 24);
      if (variant === 1) {
        cactus(c, 26, 47, 34, 0x1f7468, 0x74b884, 0xe06a94, 3);
        cactus(c, 52, 47, 23, 0x1f7468, 0x74b884, 0xe06a94, 8);
      } else {
        pot(c, 26, 47, 32, 0xb8605a, 1);
        pot(c, 49, 47, 22, 0x3a8c90, 2);
      }
    } else if (variant === 0) {
      tuft(22, 20, green);
      tuft(46, 14, mix(green, p.haze, 0.2));
    } else if (variant === 1) {
      // Flowers, or frost berries.
      tuft(36, 16, green);
      for (const [x, y] of [[22, 34], [36, 24], [50, 32]]) {
        c.fillStyle = css(mix(green, DEEP, 0.2));
        c.fillRect(x - 1, y, 2, 48 - y);
        const petal = x === 36 ? p.accent : 0xfdf2fa;
        for (let a = 0; a < 5; a++) circle(c, x + Math.cos((a * Math.PI * 2) / 5) * 3.4, y + Math.sin((a * Math.PI * 2) / 5) * 3.4, 2.8, css(petal));
        circle(c, x, y, 2.2, css(0xc9679a));
      }
    } else if (variant === 2) {
      // Rocks.
      for (const [x, rx, ry] of [[28, 19, 14], [50, 13, 9]]) {
        c.beginPath();
        c.ellipse(x, 47, rx, ry, 0, Math.PI, Math.PI * 2);
        c.closePath();
        finish(c, gradient(c, x - rx, 47 - ry, x + rx, 48, [[0, mix(p.stone, WHITE, 0.3)], [1, mix(p.stone, DEEP, 0.35)]]), p.stone, 1.2);
        if (snowy) snowCap(c, x, 47 - ry + 2, rx * 0.65, 3.5);
      }
    } else if (variant === 3) {
      // A little fence.
      const wood = mix(p.wood, p.haze, 0.12);
      for (const y of [26, 37]) {
        roundRect(c, 4, y, 64, 5, 2);
        finish(c, css(wood), p.wood, 1);
      }
      for (const x of [10, 32, 54]) {
        path(c, [[x, 48], [x, 20], [x + 4, 15], [x + 8, 20], [x + 8, 48]]);
        finish(c, gradient(c, x, 0, x + 8, 0, [[0, mix(wood, WHITE, 0.25)], [1, mix(wood, DEEP, 0.2)]]), p.wood, 1.2);
        if (snowy) snowCap(c, x + 4, 16, 6, 3);
      }
    } else if (variant === 4) {
      // A low shrub.
      canopy(c, [[22, 38, 11], [36, 33, 14], [52, 39, 10]], mix(green, p.haze, 0.1), 31, snowy ? 0xa8d4e8 : undefined);
      if (snowy) snowCap(c, 36, 20, 11, 3.5);
    } else {
      // A small post lantern.
      tuft(20, 13, green);
      roundRect(c, 38, 24, 4, 24, 1);
      finish(c, css(mix(p.wood, DEEP, 0.2)), p.wood, 1);
      lantern(c, 40, 18, p.warm);
      path(c, [[33, 13], [40, 7], [47, 13]]);
      finish(c, css(snowy ? SNOW : p.accent), snowy ? 0x7fa6d8 : p.accent, 1);
    }
  });
}
