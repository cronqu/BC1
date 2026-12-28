/**
 * The thief race in the Ice world: up a frosty tower. Four floors, each with its own move: skate along
 * the icy street and hop the gap, dodge the icicles and take the snow steps, ride the ice sled, and run
 * across the breaking ice bridge.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, TrapData, MoverData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

/** A wooden balcony: normal footing. */
const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
/** A glossy ice ledge: slow to stop. */
const ice = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block', surface: 'ice' });
const street = (x1: number, x2: number, surface: 'normal' | 'ice' = 'normal'): Platform => ({
  x: x1, y: GROUND, w: x2 - x1, h: 100, style: 'ground', surface,
});
/** A packed snow step standing on storey n: hop up it. */
const step = (x: number, n: number, h: number): Platform => ({ x, y: at(n) - h, w: 80, h, style: 'stone' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });
/** An icicle hanging under the ledge above storey n. */
const icicle = (id: string, x: number, n: number, offsetMs = 0): TrapData => ({
  id, kind: 'icicle', x, y: at(n) - 132, floorY: at(n), offsetMs,
});

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24], // on the first ice
  [740, at(1) - 24], [290, at(1) - 130], // past the icicles, and on the snow step
  [725, at(2) - 70], [1120, at(2) - 24], // over the sled's gap
  [870, at(3) - 24], [600, at(3) - 24], // on the ice bridge
  [420, at(4) - 24], [660, at(4) - 70], [940, at(4) - 24], [1080, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `i${i}`, x, y }));

// The platform that carries the climber over what is too wide to jump. The racers ride it too.
const sled: MoverData = { id: 'sled1', x: 560, y: at(2), w: 110, toX: 790, toY: at(2), speed: 150, pauseMs: 900 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false, above = 0): PathPoint => ({ x, y: at(n) - above, jump });
const on = (x: number, n: number, ride: MoverData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1085, 0),
  p(1250, 0, true), // over the pit
  p(1350, 0),
  p(1350, 1), // rope
  p(480, 1),
  p(370, 1, true, 50), // up the snow steps
  p(290, 1, true, 100),
  p(215, 2, true),
  p(530, 2),
  on(935, 2, sled), // too wide to jump
  p(1340, 2),
  p(1340, 3), // rope
  p(170, 3), // over the ice bridge
  p(170, 4), // rope
  p(585, 4),
  p(735, 4, true),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: icicles drip along here, with safe wood at both ends.
  wood(90, 420, 1), ice(420, 1000, 1), wood(1000, 1420, 1),
  // 2: the sled's gap.
  wood(90, 560, 2), ice(900, 1420, 2),
  // 3: the breaking ice bridge.
  ice(90, 715, 3), wood(1030, 1420, 3),
  // The roof.
  wood(90, 600, 4), ice(720, 1150, 4), wood(1150, 1420, 4),
];

export const iceRace: LevelData = {
  name: 'Frostfern Tower',
  kind: 'thiefRace',
  theme: 'ice',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    street(0, 500), street(500, 900, 'ice'), street(900, 1120), street(1230, 1500),
    step(330, 1, 50), step(250, 1, 100),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1350, 0), rope(1340, 2), rope(170, 3)],
  crumbling: [crumble('c3a', 715, 3), crumble('c3b', 820, 3), crumble('c3c', 925, 3)],
  movers: [sled],
  traps: [icicle('ic1', 940, 1), icicle('ic2', 560, 1, 1200)],
  decor: [
    { kind: 'pine', x: 40, y: GROUND, scale: 1.3 },
    { kind: 'snowPile', x: 320, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'birch', x: 1000, y: GROUND },
    { kind: 'pine', x: 1465, y: GROUND, scale: 1.1, flip: true },
  ],
  levers: [],
  bridges: [],
  pits: [{ x: 1120, w: 110 }],
  hints: [],
  peek: [
    { x: 700, y: at(2), caption: 'Mind the icicles, ride the sled' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 39,
    thiefPace: 0.72,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
