/**
 * The thief race in the Cube world: up the block tower. A plain climb with no turning rooms: cubes to
 * hop, loose cubes that break, a toy ferry and a lift.
 */
import { CONFIG } from '../config';
import { outerRails } from './rails';
import type { LevelData, PathPoint, Platform, CoinData, MoverData } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;
const CUBE = CONFIG.cube.cell;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const blocks = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** One toy cube standing on storey n: hop it. */
const cube = (x: number, n: number): Platform => ({ x, y: at(n) - CUBE, w: CUBE, h: CUBE, style: 'block' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [360, at(1) - 70], // over the gap
  [596, at(2) - 90], [900, at(2) - 24],
  [950, at(3) - 60], [580, at(3) - 60], // over the two jumps
  [690, at(4) - 70], // on the ferry
  [677, at(5) - 60],
  [690, at(6) - 70],
  [720, at(7) - 90],
  [420, at(8) - 24], [1050, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const ferry: MoverData = { id: 'ferry', x: 460, y: at(4), w: 120, toX: 770, toY: at(4), speed: 170, pauseMs: 900 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 140, pauseMs: 900 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1340, 0),
  p(1340, 1), // rope
  p(430, 1),
  p(290, 1, true),
  p(170, 1),
  p(170, 2), // rope
  p(540, 2),
  p(660, 2, true), // over a cube
  p(1340, 2),
  p(1340, 3), // rope
  p(1015, 3),
  p(865, 3, true), // the first jump
  p(655, 3),
  p(505, 3, true), // the second
  p(170, 3),
  p(170, 4), // rope
  p(445, 4),
  on(905, 4, ferry), // the toy ferry
  p(1340, 4),
  p(1340, 5), // rope
  p(180, 5),
  on(248, 6, lift),
  p(545, 6),
  p(690, 6, true),
  p(835, 6, true),
  p(1340, 6),
  p(1340, 7), // rope
  p(1000, 7),
  p(870, 7, true), // over a cube
  p(580, 7),
  p(450, 7, true), // and another
  p(170, 7),
  p(170, 8), // rope
  p(585, 8),
  p(735, 8, true),
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: two loose cubes, then a jump.
  wood(1000, 1420, 1), blocks(420, 790, 1), wood(90, 300, 1),
  // 2: an easy run with one cube to hop.
  wood(90, 600, 2), blocks(600, 1000, 2), wood(1000, 1420, 2),
  // 3: two jumps.
  blocks(990, 1420, 3), blocks(630, 890, 3), wood(90, 530, 3),
  // 4: a ride on the toy ferry.
  wood(90, 460, 4), wood(890, 1420, 4),
  // 5: a long bridge, then the lift.
  wood(90, 200, 5), blocks(200, 520, 5), wood(835, 1420, 5),
  // 6: two little hops by way of a block in the middle.
  wood(230, 575, 6), blocks(640, 740, 6), blocks(805, 1180, 6), wood(1180, 1420, 6),
  // 7: two cubes to hop.
  wood(90, 600, 7), blocks(600, 1420, 7),
  // The roof.
  wood(90, 600, 8), blocks(720, 1150, 8), wood(1150, 1420, 8),
];

export const cubeRace: LevelData = {
  name: 'Block Tower',
  kind: 'thiefRace',
  theme: 'cube',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    cube(574, 2),
    cube(908, 7), cube(490, 7),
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
  movers: [ferry, lift],
  decor: [
    { kind: 'blockTree', x: 40, y: GROUND, scale: 1.1 },
    { kind: 'blockFlower', x: 330, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'blockStack', x: 1000, y: GROUND },
    { kind: 'spinningTop', x: 1465, y: GROUND },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(4), caption: 'Ride the toy ferry' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    thiefPace: 0.915,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
