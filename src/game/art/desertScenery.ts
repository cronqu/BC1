/**
 * The desert world: a low sun behind rose mesas, an oasis town, dunes and palms.
 * The sun stands to the right, so every shape is lit on its right side and falls into plum and teal shade.
 * Warm sand glows; everything behind the play layer stays in violet, so gold coins stand out in front of it.
 */
import { circle, css, ellipse, glow, gradient, lampString, path, random, roundRect, type C } from './canvas';
import { archDoor, awning, bunting, DEEP, LAYER_W, land, lantern, mist, put, ridgeY, WHITE, type Draw, type Landmark, type Painter, roomy } from './sceneryKit';
import { mix } from './style';

type Pts = [number, number][];
export const RUGS = [0x1d8f8c, 0xb8476a, 0x5b4a9c, 0xd07a58] as const;
/** Frames and shaded openings. */
const FRAME = 0x3a2348;

export interface StoneTones {
  dark: number;
  mid: number;
  light: number;
}
const CLIFF: StoneTones = { dark: 0x4a2c5e, mid: 0x9a4f5c, light: 0xf0a070 };

/** A body of layered sandstone inside an outline: wavy bands, cracks, a shaded left side and a lit right edge. */
export function strata(c: C, outline: Pts, tones: StoneTones, seed: number, band = 11): void {
  const rand = random(seed);
  const xs = outline.map((q) => q[0]);
  const ys = outline.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = x1 - x0;
  const { dark, mid, light } = tones;
  c.save();
  path(c, outline);
  c.fillStyle = css(mid);
  c.fill();
  c.clip();
  const wave = (x: number, k: number): number => Math.sin(x / 31 + k * 1.7) * 2.4 + Math.sin(x / 13 + k) * 1.1;
  const colours = [mix(mid, light, 0.34), mix(mid, dark, 0.3), mix(mid, 0xc45a64, 0.4), mix(mid, light, 0.16), mix(mid, 0x6a4a8a, 0.4)];
  for (let y = y0 - 6, k = 0; y < y1 + 8; k++) {
    const thick = band * (0.45 + rand() * 1.1);
    c.beginPath();
    for (let x = x0 - 6; x <= x1 + 6; x += 7) c.lineTo(x, y + wave(x, k));
    for (let x = x1 + 6; x >= x0 - 6; x -= 7) c.lineTo(x, y + thick + wave(x, k + 0.4));
    c.closePath();
    c.fillStyle = css(colours[Math.floor(rand() * colours.length)], 0.75);
    c.fill();
    // Each harder band stands out a little: a lit lip and a shadow under it.
    c.lineWidth = 1.3;
    for (const [dy, colour, alpha] of [[0, light, 0.4], [1.6, DEEP, 0.28]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.beginPath();
      for (let x = x0 - 6; x <= x1 + 6; x += 7) c.lineTo(x, y + dy + wave(x, k));
      c.stroke();
    }
    y += thick;
  }
  // Upright cracks and buttresses.
  for (let i = 0; i < w / 17; i++) {
    const x = x0 + rand() * w;
    const y = y0 + rand() * (y1 - y0) * 0.8;
    const len = 18 + rand() * 44;
    const s = 3 + rand() * 7;
    path(c, [[x, y], [x + s, y + len * 0.4], [x + s * 0.5, y + len], [x - s * 0.4, y + len * 0.5]]);
    c.fillStyle = css(dark, 0.4);
    c.fill();
  }
  c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, dark, 0.86], [0.36, dark, 0.5], [0.62, dark, 0.1], [0.78, light, 0.08], [1, light, 0.62]]);
  c.fillRect(x0, y0, w, y1 - y0);
  c.fillStyle = gradient(c, 0, y0, 0, y1, [[0, light, 0.18], [0.3, light, 0], [0.6, dark, 0], [1, dark, 0.5]]);
  c.fillRect(x0, y0, w, y1 - y0);
  // The rim that catches the sun: the outline minus itself moved down and to the left.
  for (const [d, alpha] of [[5, 0.4], [2, 0.75]] as const) {
    c.beginPath();
    for (const [dx, dy] of [[0, 0], [-d, d * 0.7]] as const) {
      outline.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
      c.closePath();
    }
    c.fillStyle = css(mix(light, 0xffe2b0, 0.4), alpha);
    c.fill('evenodd');
  }
  c.restore();
}

/** A flat-topped mesa outline with stepped, sloping sides. */
function mesaShape(x: number, top: number, half: number, base: number, seed: number): Pts {
  const rand = random(seed);
  const h = base - top;
  const side = (s: number): Pts => {
    const list: Pts = [];
    let wide = half * (0.6 + rand() * 0.14);
    for (const t of [0, 0.14, 0.34, 0.36, 0.58, 0.61, 1]) {
      list.push([x + s * wide, top + h * t + (t ? 0 : (rand() - 0.5) * 5)]);
      wide += half * (t === 0.34 || t === 0.58 ? 0.1 : 0.055) + (t > 0.6 ? half * 0.16 : 0);
    }
    return list;
  };
  return [...side(-1).reverse(), ...side(1)];
}

/** A dune with a winding crest: the right face glows, the left face lies in shade. */
export function dune(c: C, x: number, top: number, left: number, right: number, base: number, lit: number, shade: number, seed = 1): void {
  c.beginPath();
  c.moveTo(x - left, base);
  c.bezierCurveTo(x - left * 0.55, base - (base - top) * 0.2, x - left * 0.3, top + 3, x, top);
  c.bezierCurveTo(x + right * 0.24, top + (base - top) * 0.16, x + right * 0.5, base - (base - top) * 0.24, x + right, base);
  c.closePath();
  c.save();
  c.clip();
  const h = base - top;
  c.fillStyle = gradient(c, x, top, x + right * 0.3, base, [[0, mix(lit, 0xfff0c8, 0.35)], [0.35, lit], [1, mix(lit, shade, 0.55)]]);
  c.fillRect(x - left, top - 2, left + right, h + 4);
  // Wind ripples on the bright face.
  const rand = random(seed);
  c.lineWidth = 1.1;
  for (let i = 0; i < h / 5; i++) {
    const y = top + 8 + i * 5.4;
    c.strokeStyle = css(shade, 0.12 + rand() * 0.1);
    c.beginPath();
    for (let px = x - 10; px < x + right; px += 9) c.lineTo(px, y + Math.sin(px / 15 + i * 0.9) * 1.8 + (px - x) * 0.12);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(x, top - 2);
  c.bezierCurveTo(x + right * 0.02, top + h * 0.26, x - left * 0.22, top + h * 0.42, x - left * 0.04, top + h * 0.66);
  c.bezierCurveTo(x + right * 0.08, top + h * 0.84, x - left * 0.05, base - h * 0.05, x + right * 0.1, base + 4);
  c.lineTo(x - left - 4, base + 4);
  c.lineTo(x - left - 4, top - 2);
  c.closePath();
  c.fillStyle = gradient(c, 0, top, 0, base, [[0, mix(shade, lit, 0.2)], [0.5, shade], [1, mix(shade, 0x2f6a7a, 0.3)]]);
  c.fill();
  c.restore();
}

/** A leaning palm with a ringed trunk and feathery, drooping fronds, lit from the right. */
export function palm(c: C, x: number, base: number, h: number, lean: number, leaf: readonly [number, number, number], bark: readonly [number, number], seed: number, reach = 0.42): void {
  const rand = random(seed);
  const top = base - h;
  const cx = x + lean;
  const at = (t: number): [number, number] => [x + lean * (t * t * 0.75 + t * 0.25), base - h * t];
  const n = Math.max(8, Math.round(h / 8));
  const w0 = Math.max(3, h * 0.062);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i / n);
    const [bx, by] = at((i + 1.15) / n);
    const w = w0 * (1.25 - (i / n) * 0.6) * (i < 2 ? 1.25 : 1);
    path(c, [[ax - w * 0.5, ay], [bx - w * 0.6, by], [bx + w * 0.6, by], [ax + w * 0.5, ay]]);
    c.fillStyle = gradient(c, ax - w * 0.6, 0, ax + w * 0.6, 0, [[0, bark[0]], [0.5, mix(bark[0], bark[1], 0.5)], [1, bark[1]]]);
    c.fill();
    c.fillStyle = css(DEEP, 0.3);
    c.fillRect(ax - w * 0.5, ay - 1, w, 1.2);
  }
  const len = h * reach + 8;
  const frond = (angle: number, size: number, tone: number, droop: number): void => {
    const [tx, ty] = [cx + Math.cos(angle) * size, top + Math.sin(angle) * size * 0.75 + droop];
    const [mx, my] = [cx + Math.cos(angle) * size * 0.55, top + Math.sin(angle) * size * 0.75 - size * 0.24];
    const steps = Math.max(10, Math.round(size / 2.4));
    c.fillStyle = css(tone);
    c.beginPath();
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = (1 - t) ** 2 * cx + 2 * t * (1 - t) * mx + t * t * tx;
      const py = (1 - t) ** 2 * top + 2 * t * (1 - t) * my + t * t * ty;
      const dx = 2 * (1 - t) * (mx - cx) + 2 * t * (tx - mx);
      const dy = 2 * (1 - t) * (my - top) + 2 * t * (ty - my);
      const a = Math.atan2(dy, dx);
      const l = size * 0.3 * Math.sin(Math.PI * (0.16 + t * 0.78)) + 2;
      for (const s of [-1, 1]) {
        const b = a + s * (0.95 - t * 0.35);
        const [ex, ey] = [px + Math.cos(b) * l, py + Math.sin(b) * l * 0.85 + l * 0.34];
        const k = Math.max(0.9, size * 0.028);
        c.moveTo(px - Math.cos(a) * k, py - Math.sin(a) * k);
        c.quadraticCurveTo((px + ex) / 2 + Math.cos(a) * k * 1.6, (py + ey) / 2 - k, ex, ey);
        c.lineTo(px + Math.cos(a) * k, py + Math.sin(a) * k);
        c.closePath();
      }
    }
    c.fill();
  };
  const list: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) list.push([Math.PI * (0.02 + i * 0.192) + (rand() - 0.5) * 0.12, 0, 0.5]);
  for (let i = 0; i < 7; i++) list.push([-Math.PI * (0.03 + i * 0.156) + (rand() - 0.5) * 0.14, Math.cos(-Math.PI * (0.03 + i * 0.156)) > 0.05 ? 2 : 1, 0.3]);
  for (const [a, tone, drop] of list) frond(a, len * (0.86 + rand() * 0.24), leaf[tone], len * drop);
  // A cluster of dates under the crown.
  for (const [dx, dy] of [[-3, 4], [2, 6], [5, 3], [-1, 8]] as const) circle(c, cx + dx * (h / 110), top + dy * (h / 110) + 2, Math.max(1, h * 0.018), css(mix(bark[0], 0x8a3a5a, 0.5)));
}

export interface AdobeLook {
  wall: number;
  /** The side turned to the sun. */
  rim: number;
  warm: number;
  lit: number;
  small?: boolean;
}

/** A sandstone house: flat roof with a parapet, beam ends, arched windows and sometimes a dome. x is the left side. */
export function adobe(c: C, x: number, base: number, w: number, h: number, look: AdobeLook, seed: number, dome = false, below = 0): void {
  const rand = random(seed);
  const { wall, rim, warm } = look;
  const top = base - h;
  if (dome) {
    const r = w * 0.32;
    const dx = x + w * 0.5;
    c.beginPath();
    c.moveTo(dx - r, top + 2);
    c.bezierCurveTo(dx - r * 1.2, top - r * 0.8, dx - r * 0.3, top - r * 1.05, dx, top - r * 1.45);
    c.bezierCurveTo(dx + r * 0.3, top - r * 1.05, dx + r * 1.2, top - r * 0.8, dx + r, top + 2);
    c.closePath();
    c.fillStyle = gradient(c, dx - r, 0, dx + r, 0, [[0, 0x1f3a66], [0.5, 0x2a7f8a], [0.85, 0x7cc8b4], [1, 0xf2c49a]]);
    c.fill();
    c.fillStyle = css(mix(rim, FRAME, 0.3));
    c.fillRect(dx - 0.8, top - r * 1.45 - r * 0.45, 1.6, r * 0.5);
  }
  const slant = w * 0.03;
  path(c, [[x - slant, base + below], [x, top + 2], [x + 2, top], [x + w - 2, top], [x + w, top + 2], [x + w + slant, base + below]]);
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(wall, 0x2c1c50, 0.55)], [0.55, wall], [0.86, mix(wall, rim, 0.35)], [1, mix(wall, rim, 0.8)]]);
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < (w * h) / 130; i++) {
    c.fillStyle = css(rand() > 0.5 ? rim : 0x2c1c50, 0.13);
    ellipse(c, x + rand() * w, top + rand() * (h + below), 3 + rand() * 8, 1.4 + rand() * 2, c.fillStyle as string);
  }
  c.restore();
  // Parapet with a lit coping.
  const lip = Math.max(2, h * 0.05);
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(wall, rim, 0.12)], [1, mix(rim, 0xfff0c8, 0.3)]]);
  c.fillRect(x - 1.5, top - 1, w + 3, lip);
  c.fillStyle = css(0x2c1c50, 0.42);
  c.fillRect(x, top + lip - 1, w, lip * 0.9);
  if (!look.small && !dome) {
    for (let px = x + 2; px < x + w - 4; px += w > 60 ? 12 : 9) {
      c.fillStyle = gradient(c, px, 0, px + 6, 0, [[0, mix(wall, 0x2c1c50, 0.25)], [1, mix(wall, rim, 0.6)]]);
      c.fillRect(px, top - 5, w > 60 ? 6.5 : 5, 5);
    }
  }
  // Roof beams poking out, each with its shadow.
  const beams = Math.floor(w / 13);
  for (let i = 0; i < beams; i++) {
    const bx = x + (w * (i + 0.5)) / beams;
    circle(c, bx, top + lip * 2.3 + 2, Math.max(1.1, w * 0.018), css(mix(FRAME, rim, 0.35)));
    c.fillStyle = css(0x2c1c50, 0.3);
    c.fillRect(bx - 0.8, top + lip * 2.3 + 3, 1.6, 5);
  }
  const ww = Math.max(3.4, Math.min(11, w * 0.15));
  const wh = ww * 1.9;
  const across = Math.max(1, Math.floor(w / (ww * 2.7)));
  for (let y = top + lip * 2.3 + 8; y + wh < base - (h > 50 ? 6 : 2); y += wh * 1.75) {
    for (let i = 0; i < across; i++) {
      const wx = x + (w * (i + 0.5)) / across;
      if (rand() < look.lit) paneArch(c, wx, y + wh, ww, wh, warm, mix(wall, FRAME, 0.7));
      else {
        c.fillStyle = css(mix(wall, FRAME, 0.66));
        pointed(c, wx, y + wh, ww, wh);
        c.fill();
      }
    }
  }
}

/** The path of a pointed arch; x is the middle, y the sill. */
export function pointed(c: C, x: number, y: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x - w / 2, y - h + w * 0.7);
  c.quadraticCurveTo(x - w * 0.46, y - h + w * 0.2, x, y - h);
  c.quadraticCurveTo(x + w * 0.46, y - h + w * 0.2, x + w / 2, y - h + w * 0.7);
  c.lineTo(x + w / 2, y);
  c.closePath();
}

/** A tall pointed window with a lattice, its light fading to plum at the foot. */
export function paneArch(c: C, x: number, y: number, w: number, h: number, warm: number, frame: number, spill = 1): void {
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(c, x, y - h * 0.5, h * 1.5 * spill, 0xff7a3c, 0.4);
  c.restore();
  pointed(c, x, y + 1.4, w + 3, h + 3);
  c.fillStyle = css(frame);
  c.fill();
  pointed(c, x, y, w, h);
  c.fillStyle = gradient(c, 0, y - h, 0, y, [[0, mix(warm, WHITE, 0.4)], [0.55, warm], [1, 0xb04a58]]);
  c.fill();
  c.fillStyle = css(frame, 0.85);
  c.fillRect(x - 0.6, y - h, 1.2, h);
  for (let k = 1; k < 4; k++) c.fillRect(x - w / 2, y - (h * 0.8 * k) / 4, w, 1.1);
}

/** A woven rug hanging down from a pole or a sill. x is the left side. */
export function rug(c: C, x: number, y: number, w: number, h: number, colour: number, second: number, seed = 1): void {
  c.fillStyle = css(DEEP, 0.28);
  c.fillRect(x + 2, y + 2, w, h);
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(colour, DEEP, 0.4)], [0.5, colour], [1, mix(colour, 0xffd0a0, 0.3)]]);
  c.fillRect(x, y, w, h);
  c.fillStyle = css(second, 0.85);
  c.fillRect(x, y + h * 0.08, w, h * 0.05);
  c.fillRect(x, y + h * 0.87, w, h * 0.05);
  const cream = 0xe6c0a4;
  const n = Math.max(1, Math.round(h / w));
  for (let i = 0; i < n; i++) {
    const cy = y + h * (0.18 + (0.64 * (i + 0.5)) / n);
    const s = Math.min(w * 0.36, (h * 0.3) / n);
    path(c, [[x + w / 2, cy - s], [x + w / 2 + s, cy], [x + w / 2, cy + s], [x + w / 2 - s, cy]]);
    c.fillStyle = css(i % 2 ? cream : second, 0.85);
    c.fill();
    path(c, [[x + w / 2, cy - s * 0.5], [x + w / 2 + s * 0.5, cy], [x + w / 2, cy + s * 0.5], [x + w / 2 - s * 0.5, cy]]);
    c.fillStyle = css(mix(colour, DEEP, 0.3), 0.9);
    c.fill();
  }
  c.strokeStyle = css(cream, 0.7);
  c.lineWidth = 1;
  c.beginPath();
  for (let px = x + 1 + (seed % 2); px < x + w; px += 3) {
    c.moveTo(px, y + h);
    c.lineTo(px, y + h + 3.5);
  }
  c.stroke();
}

/** A round-bellied clay pot. x is the middle, y the floor. */
export function pot(c: C, x: number, y: number, size: number, colour: number, seed = 1): void {
  const [w, h] = [size * 0.42, size];
  c.beginPath();
  c.moveTo(x - w * 0.5, y);
  c.bezierCurveTo(x - w * 1.5, y - h * 0.35, x - w * 1.2, y - h * 0.68, x - w * 0.5, y - h * 0.8);
  c.lineTo(x - w * 0.62, y - h);
  c.lineTo(x + w * 0.62, y - h);
  c.lineTo(x + w * 0.5, y - h * 0.8);
  c.bezierCurveTo(x + w * 1.2, y - h * 0.68, x + w * 1.5, y - h * 0.35, x + w * 0.5, y);
  c.closePath();
  c.save();
  c.fillStyle = gradient(c, x - w, 0, x + w * 1.1, 0, [[0, mix(colour, 0x2c1c50, 0.62)], [0.55, colour], [1, mix(colour, 0xffd8a0, 0.55)]]);
  c.fill();
  c.clip();
  const trim = seed % 2 ? 0x2a8f92 : 0xe2b49a;
  c.fillStyle = css(trim, 0.9);
  c.fillRect(x - w * 2, y - h * 0.62, w * 4, h * 0.05);
  c.fillRect(x - w * 2, y - h * 0.4, w * 4, h * 0.05);
  for (let px = x - w * 1.3, i = 0; px < x + w * 1.3; px += h * 0.13, i++) {
    path(c, [[px, y - h * 0.43], [px + h * 0.065, y - h * 0.56], [px + h * 0.13, y - h * 0.43]]);
    c.fillStyle = css(trim, i % 2 ? 0.85 : 0.4);
    c.fill();
  }
  c.restore();
  ellipse(c, x, y - h, w * 0.66, h * 0.05, css(mix(colour, FRAME, 0.6)));
}

/** A tall ribbed cactus with raised arms and flowers. */
export function cactus(c: C, x: number, base: number, h: number, dark: number, light: number, bloom: number, seed: number): void {
  const rand = random(seed);
  const column = (cx: number, y0: number, y1: number, w: number): void => {
    roundRect(c, cx - w / 2, y1, w, y0 - y1, w / 2);
    c.fillStyle = gradient(c, cx - w / 2, 0, cx + w / 2, 0, [[0, mix(dark, 0x2c1c50, 0.4)], [0.45, dark], [0.8, light], [1, mix(light, 0xfff0a8, 0.45)]]);
    c.fill();
    c.save();
    c.clip();
    const ribs = Math.max(3, Math.round(w / 5));
    for (let i = 1; i < ribs; i++) {
      const rx = cx - w / 2 + (w * i) / ribs;
      c.strokeStyle = css(mix(dark, DEEP, 0.55), 0.55);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(rx, y0);
      c.lineTo(rx + (cx - rx) * 0.25, y1);
      c.stroke();
      c.strokeStyle = css(0xfff0c8, 0.4);
      c.lineWidth = 1;
      c.setLineDash([1.6, 5]);
      c.beginPath();
      c.moveTo(rx + 1.8, y0);
      c.lineTo(rx + 1.8 + (cx - rx) * 0.25, y1);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  };
  const flower = (fx: number, fy: number, r: number): void => {
    for (let a = 0; a < 6; a++) ellipse(c, fx + Math.cos(a * 1.05) * r * 0.62, fy + Math.sin(a * 1.05) * r * 0.5, r * 0.5, r * 0.4, css(a < 3 ? mix(bloom, DEEP, 0.18) : mix(bloom, WHITE, 0.2)));
    circle(c, fx, fy, r * 0.32, css(0xfbe6d0));
  };
  const w = h * 0.17;
  const top = base - h;
  for (const [s, y, up, out] of [[-1, 0.46, 0.3, 0.27], [1, 0.36, 0.36, 0.25], ...(h > 180 ? [[-1, 0.66, 0.17, 0.2]] : [])] as [number, number, number, number][]) {
    const ax = x + s * h * out;
    const ay = base - h * y;
    const aw = w * 0.62;
    c.strokeStyle = gradient(c, x, ay - aw / 2, x, ay + aw / 2, [[0, light], [0.5, dark], [1, mix(dark, 0x2c1c50, 0.45)]]);
    c.lineWidth = aw;
    c.lineCap = 'butt';
    c.beginPath();
    c.moveTo(x, ay);
    c.lineTo(ax - s * aw * 0.3, ay);
    c.stroke();
    column(ax, ay + aw * 0.5, ay - h * up, aw);
    flower(ax + 1, ay - h * up, aw * 0.42);
  }
  column(x, base + 4, top, w);
  flower(x, top + 1, w * 0.36);
  flower(x - w * 0.3, top + w * 0.3, w * 0.24);
  flower(x + w * 0.36, top + w * 0.36, w * 0.22);
  for (let i = 0; i < 3; i++) flower(x + (rand() - 0.5) * w * 0.7, top + w + rand() * h * 0.4, w * 0.13);
}

/** A striped tent with a scalloped edge and an open, softly lit doorway. */
export function tent(c: C, x: number, base: number, w: number, h: number, a: number, b: number, warm: number): void {
  const top = base - h;
  const eave = base - h * 0.42;
  const half = w / 2;
  c.fillStyle = css(mix(FRAME, 0x8a5a48, 0.4));
  c.fillRect(x - 1.4, top - h * 0.16, 2.8, h * 0.2);
  path(c, [[x + 1, top - h * 0.16], [x + h * 0.17, top - h * 0.11], [x + 1, top - h * 0.06]]);
  c.fillStyle = css(a);
  c.fill();
  // Walls.
  path(c, [[x - half * 0.86, base], [x - half * 0.92, eave], [x + half * 0.92, eave], [x + half * 0.86, base]]);
  c.fillStyle = gradient(c, x - half, 0, x + half, 0, [[0, mix(b, 0x2c1c50, 0.7)], [0.6, mix(b, 0x6a3a6a, 0.42)], [1, mix(b, 0xffc890, 0.3)]]);
  c.fill();
  const strips = 8;
  for (let i = 1; i < strips; i += 2) {
    const px = x - half * 0.9 + (half * 1.8 * i) / strips;
    c.fillStyle = css(mix(a, DEEP, 0.3), 0.55);
    c.fillRect(px, eave, (half * 1.8) / strips, base - eave);
  }
  // The doorway with drawn-back flaps.
  const dw = half * 0.42;
  path(c, [[x - dw, base], [x - dw * 0.3, eave], [x + dw * 0.3, eave], [x + dw, base]]);
  c.fillStyle = gradient(c, 0, eave, 0, base, [[0, mix(warm, WHITE, 0.2)], [0.45, mix(warm, 0xb0503c, 0.35)], [1, 0x7a3450]]);
  c.fill();
  // The roof in panels that meet at the pole.
  const n = 9;
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n];
    const sag = h * 0.1;
    c.beginPath();
    c.moveTo(x, top);
    c.quadraticCurveTo(x + u0 * half * 0.4, eave - (eave - top) * 0.36, x + u0 * half, eave + sag * (1 - Math.abs(u0)) * 0.3);
    c.quadraticCurveTo(x + ((u0 + u1) / 2) * half, eave + h * 0.13, x + u1 * half, eave + sag * (1 - Math.abs(u1)) * 0.3);
    c.quadraticCurveTo(x + u1 * half * 0.4, eave - (eave - top) * 0.36, x, top);
    const tone = i % 2 ? b : a;
    const light = (i + 0.5) / n;
    c.fillStyle = gradient(c, 0, top, 0, eave + 6, [[0, mix(mix(tone, 0x2c1c50, 0.55 - light * 0.5), 0xffd8a0, light * 0.28)], [1, mix(tone, 0x2c1c50, 0.62 - light * 0.52)]]);
    c.fill();
  }
}


/** The four parallax layers, far to near. */
export const DESERT_LAYERS: Painter[] = [
  (c) => {
    // Mesas in the haze: rose where the sun reaches them, violet where it does not.
    const far: StoneTones = { dark: 0xb07aa4, mid: 0xd88f98, light: 0xffc49a };
    const near: StoneTones = { dark: 0x80568f, mid: 0xb8707f, light: 0xffb084 };
    for (const [x, top, half, seed] of [[90, 124, 74, 3], [372, 112, 92, 5], [640, 132, 70, 8], [930, 118, 84, 12]] as const) {
      put(c, x, half * 2, (c) => strata(c, mesaShape(0, top, half, 246, seed), far, seed, 9));
    }
    for (const [x, top, half, seed] of [[220, 88, 104, 21], [530, 104, 60, 24], [806, 70, 116, 27]] as const) {
      put(c, x, half * 2, (c) => strata(c, mesaShape(0, top, half, 250, seed), near, seed, 11));
    }
    // A stacked arch standing alone.
    put(c, 1000, 90, (c) => strata(c, [[-62, 250], [-52, 150], [-40, 122], [0, 108], [38, 118], [54, 148], [60, 250], [30, 250], [27, 172], [12, 146], [-12, 146], [-26, 170], [-28, 250]], near, 33, 9));
    land(c, 0xf6b48e, 0xcf8492, 226, 7, 2, 1);
    mist(c, 0xffb99a, 150, 0.5);
  },
  (c, p) => {
    // The oasis town on its rise, with palms between the houses.
    for (const [x, top, l, r] of [[150, 158, 240, 210], [470, 170, 200, 190], [800, 152, 230, 260]] as const) {
      put(c, x, 280, (c) => dune(c, 0, top, l, r, 262, 0xf0a07c, 0x8a4f86, x));
    }
    const look: AdobeLook = { wall: 0xa4607a, rim: 0xffb890, warm: p.warm, lit: 0.55, small: true };
    const leaf = [0x3a4a78, 0x3f7f88, 0x7fb08c] as const;
    const bark = [0x5a3a6a, 0xb87a78] as const;
    for (const [x, h, lean] of [[176, 62, 10], [226, 74, -12], [340, 66, 12], [690, 60, -8], [764, 78, 12], [890, 64, -10]] as const) put(c, x, 60, (c) => palm(c, 0, 196, h, lean, leaf, bark, x, 0.4));
    const homes: [number, number, number, boolean][] = [
      [190, 34, 40, false], [222, 28, 60, false], [248, 40, 46, true], [286, 26, 74, false], [308, 40, 38, false], [345, 30, 30, false],
      [706, 38, 36, false], [742, 30, 58, true], [770, 44, 40, false], [812, 26, 68, false], [836, 38, 44, false], [872, 30, 28, false],
    ];
    homes.forEach(([x, w, h, dome], i) => put(c, x, 80, (c) => {
      adobe(c, 0, 196, w, h, { ...look, wall: mix(look.wall, [0x8a4f86, 0xb8706c, 0x9a5a90][i % 3], 0.5) }, i + 4, dome, 70);
      if (i % 3 === 1) awning(c, 3, 196 - h * 0.42, w - 6, 5, RUGS[i % 4], 0xe0b0a0);
    }));
    land(c, 0xe08f7c, 0x96568c, 200, 8, 2, 0.8);
    mist(c, 0xe08a92, 170, 0.5);
  },
  (c) => {
    // Tall dunes with a few palms and cacti along their backs.
    for (const [x, top, l, r, seed] of [[60, 146, 200, 230, 2], [350, 128, 240, 220, 5], [640, 150, 210, 200, 8], [890, 134, 230, 210, 11]] as const) {
      put(c, x, 260, (c) => dune(c, 0, top, l, r, 262, 0xd47c70, 0x5e3a78, seed));
    }
    const leaf = [0x27345e, 0x256a72, 0x5fa07e] as const;
    const bark = [0x3f2a58, 0x9a5f68] as const;
    for (const [x, base, h, lean] of [[20, 180, 86, -14], [48, 186, 66, 12], [470, 182, 92, 14], [505, 188, 70, -10], [540, 190, 84, 16], [770, 180, 78, -12], [1000, 186, 96, 10]] as const) {
      put(c, x, 90, (c) => palm(c, 0, base, h, lean, leaf, bark, x + 3, 0.44));
    }
    for (const [x, base, h] of [[250, 174, 54], [310, 166, 38], [690, 178, 46], [842, 168, 58]] as const) put(c, x, 40, (c) => cactus(c, 0, base, h, 0x2a5a6c, 0x6a9a84, 0xd86a8c, x));
    land(c, 0xb0607a, 0x5c3a7a, 196, 10, 3, 1.4);
    mist(c, 0x9a5288, 180, 0.42);
  },
  (c) => {
    // Low scrub and rocks in deep shade, so the play layer stands clear of them.
    const rand = random(63);
    const stone: StoneTones = { dark: 0x2a2050, mid: 0x5c3662, light: 0xb86a6c };
    for (const [x, top, half, seed] of [[130, 134, 46, 41], [430, 142, 38, 44], [720, 130, 52, 47], [940, 144, 34, 50]] as const) {
      put(c, x, 110, (c) => strata(c, [[-half * 1.3, 200], [-half, top + 22], [-half * 0.7, top + 4], [half * 0.1, top], [half * 0.75, top + 7], [half, top + 26], [half * 1.4, 200]], stone, seed, 9));
    }
    land(c, 0x9a5474, 0x43306c, 166, 8, 2, 2.1);
    for (let i = 0; i < 30; i++) {
      const x = rand() * LAYER_W;
      const y = ridgeY(x, 166, 8, 2, 2.1) + 6;
      const tall = 12 + rand() * 18;
      put(c, x, 30, (c) => {
        // Blunt desert grass: soft arching blades.
        c.strokeStyle = css(i % 3 ? 0x2a4a66 : 0x4a7a78);
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.beginPath();
        for (let k = -3; k <= 3; k++) {
          c.moveTo(k, y);
          c.quadraticCurveTo(k * 2, y - tall * 0.8, k * 4.4, y - tall + Math.abs(k) * 3.4);
        }
        c.stroke();
      });
    }
    for (let i = 0; i < 24; i++) {
      const x = rand() * LAYER_W;
      const y = ridgeY(x, 166, 8, 2, 2.1) + 14 + rand() * 50;
      put(c, x, 70, (c) => ellipse(c, 0, y, 20 + rand() * 40, 2 + rand() * 2.4, css(0xd08078, 0.14)));
    }
  },
];

/** Sand blown against the foot of a landmark. */
function drift(c: C, x0: number, x1: number, y: number, rise: number): void {
  c.beginPath();
  c.moveTo(x0, y + 14);
  c.bezierCurveTo(x0 + (x1 - x0) * 0.2, y, x0 + (x1 - x0) * 0.3, y - rise, x0 + (x1 - x0) * 0.55, y - rise);
  c.bezierCurveTo(x0 + (x1 - x0) * 0.75, y - rise, x0 + (x1 - x0) * 0.85, y, x1, y + 14);
  c.closePath();
  c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, 0x6a3f78], [0.5, 0xb0647a], [1, 0xe8986e]]);
  c.fill();
}

const LEAF = [0x20305c, 0x1f6a6c, 0x6aa878] as const;
const BARK = [0x432a56, 0xb8745c] as const;
const HOME: AdobeLook = { wall: 0x9c5866, rim: 0xffb27c, warm: 0xffa24e, lit: 0.8 };

/** A mesa with a little town on its ledges, awnings out and lamps strung between the rocks. */
const mesaTown: Draw = (c, p, w, h) => {
  palm(c, w * 0.9, h * 0.47, 92, 12, LEAF, BARK, 4, 0.44);
  strata(c, [[w * 0.52, h + 6], [w * 0.56, h * 0.62], [w * 0.62, h * 0.47], [w * 0.97, h * 0.46], [w * 0.98, h * 0.55], [w * 0.92, h * 0.64], [w * 0.94, h * 0.82], [w * 0.99, h + 6]], CLIFF, 6);
  strata(c, [[w * 0.01, h + 6], [w * 0.07, h * 0.8], [w * 0.05, h * 0.62], [w * 0.12, h * 0.5], [w * 0.06, h * 0.38], [w * 0.07, h * 0.31], [w * 0.62, h * 0.31], [w * 0.64, h * 0.37], [w * 0.57, h * 0.5], [w * 0.63, h * 0.6], [w * 0.6, h * 0.8], [w * 0.68, h + 6]], CLIFF, 9);
  adobe(c, w * 0.1, h * 0.315, 66, 74, HOME, 3, true);
  adobe(c, w * 0.31, h * 0.315, 44, 98, { ...HOME, wall: 0x8a4a70 }, 7);
  adobe(c, w * 0.44, h * 0.315, 58, 52, { ...HOME, wall: 0xa86458 }, 12);
  awning(c, w * 0.44 + 5, h * 0.315 - 28, 48, 9, RUGS[0], 0xe0b0a0);
  adobe(c, w * 0.66, h * 0.465, 60, 58, { ...HOME, wall: 0x94526e }, 17);
  awning(c, w * 0.66 + 5, h * 0.465 - 26, 50, 9, RUGS[1], 0xe0b0a0);
  rug(c, w * 0.13, h * 0.33, 26, 58, RUGS[2], RUGS[3], 1);
  rug(c, w * 0.24, h * 0.33, 20, 42, RUGS[0], 0xe2b49a, 2);
  // A ladder between the ledges.
  c.strokeStyle = css(0xd08a68, 0.9);
  c.lineWidth = 2;
  c.beginPath();
  for (const x of [w * 0.49, w * 0.49 + 13]) {
    c.moveTo(x, h * 0.3);
    c.lineTo(x + 3, h * 0.67);
  }
  for (let y = h * 0.34; y < h * 0.66; y += 10) {
    c.moveTo(w * 0.49, y);
    c.lineTo(w * 0.49 + 15, y);
  }
  c.stroke();
  lampString(c, w * 0.61, h * 0.34, w * 0.96, h * 0.4, 16, p.warm, FRAME);
  lampString(c, w * 0.08, h * 0.56, w * 0.58, h * 0.57, 20, p.warm, FRAME);
  glow(c, w * 0.32, h - 50, 110, p.warm, 0.34);
  archDoor(c, w * 0.32, h - 13, 46, 92, p.warm, FRAME);
  awning(c, w * 0.32 - 36, h - 122, 72, 13, RUGS[0], 0xdcae9c);
  archDoor(c, w * 0.8, h * 0.8, 18, 40, p.warm, FRAME, true);
  lantern(c, w * 0.32 + 42, h - 74, p.warm, 6);
  pot(c, w * 0.17, h - 12, 34, 0xa85a50, 1);
  pot(c, w * 0.12, h - 11, 24, 0x7a4a7c, 2);
  drift(c, -10, w * 0.6, h - 6, 10);
  drift(c, w * 0.5, w + 10, h - 5, 14);
};

/** A sandstone arch hung with rugs and lamps, with a smaller window worn through one leg. */
const sandArch: Draw = (c, p, w, h) => {
  glow(c, w * 0.52, h * 0.74, w * 0.32, 0xffa070, 0.4);
  strata(c, [
    [w * 0.01, h + 6], [w * 0.05, h * 0.7], [w * 0.03, h * 0.52], [w * 0.12, h * 0.3], [w * 0.1, h * 0.2], [w * 0.28, h * 0.08], [w * 0.5, h * 0.04], [w * 0.72, h * 0.1],
    [w * 0.88, h * 0.22], [w * 0.87, h * 0.34], [w * 0.96, h * 0.56], [w * 0.94, h * 0.74], [w * 0.99, h + 6], [w * 0.74, h + 6], [w * 0.77, h * 0.72], [w * 0.7, h * 0.5],
    [w * 0.56, h * 0.36], [w * 0.42, h * 0.37], [w * 0.31, h * 0.5], [w * 0.26, h * 0.72], [w * 0.29, h + 6],
  ], CLIFF, 31, 12);
  adobe(c, w * 0.36, h * 0.075, 46, 34, HOME, 5, false, 8);
  palm(c, w * 0.62, h * 0.09, 44, 8, LEAF, BARK, 8, 0.5);
  // A line of rugs airing under the span.
  c.strokeStyle = css(FRAME, 0.9);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(w * 0.3, h * 0.52);
  c.quadraticCurveTo(w * 0.52, h * 0.58, w * 0.73, h * 0.53);
  c.stroke();
  for (const [t, rw, rh, a, b] of [[0.38, 24, 50, 0, 3], [0.49, 30, 66, 1, 0], [0.6, 24, 44, 2, 1]] as const) rug(c, w * t, h * 0.55, rw, rh, RUGS[a], RUGS[b], rw);
  lampString(c, w * 0.27, h * 0.66, w * 0.76, h * 0.64, 20, p.warm, FRAME, 26, 3.4);
  archDoor(c, w * 0.145, h - 14, 26, 62, p.warm, FRAME);
  archDoor(c, w * 0.87, h * 0.72, 15, 34, p.warm, FRAME, true);
  drift(c, -8, w * 0.36, h - 5, 12);
  drift(c, w * 0.68, w + 8, h - 5, 12);
};

/** The oasis hall: domes, a slim tower and palms around a still, bright pool. */
const oasisHall: Draw = (c, p, w, h) => {
  const wall = 0x94506c;
  glow(c, w * 0.5, h * 0.72, w * 0.5, 0xffa070, 0.26);
  palm(c, w * 0.09, h - 30, 170, -14, LEAF, BARK, 3, 0.36);
  palm(c, w * 0.93, h - 30, 200, 6, LEAF, BARK, 14, 0.32);
  // The tower.
  adobe(c, w * 0.68, h - 30, 48, 268, { ...HOME, wall, lit: 0.5 }, 6);
  adobe(c, w * 0.68 + 8, h - 296, 32, 38, { ...HOME, wall: 0xa86458 }, 8, true);
  awning(c, w * 0.68 - 5, h - 252, 58, 9, RUGS[1], 0xe0b0a0);
  adobe(c, w * 0.17, h - 30, 58, 118, { ...HOME, wall: 0x84486e }, 12, true);
  adobe(c, w * 0.31, h - 30, 142, 150, { ...HOME, wall, lit: 0 }, 21);
  // The great dome with a band of tiles.
  const [dx, dy, r] = [w * 0.31 + 71, h - 178, 56];
  c.save();
  c.beginPath();
  c.moveTo(dx - r, dy);
  c.bezierCurveTo(dx - r * 1.25, dy - r * 0.8, dx - r * 0.35, dy - r * 1.05, dx, dy - r * 1.5);
  c.bezierCurveTo(dx + r * 0.35, dy - r * 1.05, dx + r * 1.25, dy - r * 0.8, dx + r, dy);
  c.closePath();
  c.fillStyle = gradient(c, dx - r, 0, dx + r, 0, [[0, 0x1b2f5c], [0.5, 0x23727f], [0.8, 0x62bfae], [1, 0xf4c89c]]);
  c.fill();
  c.clip();
  c.strokeStyle = css(0x142a4e, 0.42);
  c.lineWidth = 1.6;
  for (const k of [0.3, 0.64, 0.9]) {
    c.beginPath();
    c.ellipse(dx, dy, r * k, r * 1.35, 0, Math.PI, 0);
    c.stroke();
  }
  c.restore();
  c.fillStyle = css(0xe8a080);
  c.fillRect(dx - 1.6, dy - r * 1.5 - 24, 3.2, 28);
  c.fillStyle = gradient(c, dx - r, 0, dx + r, 0, [[0, 0x5a3468], [1, 0xf0a078]]);
  c.fillRect(dx - r - 6, dy - 4, r * 2 + 12, 8);
  for (let i = 0; i < 11; i++) {
    const x = w * 0.31 + 7 + i * 12;
    path(c, [[x, h - 158], [x + 5, h - 152], [x, h - 146], [x - 5, h - 152]]);
    c.fillStyle = css(i % 2 ? 0x2f9a98 : 0xd8a08c, 0.9);
    c.fill();
  }
  for (let i = 0; i < 5; i++) paneArch(c, w * 0.31 + 20 + i * 25.5, h - 100, 14, 34, p.warm, FRAME);
  archDoor(c, w * 0.31 + 71, h - 26, 42, 64, p.warm, FRAME);
  for (const x of [0.36, 0.62]) archDoor(c, w * x, h - 30, 16, 40, p.warm, FRAME, true);
  bunting(c, w * 0.2, h - 128, w * 0.68, h - 214, 24, [...RUGS], 9);
  lampString(c, w * 0.1, h - 118, w * 0.31, h - 106, 14, p.warm, FRAME);
  lampString(c, w * 0.82, h - 160, w * 0.97, h - 120, 12, p.warm, FRAME);
  // The pool, with the hall's light lying in it.
  drift(c, -6, w + 6, h - 22, 12);
  ellipse(c, w * 0.5, h - 12, w * 0.4, 13, css(0x6a3a6e));
  ellipse(c, w * 0.5, h - 10, w * 0.385, 11.5, gradient(c, w * 0.1, 0, w * 0.9, 0, [[0, 0x1d4a78], [0.5, 0x2c9aa0], [1, 0x8fdcc4]]));
  c.fillStyle = css(0xffc890, 0.5);
  for (const [x, y, l] of [[0.44, -14, 60], [0.5, -9, 84], [0.47, -5, 46], [0.7, -11, 30]] as const) c.fillRect(w * x - l / 2, h + y, l, 1.6);
};

/** A giant flowering cactus that is somebody's home, with balconies and a tall door. */
const cactusHouse: Draw = (c, p, w, h) => {
  glow(c, w * 0.5, h * 0.6, w * 0.48, 0xff9a70, 0.24);
  cactus(c, w * 0.16, h - 8, 104, 0x1f5a68, 0x5f9c80, 0xd2608a, 5);
  cactus(c, w * 0.88, h - 8, 82, 0x1f5a68, 0x5f9c80, 0xd2608a, 9);
  cactus(c, w * 0.5, h, h * 0.94, 0x1d5c66, 0x62a380, 0xd8658e, 3);
  const cx = w * 0.5;
  const deck = (x: number, y: number, dw: number): void => {
    c.fillStyle = gradient(c, x, 0, x + dw, 0, [[0, 0x5a3450], [1, 0xe09468]]);
    c.fillRect(x, y, dw, 6);
    c.fillStyle = css(DEEP, 0.35);
    c.fillRect(x + 4, y + 6, dw - 8, 4);
    c.strokeStyle = css(0xb8704f);
    c.lineWidth = 2;
    c.beginPath();
    for (let px = x + 2; px <= x + dw - 1; px += 11) {
      c.moveTo(px, y);
      c.lineTo(px, y - 13);
    }
    c.moveTo(x, y - 13);
    c.lineTo(x + dw, y - 13);
    c.stroke();
  };
  paneArch(c, cx, h * 0.3, 20, 40, p.warm, FRAME, 1.1);
  deck(cx - 46, h * 0.3 + 8, 92);
  awning(c, cx - 30, h * 0.165, 60, 11, RUGS[1], 0xe0b0a0);
  paneArch(c, cx - 12, h * 0.52, 14, 30, p.warm, FRAME);
  paneArch(c, cx + 14, h * 0.62, 14, 30, p.warm, FRAME);
  deck(cx - 50, h * 0.63 + 6, 100);
  rug(c, cx - 44, h * 0.63 + 9, 22, 46, RUGS[0], RUGS[3], 4);
  archDoor(c, cx, h - 10, 42, 78, p.warm, FRAME);
  lantern(c, cx + 36, h - 66, p.warm, 6);
  lantern(c, cx - 38, h * 0.36, p.warm, 5);
  lampString(c, w * 0.16, h - 112, cx - 34, h * 0.64, 16, p.warm, FRAME);
  lampString(c, cx + 34, h * 0.64, w * 0.88, h - 92, 16, p.warm, FRAME);
  pot(c, w * 0.34, h - 8, 30, 0xa85a50, 1);
  pot(c, w * 0.69, h - 8, 38, 0x7a4a7c, 2);
  drift(c, -6, w + 6, h - 5, 9);
};

/** A caravan at rest: striped tents, stacked pots and rugs, with a tall wind-carved rock behind. */
const caravan: Draw = (c, p, w, h) => {
  // Balanced pillars, carved by the wind.
  const pillar = (x: number, top: number, half: number, seed: number): void => {
    const y = (t: number): number => top + (h + 6 - top) * t;
    strata(c, [
      [x - half * 0.95, y(1)], [x - half * 0.62, y(0.8)], [x - half * 0.5, y(0.55)], [x - half * 0.32, y(0.34)], [x - half * 0.9, y(0.24)], [x - half, y(0.12)], [x - half * 0.6, y(0.02)],
      [x + half * 0.5, y(0)], [x + half, y(0.1)], [x + half * 0.86, y(0.22)], [x + half * 0.34, y(0.32)], [x + half * 0.54, y(0.56)], [x + half * 0.7, y(0.8)], [x + half * 1.05, y(1)],
    ], CLIFF, seed, 10);
  };
  pillar(w * 0.26, h * 0.02, 46, 4);
  pillar(w * 0.5, h * 0.3, 34, 7);
  pillar(w * 0.8, h * 0.14, 42, 11);
  adobe(c, w * 0.26 - 20, h * 0.035, 36, 26, HOME, 6);
  lampString(c, w * 0.33, h * 0.13, w * 0.73, h * 0.24, 34, p.warm, FRAME);
  lampString(c, w * 0.12, h * 0.52, w * 0.46, h * 0.44, 18, p.warm, FRAME);
  bunting(c, w * 0.54, h * 0.42, w * 0.94, h * 0.5, 16, [...RUGS], 9);
  glow(c, w * 0.32, h - 40, 100, p.warm, 0.4);
  glow(c, w * 0.74, h - 34, 84, p.warm, 0.36);
  tent(c, w * 0.32, h - 9, 176, 126, RUGS[0], 0xdcae96, p.warm);
  tent(c, w * 0.75, h - 9, 138, 98, RUGS[1], 0xdcae96, p.warm);
  for (const [x, size, colour] of [[0.55, 40, 0xa85a50], [0.59, 28, 0x7a4a7c], [0.52, 22, 0x2f7f84], [0.06, 34, 0xa85a50], [0.02, 24, 0x7a4a7c], [0.95, 30, 0x2f7f84]] as const) pot(c, w * x + 6, h - 8, size, colour, size);
  drift(c, -6, w + 6, h - 4, 7);
};

export const DESERT_LANDMARKS = {
  mesaTown: roomy(360, 400, 14, 0, mesaTown),
  sandArch: roomy(400, 300, 0, 34, sandArch),
  oasisHall: roomy(400, 370, 46, 0, oasisHall),
  cactusHouse: roomy(300, 380, 26, 0, cactusHouse),
  caravan: { w: 420, h: 330, draw: caravan },
} satisfies Record<string, Landmark>;

/** The air in front of the landmarks. */
export const DESERT_AIR = 0x8f4f86;
