/**
 * A small Ladder world for the playtest, left to right: a fixed ladder by the start, a ladder sliding over a
 * shallow dip, one that goes up and down, one that rolls up beside a rest ledge, two sliding ladders that
 * meet over a post, and a tall tower of ladders with safe climbing.
 */
import { NAMES } from '../names';
import { outerRails } from './rails';
import type { CoinData, LevelData, Platform } from './types';

const G = 1860; // street level
const DIP = G + 100;
const STOREY = 150;
/** Ledge height of storey n of the tower (0 is the street, 10 the roof). */
const at = (n: number): number => G - n * STOREY;

const TOWER = { left: 3300, right: 3900, ledge: 460, storeys: 10 };

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 34): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y - 24]);

const coinPoints: Point[] = [
  ...row(470, G - 150, 5),
  ...row(480, G, 10),
  ...row(940, DIP, 7, 40), // down in the dip
  ...row(1300, G, 6),
  ...row(1610, G - 300, 6),
  ...row(1760, G, 7),
  ...row(2150, G - 200, 5),
  ...row(2200, G, 6),
  ...row(2560, DIP, 4, 36),
  ...row(2820, DIP, 4, 36),
  ...Array.from({ length: TOWER.storeys }, (_, i) => row(3440 + (i % 2) * 20, at(i + 1), 5, 36)).flat(),
];
const coins: CoinData[] = coinPoints.map(([x, y], i) => ({ id: `l${i}`, x, y }));

const ground = (x: number, w: number, y = G): Platform => ({ x, y, w, h: 2000 - y, style: 'ground' });
const ledge = (x: number, y: number, w: number): Platform => ({ x, y, w, h: 20, style: 'slab' });

const storeys: Platform[] = Array.from({ length: TOWER.storeys }, (_, i) =>
  ledge(TOWER.left, at(i + 1), i + 1 === TOWER.storeys ? TOWER.right - TOWER.left : TOWER.ledge),
);
/** The tower's ladders zigzag from side to side, one for each storey. */
const towerLadders = Array.from({ length: TOWER.storeys }, (_, i) => ({ x: i % 2 ? 3660 : 3380, topY: at(i + 1), bottomY: at(i) }));

export const testLadder: LevelData = {
  name: NAMES.worlds.ladder,
  kind: 'world',
  theme: 'rung',
  width: 4300,
  height: 2000,
  spawn: { x: 90, y: G },
  easyLadders: true,
  climb: { zones: [{ x: 3240, y: 0, w: 720, h: 2000 }] },
  platforms: [
    ground(0, 900),
    ground(900, 340, DIP),
    ground(1240, 1260),
    ground(2500, 220, DIP),
    { x: 2720, y: G, w: 60, h: 140, style: 'stone' }, // the post where the two ladders meet
    ground(2780, 220, DIP),
    ground(3000, 1300),
  ],
  oneWay: [ledge(436, G - 150, 200), ledge(1578, G - 300, 240), ledge(2118, G - 200, 220), ...storeys],
  rails: outerRails(storeys, TOWER.left, TOWER.right),
  ladders: [
    { x: 420, topY: G - 150, bottomY: G },
    // Ways up out of the dips.
    { x: 1218, topY: G, bottomY: DIP },
    { x: 2522, topY: G, bottomY: DIP },
    { x: 2978, topY: G, bottomY: DIP },
    ...towerLadders,
  ],
  slidingLadders: [
    { id: 'slide1', x: 890, toX: 1250, topY: G - 130, bottomY: G, travelMs: 3000 },
    { id: 'lift1', x: 1560, topY: G - 150, bottomY: G, toTopY: G - 300, travelMs: 2000, pauseMs: 2600 },
    // Half a cycle apart, so both are at the post together.
    { id: 'chain1', x: 2490, toX: 2730, topY: G - 130, bottomY: G, travelMs: 2600, pauseMs: 2400 },
    { id: 'chain2', x: 2770, toX: 3010, topY: G - 130, bottomY: G, travelMs: 2600, pauseMs: 2400, phaseMs: 5000 },
  ],
  retractingLadders: [{ id: 'roll1', x: 2100, topY: G - 200, bottomY: G, outMs: 5000, awayMs: 2600 }],
  coins,
  hazards: [],
  helpers: [],
  decor: [
    { kind: 'oak', x: 40, y: G },
    { kind: 'sign', x: 340, y: G },
    { kind: 'hedge', x: 1400, y: G },
    { kind: 'flowerBed', x: 1900, y: G },
    { kind: 'appleTree', x: 3120, y: G },
    { kind: 'haystack', x: 3980, y: G },
  ],
  stash: { x: 4100, y: G },
  portalSpots: [
    { x: 1900, y: G },
    { x: 3560, y: at(5) },
    { x: 4220, y: G },
  ],
  secrets: [
    {
      id: 'ladder-test-trail', kind: 'trail', name: 'Rung dash', powerUp: 'quickClimb', x: 190, y: G,
      path: [220, 250, 280, 310].map((x) => ({ x, y: G - 24 })),
    },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  peek: [
    { x: 4100, y: G - 90, caption: 'Find the hidden stash' },
    { x: 3600, y: at(TOWER.storeys) - 90, caption: 'Climb to the top' },
    { x: 1070, y: G - 90, caption: 'Ride the ladders' },
  ],
};
