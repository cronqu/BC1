/**
 * Ground and platforms as material. The walkable top edge is drawn at y = PAD.top, which is placed
 * on the collision top. Blades, drifts, roots and drips reach a few pixels past it as decoration only.
 * Light falls from above: the top 30 pixels are bright, and the body sinks quickly into deep colour.
 */
import type { PlatformStyle, SurfaceKind } from '../../levels/types';
import { circle, css, ellipse, gradient, grain, path, random, roundRect, type C } from './canvas';
import { edge, mix, PALETTES, type ThemeId } from './style';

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
function along(w: number, count: number, seed: number, reach: number, last: boolean, draw: (x: number, r1: number, r2: number, r3: number, i: number) => void): void {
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
    else if (theme === 'town') paintBrick(c, fill, w, h);
    else paintEarth(c, fill, w, h, last);
  } else if (look.style === 'slab') paintPlanks(c, fill, w, h);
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
    else if (theme === 'meadow') turf(c, w, x, right, last);
    else paving(c, w, x, right, last);
    return;
  }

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
  if (look.style !== 'stone') return;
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

/** Deep, sunlit grass in layers of blades that hang over the soil. */
function turf(c: C, w: number, x: number, right: number, last: boolean): void {
  const top = PAD.top;
  c.fillStyle = gradient(c, 0, top + 8, 0, top + 40, [[0, DEEP, 0.55], [1, DEEP, 0]]);
  c.fillRect(x, top + 8, right - x, 32);
  c.fillStyle = gradient(c, 0, top, 0, top + 16, [[0, 0xb4e84c], [0.4, 0x5fb832], [1, 0x23703a]]);
  c.fillRect(x, top, right - x, 13);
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
  blades(130, 3, 0x154f38, 9, 15, 3.4);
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
    circle(c, px, top + 6 + a * 5, 2.6, css(b > 0.5 ? 0xfff6e0 : 0xff9cc4));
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
