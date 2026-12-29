/**
 * The thief race in the Scary world: up the crooked tower in the moonlight. Four floors, each with its own
 * move: hop the mossy rocks, ride the floating raft, run over the rotten floorboards, and light the lantern
 * that keeps the sleepy ghost faded. Ladders, not ropes, so every way up can be climbed down again.
 */
import { outerRails } from './rails';
import type { CoinData, LanternData, LevelData, PathPoint, Platform, MoverData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const boards = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const roots = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A mossy rock standing on storey n: hop it. */
const rock = (x: number, n: number): Platform => ({ x, y: at(n) - 40, w: 44, h: 40, style: 'stone' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [640, at(0) - 80], [920, at(0) - 80], // over the rocks
  [675, at(1) - 70], [360, at(1) - 24], // on the raft
  [650, at(2) - 24], [860, at(2) - 24], // on the floorboards
  [1150, at(3) - 24], [640, at(3) - 24], [430, at(3) - 24], // by the lantern
  [420, at(4) - 24], [700, at(4) - 24], [880, at(4) - 24], [1050, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platform that carries the climber over what is too wide to jump. The racers ride it too.
const raft: MoverData = { id: 'raft', x: 770, y: at(1), w: 120, toX: 460, toY: at(1), speed: 150, pauseMs: 1000 };

/** The thief's way up. They like to show off: now and then they run back for another go. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(560, 0),
  p(700, 0, true), // over a rock
  p(840, 0),
  p(980, 0, true), // and another
  p(1340, 0),
  p(1340, 1), // ladder
  p(905, 1),
  on(445, 1, raft), // the floating raft
  p(170, 1),
  p(170, 2), // ladder
  p(1340, 2), // over the floorboards
  p(1340, 3), // ladder
  p(1100, 3),
  p(1280, 3), // back for a second look
  p(170, 3),
  p(170, 4), // ladder
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: the raft's gap.
  boards(90, 460, 1), roots(890, 1420, 1),
  // 2: rotten floorboards.
  boards(90, 600, 2), boards(915, 1420, 2),
  // 3: the lantern and the ghost.
  roots(90, 1420, 3),
  // The roof.
  roots(90, 600, 4), boards(600, 1150, 4), roots(1150, 1420, 4),
];

const lantern = (n: number, x: number, lit = true): LanternData => ({ id: `storey-${n}`, x, y: at(n), lit });

export const scaryRace: LevelData = {
  name: 'Crooked Tower',
  kind: 'thiefRace',
  theme: 'spooky',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    rock(618, 0), rock(898, 0),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(1340, 0), ladder(170, 1), ladder(1340, 2), ladder(170, 3)],
  crumbling: [crumble('s2a', 600, 2), crumble('s2b', 705, 2), crumble('s2c', 810, 2)],
  movers: [raft],
  // Lighter than the walk below: a race is no place to peer into the dark.
  dark: {
    darkness: 0.6,
    lanterns: [
      lantern(0, 260), lantern(1, 1120), lantern(2, 360), lantern(3, 1010, false), lantern(4, 800),
    ],
    lights: [{ x: 1300, y: at(4) - 70, radius: 170, warmth: 0.8 }], // the flag
  },
  // Walking past the unlit lantern lights it, and in its light the ghost stays faded.
  ghosts: [{ id: 'sleepy', x: 860, y: at(3), toX: 920, hiddenMs: 1200 }],
  easyLadders: true,
  decor: [
    { kind: 'twistyTree', x: 40, y: GROUND },
    { kind: 'pumpkin', x: 450, y: GROUND, scale: 0.9 },
    { kind: 'glowshrooms', x: 1100, y: GROUND },
    { kind: 'bareTree', x: 1465, y: GROUND },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(2), caption: 'Lanterns keep the ghost away' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 36,
    thiefPace: 0.85,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
