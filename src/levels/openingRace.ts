/**
 * The opening race: a gentle zig-zag up the outside of a tall town building.
 * One new thing per storey: jumping, rope climbing, a bridge, a moving ledge, a swinging platform, a lift.
 * No helpers, spikes or traps, and nearly every fall lands on the storey below.
 */
import { outerRails } from './rails';
import type { CoinData, LevelData, PathPoint, Platform, RacerKey, MoverData, SwingData } from './types';

const GROUND = 1600;
const STOREY = 170;
/** Ledge height of storey n (0 is the street, 7 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const brick = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
const bridge = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const rope = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true });

/**
 * Pivot height above the ledges. With 160 px ropes at 30 degrees, the platform is a touch above ledge height
 * at each end of its swing, so the player can walk on and off.
 */
const SWING_HANG = 141;

type Point = [number, number];
const row = (x: number, n: number, count: number, step = 34, up = 24): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x + i * step, at(n) - up]);

const coinPoints: Point[] = [
  ...row(330, 0, 3),
  ...row(525, 0, 2, 40, 80), // over the first crate
  ...row(1060, 0, 3),
  ...row(820, 1, 3, 60), // along the bridge
  ...row(475, 1, 2, 50, 74), // over the first gap
  ...row(640, 2, 3, 46, 60), // along the moving ledge
  ...row(660, 3, 2, 60, 66), // over the swing
  ...row(860, 4, 3, 60),
  ...row(740, 5, 3, 25, 70), // over the gap
  ...row(900, 6, 3, 60),
  ...row(805, 7, 2, 40, 78), // over the chimney
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `o${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const ledge: MoverData = { id: 'ledge1', x: 520, y: at(2), w: 110, toX: 750, toY: at(2), speed: 120, pauseMs: 1100 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 115, pauseMs: 1100 };
const swingOne: SwingData = { id: 'swing1', pivotX: 690, pivotY: at(3) - SWING_HANG, length: 160, w: 110, angle: 30, periodMs: 3800 };
const swingTwo: SwingData = { id: 'swing2', pivotX: 690, pivotY: at(6) - SWING_HANG, length: 160, w: 110, angle: 30, periodMs: 3800, offsetMs: 1900 };

/** The way up, as the rivals run it. dx is the rival's own lane; on ropes, platforms and tight hops they bunch up. */
const route = (dx: number, startX: number): PathPoint[] => {
  const p = (x: number, n: number, jump = false, up = 0): PathPoint => ({ x: x + dx, y: at(n) - up, jump });
  const near = (x: number, n: number, jump = false): PathPoint => ({ x: x + dx / 4, y: at(n), jump });
  const on = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ ...near(x, n), ride });
  return [
    p(startX - dx, 0),
    near(462, 0),
    near(612, 0, true), // over the first crate
    p(770, 0),
    p(895, 0, true, 56), // up on to the big one
    p(1010, 0, true), // and off it
    near(1340, 0),
    near(1340, 1), // rope
    p(575, 1),
    p(405, 1, true),
    near(170, 1),
    near(170, 2), // rope
    near(505, 2),
    on(875, 2, ledge),
    near(1330, 2),
    near(1330, 3), // rope
    near(835, 3),
    on(545, 3, swingOne),
    near(170, 3),
    near(170, 4), // rope
    p(370, 4),
    p(550, 4, true),
    p(1050, 4),
    p(1222, 4, true),
    near(1340, 4),
    near(1340, 5), // rope
    p(845, 5),
    p(668, 5, true),
    near(248, 5),
    on(248, 6, lift),
    near(545, 6),
    on(835, 6, swingTwo),
    near(1340, 6),
    near(1340, 7), // rope
    near(890, 7),
    near(740, 7, true), // over the chimney
    p(195, 7),
  ];
};

/** dx keeps the rivals in slightly different lanes; startX is where each waits for "Go". */
const racer = (character: RacerKey, dx: number, startX: number) => ({ character, path: route(dx, startX) });

/** The ledges, storey by storey. Those reaching the sides of the tower end in a rail. */
const ledges: Platform[] = [
  // 1: a bridge, then a first small gap.
  brick(90, 440, 1), brick(560, 780, 1), bridge(780, 1000, 1), brick(1000, 1420, 1),
  // 2: the moving ledge.
  brick(90, 520, 2), brick(860, 1420, 2),
  // 3: the swinging platform.
  brick(90, 575, 3), brick(805, 1420, 3),
  // 4: a long bridge between two jumps.
  brick(90, 400, 4), brick(530, 760, 4), bridge(760, 1080, 4), brick(1210, 1420, 4),
  // 5: a longer run with one jump, then the lift.
  brick(230, 700, 5), bridge(830, 1080, 5), brick(1080, 1420, 5),
  // 6: swing and bridge together.
  brick(230, 575, 6), bridge(805, 1100, 6), brick(1100, 1420, 6),
  // The roof.
  brick(90, 1420, 7),
];

export const openingRace: LevelData = {
  name: 'The Great Rooftop Dash',
  kind: 'openingRace',
  theme: 'town',
  width: 1500,
  height: 1700,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    // Two crates on the street teach jumping.
    { x: 520, y: GROUND - 40, w: 60, h: 40, style: 'block' },
    { x: 850, y: GROUND - 56, w: 100, h: 56, style: 'block' },
    // A low chimney on the roof.
    { x: 800, y: at(7) - 44, w: 60, h: 44, style: 'block' },
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  ropes: [rope(1340, 0), rope(170, 1), rope(1330, 2), rope(170, 3), rope(1340, 4), rope(1340, 6)],
  movers: [ledge, lift],
  swings: [swingOne, swingTwo],
  decor: [
    { kind: 'tree', x: 40, y: GROUND, scale: 1.2 },
    { kind: 'lampPost', x: 300, y: GROUND },
    { kind: 'sign', x: 420, y: GROUND },
    { kind: 'bush', x: 700, y: GROUND },
    { kind: 'lampPost', x: 1120, y: GROUND },
    { kind: 'bush', x: 1240, y: GROUND },
    { kind: 'tree', x: 1465, y: GROUND, scale: 1.1, flip: true },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 360 },
  ],
  peek: [
    { x: 690, y: at(3), caption: 'Climb the ropes and ledges' },
    { x: 195, y: at(7) - 60, caption: 'First to the flag wins!' },
  ],
  race: {
    building: { x: 70, y: at(7), w: 1360, h: GROUND - at(7) },
    finish: { x: 150, y: at(7) - 110, w: 90, h: 110 },
    racers: [racer('rival0', -18, 95), racer('rival1', 16, 215), racer('rival2', 38, 265)],
  },
};
