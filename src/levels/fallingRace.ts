/**
 * The thief race in the Falling world: up the striped wind tower.
 * Old cloud pieces break, a little cloud ferries across, and two gaps are too wide to jump: hold jump and
 * glide over them. A fall only drops the climber to the storey below; under both wide gaps that storey is
 * solid, so it is quick to try again.
 */
import { outerRails } from './rails';
import type { CoinData, FerryData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1730;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 8 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;
/** The far side of a glide is a little lower than the take off, so a late jump still makes it. */
const LOW = 40;

const wood = (x1: number, x2: number, n: number, dy = 0): Platform => ({ x: x1, y: at(n) + dy, w: x2 - x1, h: 20, style: 'slab' });
const cloud = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A mossy rock standing on storey n: hop it. */
const rock = (x: number, n: number): Platform => ({ x, y: at(n) - 44, w: 44, h: 44, style: 'stone' });
const rope = (x: number, n: number, dy = 0) => ({ x, topY: at(n + 1), bottomY: at(n) + dy, solidTop: true });
const crumble = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

// The tower's windows sit every 200 from x 150. A coin at window height hangs between two of them.
type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [450, at(1) - 70], // before the gap
  [850, at(2) - 70],
  [680, at(3) - 90], // over a rock
  [450, at(4) - 70], [650, at(4) - 40], // the way to glide
  [600, at(5) - 24], [900, at(5) - 24],
  [650, at(6) - 70],
  [1055, at(7) - 70], [850, at(7) - 40], // and again
  [420, at(8) - 24], [1050, at(8) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `s${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const puff: MoverData = { id: 'puff', x: 700, y: at(2), w: 130, toX: 870, toY: at(2), speed: 140, pauseMs: 700 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 140, pauseMs: 800 };
const swing: SwingData = { id: 'swing1', pivotX: 690, pivotY: at(6) - 141, length: 160, w: 110, angle: 30, periodMs: 3000 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false, dy = 0): PathPoint => ({ x, y: at(n) + dy, jump });
/**
 * The thief has no leaf: a little cloud of their own carries them over the two gliding gaps. It is not
 * solid for the hero, so the hero's way across stays the glide.
 */
const ownCloud = (id: string, x: number, toX: number, n: number): FerryData => ({
  id, own: true, x, y: at(n), w: 120, toX, toY: at(n) + LOW, speed: 150,
});
const cloudOne = ownCloud('thief-cloud-1', 450, 680, 4);
const cloudTwo = ownCloud('thief-cloud-2', 1090, 860, 7);
const on = (x: number, n: number, ride: MoverData | SwingData, dy = 0): PathPoint => ({ x, y: at(n) + dy, ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1340, 0),
  p(1340, 1), // rope
  p(430, 1),
  p(290, 1, true),
  p(170, 1),
  p(170, 2), // rope
  p(685, 2),
  on(1015, 2, puff), // a ride on the little cloud
  p(1340, 2),
  p(1340, 3), // rope
  p(780, 3),
  p(660, 3, true), // over a rock
  p(560, 3),
  p(660, 3, true), // showing off: back over it
  p(560, 3, true),
  p(440, 3, true),
  p(170, 3),
  p(170, 4), // rope
  p(440, 4),
  on(820, 4, cloudOne, LOW), // the first wide gap, on the thief's own cloud
  p(1340, 4, false, LOW),
  p(1340, 5), // rope
  p(180, 5),
  on(248, 6, lift),
  p(545, 6),
  on(835, 6, swing),
  p(1340, 6),
  p(1340, 7), // rope
  p(1220, 7),
  on(840, 7, cloudTwo, LOW), // the second
  p(170, 7, false, LOW),
  p(170, 8), // rope
  p(585, 8),
  p(735, 8, true),
  p(1300, 8),
];

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: two old pieces, then a jump.
  wood(1000, 1420, 1), cloud(420, 790, 1), wood(90, 300, 1),
  // 2: a ride on the little cloud.
  wood(90, 700, 2), wood(1000, 1420, 2),
  // 3: an easy run with two rocks.
  wood(90, 600, 3), cloud(600, 900, 3), wood(900, 1420, 3),
  // 4: glide across.
  wood(90, 450, 4), wood(800, 1420, 4, LOW),
  // 5: a long bridge, then the lift.
  wood(90, 200, 5), cloud(200, 830, 5), wood(830, 1420, 5),
  // 6: the swing.
  wood(230, 575, 6), cloud(805, 1180, 6), wood(1180, 1420, 6),
  // 7: glide back.
  wood(1210, 1420, 7), wood(90, 860, 7, LOW),
  // The roof.
  wood(90, 600, 8), cloud(720, 1150, 8), wood(1150, 1420, 8),
];

export const fallingRace: LevelData = {
  name: 'Wind Tower',
  kind: 'thiefRace',
  theme: 'sky',
  width: 1500,
  height: 1830,
  spawn: { x: 150, y: GROUND },
  glide: true,
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    rock(480, 3), rock(700, 3),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [
    rope(1340, 0), rope(170, 1), rope(1340, 2), rope(170, 3), rope(1340, 4, LOW), rope(1340, 6), rope(170, 7, LOW),
  ],
  crumbling: [crumble('s1a', 790, 1), crumble('s1b', 895, 1)],
  movers: [puff, lift],
  // The pivot puts the platform a touch above ledge height at each end of its swing.
  swings: [swing],
  decor: [
    { kind: 'skyTree', x: 40, y: GROUND, scale: 1.1 },
    { kind: 'pinwheels', x: 330, y: GROUND },
    { kind: 'lampPost', x: 470, y: GROUND },
    { kind: 'birdPerch', x: 1000, y: GROUND },
    { kind: 'windsock', x: 1465, y: GROUND },
    { kind: 'sign', x: 310, y: at(4), text: 'Jump, and hold to glide!' },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 620, y: at(4), caption: 'Glide over the wide gaps' },
    { x: 1305, y: at(8) - 60, caption: 'Beat the thief to the flag!' },
  ],
  race: {
    building: { x: 70, y: at(8), w: 1360, h: GROUND - at(8) },
    finish: { x: 1260, y: at(8) - 110, w: 90, h: 110 },
    thiefPace: 0.945,
    racers: [{ character: 'thief', path: thiefPath }],
    ferries: [cloudOne, cloudTwo],
  },
};
