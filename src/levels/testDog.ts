/**
 * Development playtests for Maya mode (test:dog-*): small "worlds" with the waiting dog near the start.
 *  flat: helpers, spikes, a snow puff, an icicle, quicksand, a storm, a pit and a house.
 *  dark: ghosts in the dark.
 *  ladders: a ladder, a rope, a swing, a moving platform, a sliding and a rolling ladder, and pits.
 *  cube: one turning room.
 *  fall: a gliding drop with a helper in it.
 */
import { NAMES } from '../names';
import type { CoinData, LevelData, Platform } from './types';

const G = 420;

/** Enough coins for a world, two rows from x0, well away from where the checks walk. */
const bank = (x0: number, floor: number): CoinData[] =>
  Array.from({ length: 104 }, (_, i) => ({ id: `d${i}`, x: x0 + (i % 52) * 24, y: floor - (i < 52 ? 24 : 60) }));

const spots = (x0: number, y: number): { x: number; y: number }[] => [0, 90, 180].map((dx) => ({ x: x0 + dx, y }));

const ground = (x: number, w: number, y = G, h = 200): Platform => ({ x, y, w, h, style: 'ground' });
const ledge = (x: number, y: number, w: number): Platform => ({ x, y, w, h: 20, style: 'slab' });

const empty = { oneWay: [], hazards: [], helpers: [], ladders: [], levers: [], bridges: [], pits: [], hints: [] };

const flat: LevelData = {
  ...empty,
  name: NAMES.worlds.normal,
  kind: 'world',
  theme: 'meadow',
  width: 5200,
  height: 540,
  spawn: { x: 120, y: G },
  companion: { x: 420, y: G },
  platforms: [ground(0, 1650), ground(1790, 460), ground(2360, 2840)],
  helpers: [
    { x1: 620, x2: 740, y: G },
    { x1: 850, x2: 950, y: G },
    { x1: 1060, x2: 1140, y: G },
    { x1: 2500, x2: 2600, y: G },
    { x1: 3220, x2: 3300, y: G },
  ],
  hazards: [{ x: 1220, y: G - 18, w: 48, h: 18 }],
  traps: [
    { id: 'puff', kind: 'snowBurst', x: 1360, y: G, idleMs: 400, activeMs: 2000 },
    { id: 'drip', kind: 'icicle', x: 1500, y: 240, floorY: G, idleMs: 400 },
  ],
  quicksand: [{ id: 'sand', x: 1650, y: G, w: 140, depth: 34 }],
  storms: [{ id: 'wind', x: 1850, w: 300, direction: -1, idleMs: 600, activeMs: 3000 }],
  pits: [{ x: 2250, w: 110 }],
  houses: [{ x: 2800, y: G, w: 210, h: 132 }],
  stash: { x: 2930, y: G },
  portalSpots: spots(3500, G),
  coins: bank(3850, G),
  decor: [
    { kind: 'sign', x: 250, y: G, text: 'Meet Maya' },
    { kind: 'oak', x: 40, y: G },
    { kind: 'bush', x: 560, y: G },
  ],
};

const dark: LevelData = {
  ...empty,
  name: NAMES.worlds.scary,
  kind: 'world',
  theme: 'spooky',
  width: 3700,
  height: 540,
  spawn: { x: 120, y: G },
  companion: { x: 420, y: G },
  platforms: [ground(0, 3700)],
  dark: {
    lanterns: [{ id: 'start', x: 170, y: G }],
    lights: [{ x: 420, y: 370, radius: 130, warmth: 0.6 }, { x: 2100, y: 360, radius: 130 }, { x: 2270, y: 360, radius: 150 }],
  },
  ghosts: [
    { id: 'near', x: 700, y: G, toX: 780, variant: 0 },
    { id: 'faded', x: 1000, y: G, variant: 1, hiddenMs: 60000 },
    { id: 'far', x: 1300, y: G, toX: 1420, variant: 2, offsetMs: 900 },
  ],
  stash: { x: 2100, y: G },
  portalSpots: spots(2140, G),
  coins: bank(2400, G),
};

const L = 620; // the ladder fixture's street

const ladders: LevelData = {
  ...empty,
  name: NAMES.worlds.ladder,
  kind: 'world',
  theme: 'rung',
  width: 4600,
  height: 720,
  spawn: { x: 120, y: L },
  companion: { x: 420, y: L },
  platforms: [ground(0, 1700, L, 100), ground(2020, 680, L, 100), ground(2820, 1780, L, 100)],
  oneWay: [ledge(640, L - 180, 220), ledge(2360, L - 130, 100), ledge(2572, L - 130, 100)],
  ladders: [{ x: 700, topY: L - 180, bottomY: L }],
  ropes: [{ x: 1000, topY: L - 220, bottomY: L }],
  swings: [{ id: 'swing', pivotX: 1300, pivotY: L - 270, length: 200, w: 120, angle: 26, periodMs: 3200 }],
  movers: [{ id: 'ferry', x: 1700, y: L, w: 100, toX: 1920, toY: L, speed: 80, pauseMs: 900 }],
  slidingLadders: [{ id: 'slider', x: 2220, toX: 2400, topY: L - 130, bottomY: L, travelMs: 2200, pauseMs: 2000 }],
  retractingLadders: [{ id: 'roller', x: 2560, topY: L - 130, bottomY: L, outMs: 6000 }],
  helpers: [{ x1: 780, x2: 840, y: L - 180 }],
  pits: [{ x: 1700, w: 320 }, { x: 2700, w: 120 }],
  stash: { x: 3100, y: L },
  portalSpots: spots(3200, L),
  coins: bank(3330, L),
};

const CELL = 52;
const ROOM_X = 620;

const cube: LevelData = {
  ...empty,
  name: NAMES.worlds.cube,
  kind: 'world',
  theme: 'meadow',
  width: 3600,
  height: 540,
  spawn: { x: 120, y: G },
  companion: { x: 420, y: G },
  platforms: [ground(0, ROOM_X), ground(ROOM_X + 9 * CELL, 3600 - ROOM_X - 9 * CELL)],
  cubeRooms: [
    {
      id: 'dogRoom',
      x: ROOM_X,
      y: G - 8 * CELL,
      layout: [
        '#######.#',
        '#....#o.#',
        '#...#...#',
        '##......#',
        '#.#.>.#.#',
        '#...o..##',
        '#...##..#',
        '.o.#..o.#',
        '#########',
      ],
    },
  ],
  stash: { x: 1900, y: G },
  portalSpots: spots(2000, G),
  coins: bank(2300, G),
};

// The falling strip: a ledge, a drop, and the ground below.
const A = 420;
const B = 1180;

const fall: LevelData = {
  ...empty,
  name: NAMES.worlds.falling,
  kind: 'world',
  theme: 'countryside',
  width: 3000,
  height: 1320,
  spawn: { x: 120, y: A },
  companion: { x: 360, y: A },
  glide: true,
  drops: [{ id: 'strip', x: 600, y: A, w: 520, h: B - A, restart: { x: 500, y: A } }],
  platforms: [ground(0, 600, A, 660), ground(600, 2400, B, 100)],
  oneWay: [ledge(640, 800, 300)],
  helpers: [{ x1: 720, x2: 860, y: 800 }],
  stash: { x: 1800, y: B },
  portalSpots: spots(1900, B),
  coins: bank(1600, B),
};

export const testDogLevels: Record<string, LevelData> = {
  'test:dog-flat': flat,
  'test:dog-dark': dark,
  'test:dog-ladders': ladders,
  'test:dog-cube': cube,
  'test:dog-fall': fall,
};
