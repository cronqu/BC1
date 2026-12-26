/**
 * Shapes shared by the painted scenery: hills and houses for the parallax layers, and the lamps,
 * awnings, flags and doors that dress the landmarks and buildings. Everything draws with the canvas API.
 */
import { css, ellipse, glow, gradient, litWindow, path, random, roundRect, type C } from './canvas';
import { mix, type Palette } from './style';

export const LAYER_W = 1024;
export const LAYER_H = 256;
export const WHITE = 0xffffff;
export const DEEP = 0x0e1038;

/** Paints one parallax layer. */
export type Painter = (c: C, p: Palette) => void;

export type Draw = (c: C, p: Palette, w: number, h: number) => void;
export interface Landmark {
  w: number;
  h: number;
  draw: Draw;
}

/** Draws `shape` around x = 0 at `x`, and again across the join when it reaches past an edge. */
export const put = (c: C, x: number, reach: number, shape: (c: C) => void): void => {
  for (const dx of [-LAYER_W, 0, LAYER_W]) {
    if (x + dx + reach < 0 || x + dx - reach > LAYER_W) continue;
    c.save();
    c.translate(x + dx, 0);
    shape(c);
    c.restore();
  }
};

/** A rolling ridge line that meets itself at both ends. */
export const ridgeY = (x: number, base: number, amp: number, waves: number, phase = 0): number => {
  const t = (x / LAYER_W) * Math.PI * 2;
  return base - Math.sin(t * waves + phase) * amp - Math.sin(t * (waves * 2 + 1) + phase * 2) * amp * 0.35;
};

/** Fills below a ridge: lit along the crest, dropping quickly into shade. */
export function land(c: C, crest: number, foot: number, base: number, amp: number, waves: number, phase = 0): void {
  for (const [drop, colour] of [[0, crest], [5, mix(crest, foot, 0.45)], [13, mix(crest, foot, 0.75)]] as const) {
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, ridgeY(x, base, amp, waves, phase) + drop + (drop ? Math.sin((x / LAYER_W) * Math.PI * 34) * 2 : 0));
    c.lineTo(LAYER_W, LAYER_H);
    c.closePath();
    c.fillStyle = drop === 13 ? gradient(c, 0, base - amp, 0, LAYER_H, [[0, colour], [0.8, foot]]) : css(colour);
    c.fill();
  }
}

/** A glowing mist along the foot of a layer, so what stands in front of it reads clearly. */
export function mist(c: C, colour: number, top: number, alpha: number): void {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = gradient(c, 0, top, 0, LAYER_H, [[0, colour, 0], [0.6, colour, alpha], [1, colour, alpha]]);
  c.fillRect(0, top, LAYER_W, LAYER_H - top);
  c.restore();
}

/** A craggy peak with a lit right-hand face and side ridges. */
export function mountain(c: C, x: number, top: number, half: number, base: number, dark: number, light: number, seed: number, snow?: number): void {
  put(c, x, half + 4, (c) => {
    const rand = random(seed);
    const h = base - top;
    const edgeOf = (side: number): [number, number][] => {
      const list: [number, number][] = [];
      for (let i = 1; i <= 9; i++) {
        const t = i / 9;
        list.push([side * half * (t ** 1.25) + (rand() - 0.5) * half * 0.07, top + h * t ** (0.82 + rand() * 0.1)]);
      }
      return list;
    };
    const left = edgeOf(-1);
    const right = edgeOf(1);
    const spine: [number, number][] = [];
    for (let i = 1; i <= 8; i++) spine.push([half * ((i % 2 ? 0.1 : -0.04) + i * 0.012), top + (h * i) / 8]);
    path(c, [[0, top], ...right, ...[...left].reverse()]);
    c.fillStyle = gradient(c, 0, top, 0, base, [[0, dark], [1, mix(dark, light, 0.25)]]);
    c.fill();
    path(c, [[0, top], ...right, ...[...spine].reverse()]);
    c.fillStyle = gradient(c, 0, top, 0, base, [[0, light], [1, mix(dark, light, 0.4)]]);
    c.fill();
    // Buttresses that break up both faces.
    for (let i = 0; i < 7; i++) {
      const t = 0.25 + rand() * 0.6;
      const side = i % 2 ? 1 : -1;
      const rx = side * half * t * (0.25 + rand() * 0.5);
      const ry = top + h * t;
      const s = half * (0.1 + rand() * 0.12);
      path(c, [[rx, ry - s * 0.9], [rx + s * 0.8, ry + s * 1.6], [rx + s * 0.1, ry + s * 1.1], [rx - s * 0.5, ry + s * 1.8]]);
      c.fillStyle = css(side > 0 ? dark : light, 0.28);
      c.fill();
    }
    if (snow === undefined) return;
    const cap = 3;
    const jag: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const l = left[cap - 1];
      const r = right[cap - 1];
      jag.push([l[0] + (r[0] - l[0]) * u, l[1] + (r[1] - l[1]) * u + (i % 2 ? h * 0.12 : -h * 0.05) * (0.6 + rand() * 0.6)]);
    }
    path(c, [[0, top], ...right.slice(0, cap), ...jag.reverse(), ...left.slice(0, cap).reverse()]);
    c.save();
    c.clip();
    c.fillStyle = css(mix(snow, dark, 0.42));
    c.fillRect(-half, top, half * 2, h);
    path(c, [[0, top], ...right.slice(0, cap + 1), ...[...spine].slice(0, 5).reverse()]);
    c.fillStyle = css(snow);
    c.fill();
    c.restore();
  });
}

export interface HouseLook {
  wall: number;
  roof: number;
  warm: number;
  rim: number;
  snow?: number;
  /** Share of windows with a light on. */
  lit: number;
}

/** A house with a tiled roof, a chimney and rows of windows, some of them glowing. x is the left side. */
export function cottage(c: C, x: number, base: number, w: number, h: number, look: HouseLook, seed: number, below = 0): void {
  const rand = random(seed);
  const { wall, roof, warm, rim, snow } = look;
  const top = base - h;
  const rise = w * (0.42 + rand() * 0.25);
  // Chimney.
  const cx = x + w * (rand() > 0.5 ? 0.18 : 0.68);
  c.fillStyle = css(mix(roof, DEEP, 0.2));
  c.fillRect(cx, top - rise * 0.85, w * 0.11, rise * 0.8);
  if (snow !== undefined) ellipse(c, cx + w * 0.055, top - rise * 0.85, w * 0.08, 2.4, css(snow));
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(wall, DEEP, 0.3)], [0.8, wall], [1, mix(wall, rim, 0.35)]]);
  c.fillRect(x, top, w, h + below);
  // Beams and brick flecks.
  c.fillStyle = css(DEEP, 0.16);
  for (let i = 0; i < (w * h) / 90; i++) c.fillRect(x + rand() * (w - 7), top + rand() * h, 6, 2);
  const eave = w * 0.1 + 2;
  path(c, [[x - eave, top + 3], [x + w * 0.5, top - rise], [x + w + eave, top + 3]]);
  c.fillStyle = gradient(c, 0, top - rise, 0, top, [[0, mix(roof, rim, 0.3)], [1, mix(roof, DEEP, 0.25)]]);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = css(DEEP, 0.24);
  c.lineWidth = 1;
  for (let y = top - rise + 6; y < top + 3; y += 5) {
    c.beginPath();
    for (let px = x - eave; px < x + w + eave; px += 6) {
      c.moveTo(px, y);
      c.arc(px + 3, y, 3, Math.PI, 0, true);
    }
    c.stroke();
  }
  if (snow !== undefined) {
    path(c, [[x - eave, top + 4], [x + w * 0.5, top - rise - 1], [x + w + eave, top + 4], [x + w * 0.8, top - rise * 0.18], [x + w * 0.64, top - rise * 0.36], [x + w * 0.5, top - rise * 0.52], [x + w * 0.3, top - rise * 0.22], [x + w * 0.16, top - rise * 0.2]]);
    c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(snow, wall, 0.45)], [0.6, snow]]);
    c.fill();
  }
  c.restore();
  c.strokeStyle = css(rim, 0.55);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x + w * 0.5, top - rise);
  c.lineTo(x + w + eave, top + 3);
  c.stroke();
  c.fillStyle = css(DEEP, 0.3);
  c.fillRect(x, top + 3, w, 3);
  const ww = Math.max(4, Math.min(w > 100 ? 17 : 11, w * 0.17));
  const wh = ww * 1.35;
  const across = Math.max(1, Math.floor(w / (ww * 2.5)));
  for (let y = top + 9; y + wh < base - 2; y += wh * 1.9) {
    for (let i = 0; i < across; i++) {
      const wx = x + (w * (i + 0.5)) / across - ww / 2;
      if (rand() < look.lit) litWindow(c, wx, y, ww, wh, warm, mix(wall, DEEP, 0.5));
      else {
        roundRect(c, wx, y, ww, wh, ww * 0.4);
        c.fillStyle = css(mix(wall, DEEP, 0.45));
        c.fill();
      }
    }
  }
}

/** A far-off fall of water with a bright foot. */
export function falls(c: C, x: number, top: number, w: number, h: number, colour: number, seed: number): void {
  const rand = random(seed);
  c.fillStyle = gradient(c, 0, top, 0, top + h, [[0, colour, 0.95], [0.75, colour, 0.7], [1, colour, 0]]);
  path(c, [[x - w * 0.4, top], [x + w * 0.4, top], [x + w * 0.62, top + h], [x - w * 0.62, top + h]]);
  c.fill();
  for (let i = 0; i < w * 0.9; i++) {
    const px = x + (rand() - 0.5) * w * 0.9;
    const y = top + rand() * h * 0.7;
    c.fillStyle = css(i % 2 ? WHITE : mix(colour, 0x1f6a80, 0.5), 0.4);
    c.fillRect(px, y, 1.3, 10 + rand() * h * 0.25);
  }
}

/** A lantern on a short hook. */
/** Gives a landmark room at its sides and top, so leaves and roofs are never cut off by the edge of the picture. */
export function roomy(w: number, h: number, side: number, top: number, draw: Draw): Landmark {
  return {
    w: w + side * 2,
    h: h + top,
    draw: (c, p) => {
      c.translate(side, top);
      draw(c, p, w, h);
    },
  };
}

export function lantern(c: C, x: number, y: number, warm: number, size = 5, halo = size * 6): void {
  glow(c, x, y, halo, 0xff8a42, 0.5);
  c.fillStyle = css(0x2a2140);
  c.fillRect(x - 0.7, y - size * 2.2, 1.4, size * 1.4);
  path(c, [[x - size * 1.1, y - size * 0.8], [x, y - size * 1.7], [x + size * 1.1, y - size * 0.8]]);
  c.fill();
  roundRect(c, x - size * 0.8, y - size * 0.8, size * 1.6, size * 2, size * 0.5);
  c.fillStyle = gradient(c, 0, y - size, 0, y + size * 1.2, [[0, 0xffe9c4], [1, warm]]);
  c.fill();
  c.fillStyle = css(0x2a2140);
  c.fillRect(x - size * 0.8, y + size, size * 1.6, size * 0.4);
}

/** A striped shop awning. */
export function awning(c: C, x: number, y: number, w: number, drop: number, a: number, b: number): void {
  const n = Math.max(3, Math.round(w / 9));
  const s = w / n;
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.moveTo(x + i * s + 3, y);
    c.lineTo(x + (i + 1) * s + (i === n - 1 ? -3 : 3) * 0, y);
    c.lineTo(x + (i + 1) * s, y + drop);
    c.arc(x + (i + 0.5) * s, y + drop, s / 2, 0, Math.PI);
    c.closePath();
    c.fillStyle = gradient(c, 0, y, 0, y + drop + s, [[0, mix(i % 2 ? a : b, WHITE, 0.14)], [1, mix(i % 2 ? a : b, DEEP, 0.25)]]);
    c.fill();
  }
}

/** Small flags on a sagging line. */
export function bunting(c: C, x0: number, y0: number, x1: number, y1: number, sag: number, colours: readonly number[], size = 9): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
  c.strokeStyle = css(0x3a2850, 0.8);
  c.lineWidth = 1.3;
  c.beginPath();
  for (let i = 0; i <= 20; i++) c.lineTo(...at(i / 20));
  c.stroke();
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (size * 1.7));
  for (let i = 0; i < n; i++) {
    const [x, y] = at((i + 0.5) / n);
    path(c, [[x - size * 0.5, y], [x + size * 0.5, y], [x, y + size * 1.15]]);
    c.fillStyle = gradient(c, x - size / 2, 0, x + size / 2, 0, [[0, colours[i % colours.length]], [1, mix(colours[i % colours.length], WHITE, 0.22)]]);
    c.fill();
  }
}

/**
 * A tall arched door or window for the foot of a landmark. Its light is dim and cool at the edges, and it has
 * planks or square panes, so it can never be mistaken for a coin. x is the middle, y the floor.
 */
export function archDoor(c: C, x: number, y: number, w: number, h: number, warm: number, frame: number, panes = false): void {
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(c, x, y - h * 0.5, h * 1.1, 0xff7a3c, 0.26);
  c.restore();
  const arch = (grow: number): void => {
    const half = w / 2 + grow;
    c.beginPath();
    c.moveTo(x - half, y);
    c.lineTo(x - half, y - h + w * 0.55);
    c.quadraticCurveTo(x - half, y - h - grow, x, y - h - grow - w * 0.08);
    c.quadraticCurveTo(x + half, y - h - grow, x + half, y - h + w * 0.55);
    c.lineTo(x + half, y);
    c.closePath();
  };
  arch(3.4);
  c.fillStyle = css(mix(frame, WHITE, 0.16));
  c.fill();
  arch(0);
  const cool = mix(frame, 0x6a5a9a, 0.4);
  const light = mix(warm, 0xb0563c, 0.34);
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, cool], [0.32, mix(light, cool, 0.25)], [0.5, light], [0.68, mix(light, cool, 0.25)], [1, cool]]);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = css(frame, 0.9);
  if (panes) {
    c.fillRect(x - 1, y - h, 2, h);
    for (let py = y - w * 0.55; py > y - h; py -= w * 0.55) c.fillRect(x - w / 2, py, w, 1.8);
  } else {
    // A plank door with a small square window in it.
    c.fillStyle = css(mix(frame, 0x8a5a48, 0.42), 0.94);
    c.fillRect(x - w / 2, y - h * 0.58, w, h * 0.58);
    c.fillStyle = css(frame, 0.8);
    for (let k = 1; k < 4; k++) c.fillRect(x - w / 2 + (w * k) / 4 - 0.6, y - h, 1.3, h);
    c.fillRect(x - w / 2, y - h * 0.6, w, 2.4);
    c.fillRect(x - w / 2, y - h * 0.18, w, 2);
  }
  c.restore();
}
