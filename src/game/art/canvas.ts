/** Canvas 2D helpers for textures that need gradients and soft light. Everything is baked once. */
import type Phaser from 'phaser';

export type C = CanvasRenderingContext2D;

export const css = (colour: number, alpha = 1): string =>
  `rgba(${(colour >> 16) & 0xff},${(colour >> 8) & 0xff},${colour & 0xff},${alpha})`;

/** Creates a texture once, drawn with the canvas API. */
export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void): string {
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h))!;
    draw(texture.getContext());
    texture.refresh();
  }
  return key;
}

/** A repeatable random sequence, so a texture looks the same every time. */
export function random(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function roundRect(c: C, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function path(c: C, points: [number, number][]): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

/** A linear gradient from a list of [stop, colour, alpha]. */
export function gradient(
  c: C, x0: number, y0: number, x1: number, y1: number, stops: [number, number, number?][],
): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, colour, alpha] of stops) g.addColorStop(at, css(colour, alpha ?? 1));
  return g;
}

export function circle(c: C, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fill();
}

export function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

/** A soft round light. */
export function glow(c: C, x: number, y: number, r: number, colour: number, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(colour, alpha));
  g.addColorStop(0.45, css(colour, alpha * 0.45));
  g.addColorStop(1, css(colour, 0));
  circle(c, x, y, r, g);
}

/** A scratch canvas. */
export function sheet(w: number, h: number): [HTMLCanvasElement, C] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return [canvas, canvas.getContext('2d')!];
}

/** Draws something softly out of focus: small first, then enlarged. */
export function softly(c: C, w: number, h: number, softness: number, draw: (c: C) => void): void {
  const [small, s] = sheet(w / softness, h / softness);
  s.scale(1 / softness, 1 / softness);
  draw(s);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(small, 0, 0, small.width * softness, small.height * softness);
  c.restore();
}

let speckle: HTMLCanvasElement | null = null;
/** Fine light and dark grain on whatever is already painted, so no fill looks flat. */
export function grain(c: C, w: number, h: number, amount: number): void {
  if (!speckle) {
    const [canvas, s] = sheet(256, 256);
    const data = s.createImageData(256, 256);
    const rand = random(777);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = rand();
      const light = v > 0.5;
      data.data[i] = light ? 255 : 14;
      data.data[i + 1] = light ? 236 : 10;
      data.data[i + 2] = light ? 226 : 60;
      data.data[i + 3] = Math.abs(v - 0.5) * 2 * 255;
    }
    s.putImageData(data, 0, 0);
    // Broader patches, like dabs of a dry brush.
    for (let i = 0; i < 90; i++) {
      s.fillStyle = css(rand() > 0.5 ? 0xfff2d8 : 0x10103a, 0.16);
      s.beginPath();
      s.ellipse(20 + rand() * 216, 14 + rand() * 228, 5 + rand() * 15, 2 + rand() * 4, -0.3, 0, Math.PI * 2);
      s.fill();
    }
    speckle = canvas;
  }
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = amount * 0.6;
  c.fillStyle = c.createPattern(speckle, 'repeat')!;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** Lays air over what is painted, from top to bottom. It lifts the darks and leaves lit windows glowing. */
export function tintDown(c: C, w: number, h: number, stops: [number, number, number?][]): void {
  const [mask, m] = sheet(w, h);
  m.drawImage(c.canvas, 0, 0);
  c.save();
  c.globalCompositeOperation = 'lighten';
  c.fillStyle = gradient(c, 0, 0, 0, h, stops);
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0);
  c.restore();
}

/** Many small dabs of one colour as a single fill. */
function dabs(c: C, list: [number, number, number, number, number][], fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  for (const [x, y, rx, ry, turn] of list) {
    c.moveTo(x + Math.cos(turn) * rx, y + Math.sin(turn) * rx);
    c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  }
  c.fill();
}

/**
 * Leafy clumps: thousands of small leaves in four tones, dark at the lower side and lit from (lx, ly).
 * `tones` run from the deepest shadow to the brightest leaf.
 */
export function foliage(
  c: C, clumps: readonly (readonly [number, number, number])[], tones: readonly number[], seed: number, leaf = 3.4, lx = 0.45, ly = -0.9,
): void {
  const rand = random(seed);
  const layers: [number, number, number, number, number][][] = tones.map(() => []);
  for (const [x, y, r] of clumps) circle(c, x, y, r * 0.94, css(tones[0]));
  for (const [x, y, r] of clumps) {
    const count = Math.round((r * r * 2.1) / leaf);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 1.06;
      const light = (Math.cos(a) * lx + Math.sin(a) * ly) * d + (rand() - 0.5) * 0.75;
      const tone = light > 0.62 ? 3 : light > 0.18 ? 2 : light > -0.3 ? 1 : 0;
      const size = leaf * (0.65 + rand() * 0.6);
      layers[Math.min(tone, tones.length - 1)].push([x + Math.cos(a) * d * r, y + Math.sin(a) * d * r, size, size * 0.55, a + rand()]);
    }
  }
  layers.forEach((list, i) => dabs(c, list, css(tones[i])));
}

/** A rough painted trunk or branch between two points, thinner at the far end, lit on one side. */
export function limb(c: C, x0: number, y0: number, w0: number, x1: number, y1: number, w1: number, bend: number, dark: number, light: number, side = 1): void {
  const n = 14;
  const at = (t: number): [number, number] => [
    x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend, y0 + (y1 - y0) * t,
  ];
  const across = Math.abs(y1 - y0) >= Math.abs(x1 - x0); // mostly upright limbs widen sideways
  for (const [inset, colour, shift] of [[1, dark, 0], [0.62, light, 0.24 * side], [0.26, light, 0.32 * side]] as const) {
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const [x, y] = at(t);
      const w = (w0 + (w1 - w0) * t) * (1 + Math.sin(t * 17 + x0) * 0.06);
      const s = shift * w;
      const half = (w * inset) / 2;
      left.push(across ? [x + s - half, y] : [x, y - half - Math.abs(s)]);
      right.push(across ? [x + s + half, y] : [x, y + half - Math.abs(s)]);
    }
    path(c, [...left, ...right.reverse()]);
    c.fillStyle = css(colour, inset === 1 ? 1 : 0.45);
    c.fill();
  }
}

/** A layered evergreen with drooping branches, lit from the right, with optional snow on its boughs. */
export function fir(c: C, x: number, base: number, h: number, dark: number, light: number, seed: number, snow?: number, spread = 0.3): void {
  const rand = random(seed);
  const top = base - h;
  c.fillStyle = css(dark);
  c.fillRect(x - h * 0.018, base - h * 0.2, h * 0.036, h * 0.2);
  const rows = Math.min(15, Math.max(6, Math.round(h / 11)));
  const bough = (y: number, half: number, drop: number, colour: number, from: number, to: number): void => {
    const steps = Math.max(5, Math.round(half / 4));
    const points: [number, number][] = [[x, y - drop * 1.5]];
    for (let i = 0; i <= steps; i++) {
      const u = to + ((from - to) * i) / steps;
      points.push([x + u * half, y + Math.abs(u) * drop * 0.55 + (i % 2 ? -drop * 0.4 : drop * 0.25) + rand() * 1.5]);
    }
    path(c, points);
    c.fillStyle = css(colour);
    c.fill();
  };
  for (let i = rows; i >= 0; i--) {
    const t = (i + 0.8) / (rows + 0.8);
    const y = top + h * 0.95 * t;
    const half = h * spread * t ** 0.86 * (0.86 + rand() * 0.24);
    const drop = (h / rows) * 1.25;
    bough(y, half, drop, dark, -1, 1);
    bough(y - drop * 0.18, half * 0.9, drop * 0.8, light, 0.12, 0.96);
    if (snow === undefined) continue;
    c.fillStyle = css(snow);
    for (const s of [-1, 1]) {
      const u = 0.3 + rand() * 0.5;
      const w = half * (0.2 + rand() * 0.16);
      c.beginPath();
      c.ellipse(x + s * half * u, y - drop * (0.25 - u * 0.3), w, Math.max(1.2, drop * 0.2), s * 0.3, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (snow !== undefined) {
    path(c, [[x - h * 0.035, top + h * 0.1], [x, top - h * 0.01], [x + h * 0.035, top + h * 0.1], [x + h * 0.005, top + h * 0.075]]);
    c.fillStyle = css(snow);
    c.fill();
  }
}

/** A lump of rock: shaded planes, cracks and a lit upper edge, inside the given outline. */
export function rock(c: C, outline: [number, number][], dark: number, light: number, seed: number): void {
  const rand = random(seed);
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  c.save();
  path(c, outline);
  c.fillStyle = gradient(c, x1, y0, x0, y1, [[0, light], [0.45, dark], [1, dark]]);
  c.fill();
  c.clip();
  const n = Math.round(((x1 - x0) * (y1 - y0)) / 900) + 4;
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0);
    const y = y0 + rand() * (y1 - y0);
    const s = 9 + rand() * 20;
    const lit = rand() > 0.5;
    path(c, [[x - s, y], [x - s * 0.2, y - s * 0.6], [x + s * 0.9, y - s * 0.35], [x + s * 0.5, y + s * 0.5], [x - s * 0.5, y + s * 0.6]]);
    c.fillStyle = css(lit ? light : 0x0d1038, lit ? 0.2 : 0.16);
    c.fill();
    c.strokeStyle = css(0x0d1038, 0.28);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x - s * 0.5, y + s * 0.6);
    c.lineTo(x + s * 0.5, y + s * 0.5);
    c.lineTo(x + s * 0.9, y - s * 0.35);
    c.stroke();
  }
  c.restore();
}

/** A hanging strand with leaves, or a trailing root when `leaf` is left out. */
export function strand(c: C, x: number, y: number, length: number, colour: number, seed: number, leaf?: number): void {
  const rand = random(seed);
  const sway = (rand() - 0.5) * length * 0.3;
  c.strokeStyle = css(colour);
  c.lineWidth = leaf === undefined ? 1.8 : 1.3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + sway, y + length * 0.5, x + sway * 0.4, y + length);
  c.stroke();
  if (leaf === undefined) return;
  c.fillStyle = css(leaf);
  c.beginPath();
  for (let d = 3; d < length; d += 5) {
    const t = d / length;
    const px = x + 2 * t * (1 - t) * sway + t * t * sway * 0.4;
    const s = d % 2 ? 1 : -1;
    c.moveTo(px + s * 5, y + d);
    c.ellipse(px + s * 2.6, y + d, 2.8, 1.7, s * 0.6, 0, Math.PI * 2);
  }
  c.fill();
}

/** A row of little lamps on a sagging wire. The wire goes back in the same colour as the scenery. */
export function lampString(c: C, x0: number, y0: number, x1: number, y1: number, sag: number, warm: number, wire: number, step = 26, size = 3.2): void {
  c.strokeStyle = css(wire, 0.9);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
  c.stroke();
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) + size;
    glow(c, x, y, size * 4.5, warm, 0.5);
    ellipse(c, x, y, size * 0.85, size, css(mixWhite(warm)));
  }
}
const mixWhite = (colour: number): number => {
  const part = (s: number): number => Math.round(((colour >> s) & 0xff) + (255 - ((colour >> s) & 0xff)) * 0.45) << s;
  return part(16) | part(8) | part(0);
};

/** A small window or round door with light spilling out. */
export function litWindow(c: C, x: number, y: number, w: number, h: number, warm: number, frame: number, round = false, spill = 1): void {
  // Screened while baking, so the light warms the wall instead of greying it.
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(c, x + w / 2, y + h / 2, Math.max(w, h) * 1.9 * spill, 0xff7a3c, 0.6);
  c.restore();
  const shape = (grow: number): void => {
    if (round) {
      c.beginPath();
      c.ellipse(x + w / 2, y + h / 2, w / 2 + grow, h / 2 + grow, 0, 0, Math.PI * 2);
    } else roundRect(c, x - grow, y - grow, w + grow * 2, h + grow * 2, Math.min(w, h) * 0.45);
  };
  shape(1.8);
  c.fillStyle = css(frame);
  c.fill();
  shape(0);
  c.fillStyle = gradient(c, 0, y, 0, y + h, [[0, mixWhite(warm)], [1, warm]]);
  c.fill();
  c.fillStyle = css(frame, 0.85);
  c.fillRect(x + w / 2 - 0.7, y, 1.4, h);
  c.fillRect(x, y + h * 0.48, w, 1.4);
}

/**
 * Adds volume to a finished character picture without changing its design:
 * light from above, a cooler shade below and a thin warm rim inside the top edge.
 */
export function finishSprite(scene: Phaser.Scene, key: string, k: number): void {
  const texture = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const source = texture.getSourceImage() as HTMLCanvasElement;
  const c = source.getContext('2d');
  if (!c) return;
  const { width: w, height: h } = source;
  const layer = (): [HTMLCanvasElement, C] => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return [canvas, canvas.getContext('2d')!];
  };
  // The rim is the band just below the outline: the shape minus itself moved down.
  const [rim, r] = layer();
  r.drawImage(source, 0, 0);
  r.globalCompositeOperation = 'destination-out';
  r.drawImage(source, -0.6 * k, 4.8 * k);
  r.globalCompositeOperation = 'destination-out';
  const [lip, l] = layer();
  l.drawImage(source, 0, 0);
  l.globalCompositeOperation = 'destination-out';
  l.drawImage(source, -0.4 * k, 3 * k);
  r.drawImage(lip, 0, 0);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = css(0xffe2b0);
  r.fillRect(0, 0, w, h);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = gradient(c, w * 0.2, 0, w * 0.75, h, [
    [0, 0xfff2dc, 0.3], [0.38, 0xfff2dc, 0], [0.55, 0x241a5c, 0], [1, 0x241a5c, 0.42],
  ]);
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.62;
  c.drawImage(rim, 0, 0);
  c.restore();
  texture.refresh();
}
