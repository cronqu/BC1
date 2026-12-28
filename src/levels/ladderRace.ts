/**
 * The thief race in the Ladder world: up the Ladder Tower. Four floors, each with its own move: climb a
 * ladder, catch the ladder that rolls up and down, cross the cracking planks, and ride the sliding ladder
 * to the roof. The thief keeps to the ladders that are fixed; the two moving ones are short cuts for the
 * hero only.
 */
import { outerRails } from './rails';
import type { CoinData, LadderData, LevelData, PathPoint, Platform } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const tiles = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A ladder from storey n to the next one. */
const up = (x: number, n: number): LadderData => ({ x, topY: at(n + 1), bottomY: at(n) });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [1050, at(1) - 24], [800, at(1) - 24], [440, at(1) - 90], // by the rolling ladder
  [700, at(2) - 24], [982, at(2) - 24], [1087, at(2) - 24], // on the planks
  [900, at(3) - 24], [560, at(3) - 90], // by the sliding ladder
  [420, at(4) - 24], [700, at(4) - 24], [900, at(4) - 24], [1060, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

/** The thief's way up. */
const p = (x: number, n: number): PathPoint => ({ x, y: at(n) });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1280, 0),
  p(1280, 1),
  p(220, 1),
  p(220, 2),
  p(1280, 2), // over the planks
  p(1280, 3),
  p(220, 3),
  p(220, 4),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  wood(90, 1420, 1),
  wood(90, 930, 2), tiles(1140, 1420, 2), // cracking planks between
  tiles(90, 1420, 3),
  // The roof.
  tiles(90, 640, 4), wood(640, 1420, 4),
];

export const ladderRace: LevelData = {
  name: 'Ladder Tower',
  kind: 'thiefRace',
  theme: 'rung',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  easyLadders: true,
  platforms: [{ x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' }],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [up(1280, 0), up(220, 1), up(1280, 2), up(220, 3)],
  // Short cuts: the thief does not dare.
  retractingLadders: [{ id: 'tower-roll', x: 440, topY: at(2), bottomY: at(1), outMs: 6000, warnMs: 2000, awayMs: 2600 }],
  slidingLadders: [{ id: 'tower-slide', x: 300, toX: 560, topY: at(4), bottomY: at(3), travelMs: 2800, pauseMs: 2600 }],
  crumbling: [crumble('l2a', 930, 2), crumble('l2b', 1035, 2)],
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
    { x: 700, y: at(2), caption: 'Ladders that roll and slide' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 28,
    thiefPace: 1.05,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
