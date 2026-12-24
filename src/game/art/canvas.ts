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
    [0, 0xffffff, 0.16], [0.4, 0xffffff, 0], [0.62, 0x241a5c, 0], [1, 0x241a5c, 0.26],
  ]);
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.4;
  c.drawImage(rim, 0, 0);
  c.restore();
  texture.refresh();
}
