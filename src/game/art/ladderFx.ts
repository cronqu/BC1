/**
 * The moving parts of ladders, drawn in code (see the style sheet in style.ts): the ladder that moves, the
 * rail and trolley it slides on, the track and pulley it climbs, the drum and rolled-up bundle of a ladder
 * that rolls away, and the "waiting for you" sign. Everything takes its colours from the level's theme.
 * No coin gold and no hazard colours. A warning is told by shape (the foot curling up), not by colour.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, gradient, path, roundRect, type C } from './canvas';
import { edge, lighten, PALETTES, shade, STYLE, type ThemeId } from './style';
import { usableRim } from './tiers';

/** A ladder picture is this wide, and its side rails stick up this far above its top. */
export const LADDER_W = 44;
export const LADDER_OVER = 26;
const FOOT = 4;
/** The rolled-up bundle's picture. */
export const ROLL_H = 30;

function bar(c: C, x: number, y: number, w: number, h: number, colour: number, radius = 3): void {
  roundRect(c, x, y, w, h, radius);
  c.fillStyle = w > h
    ? gradient(c, 0, y, 0, y + h, [[0, lighten(colour, 0.42)], [0.5, colour], [1, shade(colour, 0.3)]])
    : gradient(c, x, 0, x + w, 0, [[0, lighten(colour, 0.42)], [0.5, colour], [1, shade(colour, 0.3)]]);
  c.fill();
  c.strokeStyle = css(edge(colour, 0.72));
  c.lineWidth = 1.5;
  c.stroke();
}

/** A wheel seen from the front, with a hub. */
function wheel(c: C, x: number, y: number, r: number, colour: number): void {
  circle(c, x, y, r, gradient(c, 0, y - r, 0, y + r, [[0, lighten(colour, 0.45)], [1, shade(colour, 0.3)]]));
  c.strokeStyle = css(edge(colour, 0.72));
  c.lineWidth = STYLE.thinOutline;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  circle(c, x, y, r * 0.3, css(edge(colour, 0.6)));
}

/** A ladder of the usual look. Its top (where one stands) is `LADDER_OVER` pixels down the picture. */
export function ladderTexture(scene: Phaser.Scene, theme: ThemeId, length: number): string {
  const h = length + LADDER_OVER + FOOT;
  return canvasTexture(scene, `ladderfx-ladder-${theme}-${length}`, LADDER_W, h, (c) => {
    const { wood } = PALETTES[theme];
    const mid = LADDER_W / 2;
    const bottom = LADDER_OVER + length;
    for (const dx of [-14, 14]) bar(c, mid + dx - 3.5, 1, 7, bottom, wood);
    for (let y = bottom - 12; y > LADDER_OVER - 8; y -= 18) bar(c, mid - 15, y - 3, 30, 6, lighten(wood, 0.28));
    // Metal caps tell a moving ladder from a fixed one.
    const { stone } = PALETTES[theme];
    for (const dx of [-14, 14]) {
      wheel(c, mid + dx, 5, 4.5, stone);
      bar(c, mid + dx - 4.5, bottom - 7, 9, 9, stone);
    }
    usableRim(c);
  });
}

/** A level rail with a stopper at each end. `w` covers both stops of the trolley. */
export function slideRailTexture(scene: Phaser.Scene, theme: ThemeId, w: number): string {
  return canvasTexture(scene, `ladderfx-rail-${theme}-${w}`, w, 26, (c) => {
    const { stone, wood } = PALETTES[theme];
    // Brackets it hangs from.
    for (let x = 24; x < w - 18; x += 96) {
      bar(c, x - 3, 0, 6, 12, wood);
      circle(c, x, 4, 2, css(edge(wood, 0.72)));
    }
    bar(c, 2, 9, w - 4, 8, stone, 4);
    c.fillStyle = css(edge(stone, 0.55), 0.6);
    for (let x = 16; x < w - 12; x += 18) c.fillRect(x, 12, 7, 2);
    for (const x of [1, w - 11]) bar(c, x, 4, 10, 19, wood, 4);
  });
}

/** Two wheels on the rail, holding the ladder under them. The rail runs through y = 8. */
export function trolleyTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `ladderfx-trolley-${theme}`, LADDER_W, 30, (c) => {
    const { stone, accent } = PALETTES[theme];
    const mid = LADDER_W / 2;
    bar(c, mid - 17, 12, 34, 11, accent, 5);
    for (const dx of [-11, 11]) wheel(c, mid + dx, 8, 7, stone);
    for (const dx of [-14, 14]) bar(c, mid + dx - 2.5, 20, 5, 10, stone, 2);
  });
}

/** The post a ladder rides up and down, with its pulley at the top (y = 12). */
export function trackTexture(scene: Phaser.Scene, theme: ThemeId, h: number): string {
  return canvasTexture(scene, `ladderfx-track-${theme}-${h}`, 56, h, (c) => {
    const { stone, wood } = PALETTES[theme];
    // Two thin guides behind the ladder's side rails, joined by braces.
    for (const x of [6, 45]) bar(c, x, 8, 5, h - 8, stone, 2);
    c.strokeStyle = css(edge(stone, 0.55), 0.55);
    c.lineWidth = 2.5;
    for (let y = 30; y < h - 30; y += 44) {
      c.beginPath();
      c.moveTo(9, y);
      c.lineTo(47, y + 26);
      c.stroke();
    }
    bar(c, 2, 6, 52, 10, wood, 4);
    wheel(c, 28, 12, 11, stone);
  });
}

/** A short piece of rope, stretched from the pulley to the ladder. */
export function ropeTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `ladderfx-rope-${theme}`, 5, 16, (c) => {
    const rope = lighten(PALETTES[theme].wood, 0.42);
    c.fillStyle = css(rope);
    c.fillRect(0.5, 0, 4, 16);
    c.fillStyle = css(edge(PALETTES[theme].wood, 0.6));
    c.fillRect(0, 0, 1, 16);
    c.fillRect(4, 0, 1, 16);
    for (let y = 2; y < 16; y += 8) c.fillRect(1, y, 3, 1.5);
  });
}

/** The bar and two brackets a rolling ladder hangs from. */
export function drumTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `ladderfx-drum-${theme}`, 56, 22, (c) => {
    const { wood, stone } = PALETTES[theme];
    bar(c, 3, 8, 50, 8, stone, 4);
    for (const x of [1, 46]) {
      bar(c, x, 2, 9, 20, wood, 4);
      circle(c, x + 4.5, 7, 2, css(edge(wood, 0.72)));
    }
  });
}

/** The rolled-up part: a fat bundle across the ladder, with the rungs wound round it. */
export function rollTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `ladderfx-roll-${theme}`, LADDER_W + 8, ROLL_H, (c) => {
    const { wood, accent } = PALETTES[theme];
    const w = LADDER_W + 8;
    bar(c, 5, 3, w - 10, ROLL_H - 6, wood, 11);
    // Wound rungs.
    for (let x = 14; x < w - 12; x += 8) {
      c.strokeStyle = css(edge(wood, 0.65));
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 5);
      c.quadraticCurveTo(x + 7, ROLL_H / 2, x, ROLL_H - 5);
      c.stroke();
    }
    // A strap, and a spiral at each end so it reads as rolled.
    bar(c, w / 2 - 4, 2, 8, ROLL_H - 4, accent, 3);
    for (const x of [8, w - 8]) {
      circle(c, x, ROLL_H / 2, 8, css(lighten(wood, 0.3)));
      c.strokeStyle = css(edge(wood, 0.72));
      c.lineWidth = 1.8;
      c.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.3) {
        const r = 1 + (a / (Math.PI * 5)) * 7;
        const [px, py] = [x + Math.cos(a) * r, ROLL_H / 2 + Math.sin(a) * r];
        if (a === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
    }
  });
}

/** An hourglass on a round sign: the ladder is waiting for the hero to get off. */
export function waitTexture(scene: Phaser.Scene, theme: ThemeId): string {
  return canvasTexture(scene, `ladderfx-wait-${theme}`, 36, 36, (c) => {
    const { wood, accent } = PALETTES[theme];
    circle(c, 18, 18, 16, css(0xfff6e6));
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(18, 18, 16, 0, Math.PI * 2);
    c.stroke();
    const glass = (points: [number, number][]): void => {
      path(c, points);
      c.fillStyle = css(accent);
      c.fill();
      c.strokeStyle = css(edge(accent, 0.65));
      c.lineWidth = 1.5;
      c.lineJoin = 'round';
      c.stroke();
    };
    glass([[11, 10], [25, 10], [18, 18]]);
    glass([[18, 18], [25, 27], [11, 27]]);
    bar(c, 9, 7, 18, 4, wood, 2);
    bar(c, 9, 26, 18, 4, wood, 2);
  });
}
