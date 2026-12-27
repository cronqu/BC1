/**
 * The thief race in the Desert world: up the sandstone tower.
 * Old planks break, a rug ledge ferries across, and one storey has a light sandstorm. That storey has
 * no gaps and the wind stops well short of its ends, so the storm can only slow a climber down.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const stone = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A solid rock standing on storey n: hop it, or wait behind it out of the wind. */
const rock = (x: number, n: number, h = 56): Platform => ({ x, y: at(n) - h, w: 44, h, style: 'stone' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [360, at(1) - 70], // over the gap
  [500, at(2) - 24], [900, at(2) - 24],
  [650, at(3) - 70], // clear of the lit windows and lanterns
  [700, at(4) - 24],
  [677, at(5) - 60],
  [690, at(6) - 70],
  [930, at(7) - 70],
  [420, at(8) - 24], [1050, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `d${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const rug: MoverData = { id: 'rug', x: 790, y: at(3), w: 110, toX: 450, toY: at(3), speed: 130, pauseMs: 900 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 120, pauseMs: 1000 };
const swing: SwingData = { id: 'swing1', pivotX: 690, pivotY: at(6) - 141, length: 160, w: 110, angle: 30, periodMs: 3600 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1340, 0),
  p(1340, 1), // rope
  p(430, 1),
  p(290, 1, true),
  p(170, 1),
  p(170, 2), // rope
  p(600, 2),
  p(730, 2, true), // over a rock
  p(1340, 2),
  p(1340, 3), // rope
  p(905, 3),
  on(430, 3, rug), // the rug ledge
  p(170, 3),
  p(170, 4), // rope
  p(440, 4),
  p(560, 4, true),
  p(860, 4),
  p(980, 4, true),
  p(1340, 4),
  p(1340, 5), // rope
  p(180, 5),
  on(248, 6, lift),
  p(545, 6),
  on(835, 6, swing),
  p(1340, 6),
  p(1340, 7), // rope
  p(1010, 7),
  p(850, 7, true),
  p(650, 7),
  p(490, 7, true),
  p(170, 7),
  p(170, 8), // rope
  p(585, 8),
  p(735, 8, true),
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: two old planks, then a jump.
  wood(1000, 1420, 1), stone(420, 790, 1), wood(90, 300, 1),
  // 2: an easy run with one rock to hop.
  wood(90, 600, 2), stone(600, 1000, 2), wood(1000, 1420, 2),
  // 3: the rug ledge.
  wood(900, 1420, 3), wood(90, 450, 3),
  // 4: the windy storey, with no gaps.
  wood(90, 600, 4), stone(600, 900, 4), wood(900, 1420, 4),
  // 5: a long plank bridge, then the lift.
  wood(90, 200, 5), stone(200, 520, 5), wood(835, 1420, 5),
  // 6: the swing.
  wood(230, 575, 6), stone(805, 1180, 6), wood(1180, 1420, 6),
  // 7: two jumps.
  wood(1000, 1420, 7), stone(640, 860, 7), wood(90, 500, 7),
  // The roof.
  wood(90, 600, 8), stone(720, 1150, 8), wood(1150, 1420, 8),
];

export const desertRace: LevelData = {
  name: 'Sandstone Tower',
  kind: 'thiefRace',
  theme: 'desert',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    rock(640, 2, 48),
    rock(480, 4), rock(900, 4),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1340, 0), rope(170, 1), rope(1340, 2), rope(170, 3), rope(1340, 4), rope(1340, 6), rope(170, 7)],
  crumbling: [
    crumble('c1a', 790, 1), crumble('c1b', 895, 1),
    crumble('c5a', 520, 5), crumble('c5b', 625, 5), crumble('c5c', 730, 5),
  ],
  movers: [rug, lift],
  // The pivot puts the platform a touch above ledge height at each end of its swing.
  swings: [swing],
  storms: [
    { id: 'gust', x: 320, w: 800, y: at(4) - 150, h: 150, direction: -1, idleMs: 4500, warnMs: 2000, activeMs: 2600, strength: 0.8 },
  ],
  decor: [
    { kind: 'palm', x: 40, y: GROUND, scale: 1.2 },
    { kind: 'pot', x: 330, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'rug', x: 1000, y: GROUND },
    { kind: 'cactus', x: 1465, y: GROUND },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(4), caption: 'A gusty ledge: rocks keep you safe' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    thiefPace: 0.825,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
