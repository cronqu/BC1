/**
 * Ground and platforms as material. The walkable top edge is drawn at y = PAD.top, which is placed
 * on the collision top. Blades, drifts, roots and drips reach a few pixels past it as decoration only.
 * Light falls from above: the top 30 pixels are bright, and the body sinks quickly into deep colour.
 */
import type { PlatformStyle, SurfaceKind } from '../../levels/types';
import { circle, css, ellipse, gradient, grain, path, random, roundRect, type C } from './canvas';
import { DIM, TOY, toyBlock, type Mark } from './cubeScenery';
import { isManor } from './manorKit';
import { edge, mix, PALETTES, type ThemeId } from './style';
import { paintManorTerrain } from './terrainManor';
import { paintRungSpookyTerrain } from './terrainRungSpooky';

export const PAD = { top: 8, bottom: 24 } as const;

export interface PlatformLook {
  style: PlatformStyle;
  surface: SurfaceKind;
}

const WHITE = 0xffffff;
const DEEP = 0x0e1038;
/** Details repeat at this width, so neighbouring chunks join without a seam. */
const PERIOD = 512;

/** Places `count` details along the platform. Those near a chunk edge are drawn again across the join. */
export function along(w: number, count: number, seed: number, reach: number, last: boolean, draw: (x: number, r1: number, r2: number, r3: number, i: number) => void): void {
  const rand = random(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * PERIOD;
    const [a, b, d] = [rand(), rand(), rand()];
    for (const px of [x - PERIOD, x, x + PERIOD]) {
      if (px < -reach || px > w + reach || (last && px > w - 5)) continue;
      draw(px, a, b, d, i);
    }
  }
}

/** An embedded stone with a lit top and a shadow beneath. */
function stone(c: C, x: number, y: number, rx: number, ry: number, colour: number, tilt: number): void {
  const at = (grow: number, dy: number): [number, number][] => {
    const list: [number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + tilt;
      const k = grow * (0.86 + 0.18 * Math.sin(i * 2.7 + tilt * 9));
      list.push([x + Math.cos(a) * rx * k, y + dy + Math.sin(a) * ry * k]);
    }
    return list;
  };
  path(c, at(1.14, 2));
  c.fillStyle = css(DEEP, 0.4);
  c.fill();
  path(c, at(1, 0));
  c.fillStyle = gradient(c, x + rx * 0.4, y - ry, x - rx * 0.4, y + ry, [[0, mix(colour, WHITE, 0.3)], [0.4, colour], [1, mix(colour, DEEP, 0.5)]]);
  c.fill();
}

export function paintTerrain(
  c: C, theme: ThemeId, look: PlatformLook, w: number, h: number, first: boolean, last: boolean,
): void {
  if (theme === 'cube') return paintToyTerrain(c, look, w, h, first, last);
  if (theme === 'sky' && look.style === 'block' && look.surface !== 'ice') return paintCloudShelf(c, w, h, first, last);
  if (theme === 'rung' || theme === 'spooky') {
    paintRungSpookyTerrain(c, theme, look, w, h, first, last);
    if (look.surface === 'ice') drawCap(c, 'ice', look, w, h, first ? 1 : -24, last ? w - 1 : w + 24, 6, last);
    return;
  }
  if (isManor(theme)) {
    paintManorTerrain(c, theme, look, w, h, first, last);
    if (look.surface === 'ice') drawCap(c, 'ice', look, w, h, first ? 1 : -24, last ? w - 1 : w + 24, 6, last);
    return;
  }
  const p = PALETTES[theme];
  const top = PAD.top;
  const x = first ? 1 : -24;
  const right = last ? w - 1 : w + 24;
  const width = right - x;
  const ground = look.style === 'ground';
  const fill = ground ? p.groundFill : look.style === 'slab' ? p.wood : look.style === 'block' ? p.block : p.stone;
  const r = Math.min(ground ? 10 : 7, h / 2);
  const deep = mix(p.groundSpot, DEEP, 0.55);

  c.save();
  roundRect(c, x, top, width, h - 1, r);
  c.fillStyle = ground
    ? gradient(c, 0, top, 0, top + Math.max(60, Math.min(h, 128)), [[0, mix(fill, WHITE, 0.1)], [0.22, fill], [0.55, p.groundSpot], [1, deep]])
    : gradient(c, 0, top, 0, top + h, [[0, mix(fill, WHITE, 0.16)], [0.4, fill], [1, mix(fill, DEEP, 0.5)]]);
  c.fill();
  c.clip();
  if (ground) {
    if (theme === 'ice') paintIceBank(c, w, h, last);
    else if (theme === 'desert') paintSandBank(c, w, h, last);
    else if (theme === 'town') paintBrick(c, fill, w, h);
    else if (theme === 'sky') paintIsle(c, w, h, last);
    else paintEarth(c, fill, w, h, last);
  } else if (look.style === 'slab') paintPlanks(c, fill, w, h);
  else if (look.style === 'stone' && theme === 'countryside') paintCobbles(c, fill, w, h);
  else if (look.style === 'stone' && theme === 'desert') paintCarving(c, fill, w, h);
  else if (look.style === 'stone' && theme === 'sky') paintIsle(c, w, h, last);
  else paintBlocks(c, fill, w, h, theme === 'ice', look.style === 'block');
  // The darker underside.
  c.fillStyle = gradient(c, 0, top + h * 0.55, 0, top + h, [[0, DEEP, 0], [1, DEEP, ground ? 0.35 : 0.42]]);
  c.fillRect(x, top, width, h);
  // Ends turn away from the light on one side and catch it on the other.
  if (first) {
    c.fillStyle = gradient(c, 0, 0, 22, 0, [[0, DEEP, 0.42], [1, DEEP, 0]]);
    c.fillRect(0, top, 22, h);
  }
  if (last) {
    c.fillStyle = gradient(c, w - 16, 0, w, 0, [[0, p.sunGlow, 0], [1, p.sunGlow, 0.3]]);
    c.fillRect(w - 16, top, 16, h);
  }
  c.restore();
  grain(c, w, h + top, ground ? 0.12 : 0.09);

  roundRect(c, x, top, width, h - 1, r);
  c.strokeStyle = css(edge(fill, 0.72));
  c.lineWidth = 2;
  c.stroke();
  if (!ground && look.surface !== 'ice') hangings(c, theme, look, w, h, last);
  drawCap(c, theme, look, w, h, x, right, r, last);
}

/** Packed ice under the snow: bands, facets, trapped bubbles and shards. */
function paintIceBank(c: C, w: number, h: number, last: boolean): void {
  const top = PAD.top;
  // Big soft facets.
  along(w, 26, 51, 70, false, (px, a, b, d, i) => {
    const y = top + 14 + a * Math.min(h, 118);
    const s = 20 + b * 34;
    path(c, [[px - s, y + s * 0.1], [px - s * 0.3, y - s * 0.55], [px + s * 0.9, y - s * 0.25], [px + s * 0.5, y + s * 0.5], [px - s * 0.4, y + s * 0.6]]);
    c.fillStyle = gradient(c, px, y - s * 0.5, px, y + s * 0.6, i % 2 ? [[0, 0x6fb8ee, 0.2 + d * 0.14], [1, 0x6fb8ee, 0]] : [[0, DEEP, 0], [1, DEEP, 0.24]]);
    c.fill();
    c.strokeStyle = css(0x9fd6ff, 0.16);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(px - s, y + s * 0.1);
    c.lineTo(px - s * 0.3, y - s * 0.55);
    c.lineTo(px + s * 0.9, y - s * 0.25);
    c.stroke();
  });
  bands(c, w, h, 0x8cc6f6, 0.2);
  // Violet and sea-green light held inside.
  along(w, 7, 88, 50, false, (px, a, b) => {
    const y = top + 52 + a * 50;
    const g = c.createRadialGradient(px, y, 0, px, y, 34 + b * 18);
    g.addColorStop(0, css(a > 0.5 ? 0x7a66e8 : 0x2ea8a0, 0.4));
    g.addColorStop(1, css(a > 0.5 ? 0x7a66e8 : 0x2ea8a0, 0));
    c.fillStyle = g;
    c.fillRect(px - 56, y - 56, 112, 112);
  });
  along(w, 30, 63, 6, last, (px, a, b) => {
    const y = top + 30 + a * 84;
    const s = 1.2 + b * 2.6;
    c.strokeStyle = css(0xbfe6ff, 0.5);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(px, y, s, 0, Math.PI * 2);
    c.stroke();
    circle(c, px + s * 0.3, y - s * 0.4, 0.9, css(WHITE, 0.7));
  });
  along(w, 6, 29, 24, last, (px, a, b, d) => stone(c, px, top + 40 + a * 60, 7 + b * 9, 5 + b * 5, 0x4a5f9a, d * 6));
}

/** Firm desert ground: wavy strata of clay and stone, with shells, rounded stones and long roots. */
function paintSandBank(c: C, w: number, h: number, last: boolean): void {
  const top = PAD.top;
  const wave = (px: number, i: number): number => {
    const t = (px / PERIOD) * Math.PI * 2;
    return Math.sin(t * 2 + i * 1.3) * 4 + Math.sin(t * 5 + i * 2.1) * 2.2;
  };
  const layers = [0xe08a5a, 0xc4645a, 0xe6a478, 0x9a4660, 0xc87a68, 0x7a3e68, 0xa85a6c, 0x5e356a, 0x7f4a74, 0x4a2c5e];
  for (let i = 0, y = top + 15; y < top + h + 8; i++) {
    const thick = 9 + ((i * 7) % 8);
    c.beginPath();
    for (let px = -24; px <= w + 24; px += 8) c.lineTo(px, y + wave(px, i));
    for (let px = w + 24; px >= -24; px -= 8) c.lineTo(px, y + thick + 6 + wave(px, i + 1));
    c.closePath();
    c.fillStyle = css(layers[Math.min(i, layers.length - 1)], 0.62);
    c.fill();
    for (const [dy, colour, alpha, width] of [[0, 0xffd0a0, 0.42 * Math.max(0.25, 1 - i * 0.12), 1.5], [2.2, DEEP, 0.2, 2.4]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = width;
      c.beginPath();
      for (let px = -24; px <= w + 24; px += 8) c.lineTo(px, y + dy + wave(px, i));
      c.stroke();
    }
    y += thick;
  }
  along(w, 15, 43, 24, last, (px, a, b, d, i) => stone(c, px, top + 36 + a * 72, 6 + b * 12, 4 + b * 6, i % 3 ? 0xb87a72 : 0x6f6a9a, d * 6));
  along(w, 46, 47, 4, last, (px, a, b) => ellipse(c, px, top + 26 + a * 86, 1.3 + b * 1.7, 1 + b * 0.8, css(b > 0.5 ? 0xffd8ac : DEEP, 0.45)));
  // Spiral shells from an old sea.
  along(w, 5, 91, 16, last, (px, a, b, d) => {
    const y = top + 44 + a * 56;
    const size = 5 + b * 4;
    c.strokeStyle = css(0xf4d4c0, 0.72);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k <= 26; k++) {
      const turn = (k / 26) * Math.PI * 4.6 + d * 6;
      const r = size * (k / 26);
      c.lineTo(px + Math.cos(turn) * r, y + Math.sin(turn) * r);
    }
    c.stroke();
  });
  along(w, 7, 57, 26, last, (px, a, b, d) => {
    const len = 26 + a * 44;
    c.strokeStyle = css(0x5a2f48, 0.75);
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px, top + 12);
    c.bezierCurveTo(px + 9 * (b - 0.5) * 2, top + 14 + len * 0.35, px - 9 * (b - 0.5) * 2, top + 14 + len * 0.6, px + (d - 0.5) * 16, top + 14 + len);
    c.stroke();
  });
}

/** The rock of a floating island: violet and rose layers all the way down, with mossy ledges on tall cliffs. */
function paintIsle(c: C, w: number, h: number, last: boolean): void {
  const top = PAD.top;
  const wave = (px: number, i: number): number => {
    const t = (px / PERIOD) * Math.PI * 2;
    return Math.sin(t * 3 + i * 1.7) * 3.4 + Math.sin(t * 8 + i * 2.3) * 1.8;
  };
  c.fillStyle = gradient(c, 0, top, 0, top + Math.min(h, 420), [[0, 0xa67ca0], [0.35, 0x7e6298], [1, 0x5a4884]]);
  c.fillRect(-24, top, w + 48, h);
  const layers = [0xc48ca4, 0x86689c, 0xb07ea6, 0x6f5894, 0x9a74a2, 0x7a5e98, 0xbb88a2, 0x64508c];
  for (let i = 0, y = top + 8; y < top + h + 8; i++) {
    const thick = 10 + ((i * 7) % 5) * 3;
    c.beginPath();
    for (let px = -24; px <= w + 24; px += 8) c.lineTo(px, y + wave(px, i));
    for (let px = w + 24; px >= -24; px -= 8) c.lineTo(px, y + thick + wave(px, i + 1));
    c.closePath();
    c.fillStyle = css(layers[(i * 3) % layers.length], Math.max(0.24, 0.6 - i * 0.03));
    c.fill();
    for (const [dy, colour, alpha, wide] of [[0, 0xffd0c0, Math.max(0.16, 0.42 - i * 0.03), 1.4], [2, DEEP, 0.2, 2.2]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = wide;
      c.beginPath();
      for (let px = -24; px <= w + 24; px += 8) c.lineTo(px, y + dy + wave(px, i));
      c.stroke();
    }
    y += thick;
  }
  if (h < 34) return;
  // Blocky faces, stones and pale crystals set in the layers, spread over the whole height.
  const spread = Math.max(40, h - 40);
  const many = (each: number): number => Math.min(150, Math.round((each * spread) / 100));
  along(w, many(9), 51, 60, false, (px, a, b, d) => {
    const y = top + 20 + a * spread;
    const s = 14 + b * 22;
    path(c, [[px - s, y], [px - s * 0.4, y - s * 0.6], [px + s * 0.8, y - s * 0.4], [px + s, y + s * 0.3], [px + s * 0.2, y + s * 0.7], [px - s * 0.7, y + s * 0.5]]);
    c.fillStyle = css(d > 0.5 ? 0xf0b8b8 : DEEP, 0.13);
    c.fill();
  });
  along(w, many(10), 43, 24, last, (px, a, b, d, i) => stone(c, px, top + 32 + a * spread, 6 + b * 11, 4 + b * 6, i % 3 ? 0x8a74a8 : 0xb48aa0, d * 6));
  along(w, many(3), 88, 14, last, (px, a, b) => {
    // Pale lumps of crystal, dull enough to stay part of the wall.
    const y = top + 44 + a * spread;
    for (const [dx, dy, r] of [[-6, 2, 4], [0, -1, 5.5], [6, 2, 3.6]] as const) {
      ellipse(c, px + dx, y + dy, r + 1, r * 1.2 + 1, css(0x4c3a74, 0.5));
      ellipse(c, px + dx, y + dy, r, r * 1.2, css(b > 0.5 ? 0x9c88cc : 0xb88ab4, 0.75));
      ellipse(c, px + dx + r * 0.3, y + dy - r * 0.4, r * 0.36, r * 0.5, css(0xe4d4f4, 0.5));
    }
  });
  along(w, 10, 57, 24, last, (px, a, b, d) => {
    const len = 20 + a * Math.min(60, h * 0.4);
    c.strokeStyle = css(mix(0x8a5a68, DEEP, d * 0.3), 0.85);
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px, top + 10);
    c.bezierCurveTo(px + 9 * (b - 0.5) * 2, top + 12 + len * 0.35, px - 9 * (b - 0.5) * 2, top + 12 + len * 0.6, px + (d - 0.5) * 16, top + 12 + len);
    c.stroke();
  });
  // Dull patches of moss, far apart, so a tall cliff is never one plain wall. Ragged, so none looks like a step.
  if (h < 200) return;
  along(w, Math.min(40, Math.round(h / 45)), 97, 40, last, (px, a, b, d) => {
    const y = top + 100 + a * (h - 150);
    for (let i = 0; i < 13; i++) {
      const turn = i * 2.4 + d * 6;
      const far = Math.sqrt(i / 13) * (12 + b * 12);
      const [mx, my] = [px + Math.cos(turn) * far, y + Math.sin(turn) * far * 0.8];
      ellipse(c, mx, my, 6.5 - (i % 3), 5 - (i % 3), css([0x2f5a68, 0x3a6c6c, 0x4a7f6c][i % 3], 0.8));
    }
    for (const dx of [-7, 2, 9]) {
      c.strokeStyle = css(0x2f5a68, 0.8);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(px + dx, y + 6);
      c.quadraticCurveTo(px + dx + 4, y + 18, px + dx - 1, y + 22 + b * 16);
      c.stroke();
    }
  });
}

/** Island grass: deep blades with leafy strands hanging well over the rock. */
function isleTurf(c: C, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  along(w, 13, 61, 10, last, (px, a, b) => {
    if (px < 8) return;
    const len = 18 + a * 30;
    c.strokeStyle = css(0x24606a, 0.95);
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(px, top + 12);
    c.quadraticCurveTo(px + (b - 0.5) * 14, top + 12 + len * 0.5, px + (b - 0.5) * 5, top + 12 + len);
    c.stroke();
    for (let y = 6; y < len; y += 5) ellipse(c, px + (y % 10 < 5 ? 3 : -3) + (b - 0.5) * 7, top + 12 + y, 3.4, 2.1, css(b > 0.5 ? 0x48a868 : 0x35906a));
  });
  turf(c, 'sky', w, x, right, last);
}

/** A thin, bright mat of grass on a shelf of rock. */
function shelfTurf(c: C, w: number, h: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  const deep = Math.min(9, h * 0.42);
  c.fillStyle = gradient(c, 0, top, 0, top + deep, [[0, 0xb8e85a], [0.5, 0x62b848], [1, 0x2c7a50]]);
  c.fillRect(x, top, right - x, deep * 0.7);
  for (const [seed, colour, len, wide] of [[5, 0x2c7a50, 1.35, 3], [7, 0x4fa848, 1, 2.8], [11, 0x92d44c, 0.62, 2.4]] as const) {
    c.fillStyle = css(colour);
    c.beginPath();
    along(w, 120, seed, 7, last, (px, a, _b, d) => {
      const l = deep * len * (0.6 + a * 0.7);
      c.moveTo(px - wide, top + deep * 0.3);
      c.quadraticCurveTo(px, top + deep * 0.3 + l * 0.6, px + (d - 0.5) * 6, top + deep * 0.3 + l);
      c.quadraticCurveTo(px + wide, top + deep * 0.3 + l * 0.5, px + wide, top + deep * 0.3);
    });
    c.fill();
  }
  c.fillStyle = css(0xe4f88a);
  c.fillRect(x, top, right - x, 2.4);
  along(w, 7, 19, 4, last, (px, a, b) => {
    circle(c, px, top + 4 + a * 3, 2.3, css(b > 0.5 ? 0xfff2f4 : 0xf09cc4));
    circle(c, px, top + 4 + a * 3, 0.9, css(0x9a5088));
  });
}

/** A shelf of firm cloud: a flat, bright top to land on, and soft bulges with a violet edge below. */
function paintCloudShelf(c: C, w: number, h: number, first: boolean, last: boolean): void {
  const top = PAD.top;
  const [x0, x1] = [first ? 1 : -30, last ? w - 1 : w + 30];
  const foot = top + h;
  const puffs: [number, number, number][] = [];
  along(w, 30, 71, 22, false, (px, a, b) => {
    const r = 8 + b * 6;
    const at = Math.max(first ? r + 1 : -60, Math.min(last ? w - r - 1 : w + 60, px));
    puffs.push([at, foot - 4 + a * 5, r]);
  });
  const body = (grow: number, dx: number, dy: number, fill: string | CanvasGradient): void => {
    c.fillStyle = fill;
    roundRect(c, x0 - grow + 1, top, x1 - x0 + grow * 2 - 2, h - 2 + grow, Math.min(11, h / 2));
    c.fill();
    c.beginPath();
    for (const [px, py, r] of puffs) {
      c.moveTo(px + dx + r + grow, py + dy);
      c.arc(px + dx, py + dy, r + grow, 0, Math.PI * 2);
    }
    c.fill();
  };
  c.save();
  c.beginPath();
  c.rect(first ? 0 : -40, top, (last ? w : w + 40) - (first ? 0 : -40), h + PAD.bottom);
  c.clip();
  body(1, 0, 0, css(0x6e58a4));
  body(-0.9, 0, 0, css(0xa98cc8));
  body(-2.6, 0.8, -2.8, css(0xd0b0d8));
  c.save();
  roundRect(c, x0 + 1.4, top, x1 - x0 - 2.8, h - 3, Math.min(10, h / 2));
  c.clip();
  c.fillStyle = gradient(c, 0, top, 0, foot, [[0, 0xfffaf6], [0.3, 0xf6e2ea], [1, 0xcfaedb]]);
  c.fillRect(x0, top, x1 - x0, h);
  c.restore();
  // Curls inside thick clouds, and light on each bulge.
  along(w, Math.max(5, Math.round((h / 60) * 26)), 33, 16, last, (px, a, b, d) => {
    if (px < 14) return;
    const y = top + 14 + a * Math.max(2, h - 14);
    const r = 4 + b * 6;
    c.strokeStyle = css(d > 0.4 ? 0xfffaf6 : 0xa98cc8, d > 0.4 ? 0.8 : 0.6);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(px, y, r, Math.PI * 1.05, Math.PI * 1.85);
    c.stroke();
  });
  c.fillStyle = css(WHITE);
  roundRect(c, x0 + 1, top, x1 - x0 - 2, 3.4, 1.7);
  c.fill();
  c.fillStyle = css(0xb090cc, 0.55);
  c.fillRect(x0 + 5, top + 4.6, x1 - x0 - 10, 1.6);
  c.restore();
  grain(c, w, h + top + PAD.bottom, 0.05);
}

const WOODS = [0xc89068, 0xb87c5c, 0xd09c78, 0xc0886a] as const;
const FACES: readonly Mark[] = ['star', 'dots', 'heart', 'square', 'peak', 'moon', 'leaf', 'bars'];

/**
 * Ground and platforms of the Cube world, all on a grid. Ground cubes are 51.2 pixels, ten to a chunk, close to the
 * cubes of the turning rooms. Raised platforms use one row of smaller blocks as tall as the platform.
 */
function paintToyTerrain(c: C, look: PlatformLook, w: number, h: number, first: boolean, last: boolean): void {
  const top = PAD.top;
  const ground = look.style === 'ground';
  const slab = look.style === 'slab';
  const rows = ground ? Math.ceil(h / (PERIOD / 10)) : Math.max(1, Math.round(h / 34));
  const high = ground ? PERIOD / 10 : h / rows;
  const count = ground ? 10 : slab ? 5 : Math.round(PERIOD / high);
  const wide = PERIOD / count;
  c.save();
  if (ground) {
    // A clean cut at the foot, where the level ends.
    c.beginPath();
    c.rect(0, 0, w, top + h);
    c.clip();
    c.fillStyle = gradient(c, 0, top, 0, top + 200, [[0, 0x7a5064], [1, 0x453464]]);
    c.fillRect(0, top, w, h);
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col * wide < w - 1; col++) {
      const x = col * wide;
      let right = Math.min(w, x + wide);
      if (last && right - x < wide * 0.36 && col > 0) continue; // the block before it reaches to the end
      if (last && w - right < wide * 0.36) right = w;
      const turn = (col * 7 + row * 5 + col * row) % 11;
      let colour: number;
      let mark: Mark | undefined;
      if (ground) {
        // Mostly bare wood, now and then a painted or felt cube. Deeper rows sink into shade.
        const painted = ({ 1: TOY.cream, 3: TOY.lilac, 4: TOY.blue, 7: TOY.sage, 9: TOY.rose } as Record<number, number>)[turn];
        colour = mix(painted === undefined ? WOODS[(col * 3 + row * 5) % 4] : mix(painted, 0xb08478, 0.3), 0x4c3a6c, Math.min(0.72, 0.1 + row * 0.2));
        if (painted !== undefined || turn === 5) mark = FACES[(col + row * 3) % 8];
      } else if (slab) colour = [0xd09a72, 0xc48a64, 0xd8a884][col % 3];
      else if (look.style === 'block') {
        colour = [TOY.rose, TOY.cream, TOY.blue, TOY.sage, TOY.cream, TOY.lilac][(col + row * 2) % 6];
        if (high > 26 || col % 2 === 0) mark = FACES[(col * 3 + row) % 8];
      } else colour = [0x949cd0, 0x8a92c8, 0xa09cd4][(col + row) % 3];
      toyBlock(c, x + 0.4, top + row * high, right - x - 0.8, high - (ground ? 0.4 : 0), colour, { back: 0, felt: look.style === 'stone' || (ground && turn === 7), mark, bevel: ground ? 0.8 : 1 });
      if (!slab) continue;
      // Painted ends and two pegs on every plank.
      c.fillStyle = css(TOY.blue, 0.75);
      c.fillRect(x + 1.4, top + 1, 7, high - 2);
      c.fillRect(right - 8.4, top + 1, 7, high - 2);
      for (const px of [x + 16, right - 16]) circle(c, px, top + high * 0.58, 2, css(DIM, 0.6));
    }
  }
  c.restore();
  if (ground) {
    c.fillStyle = gradient(c, 0, top + 10, 0, top + 34, [[0, DIM, 0.5], [1, DIM, 0]]);
    c.fillRect(0, top + 10, w, 24);
  } else {
    c.fillStyle = gradient(c, 0, top + h * 0.6, 0, top + h, [[0, DIM, 0], [1, DIM, 0.32]]);
    roundRect(c, 0.6, top, w - 1.2, h, 4);
    c.fill();
  }
  grain(c, w, h + top, 0.06);
  if (look.surface === 'ice') return drawCap(c, 'cube', look, w, h, first ? 1 : -24, last ? w - 1 : w + 24, 6, last);
  if (ground) return playMat(c, w, first, last);
  // A pale felt edge along the top, so the landing reads at a glance.
  const [x0, x1] = [first ? 1 : -8, last ? w - 1 : w + 8];
  roundRect(c, x0, top, x1 - x0, Math.min(5.5, h * 0.28), 2.6);
  c.fillStyle = gradient(c, 0, top, 0, top + 5.5, [[0, 0xfffaf0], [1, 0xf0dccc]]);
  c.fill();
  c.fillStyle = css(DIM, 0.34);
  c.fillRect(x0 + 1, top + Math.min(5.5, h * 0.28), x1 - x0 - 2, 1.8);
}

/** The felt mat on top of the ground: two violets in turn, a scalloped hem and running stitches. */
function playMat(c: C, w: number, first: boolean, last: boolean): void {
  const top = PAD.top;
  const [x0, x1] = [first ? 0 : -16, last ? w : w + 16];
  const step = PERIOD / 40;
  const hem = (drop: number, fill: string | CanvasGradient): void => {
    c.beginPath();
    c.moveTo(x0, top);
    c.lineTo(x1, top);
    c.lineTo(x1, top + 10 + drop);
    const n = Math.ceil((x1 - x0) / step);
    for (let i = n - 1; i >= 0; i--) {
      const cx = Math.floor(x0 / step) * step + (i + 0.5) * step;
      if (cx - step / 2 > x1) continue;
      c.arc(Math.min(x1 - 1, Math.max(x0 + 1, cx)), top + 10 + drop, step / 2, 0, Math.PI);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  hem(2.6, css(0x3a2c64, 0.7));
  hem(0, gradient(c, 0, top, 0, top + 17, [[0, 0xd4c8fa], [0.35, 0xa094e0], [1, 0x6c60b8]]));
  c.fillStyle = css(0x5a4cac, 0.34);
  for (let px = PERIOD / 10; px < w + 10; px += PERIOD / 5) c.fillRect(px, top + 1, PERIOD / 10, 9.5);
  c.strokeStyle = css(0xfff6ea, 0.8);
  c.lineWidth = 1.5;
  c.setLineDash([step * 0.5, step * 0.3]);
  c.lineDashOffset = 0;
  c.beginPath();
  c.moveTo(x0 < 0 ? -step * 0.8 : 3, top + 9);
  c.lineTo(x1, top + 9);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = css(0xf6f0ff);
  c.fillRect(x0, top, x1 - x0, 2.4);
}

/** Rounded cobbles set close together. */
function paintCobbles(c: C, fill: number, w: number, h: number): void {
  const top = PAD.top;
  c.fillStyle = css(mix(fill, DEEP, 0.62));
  c.fillRect(-24, top, w + 48, h);
  for (let row = 0, y = top + 1; y < top + h; row++, y += 12.5) {
    for (let px = (row % 2) * 8 - 32; px < w + 32; px += 16) {
      const tone = ((px + 512) / 8 + row * 5) % 7;
      const body = mix(fill, tone < 2 ? 0xe0c8a8 : tone < 4 ? 0x5a6a94 : fill, 0.3);
      roundRect(c, px + 0.8, y + 0.8, 14.4, 11.2, 5);
      c.fillStyle = gradient(c, px + 12, y, px + 3, y + 12, [[0, mix(body, WHITE, 0.42)], [0.45, body], [1, mix(body, DEEP, 0.4)]]);
      c.fill();
    }
  }
}

/** Carved stone: smooth blocks with a running pattern cut into them. */
function paintCarving(c: C, fill: number, w: number, h: number): void {
  paintBlocks(c, fill, w, h, false, false);
  const top = PAD.top + 9;
  if (h < 16) return;
  for (let px = -32, i = 0; px < w + 32; px += 32, i++) {
    for (const [dy, colour, alpha] of [[1.2, 0xffe0c0, 0.5], [0, 0x3a2350, 0.75]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = 1.7;
      c.lineJoin = 'miter';
      c.beginPath();
      if ((px / 32) % 2 === 0) {
        // Steps, then a sun with rays.
        c.moveTo(px + 6, top + 9 + dy);
        c.lineTo(px + 6, top + 5 + dy);
        c.lineTo(px + 12, top + 5 + dy);
        c.lineTo(px + 12, top + 1 + dy);
        c.lineTo(px + 20, top + 1 + dy);
        c.lineTo(px + 20, top + 5 + dy);
        c.lineTo(px + 26, top + 5 + dy);
        c.lineTo(px + 26, top + 9 + dy);
      } else {
        c.moveTo(px + 8, top + 5 + dy);
        c.lineTo(px + 16, top + dy);
        c.lineTo(px + 24, top + 5 + dy);
        c.lineTo(px + 16, top + 10 + dy);
        c.closePath();
      }
      c.stroke();
    }
  }
}

/** Gently waving layers through the soil or ice. */
function bands(c: C, w: number, h: number, light: number, alpha: number): void {
  for (let y = PAD.top + 30, i = 0; y < PAD.top + h; y += 19 + ((i * 7) % 11), i++) {
    const line = (dy: number): void => {
      c.beginPath();
      for (let px = -24; px <= w + 24; px += 8) {
        const t = (px / PERIOD) * Math.PI * 2;
        c.lineTo(px, y + dy + Math.sin(t * 3 + i * 1.9) * 3.5 + Math.sin(t * 7 + i) * 1.8);
      }
      c.stroke();
    };
    c.lineWidth = 5;
    c.strokeStyle = css(DEEP, 0.2);
    line(0);
    c.lineWidth = 1.5;
    c.strokeStyle = css(light, alpha * Math.max(0.3, 1 - i * 0.2));
    line(3.5);
  }
}

/** Dark, layered soil with stones, roots and small pebbles. */
function paintEarth(c: C, fill: number, w: number, h: number, last: boolean): void {
  const top = PAD.top;
  along(w, 34, 21, 40, false, (px, a, b, d) => {
    const y = top + 16 + a * Math.min(h, 112);
    c.fillStyle = css(d > 0.5 ? mix(fill, 0xe0a060, 0.4) : DEEP, 0.16);
    c.beginPath();
    c.ellipse(px, y, 14 + b * 24, 4 + d * 7, (a - 0.5) * 0.4, 0, Math.PI * 2);
    c.fill();
  });
  bands(c, w, h, 0xe8a868, 0.32);
  along(w, 13, 43, 24, last, (px, a, b, d, i) => stone(c, px, top + 34 + a * 74, 6 + b * 12, 5 + b * 6, i % 3 ? 0x8a6a5a : 0x5f7370, d * 6));
  along(w, 44, 47, 4, last, (px, a, b) => ellipse(c, px, top + 24 + a * 88, 1.4 + b * 1.6, 1 + b, css(b > 0.5 ? 0xc89a70 : DEEP, 0.45)));
  // Roots reaching down from the turf.
  along(w, 12, 57, 24, last, (px, a, b, d) => {
    const len = 18 + a * 38;
    for (const [dx, k, width] of [[0, 1, 3], [6 - d * 12, 0.62, 2]] as const) {
      c.strokeStyle = css(mix(0x9a7048, DEEP, 0.2 + d * 0.25), 0.9);
      c.lineWidth = width;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px, top + 10);
      c.bezierCurveTo(px + 7 * (b - 0.5) * 2, top + 12 + len * 0.35, px - 9 * (b - 0.5) * 2 + dx, top + 12 + len * 0.6, px + dx * 1.6, top + 12 + len * k);
      c.stroke();
    }
  });
}

/** Paving over old brickwork, each brick its own tone. */
function paintBrick(c: C, fill: number, w: number, h: number): void {
  const top = PAD.top;
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(-24, top, w + 48, h);
  for (let row = 0, y = top + 12; y < top + h; row++, y += 16) {
    const depth = Math.min(0.62, (row * 16) / 170);
    for (let px = (row % 2) * 16 - 32, i = 0; px < w + 32; px += 32, i++) {
      const tone = ((((px + 512) % 512) * 7) / 32 + row * 5) % 6;
      const body = mix(mix(fill, tone < 1 ? 0xb06078 : tone < 2 ? 0x3f6a86 : tone < 3 ? 0x8a5a8a : fill, 0.4), DEEP, depth);
      roundRect(c, px + 1, y + 1, 30, 14, 2.5);
      c.fillStyle = gradient(c, 0, y, 0, y + 15, [[0, mix(body, 0xffc0a0, 0.16)], [1, mix(body, DEEP, 0.25)]]);
      c.fill();
    }
  }
}

/** Wooden boards with grain, nails and a lit upper edge to each. */
function paintPlanks(c: C, fill: number, w: number, h: number): void {
  const top = PAD.top;
  for (let px = -32, i = 0; px < w + 32; px += 32, i++) {
    const tone = ((px + 512) / 32) % 4;
    c.fillStyle = css(tone < 1 ? 0xffc080 : tone < 2 ? DEEP : fill, 0.13);
    c.fillRect(px, top, 32, h);
    c.fillStyle = css(DEEP, 0.55);
    c.fillRect(px - 1, top, 2.4, h);
    c.fillStyle = css(0xffe0b0, 0.25);
    c.fillRect(px + 1.4, top, 1.4, h);
    c.strokeStyle = css(DEEP, 0.25);
    c.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const y = top + 9 + ((k * 5 + tone * 2) % Math.max(4, h - 9));
      c.beginPath();
      c.moveTo(px + 5, y);
      c.quadraticCurveTo(px + 16, y - 2 + k * 2, px + 27, y);
      c.stroke();
    }
    circle(c, px + 6, top + h * 0.62, 1.6, css(DEEP, 0.7));
    circle(c, px + 5.6, top + h * 0.6, 0.7, css(0xffe0b0, 0.8));
  }
}

/** Blocks of stone or clear ice, each lit from above. */
function paintBlocks(c: C, fill: number, w: number, h: number, ice: boolean, glossy: boolean): void {
  const top = PAD.top;
  for (let row = 0, y = top; y < top + h; row++, y += 18) {
    for (let px = (row % 2) * 16 - 32; px < w + 32; px += 32) {
      const tone = ((px + 512) / 16 + row * 3) % 5;
      const body = mix(fill, tone < 1 ? DEEP : tone < 2 ? (ice ? 0x9a90f0 : 0xf0b890) : fill, 0.2);
      roundRect(c, px + 1, y + 1, 30, 16, 3);
      c.fillStyle = gradient(c, 0, y, 0, y + 18, [[0, mix(body, WHITE, 0.24)], [0.4, body], [1, mix(body, DEEP, 0.38)]]);
      c.fill();
      if (!ice || !glossy) continue;
      c.strokeStyle = css(WHITE, 0.4);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(px + 8, y + 13);
      c.lineTo(px + 14, y + 5);
      c.stroke();
    }
  }
}

/** What hangs beneath a raised platform: rounded icicles, or moss, vines and roots. */
function hangings(c: C, theme: ThemeId, look: PlatformLook, w: number, h: number, last: boolean): void {
  if (look.style === 'block') return;
  const bottom = PAD.top + h - 2;
  if (theme === 'ice') {
    // Slim, blunt and dusky blue, so they never look like the falling ones.
    along(w, 26, 71, 3, last, (px, a) => {
      if (px < 8) return;
      const len = 4 + a * a * 13;
      c.strokeStyle = gradient(c, 0, bottom, 0, bottom + len, [[0, 0x6f9ada, 0.95], [1, 0x5a80c8, 0.55]]);
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px, bottom);
      c.lineTo(px, bottom + len);
      c.stroke();
    });
    return;
  }
  const p = PALETTES[theme];
  if (theme === 'desert') {
    // Woven tassels, or a few dry stems under carved stone.
    along(w, look.style === 'slab' ? 11 : 9, 73, 5, last, (px, a, b) => {
      if (px < 10) return;
      const len = 6 + a * 8;
      const colour = look.style === 'slab' ? [0x1d8f8c, 0xb8476a, 0xd8a08c][Math.floor(b * 3)] : 0x4a7a78;
      c.strokeStyle = css(mix(colour, DEEP, 0.15));
      c.lineCap = 'round';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(px, bottom - 2);
      c.lineTo(px, bottom + len);
      c.stroke();
      if (look.style !== 'slab') return;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(px, bottom + len * 0.55);
      c.lineTo(px, bottom + len);
      c.stroke();
    });
    return;
  }
  along(w, look.style === 'slab' ? 8 : 24, 73, 5, last, (px, a, b) => {
    if (px < 10) return;
    const len = 6 + a * 14;
    c.strokeStyle = css(mix(p.foliage, DEEP, 0.4));
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(px, bottom - 2);
    c.quadraticCurveTo(px + (b - 0.5) * 8, bottom + len * 0.5, px + (b - 0.5) * 3, bottom + len);
    c.stroke();
    for (let y = 3; y < len; y += 4) ellipse(c, px + (y % 8 < 4 ? 2 : -2) + (b - 0.5) * 4, bottom + y, 2.6, 1.6, css(mix(p.foliage, b > 0.5 ? 0xb8d850 : DEEP, 0.2)));
  });
}

/** The lit surface you walk on, with whatever hangs over it. */
function drawCap(
  c: C, theme: ThemeId, look: PlatformLook, w: number, h: number, x: number, right: number, r: number, last: boolean,
): void {
  const p = PALETTES[theme];
  const top = PAD.top;
  const ground = look.style === 'ground';

  if (look.surface === 'ice') {
    // Flat glossy ice with slanting glints, clearly unlike snow or grass.
    const cap = p.block;
    const capH = ground ? 15 : 10;
    roundRect(c, x, top, right - x, capH, Math.min(r, 5));
    c.fillStyle = gradient(c, 0, top, 0, top + capH, [[0, 0xf8ffff], [0.28, 0xc4f2fa], [0.6, cap], [1, 0x3f8fc4]]);
    c.fill();
    c.strokeStyle = css(0x12305e, 0.9);
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = css(WHITE, 0.8);
    for (let px = 12; px < w - 16; px += 32) {
      path(c, [[px, top + capH - 2], [px + 7, top + 2], [px + 13, top + 2], [px + 6, top + capH - 2]]);
      c.fill();
    }
    // Light sinks a little way into the ice below.
    if (ground) {
      c.fillStyle = gradient(c, 0, top + capH, 0, top + capH + 22, [[0, 0x7fd0f0, 0.45], [1, 0x7fd0f0, 0]]);
      c.fillRect(x, top + capH, right - x, 22);
    }
    return;
  }

  if (ground) {
    if (theme === 'ice') snowCap(c, w, x, right, last);
    else if (theme === 'meadow' || theme === 'countryside') turf(c, theme, w, x, right, last);
    else if (theme === 'desert') sandCap(c, w, x, right, last);
    else if (theme === 'sky') isleTurf(c, w, x, right, last);
    else paving(c, w, x, right, last);
    return;
  }

  if (theme === 'sky' && look.style === 'stone') return shelfTurf(c, w, h, x, right, last);

  // Raised platforms: a bright lip along the top, so the landing edge reads at a glance.
  const fill = look.style === 'slab' ? p.wood : look.style === 'block' ? p.block : p.stone;
  const lit = theme === 'ice' ? 0xf2f9ff : mix(fill, 0xfff0c8, 0.68);
  const capH = Math.min(7, h / 3);
  if (theme === 'ice' && look.style !== 'block') {
    // Snow lying on the board, with a soft blue lower edge.
    const drift = (offset: number, colour: number): void => {
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(right, top);
      for (let px = right; px >= x; px -= 3) {
        const t = (px / PERIOD) * Math.PI * 2;
        c.lineTo(px, top + capH + 1.5 + Math.sin(t * 16) * 1.8 + Math.sin(t * 27 + 1) * 1.4 + offset);
      }
      c.closePath();
      c.fillStyle = css(colour);
      c.fill();
    };
    drift(2.5, 0x86b2e6);
    drift(0, lit);
    c.fillStyle = css(WHITE);
    c.fillRect(x, top, right - x, 2);
    return;
  }
  roundRect(c, x, top, right - x, capH, Math.min(r, 4));
  c.fillStyle = gradient(c, 0, top, 0, top + capH, [[0, mix(lit, WHITE, 0.5)], [1, lit]]);
  c.fill();
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(x + 1, top + capH, right - x - 2, 2.5);
  if (look.style !== 'stone' || theme === 'desert') return;
  // Moss and small leaves spilling over the edge.
  const tones = [mix(p.foliage, DEEP, 0.4), p.foliage, mix(p.foliage, 0xc8e060, 0.45)];
  for (const [k, tone] of tones.entries()) {
    along(w, 34, 12, 9, last, (px, a, b, d) => {
      if (Math.sin((px / PERIOD) * Math.PI * 2 * 5) + a < 0.2 || px < 8) return;
      ellipse(c, px + (d - 0.5) * 8 + k, top + capH + 1 + b * 6 - k * 2.2, 5 - k * 0.9, 3 - k * 0.5, css(tone));
    });
  }
}

/** A thick, glowing drift with a blue underside and soft hanging folds. */
function snowCap(c: C, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  const wave = (px: number): number => {
    const t = (px / PERIOD) * Math.PI * 2;
    const fold = Math.max(0, Math.sin(t * 8 + Math.sin(t * 3) * 2)) ** 3 * 9;
    return 13 + Math.sin(t * 16) * 1.6 + Math.sin(t * 5 + 1) * 2.4 + fold;
  };
  const lip = (offset: number, fill: string | CanvasGradient): void => {
    c.beginPath();
    c.moveTo(x, top + 1);
    c.lineTo(right, top + 1);
    for (let px = right; px >= x; px -= 3) c.lineTo(px, top + wave(px) + offset);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  lip(7, css(0x0c1c50, 0.6));
  lip(3, css(0x6a9ce0));
  lip(0, gradient(c, 0, top, 0, top + 22, [[0, WHITE], [0.3, 0xeaf5ff], [0.62, 0xb4d4f8], [1, 0x86b0ea]]));
  c.fillStyle = css(WHITE);
  c.fillRect(x, top, right - x, 3);
  along(w, 12, 33, 22, last, (px, a) => {
    if (px > 18 && px < w - 18) ellipse(c, px, top + 1.5, 12 + a * 14, 3.4, css(WHITE));
  });
  along(w, 24, 39, 2, last, (px, a, b) => circle(c, px, top + 4 + a * 8, 0.8 + b * 0.6, css(b > 0.5 ? WHITE : 0x7fa8e6, 0.9)));
}

/** Packed sand: a crisp bright top, wind ripples, and a crust that breaks away in rounded lips. */
function sandCap(c: C, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  const wave = (px: number): number => {
    const t = (px / PERIOD) * Math.PI * 2;
    return 14 + Math.sin(t * 7) * 1.8 + Math.sin(t * 17 + 1) * 1.2 + Math.max(0, Math.sin(t * 9 + Math.sin(t * 4) * 1.6)) ** 2 * 7;
  };
  const lip = (offset: number, fill: string | CanvasGradient): void => {
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(right, top);
    for (let px = right; px >= x; px -= 3) c.lineTo(px, top + wave(px) + offset);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  lip(8, css(0x3a1c48, 0.5));
  lip(3, css(0xa8504e));
  lip(0, gradient(c, 0, top, 0, top + 22, [[0, 0xfff0c4], [0.24, 0xffdc9c], [0.6, 0xf2ae70], [1, 0xd47c58]]));
  // Ripples combed by the wind, each with a little shade beneath.
  along(w, 34, 33, 26, last, (px, a, b) => {
    const y = top + 5 + a * 7;
    const l = 9 + b * 15;
    for (const [dy, colour, alpha] of [[1.3, 0xb8604c, 0.4], [0, 0xfff4d4, 0.75]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = 1.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px - l, y + dy);
      c.quadraticCurveTo(px, y - 2.2 + dy, px + l, y + 0.6 + dy);
      c.stroke();
    }
  });
  along(w, 20, 39, 3, last, (px, a, b) => {
    ellipse(c, px, top + 5 + a * 8, 1.6 + b * 1.6, 1.2 + b, css(0x9a5a66, 0.9));
    ellipse(c, px + 0.5, top + 4.6 + a * 8, 0.9 + b, 0.6 + b * 0.4, css(0xffe2bc, 0.8));
  });
  c.fillStyle = css(0xfff8dc);
  c.fillRect(x, top, right - x, 2.6);
}

/** Deep, sunlit grass in layers of blades that hang over the soil. */
function turf(c: C, theme: ThemeId, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  c.fillStyle = gradient(c, 0, top + 8, 0, top + 40, [[0, DEEP, 0.55], [1, DEEP, 0]]);
  c.fillRect(x, top + 8, right - x, 32);
  c.fillStyle = gradient(c, 0, top, 0, top + 16, [[0, 0xb4e84c], [0.4, 0x5fb832], [1, 0x23703a]]);
  c.fillRect(x, top, right - x, 13);
  // The countryside is mown a little shorter, with cornflowers and daisies in it.
  const fields = theme === 'countryside';
  const blades = (count: number, seed: number, colour: number, from: number, len: number, wide: number): void => {
    c.fillStyle = css(colour);
    c.beginPath();
    along(w, count, seed, 8, last, (px, a, b, d) => {
      const y = top + from + b * 3;
      const l = len * (0.55 + a * 0.7);
      const lean = (d - 0.5) * 9;
      c.moveTo(px - wide, y);
      c.quadraticCurveTo(px - wide * 0.4 + lean * 0.3, y + l * 0.6, px + lean, y + l);
      c.quadraticCurveTo(px + wide * 0.8 + lean * 0.3, y + l * 0.5, px + wide, y);
      c.closePath();
    });
    c.fill();
  };
  blades(130, 3, fields ? 0x1c6a44 : 0x154f38, 9, fields ? 12 : 15, 3.4);
  blades(130, 5, 0x24783a, 7, 12, 3.2);
  blades(130, 7, 0x46a236, 4, 9.5, 3);
  blades(120, 11, 0x86cc3c, 1.5, 7, 2.6);
  c.fillStyle = css(0xdcf674);
  c.fillRect(x, top, right - x, 2.4);
  // Tips that stand just above the walking line.
  for (const [seed, colour, tall] of [[13, 0x4aa838, 6.5], [17, 0xb8ea58, 5]] as const) {
    c.fillStyle = css(colour);
    c.beginPath();
    along(w, 62, seed, 6, last, (px, a, _b, d) => {
      if (px < 4) return;
      const l = tall * (0.5 + a * 0.5);
      c.moveTo(px - 1.8, top + 2);
      c.lineTo(px + (d - 0.5) * 6, top - l);
      c.lineTo(px + 1.8, top + 2);
    });
    c.fill();
  }
  along(w, 9, 19, 4, last, (px, a, b) => {
    circle(c, px, top + 6 + a * 5, 2.6, css(b > 0.5 ? 0xfff6e0 : fields ? 0x7f9cf6 : 0xff9cc4));
    circle(c, px, top + 6 + a * 5, 1, css(0xb0506a));
  });
}

/** Pale paving stones catching the sunset, with ivy here and there. */
function paving(c: C, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  const p = PALETTES.town;
  c.fillStyle = gradient(c, 0, top + 13, 0, top + 30, [[0, DEEP, 0.6], [1, DEEP, 0]]);
  c.fillRect(x, top + 13, right - x, 18);
  c.fillStyle = gradient(c, 0, top, 0, top + 14, [[0, 0xfff0dc], [0.25, 0xf4cdb8], [0.7, 0xc48aa0], [1, 0x7a4f80]]);
  c.fillRect(x, top, right - x, 14);
  for (let px = 0; px < w + 32; px += 32) {
    c.fillStyle = css(0x4a2f5c, 0.8);
    c.fillRect(px - 1, top + 2, 2, 12);
    c.fillStyle = css(0xfff0dc, 0.6);
    c.fillRect(px + 1, top + 3, 1.2, 9);
  }
  for (const [k, tone] of [mix(p.foliage, DEEP, 0.45), p.foliage, 0x5cb890].entries()) {
    along(w, 70, 27, 12, last, (px, a, b, d) => {
      if (Math.sin((px / PERIOD) * Math.PI * 2 * 3 + 1) < 0.35 || px < 8) return;
      ellipse(c, px + (d - 0.5) * 6 + k, top + 13 + a * b * 26 - k * 2, 4.6 - k, 3 - k * 0.6, css(tone));
    });
  }
}
