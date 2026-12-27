/**
 * The last race: up the outside of Thousandstep Manor to the roof. Nine storeys of everything the player
 * knows: chimneys to hop, one little gap, a window cleaner's cradle, cracking boards, a lift and a swaying
 * window box, with ladders in between. A fall only drops the climber a storey or two, and a long one is
 * caught. The thief knows the house, and stops to show off on the way.
 */
import { NAMES } from '../names';
import { outerRails } from './rails';
import type { CoinData, DecorData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1900;
const STOREY = 170;
/** Ledge height of storey n (0 is the garden, 9 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const balcony = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const slates = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A chimney pot standing on storey n: hop it. */
const chimney = (x: number, n: number): Platform => ({ x, y: at(n) - 40, w: 44, h: 40, style: 'stone' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });
const board = (id: string, x: number, n: number) => ({ id, x, y: at(n), w: 105 });

type Point = [number, number];
const coinPoints: Point[] = [
  [700, at(0) - 24], [760, at(0) - 24],
  [620, at(1) - 70], // over the first chimney
  [700, at(2) - 24], [760, at(2) - 24],
  [895, at(3) - 70], // over the gap
  [640, at(4) - 70], [700, at(4) - 70], // on the cradle
  [600, at(5) - 60], [680, at(5) - 60], // on the boards
  [760, at(6) - 24], [820, at(6) - 24],
  [880, at(7) - 80], [560, at(7) - 80],
  [700, at(8) - 70], // on the window box
  [600, at(9) - 24], [650, at(9) - 24], [700, at(9) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platforms that carry the climber over what is too wide to jump. The racers ride them too.
const cradle: MoverData = { id: 'cradle', x: 460, y: at(4), w: 120, toX: 770, toY: at(4), speed: 180, pauseMs: 900 };
const lift: MoverData = { id: 'lift', x: 120, y: at(5), w: 100, toX: 120, toY: at(6), speed: 170, pauseMs: 900 };
const windowBox: SwingData = { id: 'window-box', pivotX: 690, pivotY: at(8) - 156, length: 160, w: 200, angle: 11, periodMs: 3200 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const riding = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1340, 0),
  p(1340, 1), // ladder
  p(680, 1),
  p(560, 1, true), // over a chimney
  p(170, 1),
  p(170, 2), // ladder
  p(1100, 2),
  p(500, 2), // a bow, and back to show off
  p(1340, 2),
  p(1340, 3), // ladder
  p(970, 3),
  p(820, 3, true), // the gap
  p(170, 3),
  p(170, 4), // ladder
  p(445, 4),
  riding(905, 4, cradle), // the cradle
  p(1340, 4),
  p(1340, 5), // ladder
  p(180, 5),
  riding(248, 6, lift), // the lift
  p(900, 6),
  p(500, 6), // a twirl on the quiet storey
  p(1340, 6),
  p(1340, 7), // ladder
  p(940, 7),
  p(820, 7, true), // over a chimney
  p(620, 7),
  p(500, 7, true), // and another
  p(170, 7),
  p(170, 8), // ladder
  p(585, 8),
  riding(800, 8, windowBox), // the window box
  p(1340, 8),
  p(1340, 9), // ladder
  p(170, 9),
];

/** The ledges, storey by storey. Those reaching the sides of the wall end in a rail. */
const ledges: Platform[] = [
  // 1: one chimney to hop on a long easy run.
  slates(90, 500, 1), balcony(500, 1000, 1), slates(1000, 1420, 1),
  // 2: a plain run along the landing.
  balcony(90, 520, 2), slates(520, 1000, 2), balcony(1000, 1420, 2),
  // 3: one little gap.
  slates(950, 1420, 3), balcony(90, 840, 3),
  // 4: a ride on the window cleaner's cradle.
  balcony(90, 460, 4), slates(890, 1420, 4),
  // 5: cracking boards, then the lift.
  balcony(90, 200, 5), slates(200, 520, 5), balcony(730, 1420, 5),
  // 6: a quiet storey.
  slates(90, 600, 6), balcony(600, 1420, 6),
  // 7: two chimneys to hop.
  balcony(90, 460, 7), slates(460, 1000, 7), balcony(1000, 1420, 7),
  // 8: the swinging window box.
  slates(90, 600, 8), balcony(780, 1420, 8),
  // The roof.
  slates(90, 600, 9), balcony(600, 1150, 9), slates(1150, 1420, 9),
];

const on = (kind: DecorData['kind'], x: number, n: number, scale = 1): DecorData => ({ kind, x, y: at(n), scale });

export const mansionRace: LevelData = {
  name: 'The Manor Wall',
  kind: 'thiefRace',
  theme: 'manorOutside',
  width: 1500,
  height: GROUND + 100,
  spawn: { x: 150, y: GROUND },
  platforms: [
    { x: 0, y: GROUND, w: 1500, h: 100, style: 'ground' },
    chimney(598, 1),
    chimney(858, 7), chimney(538, 7),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(1340, 0), ladder(170, 1), ladder(1340, 2), ladder(170, 3), ladder(1340, 4), ladder(1340, 6), ladder(170, 7), ladder(1340, 8)],
  crumbling: [board('wall5a', 520, 5), board('wall5b', 625, 5)],
  movers: [cradle, lift],
  // Wide and gently swaying: it leaves less than the hero's width open at either side of the gap, and stays just
  // below the ledges, so walking across never drops a storey.
  swings: [windowBox],
  easyLadders: true,
  decor: [
    // The front door is near x 340: nothing tall in front of it.
    on('topiary', 40, 0),
    on('stoneUrn', 520, 0, 0.9),
    on('gardenLamp', 1000, 0),
    on('topiary', 1465, 0),
    on('stoneUrn', 1180, 1),
    on('gargoyle', 330, 2),
    on('ivyTrellis', 1180, 3),
    on('gargoyleParty', 1100, 4),
    on('drainpipe', 1020, 5),
    on('gargoyle', 1150, 6),
    on('ivyTrellis', 330, 7),
    on('drainpipe', 420, 8),
    on('gargoyleParty', 1270, 9),
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(4), caption: "Ride the window cleaner's cradle" },
    { x: 200, y: at(9) - 60, caption: 'Beat the thief to the roof!' },
  ],
  race: {
    building: { x: 70, y: at(9), w: 1360, h: GROUND - at(9) },
    finish: { x: 130, y: at(9) - 110, w: 90, h: 110 },
    // The last race of the game: the thief is caught, not only beaten.
    win: { title: `You caught ${NAMES.thief}!`, subtitle: 'The coins are safe!' },
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
