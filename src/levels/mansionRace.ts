/**
 * The last race: up the outside of Thousandstep Manor to the roof. Four floors, each with its own move:
 * ride the house lift, hop the chimney pots, cross on the swaying window box and ride the window cleaner's
 * cradle. A fall only drops the climber a floor or two, and a long one is caught. The thief knows the house,
 * and stops to show off on the way.
 */
import { NAMES } from '../names';
import { outerRails } from './rails';
import type { CoinData, DecorData, LevelData, PathPoint, Platform, MoverData, SwingData } from './types';

const GROUND = 1050;
const STOREY = 170;
/** Ledge height of storey n (0 is the garden, 4 is the roof). */
const at = (n: number): number => GROUND - n * STOREY;

const balcony = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
const slates = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'block' });
/** A chimney pot standing on storey n: hop it. */
const chimney = (x: number, n: number): Platform => ({ x, y: at(n) - 40, w: 44, h: 40, style: 'stone' });
const ladder = (x: number, n: number) => ({ x, topY: at(n + 1), bottomY: at(n) });

type Point = [number, number];
const coinPoints: Point[] = [
  [600, at(0) - 24], [700, at(0) - 24], [800, at(0) - 24],
  [1290, at(0) - 110], [1290, at(1) - 60], // on the house lift
  [922, at(1) - 80], [582, at(1) - 80], [720, at(1) - 24], [360, at(1) - 24], // the chimney pots
  [690, at(2) - 70], [400, at(2) - 24], [1000, at(2) - 24], // at the window box
  [640, at(3) - 70], [720, at(3) - 70], [250, at(3) - 24], // on the cradle
  [500, at(4) - 24], [700, at(4) - 24], [900, at(4) - 24],
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `c${i}`, x, y }));

// The platforms that carry the climber. The racers ride them too.
const lift: MoverData = { id: 'lift', x: 1240, y: at(0), w: 100, toX: 1240, toY: at(1), speed: 130, pauseMs: 900 };
const cradle: MoverData = { id: 'cradle', x: 770, y: at(3), w: 120, toX: 460, toY: at(3), speed: 180, pauseMs: 900 };
const windowBox: SwingData = { id: 'window-box', pivotX: 690, pivotY: at(2) - 156, length: 160, w: 200, angle: 11, periodMs: 3200 };

/** The thief's way up. */
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const riding = (x: number, n: number, ride: MoverData | SwingData): PathPoint => ({ x, y: at(n), ride });
const thiefPath: PathPoint[] = [
  p(230, 0),
  p(1215, 0),
  riding(1200, 1, lift), // the house lift
  p(990, 1),
  p(850, 1, true), // over a chimney
  p(630, 1),
  p(490, 1, true), // and another
  p(170, 1),
  p(170, 2), // ladder
  p(585, 2),
  riding(800, 2, windowBox), // the window box
  p(1100, 2),
  p(900, 2), // a bow, and back to show off
  p(1340, 2),
  p(1340, 3), // ladder
  p(905, 3),
  riding(445, 3, cradle), // the cradle
  p(170, 3),
  p(170, 4), // ladder
  p(1300, 4),
];

/** The ledges, floor by floor. Those reaching the sides of the wall end in a rail. */
const ledges: Platform[] = [
  // 1: two chimney pots to hop.
  slates(90, 1230, 1), balcony(1350, 1420, 1),
  // 2: the swinging window box.
  slates(90, 600, 2), balcony(780, 1420, 2),
  // 3: the window cleaner's cradle.
  balcony(90, 460, 3), slates(890, 1420, 3),
  // The roof.
  slates(90, 600, 4), balcony(600, 1150, 4), slates(1150, 1420, 4),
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
    chimney(898, 1), chimney(558, 1),
  ],
  oneWay: ledges,
  rails: outerRails(ledges, 90, 1420),
  coins,
  hazards: [],
  helpers: [],
  ladders: [ladder(170, 1), ladder(1340, 2), ladder(170, 3)],
  movers: [lift, cradle],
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
    on('gargoyle', 330, 1),
    on('ivyTrellis', 1180, 2),
    on('gargoyleParty', 1100, 3),
    on('drainpipe', 330, 3),
    on('gargoyleParty', 320, 4),
    on('drainpipe', 1020, 2),
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 700, y: at(2), caption: "A window box, then the cleaner's cradle" },
    { x: 1305, y: at(4) - 60, caption: 'Beat the thief to the roof!' },
  ],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: GROUND - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    // The last race of the game: the thief is caught, not only beaten.
    win: { title: `You caught ${NAMES.thief}!`, subtitle: 'The coins are safe!' },
    cleanSeconds: 34,
    thiefPace: 0.88,
    racers: [{ character: 'thief', path: thiefPath }],
  },
};
