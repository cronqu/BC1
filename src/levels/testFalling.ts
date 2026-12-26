/**
 * A small Falling world for the playtest: ledges in a zigzag with three drops between them.
 * The first drop has only coins, the second crumbling pieces and one-way platforms, the third a helper.
 */
import { NAMES } from '../names';
import type { CoinData, LevelData, Platform } from './types';

// The tops of the four ledges, from the start downwards.
const A = 420;
const B = 1180;
const C = 2380;
const D = 3340;

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 34): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);
/** Coins one under another, to glide through. */
const fall = (x: number, y0: number, count: number, step = 70): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x, y0 + i * step]);

const coinPoints: Point[] = [
  ...row(150, A - 24, 10),
  // Drop 1: a trail to learn gliding with.
  ...fall(690, A + 110, 4),
  ...fall(780, A + 390, 5),
  ...row(900, B - 24, 12),
  ...row(1260, B - 24, 12),
  // Drop 2: above the pieces and platforms.
  ...row(1890, 1360, 3), ...row(2130, 1500, 3), ...row(1950, 1640, 3), ...row(2170, 1780, 3), ...row(1880, 1920, 3),
  // The rest ledge.
  ...row(1100, C - 24, 20, 40),
  // Drop 3.
  ...row(800, 2500, 3), ...row(430, 2860, 3), ...row(680, 3040, 3),
  // The last ledge.
  ...row(330, D - 24, 14, 36),
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `f${i}`, x, y }));

const ledge = (x: number, y: number, w: number, h = 100): Platform => ({ x, y, w, h, style: 'ground' });
const wall = (x: number, y: number, h: number): Platform => ({ x, y, w: 60, h, style: 'stone' });
const step = (x: number, y: number, w = 160): Platform => ({ x, y, w, h: 20, style: 'slab' });

export const testFalling: LevelData = {
  name: NAMES.worlds.falling,
  kind: 'world',
  theme: 'countryside', // stands in until the sky theme is ready
  width: 2400,
  height: 3460,
  spawn: { x: 90, y: A },
  glide: true,
  drops: [
    { id: 'first', x: 600, y: A, w: 520, h: B - A, restart: { x: 500, y: A } },
    { id: 'long', x: 1800, y: B, w: 540, h: C - B, restart: { x: 1700, y: B } },
    { id: 'guarded', x: 360, y: C, w: 540, h: D - C, restart: { x: 1000, y: C } },
  ],
  platforms: [
    // The start is a cliff: its face is the left side of the first drop.
    ledge(0, A, 600, 660),
    ledge(600, B, 1200),
    // The sides of the second drop. Its left side stops above the rest ledge, to leave a way through.
    wall(1740, B + 100, C - B - 200),
    wall(2340, B - 200, C - B + 200),
    ledge(900, C, 1500),
    // The sides of the third drop.
    wall(300, C - 180, D - C + 80),
    wall(900, C + 100, D - C - 100),
    ledge(0, D, 960, 120),
  ],
  oneWay: [
    step(1840, 1400), step(1900, 1680), step(1830, 1960), step(2170, 2240, 150),
    // Drop 3: a still platform to come back to, then the helper's.
    step(790, 2690, 100),
    step(420, 2760, 300),
    step(380, 2920, 140), step(640, 3080),
  ],
  crumbling: [
    { id: 'crust1', x: 2100, y: 1540, w: 120 },
    { id: 'crust2', x: 2140, y: 1820, w: 120 },
    { id: 'crust3', x: 2050, y: 2100, w: 120 },
    { id: 'crust4', x: 780, y: 2520, w: 110 }, // on the way to the helper, to see it come back
  ],
  coins,
  hazards: [],
  helpers: [{ x1: 460, x2: 690, y: 2760, speed: 1 }],
  ladders: [],
  decor: [
    { kind: 'sign', x: 530, y: A },
    { kind: 'oak', x: 40, y: A },
    { kind: 'hedge', x: 1500, y: B },
    { kind: 'appleTree', x: 1650, y: B },
    { kind: 'haystack', x: 1500, y: C },
    { kind: 'flowerBed', x: 2150, y: C },
    { kind: 'oak', x: 30, y: D },
  ],
  houses: [{ x: 60, y: D, w: 210, h: 132 }],
  stash: { x: 230, y: D },
  portalSpots: [
    { x: 1400, y: B },
    { x: 1900, y: C },
    { x: 620, y: D },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 165, y: D - 90, caption: "Find the thief's house" },
    { x: 1500, y: C - 90, caption: 'Glide down the drops' },
    { x: 860, y: A + 200 },
  ],
};
