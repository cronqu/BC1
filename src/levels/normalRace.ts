/**
 * The thief race in the Normal world: up the timbered clock tower.
 * Ladders and a bell rope, plank ledges, a few old boards that break, a hoist and a swing.
 * Six storeys, kept short so that a child with a few slips can still get there first.
 * No traps: the only danger is the gap in the street.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1390;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 6 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const stone = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
const street = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: 100, style: 'ground' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });
const plank = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [510, at(1) - 70], // over the gap
  [570, at(2) - 70],
  [760, at(2) - 24],
  [360, at(3) - 24],
  [690, at(4) - 70],
  [525, at(5) - 70],
  [420, at(6) - 24], [860, at(6) - 24], [1050, at(6) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `n${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const hoist: MoverData = { id: 'hoist', x: 120, y: at(3), w: 100, toX: 120, toY: at(4), speed: 130, pauseMs: 900 };
const bellSwing: SwingData = { id: 'bellSwing', pivotX: 690, pivotY: at(4) - 141, length: 160, w: 110, angle: 30, periodMs: 3600 };

/** The thief's way up. Now and then they run back for a dropped coin, which gives a child time. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1085, 0),
  p(1250, 0, true), // over the gap in the street
  p(1350, 0),
  p(1350, 1), // ladder
  p(1110, 1),
  p(1350, 1), // back for a dropped coin
  p(575, 1),
  p(445, 1, true),
  p(170, 1),
  p(170, 2), // ladder
  p(505, 2),
  p(635, 2, true),
  p(885, 2),
  p(1045, 2, true),
  p(1340, 2),
  p(1340, 3), // bell rope
  p(515, 3),
  p(385, 3, true),
  p(248, 3),
  on(248, 4, hoist),
  p(545, 4),
  on(835, 4, bellSwing),
  p(1340, 4),
  p(1340, 5), // ladder
  p(1080, 5),
  p(1340, 5),
  p(595, 5),
  p(455, 5, true),
  p(170, 5),
  p(170, 6), // ladder
  p(585, 6),
  p(735, 6, true),
  p(1300, 6),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: a gap, then two old boards.
  wood(90, 460, 1), stone(560, 790, 1), wood(1000, 1420, 1),
  // 2: two easy jumps.
  wood(90, 520, 2), stone(620, 900, 2), wood(1030, 1420, 2),
  // 3: one jump, then the hoist.
  wood(230, 400, 3), wood(500, 1420, 3),
  // 4: the swing across.
  wood(230, 575, 4), stone(805, 1180, 4), wood(1180, 1420, 4),
  // 5: old boards and a jump.
  wood(90, 470, 5), stone(580, 790, 5), wood(1000, 1420, 5),
  // The roof.
  wood(90, 600, 6), stone(720, 1150, 6), wood(1150, 1420, 6),
];

export const normalRace: LevelData = {
  name: 'Meadowmere Clock Tower',
  kind: 'thiefRace',
  theme: 'countryside',
  width: 1500,
  height: 1490,
  spawn: { x: 150, y: GROUND },
  platforms: [street(0, 1120), street(1230, 1500)],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(1350, 0), ladder(170, 1), ladder(1340, 4), ladder(170, 5)],
  ropes: [{ x: 1340, topY: at(3), bottomY: at(2), solidTop: true }],
  crumbling: [
    plank('b1a', 790, 1), plank('b1b', 895, 1),
    plank('b5a', 790, 5), plank('b5b', 895, 5),
  ],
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
  pits: [{ x: 1120, w: 110 }],
  hints: [],
  peek: [
    { x: 700, y: at(3), caption: 'Ladders, ledges and a swing' },
    { x: 1305, y: at(6) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(6), w: 1360, h: GROUND - at(6) },
    finish: { x: 1260, y: at(6) - 110, w: 90, h: 110 },
    thiefPace: 0.95,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
