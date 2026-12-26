/** A compact ice world with every element close together, for the playtest. */
import { NAMES } from '../names';
import type { CoinData, LevelData } from './types';

const GROUND = 420;
const DIRT = 200;

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 30): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

const coinPoints: Point[] = [
  ...row(170, 396, 4),
  ...row(380, 396, 14, 36), // on the ice
  ...row(935, 390, 7), // over the crumbling bridge
  ...row(1140, 396, 3),
  ...row(1420, 396, 6),
  ...row(1700, 376, 7), // over the moving platform
  ...row(1970, 396, 4),
  ...row(2150, 340, 6), // over the swing
  ...row(2380, 396, 3),
  ...row(2510, 216, 4, 28), // rope ledge
  ...row(2510, 178, 4, 28),
  ...row(2720, 396, 4), // inside the house
  ...row(2720, 240, 7), // on the roof
  ...row(2990, 396, 3),
  ...row(3110, 228, 4), // above the lift
  ...row(3230, 396, 16, 36),
  ...row(3250, 356, 14, 36),
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `t${i}`, x, y }));

export const testWorld: LevelData = {
  name: NAMES.worlds.ice,
  kind: 'world',
  theme: 'ice',
  width: 6400, // a storm 2000 wide from 4420 must not fit (tests/levels.test.ts)
  height: 540,
  spawn: { x: 90, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 320, h: DIRT, style: 'ground' },
    { x: 320, y: GROUND, w: 600, h: DIRT, style: 'ground', surface: 'ice' },
    { x: 1130, y: GROUND, w: 520, h: DIRT, style: 'ground' },
    { x: 1950, y: GROUND, w: 130, h: DIRT, style: 'ground' },
    { x: 2360, y: GROUND, w: 1540, h: DIRT, style: 'ground' },
    // The Desert effects, past the far end: a gap filled with quicksand, then a windy stretch with a rock.
    { x: 3900, y: GROUND, w: 200, h: DIRT, style: 'ground' },
    { x: 4300, y: GROUND, w: 700, h: DIRT, style: 'ground' },
    { x: 4540, y: GROUND - 56, w: 44, h: 56, style: 'stone' },
    { x: 5000, y: GROUND, w: 1400, h: DIRT, style: 'ground' }, // room for the secrets
  ],
  oneWay: [{ x: 2485, y: 240, w: 130, h: 20, style: 'slab', surface: 'ice' }],
  coins,
  hazards: [{ x: 3840, y: GROUND - 18, w: 48, h: 18 }],
  helpers: [{ x1: 1470, x2: 1560, y: GROUND, speed: 1 }],
  ladders: [],
  ropes: [{ x: 2460, topY: 210, bottomY: GROUND }],
  crumbling: [
    { id: 'ice1', x: 920, y: GROUND, w: 105 },
    { id: 'ice2', x: 1025, y: GROUND, w: 105 },
  ],
  movers: [
    { id: 'ferry', x: 1650, y: GROUND, w: 96, toX: 1854, toY: GROUND, speed: 80, pauseMs: 900 },
    { id: 'lift', x: 3100, y: GROUND - 20, w: 96, toX: 3100, toY: 250, speed: 60, pauseMs: 900 },
  ],
  swings: [{ id: 'swing1', pivotX: 2220, pivotY: 190, length: 215, w: 96, angle: 30, periodMs: 3600 }],
  traps: [
    { id: 'icicle1', kind: 'icicle', x: 1230, y: 250, floorY: GROUND },
    { id: 'burst1', kind: 'snowBurst', x: 1340, y: GROUND, offsetMs: 1400 },
  ],
  decor: [
    { kind: 'pine', x: 40, y: GROUND, scale: 1.2 },
    { kind: 'sign', x: 290, y: GROUND },
    { kind: 'snowPile', x: 720, y: GROUND },
    { kind: 'birch', x: 1160, y: GROUND },
    { kind: 'bush', x: 1400, y: GROUND },
    { kind: 'lampPost', x: 1990, y: GROUND },
    { kind: 'pine', x: 2400, y: GROUND },
    { kind: 'pine', x: 2620, y: GROUND, scale: 1.3 },
    { kind: 'tree', x: 2990, y: GROUND },
    { kind: 'pine', x: 3040, y: GROUND, scale: 0.8, flip: true },
    { kind: 'pine', x: 3420, y: GROUND, scale: 1.4 },
    { kind: 'snowPile', x: 3560, y: GROUND, scale: 1.2 },
    { kind: 'birch', x: 3660, y: GROUND },
    { kind: 'lampPost', x: 3760, y: GROUND },
  ],
  houses: [{ x: 2690, y: GROUND, w: 240, h: 132 }],
  stash: { x: 2870, y: GROUND },
  portalSpots: [
    { x: 700, y: GROUND },
    { x: 2550, y: 240 },
    { x: 3700, y: GROUND },
  ],
  quicksand: [{ id: 'sand1', x: 4100, y: GROUND, w: 200, depth: 40 }],
  storms: [{ id: 'storm1', x: 4420, w: 480, direction: 1, idleMs: 3000, warnMs: 1800, activeMs: 3500 }],
  secrets: [
    {
      id: 'test-chimes', kind: 'chime', name: 'Gate chimes', skin: 'ice',
      x: 5320, y: GROUND, chimes: [{ x: 5230, y: 318 }, { x: 5320, y: 318 }, { x: 5410, y: 318 }],
    },
    { id: 'test-shower', kind: 'catch', name: 'Coin shower', x: 5720, y: GROUND, area: { x: 5620, w: 260, floorY: GROUND } },
    {
      id: 'test-trail', kind: 'trail', name: 'Star trail', skin: 'ice', x: 6060, y: GROUND,
      path: [{ x: 6130, y: 398 }, { x: 6190, y: 398 }, { x: 6250, y: 340 }, { x: 6310, y: 398 }, { x: 6370, y: 398 }],
    },
  ],
  levers: [],
  bridges: [],
  pits: [
    { x: 920, w: 210 },
    { x: 1650, w: 300 },
    { x: 2080, w: 280 },
  ],
  hints: [],
};
