/**
 * A small Scary world for the playtest, left to right: a lit start, a dark walk along a coin trail, an
 * unlit lantern, one ghost on open ground beside a lantern, a trap and spikes and a gap in the dark, two
 * ghosts with a lantern between them, a secret that gives the big lantern, and the thief's house.
 */
import { NAMES } from '../names';
import type { CoinData, LevelData } from './types';

const G = 420;

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 36): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

const coinPoints: Point[] = [
  ...row(240, 396, 5, 40),
  ...row(470, 396, 12, 40), // the dark walk
  ...row(990, 396, 4),
  ...row(1150, 396, 5, 30),
  ...row(1470, 396, 4),
  ...row(1610, 396, 2),
  [2150, 330], [2190, 312], [2230, 330], // over the gap
  ...row(2360, 396, 8),
  ...row(2680, 396, 8),
  ...row(2980, 396, 3, 24),
  ...row(3480, 396, 4),
  ...row(3470, 240, 6), // on the roof
  ...row(3720, 396, 16, 30),
  ...row(3720, 356, 16, 30),
  ...row(3720, 316, 8, 30),
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `s${i}`, x, y }));

export const testScary: LevelData = {
  name: NAMES.worlds.scary,
  kind: 'world',
  theme: 'spooky',
  width: 4300,
  height: 540,
  spawn: { x: 90, y: G },
  platforms: [
    { x: 0, y: G, w: 2140, h: 200, style: 'ground' },
    { x: 2240, y: G, w: 2060, h: 200, style: 'ground' },
  ],
  oneWay: [],
  coins,
  hazards: [{ x: 1920, y: G - 18, w: 48, h: 18 }],
  helpers: [],
  ladders: [],
  traps: [{ id: 'puff', kind: 'snowBurst', x: 1730, y: G, offsetMs: 400 }],
  dark: {
    lanterns: [
      { id: 'start', x: 170, y: G },
      { id: 'walk', x: 720, y: G, lit: false },
      { id: 'beside', x: 1440, y: G },
      { id: 'haven', x: 2660, y: G },
    ],
    lights: [
      { x: 1000, y: 330, radius: 120, warmth: 0.3 }, // portal spot
      { x: 3555, y: 340, radius: 170, warmth: 1 }, // the thief's house
      { x: 3900, y: 340, radius: 130 }, // portal spot
    ],
  },
  ghosts: [
    { id: 'sheet', x: 1160, y: G, toX: 1240, variant: 0 },
    { id: 'bow', x: 2380, y: G, toX: 2540, variant: 1, offsetMs: 600 },
    { id: 'hat', x: 2940, y: G, toX: 2780, variant: 2, offsetMs: 1800 },
  ],
  decor: [
    { kind: 'sign', x: 310, y: G, text: 'Follow the coins' },
    { kind: 'tree', x: 40, y: G },
    { kind: 'bush', x: 860, y: G },
    { kind: 'fence', x: 1330, y: G },
    { kind: 'bush', x: 2320, y: G },
    { kind: 'tree', x: 3380, y: G, scale: 1.1 },
    { kind: 'bush', x: 4220, y: G },
  ],
  houses: [{ x: 3450, y: G, w: 210, h: 132 }],
  stash: { x: 3560, y: G },
  portalSpots: [
    { x: 1000, y: G },
    { x: 2585, y: G },
    { x: 3900, y: G },
  ],
  secrets: [
    {
      id: 'scary-test-trail',
      kind: 'trail',
      name: 'Moon trail',
      x: 3060,
      y: G,
      powerUp: 'bigLantern',
      path: [{ x: 3120, y: 396 }, { x: 3160, y: 396 }, { x: 3200, y: 396 }, { x: 3240, y: 396 }, { x: 3280, y: 396 }],
    },
  ],
  levers: [],
  bridges: [],
  pits: [{ x: 2140, w: 100 }],
  hints: [],
  peek: [
    { x: 3555, y: 330, caption: "Find the thief's house" },
    { x: 2660, y: 330, caption: 'Lanterns keep ghosts away' },
    { x: 720, y: 330 },
  ],
};
