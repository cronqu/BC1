/**
 * The thief race in the Normal world: up the timbered clock tower. Four floors, each with its own move:
 * hop up the market crates, swing across on the bell swing, ride the window hoist, and run over the old
 * boards to the bell rope. No traps.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const stone = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A stack of market crates standing on storey n: hop up it. */
const crates = (x: number, n: number, h: number): Platform => ({ x, y: at(n) - h, w: 80, h, style: 'block' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });
const plank = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
/**
 * Where the lower market stack stands; the top one is 80 further on. From the top one, a jump must come down
 * short of the rail at the tower's right side (44 high, so a hop can end on top of it). From 80 px nearer the
 * rail than this, it did.
 */
const STAIRS = 1100;

const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [STAIRS + 120, at(0) - 130], // on the top crate
  [690, at(1) - 70], [480, at(1) - 24], // on the swing
  [700, at(2) - 24], [900, at(2) - 24],
  [895, at(3) - 24], [525, at(3) - 70], // on the old boards and over the gap
  [420, at(4) - 24], [860, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `n${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const bellSwing: SwingData = { id: 'bellSwing', pivotX: 690, pivotY: at(1) - 141, length: 160, w: 110, angle: 30, periodMs: 3600 };
const hoist: MoverData = { id: 'hoist', x: 1240, y: at(2), w: 100, toX: 1240, toY: at(3), speed: 130, pauseMs: 900 };

/** The thief's way up. Now and then they run back for a dropped coin, which gives a child time. */
const p = (x: number, n: number, jump = false, above = 0): PathPoint => ({ x, y: at(n) - above, jump });
const on = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(STAIRS - 40, 0),
  p(STAIRS + 40, 0, true, 50), // up the crates
  p(STAIRS + 120, 0, true, 100),
  p(STAIRS + 190, 1, true),
  p(850, 1),
  on(545, 1, bellSwing),
  p(170, 1),
  p(170, 2), // ladder
  p(900, 2),
  p(650, 2), // back for a dropped coin
  p(1210, 2),
  on(1200, 3, hoist),
  p(595, 3), // over the old boards
  p(455, 3, true),
  p(170, 3),
  p(170, 4), // bell rope
  p(585, 4),
  p(735, 4, true),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: the bell swing's gap.
  wood(90, 575, 1), wood(805, 1420, 1),
  // 2: a long landing to the hoist.
  stone(90, 1230, 2), wood(1350, 1420, 2),
  // 3: old boards and one jump.
  wood(90, 470, 3), stone(580, 790, 3), wood(1000, 1230, 3), wood(1350, 1420, 3),
  // The roof.
  wood(90, 600, 4), stone(720, 1150, 4), wood(1150, 1420, 4),
];

export const normalRace: LevelData = {
  name: 'Meadowmere Clock Tower',
  kind: 'thiefRace',
  theme: 'countryside',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    crates(STAIRS, 0, 50), crates(STAIRS + 80, 0, 100),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(170, 1)],
  ropes: [{ x: 170, topY: at(4), bottomY: at(3), solidTop: true }],
  crumbling: [plank('b3a', 790, 3), plank('b3b', 895, 3)],
  movers: [hoist],
  // The pivot puts the platform a touch above ledge height at each end of its swing.
  swings: [bellSwing],
  decor: [
    { kind: 'appleTree', x: 40, y: GROUND },
    { kind: 'flowerBed', x: 320, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'marketStall', x: 900, y: GROUND },
    { kind: 'appleTree', x: 1465, y: GROUND, flip: true },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(2), caption: 'A swing, a hoist and a bell rope' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 37,
    thiefPace: 0.86,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
