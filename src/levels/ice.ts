/**
 * World 1, the Ice world. The first world, so it is gentle: each idea appears somewhere safe before
 * it appears near a hazard. Coin ids starting "m" lie on the main path, "o" are optional extras.
 */
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, LevelData } from './types';

const GROUND = 420;
const DIP = 478; // floor of the safe dips: an easy jump back up
const DIRT = 200;

type Point = [number, number];

const row = (x0: number, y: number, count: number, step = 36): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });

/** A small surprise: coins laid out as a tiny six-armed snowflake, all within a jump of the ground. */
const snowflake = (x: number, y: number): Point[] => {
  const points: Point[] = [[x, y]];
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3;
    points.push([Math.round(x + Math.cos(angle) * 36), Math.round(y + Math.sin(angle) * 36)]);
  }
  return points;
};

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. Arrival
  ...row(350, 396, 2, 50),
  ...arc(490, 610, 352, 26, 3),
  // 2. First ice
  ...row(1070, 396, 2, 380),
  // 3. First ice bridges
  ...row(2168, 390, 2, 76), // over the dip
  ...arc(2690, 2900, 384, 44, 5), // over the first real pit
  // 4. The moving platform
  ...row(3460, 372, 3, 80), // ride through these
  // 5. Helpers on ice
  ...arc(4580, 4820, 384, 28, 3),
  ...arc(5050, 5230, 384, 28, 3),
  // 6. Icicles
  ...row(5570, 396, 1),
  ...row(6200, 396, 1),
  // 7. The forest
  ...row(6700, 396, 1),
  ...row(7330, 396, 3, 44), // inside the house
  ...row(7660, 396, 3),
  ...row(7960, 396, 3),
  ...row(8255, 454, 3), // down in the snowy hollow
  // 8. Combinations
  ...arc(8500, 8740, 384, 40, 7),
  ...row(8800, 396, 3),
  ...arc(8985, 9215, 350, 30, 5), // across the swing
  ...row(9280, 396, 3),
  ...row(9560, 396, 4, 40),
  ...arc(9820, 10020, 348, 48, 6),
  // 9. To the tall building
  ...row(10220, 396, 8, 44),
  ...row(10580, 396, 4, 44),
];

const optional: Point[] = [
  ...row(100, 396, 1), // a clue behind the pine grove
  ...snowflake(1840, 335),
  // The house roof and the lookout above it
  ...row(7340, 228, 6, 32),
  ...row(7665, 166, 4, 28),
  // High above the chain of bridges
  ...row(8520, 262, 5, 34),
  // The rope ledge
  ...row(9475, 172, 5, 30),
  ...row(9475, 134, 5, 30),
  ...row(9700, 312, 3, 30),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // Past the helper, to the snowy hollow
  m0: [8152, 396], m4: [8180, 396], m5: [8208, 396],
  // The flat before the cracking bridges
  m10: [8385, 396], m12: [8421, 396], m15: [8457, 396],
  // A jump arc on the last ice
  m19: [9390, 384], m22: [9425, 354], o8: [9460, 344], o10: [9495, 354], o11: [9530, 384],
  // Before the helper on the ice
  m26: [9716, 396], m28: [9752, 396], m30: [9788, 396],
  // Towards the tall building
  o13: [10124, 396], o15: [10156, 396], o17: [10188, 396],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

export const iceWorld: LevelData = {
  name: NAMES.worlds.ice,
  kind: 'world',
  theme: 'ice',
  width: 10900,
  height: 540,
  spawn: { x: 220, y: GROUND },
  platforms: [
    // 1. Arrival
    { x: 0, y: GROUND, w: 900, h: DIRT, style: 'ground' },
    { x: 520, y: 380, w: 80, h: 40, style: 'block' },
    // 2. First ice, with a low ice block to bump into at the far end
    { x: 900, y: GROUND, w: 760, h: DIRT, style: 'ground', surface: 'ice' },
    { x: 1660, y: GROUND, w: 440, h: DIRT, style: 'ground' },
    { x: 1630, y: 390, w: 30, h: 30, style: 'block', surface: 'ice' },
    // 3. A safe dip, then a real pit
    { x: 2100, y: DIP, w: 210, h: DIRT, style: 'ground' },
    { x: 2310, y: GROUND, w: 390, h: DIRT, style: 'ground' },
    { x: 2880, y: GROUND, w: 520, h: DIRT, style: 'ground' },
    // 4 and 5. Past the mover, then the helpers' ice floor
    { x: 3700, y: GROUND, w: 800, h: DIRT, style: 'ground' },
    { x: 4500, y: GROUND, w: 800, h: DIRT, style: 'ground', surface: 'ice' },
    // 6. Icicles: one alone on snow, then two over ice
    { x: 5300, y: GROUND, w: 600, h: DIRT, style: 'ground' },
    { x: 5900, y: GROUND, w: 420, h: DIRT, style: 'ground', surface: 'ice' },
    // 7. The frosted pine forest, with a snowy hollow on the far side
    { x: 6320, y: GROUND, w: 1900, h: DIRT, style: 'ground' },
    { x: 8220, y: DIP, w: 140, h: DIRT, style: 'ground' },
    { x: 8360, y: GROUND, w: 110, h: DIRT, style: 'ground' },
    // 8. Combinations
    { x: 8750, y: GROUND, w: 200, h: DIRT, style: 'ground' },
    { x: 9250, y: GROUND, w: 850, h: DIRT, style: 'ground', surface: 'ice' },
    // 9. The tall building
    { x: 10100, y: GROUND, w: 800, h: DIRT, style: 'ground' },
  ],
  oneWay: [
    // The high route past the moving platform
    { x: 2960, y: 338, w: 110, h: 20, style: 'slab', surface: 'ice' },
    { x: 3125, y: 268, w: 110, h: 20, style: 'slab', surface: 'ice' },
    { x: 3290, y: 208, w: 130, h: 20, style: 'slab', surface: 'ice' },
    { x: 3480, y: 208, w: 130, h: 20, style: 'slab', surface: 'ice' },
    { x: 3660, y: 228, w: 120, h: 20, style: 'slab', surface: 'ice' },
    { x: 3885, y: 328, w: 160, h: 20, style: 'slab', surface: 'ice' },
    // A side ledge for the chimes, before the sign that starts the helpers' stretch
    { x: 4060, y: 328, w: 210, h: 20, style: 'slab' },
    // A way over the helpers for anyone who would rather not meet them
    { x: 4625, y: 318, w: 140, h: 20, style: 'slab' },
    { x: 5080, y: 318, w: 130, h: 20, style: 'slab' },
    { x: 5725, y: 326, w: 110, h: 20, style: 'slab' },
    // Steps up to the house roof, and a lookout beyond it
    { x: 7150, y: 338, w: 100, h: 20, style: 'stone' },
    { x: 7640, y: 192, w: 130, h: 20, style: 'slab' },
    // Maya's nook past the house, one jump up (it is also a way over the helper below)
    { x: 7780, y: 328, w: 130, h: 20, style: 'slab' },
    // Above the chain of bridges
    { x: 8370, y: 342, w: 80, h: 20, style: 'slab' },
    { x: 8500, y: 288, w: 190, h: 20, style: 'slab', surface: 'ice' },
    // The rope ledge
    { x: 9445, y: 200, w: 190, h: 20, style: 'slab', surface: 'ice' },
  ],
  coins,
  hazards: [],
  helpers: [
    { x1: 4580, x2: 4830, y: GROUND, speed: 0.7 }, // the first: slow, with lots of room
    { x1: 5060, x2: 5220, y: GROUND, speed: 0.8 },
    { x1: 6800, x2: 6990, y: GROUND, speed: 0.7 }, // forest lookouts
    { x1: 7935, x2: 8120, y: GROUND, speed: 0.8 },
    { x1: 9850, x2: 9990, y: GROUND, speed: 0.8 },
  ],
  ladders: [],
  ropes: [{ x: 9420, topY: 170, bottomY: GROUND }],
  crumbling: [
    { id: 'dip1', x: 2100, y: GROUND, w: 105 },
    { id: 'dip2', x: 2205, y: GROUND, w: 105 },
    { id: 'pit1', x: 2700, y: GROUND, w: 90 },
    { id: 'pit2', x: 2790, y: GROUND, w: 90 },
    { id: 'chain1', x: 8470, y: GROUND, w: 94 },
    { id: 'chain2', x: 8564, y: GROUND, w: 93 },
    { id: 'chain3', x: 8657, y: GROUND, w: 93 },
  ],
  movers: [{ id: 'ferry', x: 3400, y: GROUND, w: 110, toX: 3590, toY: GROUND, speed: 70, pauseMs: 1200 }],
  swings: [{ id: 'swing1', pivotX: 9100, pivotY: 165, length: 236, w: 110, angle: 29, periodMs: 3800 }],
  traps: [
    { id: 'icicle1', kind: 'icicle', x: 5640, y: 196, floorY: GROUND, idleMs: 2400 },
    { id: 'icicle2', kind: 'icicle', x: 6120, y: 196, floorY: GROUND, idleMs: 2200 },
    { id: 'icicle3', kind: 'icicle', x: 6330, y: 196, floorY: GROUND, idleMs: 2200, offsetMs: 1700 },
    { id: 'burst1', kind: 'snowBurst', x: 7080, y: GROUND, idleMs: 2200 },
    { id: 'icicle4', kind: 'icicle', x: 10070, y: 196, floorY: GROUND, idleMs: 2200, offsetMs: 1500 },
  ],
  decor: [
    // 1. Arrival: a little grove hides the first portal spot
    { kind: 'pine', x: 30, y: GROUND, scale: 1.5 },
    { kind: 'pine', x: 84, y: GROUND, scale: 1.2, flip: true },
    { kind: 'pine', x: 132, y: GROUND, scale: 0.9 },
    { kind: 'sign', x: 290, y: GROUND, text: `Welcome to ${NAMES.worlds.ice}!` },
    { kind: 'bush', x: 440, y: GROUND },
    { kind: 'birch', x: 660, y: GROUND },
    { kind: 'snowman', x: 760, y: GROUND },
    { kind: 'pine', x: 850, y: GROUND, scale: 0.9 },
    // 2. A frozen pond
    { kind: 'snowPile', x: 930, y: GROUND, scale: 1.2 },
    { kind: 'birch', x: 1120, y: GROUND, scale: 0.9 },
    { kind: 'bush', x: 1300, y: GROUND },
    { kind: 'birch', x: 1480, y: GROUND, flip: true },
    { kind: 'snowPile', x: 1700, y: GROUND, scale: 1.3 },
    { kind: 'pine', x: 1990, y: GROUND, scale: 1.2 },
    // 3.
    { kind: 'sign', x: 2040, y: GROUND, text: 'Thin ice! Keep moving' },
    { kind: 'pine', x: 2420, y: GROUND, scale: 1.1 },
    { kind: 'snowPile', x: 2490, y: GROUND },
    { kind: 'birch', x: 2620, y: GROUND },
    // 4.
    { kind: 'lampPost', x: 2930, y: GROUND },
    { kind: 'bush', x: 3200, y: GROUND, scale: 1.2 },
    { kind: 'lampPost', x: 3370, y: GROUND },
    { kind: 'lampPost', x: 3730, y: GROUND },
    { kind: 'pine', x: 3870, y: GROUND, scale: 1.3 },
    { kind: 'pine', x: 4100, y: GROUND },
    { kind: 'birch', x: 4210, y: GROUND, scale: 1.1 },
    { kind: 'snowman', x: 4300, y: GROUND, scale: 0.8, flip: true },
    // 5.
    { kind: 'sign', x: 4400, y: GROUND, text: `Look out for ${NAMES.helperSpecies}s` },
    { kind: 'snowPile', x: 4520, y: GROUND },
    { kind: 'birch', x: 4940, y: GROUND },
    { kind: 'snowPile', x: 5270, y: GROUND, scale: 1.2 },
    // 6.
    { kind: 'pine', x: 5380, y: GROUND, scale: 1.2 },
    { kind: 'bush', x: 5480, y: GROUND },
    { kind: 'pine', x: 5890, y: GROUND, scale: 0.9 },
    { kind: 'birch', x: 6430, y: GROUND },
    // 7. The forest
    { kind: 'grove', x: 6640, y: GROUND },
    { kind: 'grove', x: 6860, y: GROUND, flip: true },
    { kind: 'grove', x: 7080, y: GROUND },
    { kind: 'grove', x: 7300, y: GROUND, flip: true },
    { kind: 'grove', x: 7520, y: GROUND },
    { kind: 'grove', x: 7740, y: GROUND, flip: true },
    { kind: 'grove', x: 7960, y: GROUND },
    { kind: 'grove', x: 8140, y: GROUND, flip: true },
    { kind: 'lampPost', x: 6520, y: GROUND },
    { kind: 'sign', x: 6600, y: GROUND, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'pine', x: 6760, y: GROUND, scale: 1.4 },
    { kind: 'pine', x: 7030, y: GROUND, scale: 1.1, flip: true },
    { kind: 'lampPost', x: 7250, y: GROUND },
    { kind: 'lampPost', x: 7610, y: GROUND },
    { kind: 'pine', x: 7690, y: GROUND, scale: 1.3 },
    { kind: 'pine', x: 7960, y: GROUND, scale: 1.5, flip: true },
    { kind: 'snowPile', x: 8050, y: GROUND },
    { kind: 'bush', x: 8205, y: GROUND, scale: 1.3 }, // hides the hollow
    { kind: 'bush', x: 8385, y: GROUND, scale: 1.1, flip: true },
    // 8.
    { kind: 'lampPost', x: 8780, y: GROUND },
    { kind: 'pine', x: 8880, y: GROUND, scale: 1.2 },
    { kind: 'snowPile', x: 9280, y: GROUND },
    { kind: 'birch', x: 9530, y: GROUND },
    { kind: 'pine', x: 9860, y: GROUND, scale: 1.1 },
    // 9. A lamp-lit path to the tall building
    { kind: 'lampPost', x: 10170, y: GROUND },
    { kind: 'bush', x: 10290, y: GROUND },
    { kind: 'sign', x: 10400, y: GROUND, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'lampPost', x: 10520, y: GROUND },
    { kind: 'tower', x: 10700, y: GROUND },
    { kind: 'snowPile', x: 10570, y: GROUND },
    { kind: 'pine', x: 10860, y: GROUND, scale: 1.2 },
    // Two things to look for. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonFlag', x: 1561, y: GROUND },
    { kind: 'cinnamonSled', x: 5998, y: GROUND },
  ],
  companion: { x: 7845, y: 328 }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 2500, y: GROUND },
    { x: 3965, y: 328 },
    { x: 5430, y: GROUND },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // A snow globe on the first step of the high route sets off a shower over the snow below.
      id: 'ice-snowfall', kind: 'catch', name: 'Coin snowfall', skin: 'ice', powerUp: 'grip',
      x: 3015, y: 338, area: { x: 2950, w: 260, floorY: GROUND }, coins: 3,
    },
    {
      // Chimes over a quiet ledge past the moving platform.
      id: 'ice-chimes', kind: 'chime', name: 'Snow chimes', skin: 'ice', powerUp: 'shield',
      x: 4165, y: 328, chimes: [{ x: 4090, y: 228 }, { x: 4165, y: 228 }, { x: 4240, y: 228 }], coins: 3,
    },
  ],
  peek: [
    { x: 1250, y: 330, caption: 'Slippery ice ahead' },
    { x: 2795, y: 350, caption: 'Bridges that crack!' },
    { x: 6700, y: 300, caption: 'A frosty forest' },
    { x: 7430, y: 310, caption: "Find the thief's house" },
    { x: 10500, y: 260, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 7290, y: GROUND, w: 280, h: 140 }],
  stash: { x: 7490, y: GROUND },
  portalSpots: [
    { x: 75, y: GROUND }, // behind the pine grove at the very start
    { x: 9600, y: 200 }, // on the high ledge above the rope
    { x: 8290, y: DIP }, // in the snowy hollow past the forest
  ],
  levers: [],
  bridges: [],
  pits: [
    { x: 2700, w: 180 },
    { x: 3400, w: 300 },
    { x: 8470, w: 280 },
    { x: 8950, w: 300 },
  ],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 430 },
  ],
};
