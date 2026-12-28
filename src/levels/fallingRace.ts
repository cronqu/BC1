/**
 * The thief race in the Falling world: up the striped wind tower. Four floors, each with its own move: ride
 * the rising cloud, glide over the wide gap (hold jump), run across the breaking cloud pieces and ride the
 * swinging cloud. A fall only drops the climber a floor, and a long one is caught.
 */
import { outerRails } from './rails';
import type { CoinData, FerryData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;
/** The far side of a glide is a little lower than the take off, so a late jump still makes it. */
const LOW = 40;

const wood = (x1: number, x2: number, n: number, dy = 0): Platform => ({ x: x1, y: at(n) + dy, w: x2 - x1, h: 20, style: 'slab' });
const cloud = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
const rope = (x: number, n: number, dy = 0) => ({ x, topY: at(n + 1), bottomY: at(n) + dy, solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

// The tower's windows sit every 200 from x 150. A coin at window height hangs between two of them.
type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [1290, at(0) - 110], // on the rising cloud
  [850, at(1) - 24], [590, at(1) - 70], [460, at(1) - 40], // the way to glide
  [650, at(2) - 24], [860, at(2) - 24], // on the breaking pieces
  [690, at(3) - 70], [400, at(3) - 24], [950, at(3) - 24], // at the swing
  [420, at(4) - 24], [660, at(4) - 70], [1050, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `s${i}`, x, y }));

// The platforms that carry the climber. The racers ride them too.
const riser: MoverData = { id: 'riser', x: 1240, y: at(0), w: 110, toX: 1240, toY: at(1), speed: 130, pauseMs: 900 };
const swing: SwingData = { id: 'swing1', pivotX: 690, pivotY: at(3) - 141, length: 160, w: 110, angle: 30, periodMs: 3000 };

/**
 * The thief has no leaf: a little cloud of their own carries them over the gliding gap. It is not solid for
 * the hero, so the hero's way across stays the glide.
 */
const ownCloud: FerryData = { id: 'thief-cloud-1', own: true, x: 580, y: at(1), w: 120, toX: 350, toY: at(1) + LOW, speed: 150 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false, dy = 0): PathPoint => ({ x, y: at(n) + dy, jump });
const on = (x: number, n: number, ride: MoverData | SwingData | FerryData, dy = 0): PathPoint => ({ x, y: at(n) + dy, ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1215, 0),
  on(1200, 1, riser), // up on the rising cloud
  p(720, 1),
  on(330, 1, ownCloud, LOW), // over the wide gap
  p(170, 1, false, LOW),
  p(170, 2), // rope
  p(1340, 2), // over the breaking pieces
  p(1340, 3), // rope
  p(820, 3),
  on(545, 3, swing),
  p(170, 3),
  p(170, 4), // rope
  p(585, 4),
  p(735, 4, true),
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: glide across.
  wood(90, 350, 1, LOW), wood(700, 1230, 1), wood(1360, 1420, 1),
  // 2: breaking pieces.
  wood(90, 600, 2), wood(915, 1420, 2),
  // 3: the swing.
  wood(90, 575, 3), cloud(805, 1420, 3),
  // The roof.
  wood(90, 600, 4), cloud(720, 1150, 4), wood(1150, 1420, 4),
];

export const fallingRace: LevelData = {
  name: 'Wind Tower',
  kind: 'thiefRace',
  theme: 'sky',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  glide: true,
  platforms: [{ x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' }],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(170, 1, LOW), rope(1340, 2), rope(170, 3)],
  crumbling: [crumble('s2a', 600, 2), crumble('s2b', 705, 2), crumble('s2c', 810, 2)],
  movers: [riser],
  // The pivot puts the platform a touch above ledge height at each end of its swing.
  swings: [swing],
  decor: [
    { kind: 'skyTree', x: 40, y: GROUND, scale: 1.1 },
    { kind: 'pinwheels', x: 330, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'birdPerch', x: 1000, y: GROUND },
    { kind: 'windsock', x: 1465, y: GROUND },
    { kind: 'sign', x: 800, y: at(1), text: 'Jump, and hold to glide!', flip: true },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 620, y: at(2), caption: 'Ride the clouds, glide the gap' },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    cleanSeconds: 35,
    thiefPace: 0.82,
    racers: [{ character: 'thief', path: thiefPath }],
    ferries: [ownCloud],
  },
};
