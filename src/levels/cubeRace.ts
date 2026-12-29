/**
 * The thief race in the Cube world: up the block tower. Four floors, each with its own move: turn the toy
 * box room to get through, hop up the block stairs, ride the toy ferry and run over the loose cubes. The
 * thief does not go through the turning room: a little lift of their own takes them up past it.
 */
import { CONFIG } from '../config';
import { outerRails } from './rails';
import type { CubeRoomData, FerryData, LevelData, PathPoint, Platform, CoinData, MoverData } from './types';

const GROUND = 1120;
const STOREY = 170;
/** The first floor is taller than the rest: the turning room has to fit under it. */
const FIRST = 230;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => (n === 0 ? GROUND : GROUND - FIRST - (n - 1) * STOREY);
const CUBE = CONFIG.cube.cell;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const blocks = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
const street = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: 100, style: 'ground' });
/** One toy cube standing on storey n: hop it. */
const cube = (x: number, n: number): Platform => ({ x, y: at(n) - CUBE, w: CUBE, h: CUBE, style: 'block' });
/** A stack of blocks standing on storey n: hop up it. */
const step = (x: number, n: number, h: number): Platform => ({ x, y: at(n) - h, w: 80, h, style: 'block' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

// The same room that teaches turning in the Cube world: one turn brings the door in the ceiling round to
// the right. Its lid is only as thick as the gap up to the floor above.
const ROOM_X = 620;
const toyRoom: CubeRoomData = {
  id: 'race-room',
  x: ROOM_X,
  y: GROUND - 4 * CUBE,
  lid: FIRST - 4 * CUBE,
  layout: [
    '###.#',
    '#..o#',
    '#.>.#',
    '..o.#',
    '#####',
  ],
};

type Point = [number, number];
const coinPoints: Point[] = [
  [420, at(0) - 24], [1060, at(0) - 24], // either side of the toy box (which holds two more)
  [925, at(1) - 100], [675, at(1) - 100], // over the two cubes
  [290, at(1) - 130], // on the block stairs
  [675, at(2) - 70], // on the ferry
  [870, at(3) - 24], [1100, at(2) - 24], // the loose cubes
  [420, at(4) - 24], [660, at(4) - 70], [1050, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const ferry: MoverData = { id: 'ferry', x: 460, y: at(2), w: 120, toX: 770, toY: at(2), speed: 170, pauseMs: 900 };
/** The thief's own lift, not solid for the hero. */
const thiefLift: FerryData = { id: 'thief-lift', own: true, x: 160, y: at(0), w: 110, toX: 160, toY: at(1), speed: 90 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false, above = 0): PathPoint => ({ x, y: at(n) - above, jump });
const on = (x: number, n: number, ride: MoverData | FerryData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(215, 0),
  on(215, 1, thiefLift), // up past the toy box
  p(480, 1),
  p(370, 1, true, 50), // up the block stairs
  p(290, 1, true, 100),
  p(215, 2, true),
  p(445, 2),
  on(905, 2, ferry), // the toy ferry
  p(1340, 2),
  p(1340, 3), // rope
  p(170, 3), // over the loose cubes
  p(560, 3), // back to show off
  p(170, 3),
  p(170, 4), // rope
  p(585, 4),
  p(735, 4, true),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: two cubes to hop, then the block stairs.
  wood(90, 600, 1), blocks(600, 1420, 1),
  // 2: a ride on the toy ferry.
  wood(90, 460, 2), wood(890, 1420, 2),
  // 3: loose cubes.
  blocks(90, 715, 3), wood(1030, 1420, 3),
  // The roof.
  wood(90, 600, 4), blocks(720, 1150, 4), wood(1150, 1420, 4),
];

export const cubeRace: LevelData = {
  name: 'Block Tower',
  kind: 'thiefRace',
  theme: 'cube',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    street(0, ROOM_X), street(ROOM_X + 5 * CUBE, 1500),
    cube(900, 1), cube(650, 1),
    step(330, 1, 50), step(250, 1, 100),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  cubeRooms: [toyRoom],
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1340, 0), rope(1340, 2), rope(170, 3)],
  crumbling: [crumble('c3a', 715, 3), crumble('c3b', 820, 3), crumble('c3c', 925, 3)],
  movers: [ferry],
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
    { x: 750, y: at(1), caption: 'Turn the toy box to get through' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 37,
    thiefPace: 0.7,
    racers: [{ character: 'thief', path: thiefPath }],
    ferries: [thiefLift],
  },
};
