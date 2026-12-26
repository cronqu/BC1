/**
 * The eight waterslides: a path for each shape, and the pictures drawn along it.
 * A shape belongs to a slide's place in the row, never to the points it holds.
 * The same path draws the small slide in the row, the large one for the ride, and carries the rider.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, gradient, roundRect, sheet, type C } from './canvas';
import { STYLE, edge, lighten, mix, shade } from './style';

export type SlideShape = 'chute' | 'spiral' | 'wave' | 'loop' | 'zigzag' | 'drop' | 'humps' | 'tunnel';

/** Shape and colour by place in the row. Shapes that share a likeness stand apart. */
export const SLIDES: readonly { shape: SlideShape; colour: number }[] = [
  { shape: 'chute', colour: 0x3d9bd9 },
  { shape: 'spiral', colour: 0x2fb8ac },
  { shape: 'wave', colour: 0x8a6fd6 },
  { shape: 'loop', colour: 0xf27ea9 },
  { shape: 'zigzag', colour: 0x5cb85c },
  { shape: 'drop', colour: 0x4f7ee0 },
  { shape: 'humps', colour: 0xf2853f },
  { shape: 'tunnel', colour: 0x9bbf3b },
];

const WATER = 0x6fd3f2;
const DEEP = 0x0e1038;
const POST = 0x8d82b4;
const STEPS = 320;

/** Room around the picture for outlines and shadow. */
export const SLIDE_PAD = 12;

export interface SlideSize {
  w: number;
  /** From the top of the slide to the water of the pool. */
  h: number;
  track: number;
  pool: number;
}

interface Spot {
  x: number;
  y: number;
  /** On the far side of the spiral's pole or inside the tunnel, so the cover is drawn over the rider. */
  hidden: boolean;
}

export interface SlidePlan extends SlideSize {
  shape: SlideShape;
  colour: number;
  /** Evenly spaced from the top to the pool. */
  spots: Spot[];
  /** Where the built slide ends, 0 to 1. The rest is a flight through the air. */
  lip: number;
  /** Sharp turns, 0 to 1: the flow lines break off there. */
  corners: number[];
  /** The top of the loop, 0 to 1: the path before it is painted over the path after it. */
  seam: number;
  /** Leans fully with the path (a slide seen from the side), instead of tilting a little. */
  leans: boolean;
  /** The rider faces and leans the other way. */
  mirrored: boolean;
}

type P = [number, number];

/** A smooth curve through the points. */
function curve(points: P[], each = 24): P[] {
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, d, e] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let s = 0; s < each; s++) {
      const t = s / each;
      const at = (k: 0 | 1): number =>
        0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return [...out, points[points.length - 1]];
}

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 60): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

/** How far along a line each point lies, 0 to 1. */
function distances(points: P[]): number[] {
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return along.map((d) => d / along[along.length - 1]);
}

const thickness = (plan: Pick<SlidePlan, 'shape' | 'track'>): number =>
  plan.track * WIDTHS[plan.shape];

const WIDTHS: Record<SlideShape, number> = { chute: 2.3, spiral: 0.76, wave: 1.05, loop: 1, zigzag: 0.95, drop: 1, humps: 2.3, tunnel: 1.75 };
const TURNS = 3.25;
const HUMPS = 5;

/** The middle of the humpy slide, which steps down from one side to the other. */
function humpAt({ w, h, track }: SlideSize, v: number): P {
  const top = track * 0.9;
  return [w * (0.74 - 0.48 * v), top + (h - top) * v];
}

/** Works out a slide of the given size. All positions are inside w by h + pool. */
export function planSlide(index: number, size: SlideSize): SlidePlan {
  const { shape, colour } = SLIDES[index % SLIDES.length];
  const { w, h, track } = size;
  const half = thickness({ shape, track }) / 2 + 3;
  const top = half;
  let points: P[] = [];
  let hidden: (u: number, i: number) => boolean = () => false;
  let flight: P[] = [];
  let seam = 1;
  const x = (k: number): number => half + k * (w - half * 2);

  if (shape === 'chute') {
    points = [[w / 2, top], [w / 2, h]];
  } else if (shape === 'wave') {
    points = Array.from({ length: 121 }, (_, i) => [x(0.5 + 0.44 * Math.sin((i / 120) * Math.PI * 3)), top + (h - top) * (i / 120)]);
  } else if (shape === 'zigzag') {
    // Pointed corners reach further out than the chute is wide, so the turns move in to leave them room.
    const step = (h - top) * 0.26;
    let inset = half * 1.5;
    for (let i = 0; i < 12; i++) inset = (inset + half / Math.sin(Math.atan2(step, Math.max(10, w - inset * 2)))) / 2;
    const [l, r] = [inset, w - inset];
    points = [[l, top], [r, top + step], [l, top + step * 2], [r, top + step * 3], [w * 0.42, h]];
  } else if (shape === 'spiral') {
    const tilt = Math.min(h * 0.075, w * 0.13);
    const n = 200;
    points = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * TURNS * Math.PI * 2;
      return [w / 2 - Math.cos(a) * (w / 2 - half), top + (h - top - tilt) * (i / n) + tilt * Math.sin(a)];
    });
    hidden = (_u, i) => Math.sin((i / n) * TURNS * Math.PI * 2) < 0;
  } else if (shape === 'loop') {
    // Down one side, all the way round, and out at the bottom.
    const [cx, rx, ry] = [w * 0.6, w * 0.4 - half, Math.min(h * 0.25, w * 0.42)];
    const cy = h * 0.8 - ry;
    const entry: P[] = [[x(0), top], ...arc(cx, cy, cx - x(0), ry, Math.PI, Math.PI / 2)];
    const ring = arc(cx, cy, rx, ry, Math.PI / 2, -Math.PI * 1.5, 120);
    const out = Array.from({ length: 31 }, (_, i): P => {
      const b = (i / 30) * (Math.PI / 2);
      return [cx + rx * 0.9 * Math.sin(b), cy + ry + (h - cy - ry) * (1 - Math.cos(b))];
    });
    points = [...entry, ...ring, ...out];
    seam = distances(points)[entry.length + 60];
  } else if (shape === 'drop') {
    const [cx, rx, cy, ry] = [w * 0.4, w * 0.4 - x(0), h * 0.56, h * 0.29];
    const scoop = arc(cx, cy, rx, ry, Math.PI, Math.PI * 0.1, 50);
    const lip = scoop[scoop.length - 1];
    points = [[x(0), top], ...scoop];
    flight = curve([lip, [w * 0.74, h * 0.53], [w * 0.82, h * 0.66], [w * 0.84, h]], 12).slice(1);
  } else if (shape === 'humps') {
    // A hop over every hump.
    points = Array.from({ length: 201 }, (_, i) => {
      const [px, py] = humpAt(size, i / 200);
      return [px, py - Math.abs(Math.sin((i / 200) * HUMPS * Math.PI)) * track * 0.7];
    });
  } else {
    points = curve([
      [x(0.04), top], [x(0.04), h * 0.26], [x(0.22), h * 0.43], [x(0.78), h * 0.57], [x(0.96), h * 0.74], [x(0.92), h],
    ]);
    hidden = (u) => u > 0.1 && u < 0.88;
  }

  const mirrored = shape === 'loop';
  const all = [...points, ...flight].map(([px, py]): P => [mirrored ? w - px : px, py]);
  const along = distances(all);
  const spots: Spot[] = [];
  for (let s = 0, i = 0; s <= STEPS; s++) {
    const u = s / STEPS;
    while (i < all.length - 2 && along[i + 1] < u) i++;
    const f = Math.min(1, Math.max(0, (u - along[i]) / Math.max(1e-9, along[i + 1] - along[i])));
    spots.push({ x: all[i][0] + (all[i + 1][0] - all[i][0]) * f, y: all[i][1] + (all[i + 1][1] - all[i][1]) * f, hidden: hidden(u, i + f) });
  }
  // Keep the zigzag's corners sharp: put the nearest spots exactly on them.
  if (shape === 'zigzag') all.forEach(([px, py], i) => Object.assign(spots[Math.round(along[i] * STEPS)], { x: px, y: py }));
  const lip = along[points.length - 1];
  return {
    ...size, shape, colour, spots, lip, seam, mirrored,
    corners: shape === 'zigzag' ? along.slice(1, -1) : [],
    leans: shape === 'loop' || shape === 'drop',
  };
}

/** The place, direction and cover at a point of the ride, `u` from 0 at the top to 1 in the pool. */
export function alongSlide(plan: SlidePlan, u: number): { x: number; y: number; dx: number; dy: number; hidden: boolean } {
  const s = Math.min(1, Math.max(0, u)) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(s));
  const [a, b] = [plan.spots[i], plan.spots[i + 1]];
  const [before, after] = [plan.spots[Math.max(0, i - 2)], plan.spots[Math.min(STEPS, i + 3)]];
  const long = Math.hypot(after.x - before.x, after.y - before.y) || 1;
  return {
    x: a.x + (b.x - a.x) * (s - i), y: a.y + (b.y - a.y) * (s - i),
    dx: (after.x - before.x) / long, dy: (after.y - before.y) / long, hidden: a.hidden,
  };
}

const stretch = (plan: SlidePlan, from: number, to: number): P[] =>
  plan.spots.slice(Math.max(0, Math.round(from * STEPS)), Math.round(to * STEPS) + 1).map((s): P => [s.x, s.y]);

/** The same line moved sideways, for the flow in the water and the shine on a pipe. */
function beside(line: P[], by: number): P[] {
  return line.map(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 2)], line[Math.min(line.length - 1, i + 2)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / long) * by, y + ((b[0] - a[0]) / long) * by];
  });
}

function rope(c: C, line: P[], width: number, paint: string | CanvasGradient, dy = 0): void {
  c.beginPath();
  line.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy)));
  c.lineWidth = width;
  c.strokeStyle = paint;
  c.stroke();
}

/** An open chute with water running down it. `dim` is for the far side of the spiral. */
function trough(c: C, plan: SlidePlan, line: P[], dim = 0): void {
  const t = thickness(plan);
  const tone = (colour: number): number => mix(colour, 0x201c58, dim);
  const colour = tone(plan.colour);
  const line2 = Math.max(STYLE.thinOutline, Math.min(STYLE.outline + 1, t * 0.07));
  c.save();
  c.lineJoin = plan.shape === 'zigzag' ? 'miter' : 'round';
  c.miterLimit = 6;
  c.lineCap = 'round';
  rope(c, line, t + line2 * 2, css(DEEP, 0.4), t * 0.12);
  rope(c, line, t + line2 * 2, css(edge(colour, 0.72)));
  rope(c, line, t, gradient(c, 0, 0, 0, plan.h, [[0, lighten(colour, 0.12)], [0.5, colour], [1, shade(colour, 0.14)]]));
  rope(c, line, t * 0.74, css(lighten(colour, 0.42)), -t * 0.04);
  rope(c, line, t * 0.64, css(shade(colour, 0.42)), -t * 0.01);
  const water = gradient(c, 0, 0, 0, plan.h, [[0, lighten(tone(WATER), 0.2)], [0.5, tone(WATER)], [1, tone(0x4fb6e6)]]);
  rope(c, line, t * (plan.shape === 'chute' ? 0.62 : 0.52), water, t * 0.03);
  if (plan.shape === 'chute') {
    // Two dividers make three wide lanes.
    for (const by of [-0.11, 0.11]) {
      rope(c, beside(line, t * by), t * 0.045, css(shade(colour, 0.3)));
      rope(c, beside(line, t * by - 1), t * 0.02, css(lighten(colour, 0.4)));
    }
  }
  // The flow lines run between the corners, never round them.
  const stops = [0, ...plan.corners, 1].map((u) => u * STEPS);
  const flows = plan.corners.length
    ? stops.slice(1).map((to, i) => plan.spots.slice(Math.round(stops[i]) + (i ? 9 : 0), Math.round(to) - 8).map((s): P => [s.x, s.y]))
    : [line];
  const runs = plan.shape === 'chute' ? [-0.2, 0, 0.2] : [-0.11, 0.1];
  runs.forEach((by, i) => {
    const step = plan.track;
    c.setLineDash([step * (0.8 + i * 0.3), step * (1.5 - i * 0.2)]);
    c.lineDashOffset = -step * (0.7 + i * 0.9);
    for (const flow of flows) rope(c, beside(flow, t * by), Math.max(1.6, plan.track * 0.07), css(0xffffff, 0.85 - dim * 0.6));
  });
  c.restore();
}

function post(c: C, x: number, from: number, to: number, w: number): void {
  if (to <= from) return;
  c.fillStyle = css(edge(POST, 0.72));
  c.fillRect(x - w / 2 - 1.5, from, w + 3, to - from);
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, lighten(POST, 0.35)], [0.45, POST], [1, shade(POST, 0.4)]]);
  c.fillRect(x - w / 2, from, w, to - from);
}

/** Legs under the slides that would otherwise float. */
function supports(c: C, plan: SlidePlan): void {
  const { w, h, shape, track } = plan;
  const wide = Math.max(4, track * 0.2);
  const foot = h + 2;
  const under: Partial<Record<SlideShape, number[]>> = {
    wave: [0.17, 0.5, 0.82], zigzag: [0.12, 0.88], loop: [0.28, 0.8], drop: [0.5, 0.66], tunnel: [0.13, 0.87],
  };
  const places = (under[shape] ?? []).map((k) => (plan.mirrored ? 1 - k : k) * w);
  if (!places.length) return;
  c.save();
  c.lineCap = 'round';
  // Each leg starts at the highest bit of slide above it, so it always holds something up.
  const legs = places.map((x) => {
    const near = plan.spots.slice(0, Math.round(plan.lip * STEPS)).filter((s) => Math.abs(s.x - x) < Math.max(3, w * 0.03));
    return { x, y: near.length ? Math.min(...near.map((s) => s.y)) : h };
  });
  for (let i = 0; i + 1 < legs.length && shape !== 'loop' && shape !== 'drop'; i++) {
    const [a, b] = [legs[i], legs[i + 1]];
    const from = Math.max(a.y, b.y) + track * 0.4;
    const rows = Math.max(1, Math.round((foot - from) / Math.max(40, (b.x - a.x) * 1.1)));
    for (let r = 0; r < rows; r++) {
      const [y0, y1] = [from + ((foot - from) * r) / rows, from + ((foot - from) * (r + 1)) / rows];
      rope(c, [[a.x, y0], [b.x, y1]], wide * 0.5, css(shade(POST, 0.45), 0.85));
      rope(c, [[b.x, y0], [a.x, y1]], wide * 0.5, css(shade(POST, 0.32), 0.85));
    }
  }
  for (const { x, y } of legs) post(c, x, y, foot, wide);
  c.restore();
}

const poleWidth = (plan: SlidePlan): number => plan.track * 0.72;

function pole(c: C, plan: SlidePlan): void {
  const [x, wide] = [plan.w / 2, poleWidth(plan)];
  const [r, y] = [wide * 0.62, wide * 0.62 - 6];
  post(c, x, y, plan.h + 2, wide);
  circle(c, x, y, r + 2, css(edge(plan.colour, 0.72)));
  circle(c, x, y, r, css(plan.colour));
  circle(c, x - r * 0.3, y - r * 0.35, r * 0.3, css(lighten(plan.colour, 0.6)));
}

/** Round bumps one below the other, each lower one in front, with water pouring over them. */
function humps(c: C, plan: SlidePlan): void {
  const { colour, h } = plan;
  const wide = thickness(plan);
  const pitch = h / HUMPS;
  const line = Math.max(STYLE.thinOutline, Math.min(STYLE.outline + 1, plan.track * 0.08));
  const bump = (x: number, y: number, w: number, tall: number, paint: string | CanvasGradient): void => {
    roundRect(c, x - w / 2, y, w, tall, Math.min(w * 0.46, pitch * 0.8));
    c.fillStyle = paint;
    c.fill();
  };
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < HUMPS; i++) {
    const [x] = humpAt(plan, (i + 0.5) / HUMPS);
    const y = 2 + pitch * i;
    const tall = Math.min(pitch * 1.5, h + plan.track * 0.2 - y);
    bump(x, y - line, wide + line * 2, tall + line * 2, css(edge(colour, 0.72)));
    bump(x, y, wide, tall, gradient(c, 0, y, 0, y + pitch * 1.15, [[0, lighten(colour, 0.42)], [0.3, colour], [1, shade(colour, 0.4)]]));
    bump(x, y + pitch * 0.13, wide * 0.7, tall - pitch * 0.13, css(shade(colour, 0.42)));
    bump(x, y + pitch * 0.19, wide * 0.62, tall - pitch * 0.19, gradient(c, 0, y, 0, y + pitch * 1.1, [[0, lighten(WATER, 0.55)], [0.45, WATER], [1, 0x3b93cf]]));
    // The bright crest, and the water running down the face.
    c.beginPath();
    c.ellipse(x, y + pitch * 0.62, wide * 0.23, pitch * 0.3, 0, Math.PI * 1.15, Math.PI * 1.85);
    c.strokeStyle = css(0xffffff, 0.95);
    c.lineWidth = plan.track * 0.13;
    c.stroke();
    c.lineWidth = Math.max(1.6, plan.track * 0.07);
    c.strokeStyle = css(0xffffff, 0.75);
    [-0.17, 0.02, 0.19].forEach((k, n) => {
      c.beginPath();
      c.moveTo(x + wide * k, y + pitch * (0.6 + 0.06 * n));
      c.lineTo(x + wide * k * 1.06, y + pitch * (0.84 + 0.04 * ((n + i) % 3)));
      c.stroke();
    });
  }
  c.restore();
}

/** Neighbouring spots on the near side, or on the far side, of the spiral's pole. */
function turns(plan: SlidePlan, far: boolean): P[][] {
  const out: P[][] = [];
  plan.spots.forEach((s, i) => {
    if (s.hidden !== far) return;
    if (!i || plan.spots[i - 1].hidden !== far) out.push(i ? [[plan.spots[i - 1].x, plan.spots[i - 1].y]] : []);
    out[out.length - 1].push([s.x, s.y]);
  });
  return out;
}

const poolSize = (plan: SlidePlan): { x: number; y: number; rx: number; ry: number } => ({
  x: plan.w / 2, y: plan.h, rx: plan.w / 2 - 2, ry: Math.min(plan.w * 0.11, plan.pool * 0.32),
});

/** The far rim of the pool and its water. */
function poolBack(c: C, plan: SlidePlan): void {
  const { x, y, rx, ry } = poolSize(plan);
  ellipse(c, x, y, rx + 2, ry + 2, css(edge(plan.colour, 0.72)));
  ellipse(c, x, y, rx, ry, css(shade(plan.colour, 0.25)));
  ellipse(c, x, y + ry * 0.1, rx * 0.93, ry * 0.8, gradient(c, 0, y - ry, 0, y + ry, [[0, 0x3fa2dc], [1, WATER]]));
}

/** White water where the slide meets the pool. */
function foam(c: C, plan: SlidePlan): void {
  const { ry } = poolSize(plan);
  const end = plan.spots[STEPS];
  const r = Math.min(1, plan.w / 100) * thickness(plan) * (plan.shape === 'chute' || plan.shape === 'humps' ? 0.3 : 0.4);
  const puffs: [number, number, number][] = [[-1.2, 0.35, 0.36], [1.2, 0.35, 0.34], [-0.7, 0.1, 0.42], [0.7, 0.12, 0.44], [0, 0.3, 0.5], [-0.3, 0.5, 0.36], [0.45, 0.55, 0.34]];
  for (const [grow, paint] of [[1.6, css(0x3f93c8, 0.8)], [0, css(0xf4fcff)]] as const) {
    for (const [dx, dy, k] of puffs) circle(c, end.x + dx * r, end.y + dy * ry, k * r * 0.8 + grow, paint);
  }
}

/** The near wall of the pool. It hides the rider's legs after the splash. */
function poolFront(c: C, plan: SlidePlan): void {
  const { x, y, rx, ry } = poolSize(plan);
  const base = y + plan.pool - ry * 0.4;
  const wall = (grow: number): void => {
    c.beginPath();
    c.moveTo(x - rx - grow, y);
    c.ellipse(x, y, rx + grow, ry, 0, Math.PI, 0, true);
    c.quadraticCurveTo(x + rx + grow, base, x + rx * 0.86, base + grow);
    c.quadraticCurveTo(x, base + ry * 0.4 + grow, x - rx * 0.86, base + grow);
    c.quadraticCurveTo(x - rx - grow, base, x - rx - grow, y);
    c.closePath();
  };
  // A thin sheet of water in front of whoever is standing in it.
  c.beginPath();
  c.ellipse(x, y + ry * 0.1, rx * 0.93, ry * 0.8, 0, 0, Math.PI);
  c.fillStyle = css(WATER, 0.75);
  c.fill();
  c.strokeStyle = css(0xffffff, 0.75);
  c.lineCap = 'round';
  c.lineWidth = Math.max(1.4, ry * 0.12);
  for (const [k, from, to] of [[0.72, 0.2, 0.75], [0.5, 2, 2.6]] as const) {
    c.beginPath();
    c.ellipse(x, y + ry * 0.05, rx * k, ry * k * 0.8, 0, from, to);
    c.stroke();
  }
  wall(2);
  c.fillStyle = css(edge(plan.colour, 0.72));
  c.fill();
  wall(0);
  c.fillStyle = gradient(c, 0, y, 0, base, [[0, lighten(plan.colour, 0.22)], [0.5, plan.colour], [1, shade(plan.colour, 0.32)]]);
  c.fill();
  c.beginPath();
  c.ellipse(x, y + 1.5, rx - 1.5, ry, 0, 0.06, Math.PI - 0.06);
  c.strokeStyle = css(lighten(plan.colour, 0.65));
  c.lineWidth = Math.max(2, ry * 0.2);
  c.stroke();
}

/** The tunnel's roof, with round windows the rider can be seen through. */
function shell(c: C, plan: SlidePlan): void {
  const [layer, s] = sheet(plan.w + SLIDE_PAD * 2, plan.h + plan.pool + SLIDE_PAD * 2);
  s.translate(SLIDE_PAD, SLIDE_PAD);
  const { colour } = plan;
  const t = thickness(plan) * 1.06;
  const line = stretch(plan, 0.08, 0.9);
  s.lineJoin = 'round';
  rope(s, line, t + 5, css(edge(colour, 0.72)));
  rope(s, line, t, gradient(s, 0, 0, 0, plan.h, [[0, lighten(colour, 0.2)], [0.5, colour], [1, shade(colour, 0.18)]]));
  rope(s, beside(line, -t * 0.36), t * 0.16, css(shade(colour, 0.3), 0.55));
  rope(s, beside(line, t * 0.36), t * 0.14, css(lighten(colour, 0.6), 0.75));
  // Rings where the pieces of pipe join.
  const ring = (u: number, wide: number): void => {
    const at = alongSlide(plan, u);
    const reach = t * 0.56;
    const across: P[] = [[at.x - at.dy * reach, at.y + at.dx * reach], [at.x + at.dy * reach, at.y - at.dx * reach]];
    s.lineCap = 'round';
    rope(s, across, wide + 4, css(edge(colour, 0.72)));
    rope(s, across, wide, css(lighten(colour, 0.38)));
  };
  for (const u of [0.09, 0.355, 0.625, 0.89]) ring(u, plan.track * 0.2);
  for (const u of [0.222, 0.49, 0.757]) {
    const { x, y } = alongSlide(plan, u);
    const r = t * 0.35;
    circle(s, x, y, r + plan.track * 0.12, css(edge(colour, 0.72)));
    circle(s, x, y, r + plan.track * 0.06, css(lighten(colour, 0.5)));
    s.globalCompositeOperation = 'destination-out';
    circle(s, x, y, r, '#000');
    s.globalCompositeOperation = 'source-over';
    circle(s, x, y, r, css(0xbdeeff, 0.24));
    s.save();
    s.beginPath();
    s.arc(x, y, r, 0, Math.PI * 2);
    s.clip();
    s.lineCap = 'butt';
    rope(s, [[x - r, y + r * 0.1], [x + r * 0.1, y - r]], r * 0.28, css(0xffffff, 0.5));
    s.restore();
  }
  c.drawImage(layer, -SLIDE_PAD, -SLIDE_PAD);
}

/** The inside of the tunnel, seen through its windows and at both ends. */
function inside(c: C, plan: SlidePlan): void {
  trough(c, plan, stretch(plan, 0, plan.lip));
  c.save();
  c.lineJoin = 'round';
  const line = stretch(plan, 0.1, 0.88);
  rope(c, line, thickness(plan), css(0x1d3c78));
  rope(c, line, thickness(plan) * 0.5, css(0x2f74b4), thickness(plan) * 0.2);
  c.restore();
}

/** Everything behind the rider. */
function paintBack(c: C, plan: SlidePlan): void {
  supports(c, plan);
  poolBack(c, plan);
  if (plan.shape === 'spiral') {
    for (const line of turns(plan, true)) trough(c, plan, line, 0.42);
    pole(c, plan);
    for (const line of turns(plan, false)) trough(c, plan, line);
  } else if (plan.shape === 'tunnel') inside(c, plan);
  else if (plan.shape === 'humps') humps(c, plan);
  else if (plan.shape === 'loop') {
    // The way out goes behind the way in. Where the two meet, at the top of the loop, one melts into the other.
    trough(c, plan, stretch(plan, plan.seam - 0.01, 1));
    const [layer, s] = sheet(plan.w + SLIDE_PAD * 2, plan.h + SLIDE_PAD * 2);
    s.translate(SLIDE_PAD, SLIDE_PAD);
    trough(s, plan, stretch(plan, 0, plan.seam + 0.01));
    const { x, dx } = alongSlide(plan, plan.seam);
    const [way, t] = [Math.sign(dx), thickness(plan)];
    // Rub out the overlap along the chute itself, softly, and nothing beside it.
    const gap = Math.hypot(plan.spots[1].x - plan.spots[0].x, plan.spots[1].y - plan.spots[0].y) * STEPS;
    s.globalCompositeOperation = 'destination-out';
    s.lineCap = 'butt';
    rope(s, stretch(plan, plan.seam, plan.seam + 0.01 + (t * 0.75) / gap), t * 1.45, gradient(s, x, 0, x + way * t * 0.25, 0, [[0, 0, 0], [1, 0, 1]]));
    c.drawImage(layer, -SLIDE_PAD, -SLIDE_PAD);
  } else trough(c, plan, stretch(plan, 0, plan.lip));
  if (plan.lip < 1) {
    // Drops of water show the flight from the lip to the pool.
    const drops = 9;
    for (let i = 1; i < drops; i++) {
      const { x, y } = alongSlide(plan, plan.lip + ((1 - plan.lip) * i) / drops);
      const r = plan.track * (0.1 + 0.05 * (i % 3));
      circle(c, x, y, r + 1.5, css(edge(WATER, 0.5)));
      circle(c, x, y, r, css(lighten(WATER, 0.35)));
    }
  }
  foam(c, plan);
}

/** The parts that pass in front of the rider while `hidden`. */
function paintCover(c: C, plan: SlidePlan): void {
  if (plan.shape === 'tunnel') return shell(c, plan);
  if (plan.shape !== 'spiral') return;
  c.save();
  c.beginPath();
  const reach = Math.ceil(poleWidth(plan) / 2 + 1.5);
  c.rect(Math.round(plan.w / 2) - reach, -SLIDE_PAD, reach * 2, plan.h + SLIDE_PAD);
  c.clip();
  pole(c, plan);
  for (const line of turns(plan, false)) trough(c, plan, line);
  c.restore();
}

function bake(scene: Phaser.Scene, plan: SlidePlan, part: string, draw: (c: C) => void): string {
  const [w, h] = [plan.w + SLIDE_PAD * 2, plan.h + plan.pool + SLIDE_PAD * 2];
  return canvasTexture(scene, `slide-${plan.shape}-${part}-${Math.round(w)}x${Math.round(h)}`, w, h, (c) => {
    c.translate(SLIDE_PAD, SLIDE_PAD);
    draw(c);
  });
}

/** The whole slide as one picture. Its top left corner is SLIDE_PAD above and left of the plan. */
export const slideTexture = (scene: Phaser.Scene, plan: SlidePlan): string =>
  bake(scene, plan, 'all', (c) => {
    paintBack(c, plan);
    if (plan.shape === 'tunnel') paintCover(c, plan);
    poolFront(c, plan);
  });

/** The slide in layers, so the rider can pass between them. */
export const slideLayers = (scene: Phaser.Scene, plan: SlidePlan): { back: string; cover: string | null; front: string } => ({
  back: bake(scene, plan, 'back', (c) => paintBack(c, plan)),
  cover: plan.shape === 'spiral' || plan.shape === 'tunnel' ? bake(scene, plan, 'cover', (c) => paintCover(c, plan)) : null,
  front: bake(scene, plan, 'front', (c) => poolFront(c, plan)),
});

/** A quiet recess in the wall behind each slide, so eight busy shapes stay apart. */
export const alcoveTexture = (scene: Phaser.Scene, w: number, h: number, colour: number): string =>
  canvasTexture(scene, `slide-alcove-${Math.round(w)}x${Math.round(h)}-${colour}`, w, h, (c) => {
    roundRect(c, 1.5, 1.5, w - 3, h - 3, 16);
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, mix(colour, 0x1a1746, 0.72), 0.95], [0.6, mix(colour, 0x1a1746, 0.84), 0.92], [1, 0x1a1746, 0.92]]);
    c.fill();
    c.strokeStyle = css(mix(colour, 0x1a1746, 0.35));
    c.lineWidth = 2;
    c.stroke();
  });
