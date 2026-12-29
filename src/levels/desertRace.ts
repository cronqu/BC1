/**
 * The thief race in the Desert world: up the sandstone tower. Four floors, each with its own move: hop the
 * quicksand, shelter from the sandstorm behind the rocks, ride the flying rug, and run over the old planks
 * to the stone steps. The stormy floor has no gaps, so the wind can only slow a climber down.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, MoverData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const wood = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const stone = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
const street = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: 100, style: 'ground' });
/** A solid rock standing on storey n: hop it, or wait behind it out of the wind. */
const rock = (x: number, n: number): Platform => ({ x, y: at(n) - 48, w: 44, h: 48, style: 'stone' });
/** A sandstone step standing on storey n: hop up it. */
const step = (x: number, n: number, h: number): Platform => ({ x, y: at(n) - h, w: 80, h, style: 'stone' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [705, at(0) - 90], [900, at(0) - 24], // over the quicksand
  [700, at(1) - 24], [1010, at(1) - 24], [360, at(1) - 24], // the windy floor
  [620, at(2) - 70], [760, at(2) - 70], // on the rug
  [870, at(3) - 24], [290, at(3) - 130], // planks and steps
  [420, at(4) - 24], [660, at(4) - 70], [1050, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `d${i}`, x, y }));

// The platform that carries the climber over what is too wide to jump. The racers ride it too.
const rug: MoverData = { id: 'rug', x: 450, y: at(2), w: 110, toX: 790, toY: at(2), speed: 160, pauseMs: 900 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false, above = 0): PathPoint => ({ x, y: at(n) - above, jump });
const on = (x: number, n: number, ride: MoverData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(640, 0),
  p(775, 0, true), // over the quicksand
  p(1340, 0),
  p(1340, 1), // rope
  p(990, 1),
  p(850, 1, true), // over a rock
  p(590, 1),
  p(450, 1, true), // and another
  p(170, 1),
  p(170, 2), // rope
  p(430, 2),
  on(935, 2, rug), // the flying rug
  p(1340, 2),
  p(1340, 3), // rope
  p(480, 3), // over the old planks
  p(370, 3, true, 50), // up the stone steps
  p(290, 3, true, 100),
  p(215, 4, true),
  p(585, 4),
  p(735, 4, true),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: the windy floor, with no gaps.
  wood(90, 600, 1), stone(600, 900, 1), wood(900, 1420, 1),
  // 2: the rug's gap.
  wood(90, 450, 2), wood(900, 1420, 2),
  // 3: old planks.
  stone(90, 715, 3), wood(1030, 1420, 3),
  // The roof.
  wood(90, 600, 4), stone(720, 1150, 4), wood(1150, 1420, 4),
];

export const desertRace: LevelData = {
  name: 'Sandstone Tower',
  kind: 'thiefRace',
  theme: 'desert',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    street(0, 650), street(760, 1500),
    rock(500, 1), rock(900, 1),
    step(330, 3, 50), step(250, 3, 100),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1340, 0), rope(170, 1), rope(1340, 2)],
  crumbling: [crumble('c3a', 715, 3), crumble('c3b', 820, 3), crumble('c3c', 925, 3)],
  movers: [rug],
  quicksand: [{ id: 'sink1', x: 650, y: GROUND, w: 110, depth: 40 }],
  storms: [
    { id: 'gust', x: 300, w: 800, y: at(1) - 150, h: 150, direction: 1, idleMs: 4500, warnMs: 2000, activeMs: 2600, strength: 0.8 },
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
    { x: 700, y: at(2), caption: 'Rocks in the wind, then a flying rug' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 40,
    thiefPace: 0.69,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
