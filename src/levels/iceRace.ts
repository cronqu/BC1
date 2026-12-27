/**
 * The thief race in the Ice world: up a frosty tower.
 * Ice ledges are slippery, the ice bridges break, and icicles drop from the ledge above after a warning.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, TrapData, MoverData, SwingData } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

/** A wooden balcony: normal footing. */
const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
/** A glossy ice ledge: slow to stop. */
const ice = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block', surface: 'ice' });
const street = (x1: number, x2: number, surface: 'normal' | 'ice' = 'normal'): Platform => ({
  x: x1, y: GROUND, w: x2 - x1, h: 100, style: 'ground', surface,
});
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });
/** An icicle hanging under the ledge above storey n. */
const icicle = (id: string, x: number, n: number, offsetMs = 0): TrapData => ({
  id, kind: 'icicle', x, y: at(n) - 132, floorY: at(n), offsetMs,
});

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24], // on the first ice
  [440, at(1) - 70], // over the gap
  [640, at(2) - 24], [900, at(2) - 24],
  [760, at(3) - 70],
  [577, at(4) - 60],
  [360, at(5) - 24],
  [690, at(6) - 70],
  [570, at(7) - 70],
  [420, at(8) - 24], [1050, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `i${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const sled: MoverData = { id: 'sled1', x: 790, y: at(3), w: 110, toX: 620, toY: at(3), speed: 130, pauseMs: 900 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 120, pauseMs: 1000 };
const swing: SwingData = { id: 'swing1', pivotX: 690, pivotY: at(6) - 141, length: 160, w: 110, angle: 30, periodMs: 3600 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1085, 0),
  p(1250, 0, true), // over the pit
  p(1350, 0),
  p(1350, 1), // rope
  p(515, 1),
  p(365, 1, true),
  p(170, 1),
  p(170, 2), // rope
  p(1340, 2),
  p(1340, 3), // rope
  p(915, 3),
  on(600, 3, sled), // too wide to jump
  p(170, 3),
  p(170, 4), // rope
  p(885, 4),
  p(1045, 4, true),
  p(1340, 4),
  p(1340, 5), // rope
  p(248, 5),
  on(248, 6, lift),
  p(545, 6),
  on(835, 6, swing),
  p(1340, 6),
  p(1340, 7), // rope
  p(655, 7),
  p(485, 7, true),
  p(170, 7),
  p(170, 8), // rope
  p(585, 8),
  p(735, 8, true),
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: a first ice bridge that breaks.
  ice(90, 380, 1), ice(500, 790, 1), wood(1000, 1420, 1),
  // 2: icicles, with a wide safe start.
  wood(90, 600, 2), ice(600, 1000, 2), wood(1000, 1420, 2),
  // 3: a moving ledge.
  wood(90, 200, 3), ice(200, 450, 3), wood(450, 620, 3), wood(900, 1420, 3),
  // 4: a long ice bridge.
  wood(90, 420, 4), wood(735, 900, 4), wood(1030, 1420, 4),
  // 5: snow bursts and an icicle, then the lift.
  wood(230, 600, 5), ice(600, 1000, 5), wood(1000, 1420, 5),
  // 6: the swing over to an ice ledge.
  wood(230, 575, 6), ice(805, 1180, 6), wood(1180, 1420, 6),
  // 7: two breaking pieces and a jump.
  wood(90, 500, 7), ice(640, 790, 7), wood(1000, 1420, 7),
  // The roof.
  wood(90, 600, 8), ice(720, 1150, 8), wood(1150, 1420, 8),
];

export const iceRace: LevelData = {
  name: 'Frostfern Tower',
  kind: 'thiefRace',
  theme: 'ice',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  platforms: [street(0, 500), street(500, 900, 'ice'), street(900, 1120), street(1230, 1500)],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1350, 0), rope(170, 1), rope(1340, 2), rope(170, 3), rope(1340, 4), rope(1340, 6), rope(170, 7)],
  crumbling: [
    crumble('c1a', 790, 1), crumble('c1b', 895, 1),
    crumble('c4a', 420, 4), crumble('c4b', 525, 4), crumble('c4c', 630, 4),
    crumble('c7a', 790, 7), crumble('c7b', 895, 7),
  ],
  movers: [sled, lift],
  // The pivot puts the platform a touch above ledge height at each end of its swing.
  swings: [swing],
  traps: [
    icicle('ic1', 520, 2), icicle('ic2', 1040, 2, 1200),
    icicle('ic4', 1220, 4, 600),
    { id: 'burst1', kind: 'snowBurst', x: 800, y: at(5), offsetMs: 900 },
    icicle('ic5', 480, 5, 1800),
    icicle('ic6', 1060, 6, 300),
    icicle('ic7', 330, 7, 1500),
  ],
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
    { x: 700, y: at(4), caption: 'Watch out for icy ledges' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    thiefPace: 0.785,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
