/**
 * The brush for every character: hero, thief, rivals, townspeople and helpers.
 * It paints with soft light from the upper right, coloured shade, a rim of the sky's own colour
 * along the back and a little light bounced up from the ground, like the scenery behind them.
 * Everything is baked once into small textures. Sizes are design pixels.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { css, grain, random, sheet, type C } from './canvas';
import { PALETTES, STYLE, mix, type ThemeId } from './style';
import { lightRim } from './tiers';

export type Pt = [number, number];
export type Bounds = [x: number, y: number, w: number, h: number];

const WHITE = 0xffffff;
const PLUM = 0x2a1238; // where every shadow ends up: never black

/** The light a character stands in. */
export interface Light {
  key: number;
  rim: number;
  ambient: number;
  bounce: number;
}

export const DEFAULT_THEME: ThemeId = 'meadow';

/** Taken from the level's palette, so a new theme lights its characters by itself. */
export function lightFor(theme: ThemeId): Light {
  const p = PALETTES[theme];
  return {
    key: mix(0xffe9c0, p.sunGlow, 0.22),
    rim: mix(p.skyHorizon, WHITE, 0.42),
    ambient: mix(p.skyTop, 0x3a1a6a, 0.35),
    bounce: mix(p.groundTop, WHITE, 0.15),
  };
}

const part = (colour: number, shift: number): number => (colour >> shift) & 0xff;
const clamp = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
const grey = (c: number): number => part(c, 16) * 0.3 + part(c, 8) * 0.59 + part(c, 0) * 0.11;

/** A darker tone that keeps its colour: scaled down and pushed away from grey. */
function deepen(colour: number, keep: number, richness: number): number {
  const mid = grey(colour);
  const channel = (shift: number): number => clamp((mid + (part(colour, shift) - mid) * richness) * keep) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** The outline: a deep tone of the fill. */
export const inkOf = (colour: number): number => mix(deepen(colour, 0.4, 1.3), PLUM, 0.3);

/** Light, middle and shade of a material. Very dark colours get a cool sheen instead of a warm light. */
export function tones(colour: number, light: Light): { lit: number; base: number; low: number } {
  const dark = grey(colour) < 62;
  // Skin, leather and warm cloth fall into rosy shade, so they never look grey.
  const warm = part(colour, 16) > part(colour, 8) && part(colour, 16) > part(colour, 0) + 25;
  return {
    lit: dark ? mix(colour, 0xa9b4ee, 0.34) : mix(deepen(colour, 1.24, 1.08), light.key, 0.36),
    base: dark ? mix(colour, 0x8f98e0, 0.07) : colour,
    low: mix(deepen(colour, 0.54, 1.35), warm ? mix(light.ambient, 0xb83a50, 0.65) : light.ambient, 0.28),
  };
}

export interface FormOptions {
  line?: number; // outline width
  rim?: number; // strength of the light along the back edge, 0 to 1
  shine?: number; // a gloss spot, 0 to 1
  bounce?: number; // light from the ground, 0 to 1
  detail?: () => void; // painted inside the shape, over the volume and under the rim
}

export class Brush {
  private rimScale: number;
  private lineScale: number;

  /** Small pictures get a wider rim, firmer outlines and plainer eyes, so they stay clear. */
  constructor(readonly c: C, readonly light: Light, private small = false) {
    const A = CONFIG.characters;
    this.rimScale = small ? A.smallRimScale : 1;
    this.lineScale = small ? A.smallOutlineScale : A.outlineScale;
    c.lineCap = 'round';
    c.lineJoin = 'round';
  }

  /** Paints one closed shape with volume. Every other shape goes through here. */
  form(p: Path2D, [x, y, w, h]: Bounds, colour: number, o: FormOptions = {}): void {
    const { c, light } = this;
    const A = CONFIG.characters;
    const { line = STYLE.outline, rim = 1, bounce = 1 } = o;
    const t = tones(colour, light);
    c.save();
    c.fillStyle = css(t.base);
    c.fill(p);
    c.clip(p);
    // Soft round light from the upper right, turning to shade at the lower left.
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0.68, 0.16, 0, 0.6, 0.3, 0.95);
    g.addColorStop(0, css(t.lit));
    g.addColorStop(0.34, css(t.base));
    g.addColorStop(0.5, css(t.base));
    g.addColorStop(1, css(t.low));
    c.fillStyle = g;
    c.fillRect(-0.2, -0.2, 1.4, 1.4);
    // Light from the ground on the lowest edge.
    const b = c.createLinearGradient(0, 0.74, 0, 1);
    b.addColorStop(0, css(light.bounce, 0));
    b.addColorStop(1, css(light.bounce, A.bounceAlpha * bounce));
    c.fillStyle = b;
    c.fillRect(-0.2, 0.7, 1.4, 0.5);
    c.restore();
    o.detail?.();
    if (o.shine) this.gloss(x + w * 0.66, y + h * 0.24, w * 0.13, h * 0.1, o.shine);
    if (rim > 0) {
      // The band between the shape and itself, moved away from the back edge.
      // Painted twice, wide and faint, then narrow and bright, so it melts into the shape.
      for (const [width, alpha] of [[A.rimWidth * 2, 0.4], [A.rimWidth * this.rimScale, 0.75]]) {
        const move = (line * this.lineScale) / 2 + width;
        const band = new Path2D();
        band.rect(x - 40, y - 40, w + 80, h + 80);
        band.addPath(p, new DOMMatrix([1, 0, 0, 1, move, move * 0.6]));
        c.fillStyle = css(light.rim, A.rimAlpha * alpha * rim);
        c.fill(band, 'evenodd');
      }
    }
    c.restore();
    if (line > 0) {
      c.strokeStyle = css(inkOf(colour));
      c.lineWidth = line * this.lineScale;
      c.stroke(p);
    }
  }

  oval(x: number, y: number, w: number, h: number, colour: number, o?: FormOptions): void {
    const p = new Path2D();
    p.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    this.form(p, [x - w / 2, y - h / 2, w, h], colour, o);
  }

  ball(x: number, y: number, r: number, colour: number, o?: FormOptions): void {
    this.oval(x, y, r * 2, r * 2, colour, o);
  }

  box(x: number, y: number, w: number, h: number, radius: number, colour: number, o?: FormOptions): void {
    this.form(boxPath(x, y, w, h, radius), [x, y, w, h], colour, o);
  }

  /** A shape through the given corners, each slightly rounded. */
  poly(list: Pt[], colour: number, o?: FormOptions, round = 1.2): void {
    this.form(polyPath(list, round), boundsOf(list), colour, o);
  }

  /** A shape from an SVG path, with its bounds. */
  shape(d: string, bounds: Bounds, colour: number, o?: FormOptions): void {
    this.form(new Path2D(d), bounds, colour, o);
  }

  /** Overlapping puffs with one outline: curls, beards, wool and dough. Each puff catches the light. */
  puffs(circles: readonly (readonly [number, number, number])[], colour: number, o: FormOptions & { curl?: number } = {}): void {
    const { c, light } = this;
    const { line = STYLE.outline, rim = 1, curl = 0 } = o;
    const t = tones(colour, light);
    const half = (line * this.lineScale) / 2;
    c.fillStyle = css(inkOf(colour));
    for (const [x, y, r] of circles) dot(c, x, y, r + half);
    const inside = new Path2D();
    for (const [x, y, r] of circles) {
      inside.moveTo(x + r - half, y);
      inside.arc(x, y, Math.max(0.3, r - half), 0, Math.PI * 2);
    }
    const x0 = Math.min(...circles.map(([x, , r]) => x - r));
    const y0 = Math.min(...circles.map(([, y, r]) => y - r));
    const x1 = Math.max(...circles.map(([x, , r]) => x + r));
    const y1 = Math.max(...circles.map(([, y, r]) => y + r));
    this.form(inside, [x0, y0, x1 - x0, y1 - y0], colour, {
      line: 0,
      rim: 0,
      bounce: o.bounce,
      detail: () => {
        for (const [x, y, r] of circles) {
          const g = c.createRadialGradient(x + r * 0.35, y - r * 0.4, 0, x, y, r);
          g.addColorStop(0, css(t.lit, 0.75));
          g.addColorStop(0.55, css(t.base, 0.25));
          g.addColorStop(1, css(t.low, 0.6));
          c.fillStyle = g;
          dot(c, x, y, r);
          if (!curl) continue;
          c.strokeStyle = css(t.lit, 0.55 * curl);
          c.lineWidth = 0.7;
          c.beginPath();
          c.arc(x + r * 0.1, y, r * 0.5, Math.PI * 0.9, Math.PI * 2.1);
          c.stroke();
        }
        o.detail?.();
        if (rim > 0) this.puffRim(inside, rim);
      },
    });
  }

  /** The rim of overlapping puffs, cut out on a scratch layer because their paths cross. */
  private puffRim(shape: Path2D, strength: number): void {
    const { c, light } = this;
    const A = CONFIG.characters;
    for (const [width, alpha] of [[A.rimWidth * 1.8, 0.35], [A.rimWidth * this.rimScale, 0.7]]) {
      const [layer, l] = sheet(c.canvas.width, c.canvas.height);
      l.setTransform(c.getTransform());
      l.fillStyle = css(light.rim);
      l.fill(shape);
      l.globalCompositeOperation = 'destination-out';
      l.translate(width, width * 0.6);
      l.fill(shape);
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = A.rimAlpha * alpha * strength;
      c.drawImage(layer, 0, 0);
      c.restore();
    }
  }

  /** A soft highlight. */
  gloss(x: number, y: number, rx: number, ry: number, alpha: number, turn = -0.35): void {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.5);
    g.addColorStop(0, css(WHITE, alpha));
    g.addColorStop(0.45, css(WHITE, alpha * 0.55));
    g.addColorStop(1, css(WHITE, 0));
    c.fillStyle = g;
    dot(c, 0, 0, 1.5);
    c.restore();
  }

  /** A soft shadow that one part throws on another. Use inside a `detail`. */
  cast(x: number, y: number, rx: number, ry: number, alpha = 0.6): void {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0.45, 0, 0, 1);
    g.addColorStop(0, css(mix(this.light.ambient, PLUM, 0.5), alpha));
    g.addColorStop(1, css(mix(this.light.ambient, PLUM, 0.5), 0));
    c.fillStyle = g;
    dot(c, 0, 0, 1);
    c.restore();
  }

  /** A line. `d` is an SVG path. */
  line(d: string, colour: number, width: number, alpha = 1): void {
    const { c } = this;
    c.strokeStyle = css(colour, alpha);
    c.lineWidth = width;
    c.stroke(new Path2D(d));
  }

  /** Small sewn stitches along a line. */
  stitches(d: string, colour: number, alpha = 0.7): void {
    const { c } = this;
    c.save();
    c.setLineDash([1.1, 1.3]);
    c.lineCap = 'butt';
    this.line(d, colour, 0.6, alpha);
    c.restore();
  }

  /** Locks of hair: each strand is a curve in the darker or lighter tone of the hair. */
  strands(list: readonly string[], colour: number, width = 0.9): void {
    const t = tones(colour, this.light);
    list.forEach((d, i) => this.line(d, i % 2 ? t.lit : t.low, i % 2 ? width * 0.75 : width, i % 2 ? 0.6 : 0.75));
  }

  /** Rows of knitting, as short slanted stitches, inside the given bounds. */
  knit([x, y, w, h]: Bounds, colour: number, step = 2.2): void {
    const { c } = this;
    const t = tones(colour, this.light);
    c.lineWidth = 0.55;
    for (const [tone, shift, alpha] of [[t.low, 0, 0.75], [t.lit, 0.55, 0.55]] as const) {
      c.strokeStyle = css(tone, alpha);
      c.beginPath();
      for (let row = y; row < y + h; row += step) {
        for (let at = x; at < x + w; at += step) {
          c.moveTo(at + shift, row);
          c.lineTo(at + step / 2 + shift, row + step * 0.6);
          c.lineTo(at + step + shift, row);
        }
      }
      c.stroke();
    }
  }

  /** Loose curls all over, for an afro or a sheepskin. */
  curls([x, y, w, h]: Bounds, colour: number, count: number): void {
    const { c } = this;
    const rand = random(7 + count);
    const t = tones(colour, this.light);
    for (let i = 0; i < count; i++) {
      const px = x + rand() * w;
      const py = y + rand() * h;
      const lit = (px - x) / w - (py - y) / h + (rand() - 0.5) * 0.7 > 0;
      c.strokeStyle = css(lit ? t.lit : t.low, lit ? 0.5 : 0.8);
      c.lineWidth = 0.8;
      c.beginPath();
      const from = rand() * Math.PI * 2;
      c.arc(px, py, 1.1 + rand() * 0.8, from, from + Math.PI * 1.25);
      c.stroke();
    }
  }

  /** Big round friendly eyes looking right. Closed eyes are a happy curve. */
  eye(x: number, y: number, r: number, closed = false): void {
    const { c } = this;
    const ink = 0x24163a;
    if (closed) {
      this.line(`M${x - r * 0.85} ${y + r * 0.3} Q${x} ${y - r * 0.95} ${x + r * 0.85} ${y + r * 0.3}`, ink, 1.5);
      return;
    }
    c.fillStyle = css(ink);
    dot(c, x, y, r + 0.75);
    const g = c.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, css(0xd8dbf4));
    g.addColorStop(0.4, css(WHITE));
    g.addColorStop(1, css(0xf3f1ff));
    c.fillStyle = g;
    dot(c, x, y, r);
    const px = x + r * 0.28;
    const py = y + r * 0.08;
    const iris = c.createLinearGradient(0, py - r * 0.6, 0, py + r * 0.6);
    iris.addColorStop(0.5, css(0x1a1030));
    iris.addColorStop(1, css(this.small ? 0x1a1030 : 0x5a3c58));
    c.fillStyle = iris;
    dot(c, px, py, r * (this.small ? 0.64 : 0.6));
    c.fillStyle = css(WHITE);
    dot(c, px + r * 0.2, py - r * 0.24, r * 0.23);
    if (this.small) return;
    c.fillStyle = css(WHITE, 0.6);
    dot(c, px - r * 0.22, py + r * 0.26, r * 0.1);
  }

  eyes(x: number, y: number, r = 3.6): void {
    this.eye(x, y, r);
    this.eye(x + r * 2.5, y, r * 0.9);
  }

  smile(x: number, y: number, r: number, skin: number, width = 1.5): void {
    const { c } = this;
    c.strokeStyle = css(mix(inkOf(skin), 0x2a0a20, 0.55));
    c.lineWidth = width;
    c.beginPath();
    c.arc(x, y, r, 0.28, Math.PI - 0.28);
    c.stroke();
    c.strokeStyle = css(tones(skin, this.light).lit, 0.28);
    c.lineWidth = 0.7;
    c.beginPath();
    c.arc(x, y + 1.3, r, 0.85, Math.PI - 0.85);
    c.stroke();
  }

  /** An open grin with a tongue, and teeth along the top if asked for. */
  grin(x: number, y: number, r: number, teeth = false): void {
    const { c } = this;
    const mouth = new Path2D();
    mouth.arc(x, y, r, 0, Math.PI);
    mouth.closePath();
    c.save();
    c.fillStyle = css(0x5c1632);
    c.fill(mouth);
    c.clip(mouth);
    c.fillStyle = css(0xff8a9c);
    c.beginPath();
    c.ellipse(x, y + r * 0.86, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
    c.fill();
    if (teeth) {
      c.fillStyle = css(0xfffaf0);
      c.fillRect(x - r, y - 0.2, r * 2, r * 0.3);
    }
    c.restore();
    c.strokeStyle = css(0x2f0d2c);
    c.lineWidth = 1.3;
    c.stroke(mouth);
  }

  blush(x: number, y: number, r: number, skin: number): void {
    const { c } = this;
    const tone = mix(skin, 0xff3f5c, 0.62);
    c.save();
    c.translate(x, y);
    c.scale(r * 1.3, r * 0.9);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, css(tone, 0.62));
    g.addColorStop(0.5, css(tone, 0.4));
    g.addColorStop(1, css(tone, 0));
    c.fillStyle = g;
    dot(c, 0, 0, 1);
    c.restore();
  }
}

function dot(c: C, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fill();
}

export function boxPath(x: number, y: number, w: number, h: number, radius: number): Path2D {
  const r = Math.min(radius, w / 2, h / 2);
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
}

function polyPath(list: Pt[], round: number): Path2D {
  const p = new Path2D();
  const n = list.length;
  list.forEach(([x, y], i) => {
    const [ax, ay] = list[(i + n - 1) % n];
    const [bx, by] = list[(i + 1) % n];
    const la = Math.hypot(ax - x, ay - y) || 1;
    const lb = Math.hypot(bx - x, by - y) || 1;
    const ra = Math.min(round, la / 2) / la;
    const rb = Math.min(round, lb / 2) / lb;
    if (i) p.lineTo(x + (ax - x) * ra, y + (ay - y) * ra);
    else p.moveTo(x + (ax - x) * ra, y + (ay - y) * ra);
    p.quadraticCurveTo(x, y, x + (bx - x) * rb, y + (by - y) * rb);
  });
  p.closePath();
  return p;
}

function boundsOf(list: Pt[]): Bounds {
  const xs = list.map((p) => p[0]);
  const ys = list.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}

/** Settles the whole figure into the scene's air: warmer above, cooler towards the feet. */
function settle(c: C, w: number, h: number, light: Light): void {
  const g = c.createLinearGradient(w * 0.7, 0, w * 0.35, h);
  g.addColorStop(0, css(light.key, 0.12));
  g.addColorStop(0.4, css(light.key, 0));
  g.addColorStop(0.55, css(light.ambient, 0));
  g.addColorStop(1, css(light.ambient, CONFIG.characters.ambientAlpha));
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** A thin line of light round a figure in the game. `upTo`: none below this line, where another part joins on. */
export interface Rim {
  colour: number;
  upTo?: number;
}

/** Light with a breath of the sky, for the hero and everyone who does no harm. */
export const friendRim = (light: Light): Rim => ({ colour: mix(light.rim, WHITE, 0.6) });

/**
 * Bakes a character `k` times its design size. An existing texture is left alone,
 * unless `again` is set: then it is painted over in the new light. `rim` is for figures as they stand in a level.
 */
export function paintCharacter(
  scene: Phaser.Scene, key: string, w: number, h: number, k: number, light: Light, draw: (b: Brush) => void, again = false, rim?: Rim,
): string {
  const known = scene.textures.exists(key);
  if (known && !again) return key;
  const texture = known
    ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k))!;
  // Small pictures are painted larger and then reduced, which keeps fine detail soft and clean.
  const over = k < 2.5 ? CONFIG.characters.smallOversample : 1;
  const [big, c] = sheet(Math.ceil(w * k) * over, Math.ceil(h * k) * over);
  c.save();
  c.scale(k * over, k * over);
  draw(new Brush(c, light, k < 1.5));
  settle(c, w, h, light);
  c.restore();
  if (k >= 1.5) grain(c, big.width, big.height, 0.09); // the same dry-brush surface as the scenery
  const out = texture.getContext();
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.clearRect(0, 0, texture.width, texture.height);
  out.imageSmoothingEnabled = true;
  out.imageSmoothingQuality = 'high';
  out.drawImage(big, 0, 0, texture.width, texture.height);
  out.restore();
  if (rim) lightRim(out, rim.colour, k, rim.upTo);
  texture.refresh();
  return key;
}

/** The contact shadow under everyone in a level: dense where the feet touch, thin at the edge. */
export function paintContactShadow(scene: Phaser.Scene): void {
  const key = 'ground-shadow';
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, 40, 12)!;
  const c = texture.getContext();
  c.scale(1, 0.3);
  for (const [r, alpha] of [[20, 0.62], [13, 0.6]]) {
    const g = c.createRadialGradient(20, 20, 0, 20, 20, r);
    g.addColorStop(0, css(0x1a0f3e, alpha));
    g.addColorStop(0.55, css(0x1a0f3e, alpha * 0.7));
    g.addColorStop(1, css(0x1a0f3e, 0));
    c.fillStyle = g;
    dot(c, 20, 20, r);
  }
  texture.refresh();
}
