/**
 * The thief race in the Scary world: up the crooked tower in the moonlight. A plain climb with no ghosts:
 * mossy rocks to hop, rotten floorboards, a floating raft and a creaky lift. Ladders, not ropes, so every
 * way up can be climbed down again. A lantern burns on every storey.
 */
import { outerRails } from './rails';
import type { CoinData, LanternData, LevelData, PathPoint, Platform, MoverData } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const boards = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const roots = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A mossy rock standing on storey n: hop it. */
const rock = (x: number, n: number): Platform => ({ x, y: at(n) - 40, w: 44, h: 40, style: 'stone' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [640, at(1) - 70], // over the first rock
  [700, at(2) - 24], [760, at(2) - 24],
  [890, at(3) - 70], // over the gap
  [700, at(4) - 70], // on the raft
  [650, at(5) - 60],
  [760, at(6) - 24],
  [880, at(7) - 80], [560, at(7) - 80],
  [420, at(8) - 24], [1050, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const raft: MoverData = { id: 'raft', x: 460, y: at(4), w: 120, toX: 770, toY: at(4), speed: 150, pauseMs: 1000 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 130, pauseMs: 1000 };

/** The thief's way up. They like to show off: now and then they run back for another go. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const on = (x: number, n: number, ride: MoverData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1340, 0),
  p(1340, 1), // ladder
  p(680, 1),
  p(560, 1, true), // over a rock
  p(170, 1),
  p(170, 2), // ladder
  p(1000, 2),
  p(620, 2), // a bow, and back to show off
  p(1340, 2),
  p(1340, 3), // ladder
  p(970, 3),
  p(820, 3, true), // the gap
  p(170, 3),
  p(170, 4), // ladder
  p(445, 4),
  on(905, 4, raft), // the floating raft
  p(1340, 4),
  p(1340, 5), // ladder
  p(730, 5),
  p(1180, 5), // back for a second look
  p(180, 5),
  on(248, 6, lift),
  p(1340, 6),
  p(1340, 7), // ladder
  p(940, 7),
  p(820, 7, true), // over a rock
  p(620, 7),
  p(500, 7, true), // and another
  p(170, 7),
  p(170, 8), // ladder
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: one rock to hop on a long easy run.
  roots(90, 500, 1), boards(500, 1000, 1), roots(1000, 1420, 1),
  // 2: a plain run along the landing.
  boards(90, 520, 2), roots(520, 1000, 2), boards(1000, 1420, 2),
  // 3: one little gap.
  roots(950, 1420, 3), boards(90, 840, 3),
  // 4: a ride on the floating raft.
  boards(90, 460, 4), roots(890, 1420, 4),
  // 5: rotten floorboards, then the lift.
  boards(90, 200, 5), roots(200, 520, 5), boards(730, 1420, 5),
  // 6: a quiet storey.
  roots(90, 600, 6), boards(600, 1420, 6),
  // 7: two rocks to hop.
  boards(90, 460, 7), roots(460, 1000, 7), boards(1000, 1420, 7),
  // The roof.
  roots(90, 600, 8), boards(600, 1150, 8), roots(1150, 1420, 8),
];

const lantern = (n: number, x: number): LanternData => ({ id: `storey-${n}`, x, y: at(n) });

export const scaryRace: LevelData = {
  name: 'Crooked Tower',
  kind: 'thiefRace',
  theme: 'spooky',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    rock(598, 1),
    rock(858, 7), rock(538, 7),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(1340, 0), ladder(170, 1), ladder(1340, 2), ladder(170, 3), ladder(1340, 4), ladder(1340, 6), ladder(170, 7)],
  crumbling: [crumble('s5a', 520, 5), crumble('s5b', 625, 5)],
  movers: [raft, lift],
  // Lighter than the walk below: a race is no place to peer into the dark.
  dark: {
    darkness: 0.6,
    lanterns: [
      lantern(0, 260), lantern(1, 1120), lantern(2, 360), lantern(3, 1180), lantern(4, 330),
      lantern(5, 1100), lantern(6, 900), lantern(7, 330), lantern(8, 800),
    ],
    lights: [{ x: 1300, y: at(8) - 70, radius: 170, warmth: 0.8 }], // the flag
  },
  easyLadders: true,
  decor: [
    { kind: 'twistyTree', x: 40, y: GROUND },
    { kind: 'pumpkin', x: 450, y: GROUND, scale: 0.9 },
    { kind: 'glowshrooms', x: 1000, y: GROUND },
    { kind: 'bareTree', x: 1465, y: GROUND },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(4), caption: 'Ride the floating raft' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
