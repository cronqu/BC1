import type { CoinData, LevelData } from './types';

// Heights: GROUND is the main walking surface. The space below it is where the touch buttons sit.
const GROUND = 420;
const DIRT = 200; // ground thickness, reaching past the bottom of the screen

type Point = [number, number];

/** Evenly spaced coins from x0, all at one height. */
const row = (x0: number, y: number, count: number, step = 34): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });

const coinPoints: Point[] = [
  // 1. Flat start
  ...row(200, 396, 8, 34),
  // 2. Steps and the safe ditch
  ...row(498, 352, 2, 44),
  ...row(584, 312, 2, 34),
  ...row(668, 352, 2, 44),
  ...row(760, 396, 3),
  ...row(926, 454, 3, 32),
  ...arc(910, 1000, 372, 30, 4),
  // 3. Floating platforms and the high route
  ...row(1116, 304, 4),
  ...row(1276, 304, 4),
  ...row(1192, 216, 4),
  ...row(1372, 184, 4),
  ...row(1070, 396, 6, 48),
  // 4. The pit
  ...arc(1420, 1560, 372, 70, 5),
  // 5. Spikes
  ...row(1610, 396, 3),
  ...arc(1716, 1824, 356, 50, 4),
  ...row(1870, 396, 5),
  // 6. Ladder and terrace
  [2150, 300],
  [2150, 250],
  ...row(2196, 166, 9),
  ...row(2196, 128, 9),
  ...row(2200, 396, 7, 44),
  // 7. Patrolling helper
  ...row(2640, 396, 3),
  ...arc(2790, 2990, 340, 40, 6),
  ...row(3040, 396, 4),
  // 8. Lever, bridge and bonus island
  ...row(3170, 396, 2, 40),
  ...row(3346, 306, 3, 28),
  ...row(3460, 276, 7, 34),
  ...row(3720, 256, 5),
  ...row(3720, 220, 5),
  // 9. Home stretch
  ...row(3760, 396, 8, 36),
];

const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

export const practiceYard: LevelData = {
  name: 'Practice Yard',
  kind: 'practice',
  theme: 'meadow',
  width: 4200,
  height: 540,
  spawn: { x: 90, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 900, h: DIRT, style: 'ground' },
    { x: 480, y: 380, w: 80, h: 40, style: 'block' },
    { x: 560, y: 340, w: 90, h: 80, style: 'block' },
    { x: 650, y: 380, w: 80, h: 40, style: 'block' },
    { x: 900, y: 478, w: 110, h: DIRT, style: 'ground' }, // low gap, safe to fail
    { x: 1010, y: GROUND, w: 400, h: DIRT, style: 'ground' },
    { x: 1530, y: GROUND, w: 2670, h: DIRT, style: 'ground' }, // pit before this
  ],
  oneWay: [
    { x: 1100, y: 328, w: 120, h: 20, style: 'slab' },
    { x: 1260, y: 328, w: 120, h: 20, style: 'slab' },
    { x: 1180, y: 240, w: 120, h: 20, style: 'slab' },
    { x: 1360, y: 208, w: 130, h: 20, style: 'slab' },
    { x: 2130, y: 190, w: 370, h: 22, style: 'stone' }, // terrace
    { x: 3330, y: 330, w: 90, h: 20, style: 'slab' }, // step up to the bridge
    { x: 3700, y: 280, w: 170, h: 22, style: 'stone' }, // bonus island
  ],
  coins,
  hazards: [{ x: 1735, y: GROUND - 18, w: 72, h: 18 }],
  helpers: [{ x1: 2760, x2: 3010, y: GROUND }],
  ladders: [{ x: 2150, topY: 190, bottomY: GROUND }],
  levers: [{ id: 'lever1', x: 3260, y: GROUND, opens: 'bridge1' }],
  bridges: [{ id: 'bridge1', x: 3430, y: 300, w: 270, h: 16 }],
  pits: [{ x: 1410, w: 120 }],
  decor: [
    { kind: 'tree', x: 40, y: GROUND },
    { kind: 'bush', x: 420, y: GROUND },
    { kind: 'tree', x: 1080, y: GROUND, scale: 0.85 },
    { kind: 'bush', x: 1680, y: GROUND },
    { kind: 'birch', x: 2090, y: GROUND },
    { kind: 'sign', x: 2600, y: GROUND },
    { kind: 'tree', x: 3110, y: GROUND },
    { kind: 'bush', x: 3900, y: GROUND, scale: 1.2 },
    { kind: 'tree', x: 4170, y: GROUND },
  ],
  flag: { x: 4100, y: GROUND },
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 380 },
  ],
};
