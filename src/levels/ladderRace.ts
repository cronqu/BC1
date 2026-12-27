/**
 * The thief race in the Ladder world: up the Ladder Tower. Eight storeys, a ladder to each, with little
 * gaps, a pair of ladders to hop between and cracking planks on the way. The thief keeps to the ladders
 * that are fixed; the one that rolls up and the one that slides are short cuts for the hero only.
 */
import { outerRails } from './rails';
import type { CoinData, LadderData, LevelData, PathPoint, Platform } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const tiles = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A ladder from storey n to the next one. */
const up = (x: number, n: number): LadderData => ({ x, topY: at(n + 1), bottomY: at(n) });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [930, at(1) - 70], // over the gap
  [590, at(2) - 100], [710, at(2) - 100], // over the two ladders
  [612, at(3) - 24], [717, at(3) - 24], // on the planks
  [1010, at(4) - 24],
  [700, at(5) - 24], [805, at(5) - 24],
  [620, at(6) - 70],
  [650, at(7) - 70],
  [600, at(8) - 24], [950, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

/** The thief's way up. */
const p = (x: number, n: number, jump = false, above = 0): PathPoint => ({ x, y: at(n) - above, jump });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1280, 0),
  p(1280, 1),
  p(990, 1),
  p(870, 1, true), // the little gap
  p(220, 1),
  p(220, 2),
  p(520, 2),
  p(590, 2, true, 30), // ladder top to ladder top
  p(710, 2, true, 30),
  p(780, 2, true),
  p(1280, 2),
  p(1280, 3),
  p(200, 3), // over the planks
  p(200, 4),
  p(1280, 4),
  p(1280, 5),
  p(200, 5),
  p(200, 6),
  p(1280, 6),
  p(1280, 7),
  p(710, 7),
  p(590, 7, true),
  p(220, 7),
  p(220, 8),
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  wood(90, 880, 1), tiles(980, 1420, 1),
  tiles(90, 530, 2), wood(770, 1420, 2), // the two ladders stand between them
  wood(90, 560, 3), tiles(770, 1420, 3), // cracking planks between
  wood(90, 700, 4), tiles(700, 1420, 4),
  tiles(90, 650, 5), wood(860, 1420, 5), // cracking planks between
  wood(90, 760, 6), tiles(760, 1420, 6),
  wood(90, 600, 7), tiles(700, 1420, 7),
  // The roof.
  tiles(90, 640, 8), wood(640, 1420, 8),
];

export const ladderRace: LevelData = {
  name: 'Ladder Tower',
  kind: 'thiefRace',
  theme: 'rung',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  easyLadders: true,
  platforms: [{ x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' }],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [
    up(1280, 0),
    up(220, 1),
    // Two ladders to hop across by, or to walk over the tops of. No higher than this: from a taller top
    // the hero could jump straight to the storey above.
    ...[590, 710].map((x) => ({ x, topY: at(2) - 30, bottomY: at(1) })),
    up(1280, 2),
    up(200, 3),
    up(1280, 4),
    up(200, 5),
    up(1280, 6),
    up(220, 7),
  ],
  // Short cuts: the thief does not dare.
  retractingLadders: [{ id: 'tower-roll', x: 800, topY: at(4), bottomY: at(3), outMs: 6000, warnMs: 2000, awayMs: 2600 }],
  slidingLadders: [{ id: 'tower-slide', x: 420, toX: 980, topY: at(7), bottomY: at(6), travelMs: 2800, pauseMs: 2600 }],
  crumbling: [
    crumble('l3a', 560, 3), crumble('l3b', 665, 3),
    crumble('l5a', 650, 5), crumble('l5b', 755, 5),
  ],
  decor: [
    { kind: 'pottedTree', x: 45, y: GROUND, scale: 1.1 },
    { kind: 'crateStack', x: 420, y: GROUND, scale: 0.9 },
    { kind: 'flowerBox', x: 960, y: GROUND },
    { kind: 'signalFlag', x: 1360, y: GROUND },
    { kind: 'pottedTree', x: 1462, y: GROUND, scale: 0.9, flip: true },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(4), caption: 'So many ladders!' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    thiefPace: 0.955,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
