/**
 * World 6, the Ladder world: Rungtown, a town built upward. It rises as it goes right, from the street to
 * the rooftops, and the way up is always a ladder. The ladders teach in steps, each first where a slip only
 * costs a moment: a fixed ladder, hopping from ladder to ladder, a ladder that slides sideways, one that
 * slides up and down, one that rolls up; then two sliding ladders that meet, a ladder that slides to the
 * terrace above, cracking planks and a rope swing.
 *
 * Fair play: the path never goes down, a terrace's face is a whole storey (too high to jump, with spring
 * shoes too), every dip has its own ladder out, and wherever a fall could be two storeys the climb rescue
 * floats the hero back up. No ledge needs quick timing: every moving ladder rests at each end.
 * Coin ids starting "m" lie on the main path, "o" are optional extras.
 */
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, DecorData, LadderData, LevelData, Platform } from './types';

/** Street level. */
const G = 1650;
export const STOREY = 150;
/** Ledge height of storey n (0 is the street, 9 the rooftops). */
export const at = (n: number): number => G - n * STOREY;

const WIDTH = 11200;
const HEIGHT = G + 130;

type Point = [number, number];

const row = (x0: number, y: number, count: number, step = 40): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** A terrace of storey n, solid down to the bottom of the level: its face is a wall. */
const terrace = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: HEIGHT - at(n), style: 'ground' });
/** A stone pier in the middle of a dip. */
const pier = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: HEIGHT - at(n), style: 'stone' });
/** A timber balcony or landing: jump or climb up through it. */
const balcony = (x1: number, x2: number, n: number): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style: 'slab' });
/** A striped shop awning, a hop above storey n. */
const awning = (x1: number, x2: number, n: number, up: number): Platform => ({ x: x1, y: at(n) - up, w: x2 - x1, h: 20, style: 'stone' });
/** A ladder from storey `from` to storey `to`. */
const ladder = (x: number, from: number, to: number): LadderData => ({ x, topY: at(to), bottomY: at(from) });

/** Cats asleep in windows set into the terrace walls (see game/level/cats.ts). x and y are the sill. */
export const CAT_WINDOWS = [
  { x: 1154, y: at(1) + 84 }, // beside the first ladder
  { x: 4356, y: at(5) + 84 }, // over the rest ledge
  { x: 6694, y: at(6) + 84 }, // across the way from the helper's terrace
];

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. The street
  ...row(610, at(0) - 24, 2, 50),
  // 2. The first ladder, and up on the terrace
  [1084, at(0) - 90], ...row(1180, at(1) - 24, 2),
  // 3. Between the hop ladders
  [1865, at(1) - 70], [1975, at(1) - 70],
  // 4. Along the sliding ladder's way, and beyond
  [2650, at(1) - 50], [2780, at(1) - 50], ...row(3060, at(1) - 24, 2),
  // 5. Up the lift
  [3476, at(2) - 50], [3560, at(3) - 24],
  // 6. The rolling ladder and its rest ledge
  ...row(3830, at(3) - 24, 3), [4220, at(4) - 24], ...row(4380, at(5) - 24, 2),
  // 7. Over the two ladders that meet
  [5320, at(5) - 70], [5680, at(5) - 70],
  // 8. The ladder that slides to the terrace above
  ...row(5900, at(5) - 24, 2), [6450, at(5) - 100],
  // 9. On the deck, on the way to the grove
  ...row(7040, at(6) - 24, 3),
  // Past the house
  ...row(7560, at(6) - 24, 2), // inside the house
  ...row(7840, at(6) - 24, 3),
  [8030, at(6) - 80], [8070, at(6) - 80], // over the lookout
  ...row(8140, at(6) - 24, 2),
  ...row(8470, at(6) - 24, 3),
  // 10. The cracking planks and the ladder between them
  [8652, at(6) - 24], [8757, at(6) - 24], [8865, at(6) - 24], [8880, at(6) - 90], [9052, at(7) - 24], [9150, at(7) - 24],
  ...row(9240, at(7) - 24, 2), [9326, at(7) - 62], [9354, at(7) - 76], [9382, at(7) - 62], // over the prickles
  // 11. Across on the rope swing
  [9610, at(7) - 50], [9700, at(7) - 36], [9790, at(7) - 50],
  ...row(9950, at(7) - 24, 4),
  // 12. Up to the rooftops
  ...row(10185, at(8) - 24, 2),
  ...row(10360, at(9) - 24, 4), [10540, at(9) - 62], [10564, at(9) - 76], [10588, at(9) - 62],
  ...row(10670, at(9) - 24, 4),
  ...row(10860, at(9) - 24, 6, 36),
];

const optional: Point[] = [
  // Down among the hop ladders
  ...row(1850, at(0) - 24, 3, 50),
  // On an awning above the third terrace
  ...row(3615, at(3) - 114, 3, 35),
  // The house roof
  ...row(7560, at(6) - 190, 5, 40),
  // Down in the dips under the cracking planks: something nice about a slip
  ...row(8660, at(5) - 24, 2),
  ...row(9040, at(5) - 24, 2),
  // A hop on the far tower
  ...row(9950, at(7) - 100, 3, 36),
  // The rooftops: an awning and a high row
  ...row(10430, at(9) - 116, 4, 32),
  ...row(10880, at(9) - 90, 5, 36),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // The deck past her, two rows
  m0: [8270, 726], m10: [8306, 726], m14: [8342, 726], m18: [8378, 726], m22: [8270, 670], m25: [8306, 670], m28: [8342, 670], m30: [8378, 670], m33: [8406, 726],
  // The near tower of the swing
  m34: [9420, 576], m35: [9456, 576],
  // The balcony below the rooftops
  o1: [10100, 426], o4: [10140, 426],
  // The far end of the rooftops
  o7: [11080, 276], o8: [11116, 276],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

/** Scenery standing on storey n. */
const on = (n: number, list: (Omit<DecorData, 'y'>)[]): DecorData[] => list.map((d) => ({ ...d, y: at(n) }));

const decor: DecorData[] = [
  // 1. The street: washing lines and a water tower. A potted tree at the far left hides a portal spot.
  ...on(0, [
    { kind: 'pottedTree', x: 75, scale: 1.3 },
    { kind: 'crateStack', x: 165, scale: 0.8 },
    { kind: 'clothesLine', x: 300 },
    { kind: 'flowerBox', x: 420 },
    { kind: 'sign', x: 560, text: `Welcome to ${NAMES.worlds.ladder}!` },
    { kind: 'stiltHouse', x: 760 },
    { kind: 'sign', x: 930, text: 'Hold Up at a ladder to climb' },
    { kind: 'signalFlag', x: 1036 },
  ]),
  // 2. The first terrace
  ...on(1, [
    { kind: 'flowerBox', x: 1170 },
    { kind: 'pottedTree', x: 1590, scale: 0.9 },
    { kind: 'sign', x: 1660, text: 'Jump from ladder to ladder!' },
    { kind: 'crateStack', x: 2140, scale: 0.8 },
    { kind: 'sign', x: 2350, text: 'Wait for the ladder. No rush!' },
    { kind: 'clothesLine', x: 3120 },
    { kind: 'marketStall', x: 3300 },
    { kind: 'signalFlag', x: 3420 },
  ]),
  // The dips: the second hides a portal spot in its far corner.
  ...on(0, [
    { kind: 'flowerBox', x: 1975, scale: 0.8 },
    { kind: 'crateStack', x: 2640, scale: 0.7 },
    { kind: 'roofGarden', x: 2872 },
  ]),
  // 6. The third terrace, the rest ledge and the fifth
  ...on(3, [
    { kind: 'chimneyPot', x: 3590 },
    { kind: 'clothesLine', x: 3980 },
    { kind: 'signalFlag', x: 4098 },
  ]),
  ...on(5, [
    { kind: 'roofGarden', x: 4460 },
    { kind: 'sign', x: 4380, text: 'Bells are ringing up there!' },
    { kind: 'waterTower', x: 4930 },
    { kind: 'pottedTree', x: 5080, scale: 0.9 },
    { kind: 'crateStack', x: 5850, scale: 0.8 },
    { kind: 'cottage', x: 6040 },
    { kind: 'signalFlag', x: 6210 },
  ]),
  // 9. The big deck, the grove and the thief's house
  ...on(6, [
    { kind: 'flowerBox', x: 6790 },
    { kind: 'grove', x: 7080 },
    { kind: 'grove', x: 7350, flip: true },
    { kind: 'grove', x: 7620 },
    { kind: 'grove', x: 7890, flip: true },
    { kind: 'grove', x: 8160 },
    { kind: 'sign', x: 7160, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'lanternString', x: 7300 },
    { kind: 'lampPost', x: 7450 },
    { kind: 'lampPost', x: 7830 },
    { kind: 'pottedTree', x: 8400, scale: 1.1 },
    { kind: 'sign', x: 8560, text: 'Old planks. Keep moving!' },
    { kind: 'clothesLine', x: 6980 },
  ]),
  // The balcony past the house: a portal spot behind its planter.
  ...on(7, [{ kind: 'pottedTree', x: 8385, scale: 0.85 }]),
  // 11. The two towers and the swing
  ...on(7, [
    { kind: 'chimneyPot', x: 9215 },
    { kind: 'signalFlag', x: 9460 },
    { kind: 'signalFlag', x: 9940, flip: true },
    { kind: 'flowerBox', x: 10040 },
  ]),
  // 12. The rooftops
  ...on(9, [
    { kind: 'chimneyPot', x: 10340 },
    { kind: 'weatherVane', x: 10520 },
    { kind: 'sign', x: 10760, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'tower', x: 10990 },
    { kind: 'pottedTree', x: 11150, scale: 1.1 },
  ]),
];

export const ladderWorld: LevelData = {
  name: NAMES.worlds.ladder,
  kind: 'world',
  theme: 'rung',
  width: WIDTH,
  height: HEIGHT,
  spawn: { x: 420, y: at(0) },
  easyLadders: true,
  // Where a fall could be two storeys: the lift and the rolling ladder, the ladder to the deck, the far towers.
  climb: {
    zones: [
      { x: 3300, y: 0, w: 1200, h: HEIGHT },
      { x: 6200, y: 0, w: 520, h: HEIGHT },
      { x: 8550, y: 0, w: WIDTH - 8550, h: HEIGHT },
    ],
  },
  platforms: [
    // 1. The street
    terrace(0, 1100, 0),
    // 2. The first terrace
    terrace(1100, 1720, 1),
    // 3. The hop ladders' dip
    terrace(1720, 2100, 0),
    terrace(2100, 2500, 1),
    // 4. The sliding ladder's dip
    terrace(2500, 2920, 0),
    // 5. To the lift
    terrace(2920, 3500, 1),
    // 6. The rolling ladder
    terrace(3500, 4300, 3),
    terrace(4300, 5200, 5),
    // 7. Two ladders that meet over a pier
    terrace(5200, 5450, 4),
    pier(5450, 5540, 5),
    terrace(5540, 5800, 4),
    // 8. The ladder across to the deck
    terrace(5800, 6300, 5),
    terrace(6300, 6640, 4),
    // 9. The big deck with the grove
    terrace(6640, 8600, 6),
    // 10. Cracking planks
    terrace(8600, 8810, 5),
    pier(8810, 8920, 6),
    terrace(8920, 9200, 5),
    terrace(9200, 9500, 7),
    // 11. Across the gap, and 12. the rooftops
    terrace(9900, 10300, 7),
    terrace(10300, WIDTH, 9),
  ],
  oneWay: [
    // A short landing stage on each tower of the swing: stepping off it needs no timing.
    balcony(9500, 9540, 7), balcony(9860, 9900, 7),
    balcony(1240, 1540, 2), // the first secret
    awning(3590, 3710, 3, 90),
    balcony(4100, 4300, 4), // the rest ledge
    balcony(4520, 4800, 6), // the second secret
    awning(7370, 7460, 6, 82), // a step up to the house roof
    awning(8110, 8240, 6, 92), // Maya's nook past the house, one jump up
    balcony(8260, 8420, 7), // a portal spot
    balcony(8840, 9000, 7),
    balcony(10060, 10300, 8),
    awning(10420, 10540, 9, 92),
  ],
  rails: [
    { x: 1534, y: at(2) },
    { x: 4106, y: at(4) },
    { x: 4794, y: at(6) },
    { x: 8414, y: at(7) },
    { x: 8846, y: at(7) },
    { x: 10066, y: at(8) },
  ],
  ladders: [
    ladder(1084, 0, 1), // the first ladder
    ladder(1268, 1, 2), // to the first secret
    // 3. Three tall ladders standing in the dip, to hop between, and one up each wall.
    ladder(1736, 0, 1),
    ...[1810, 1920, 2030].map((x) => ({ x, topY: at(1) - 100, bottomY: at(0) })),
    ladder(2084, 0, 1),
    // Ways back up out of the other dips.
    ladder(2516, 0, 1),
    ladder(4276, 4, 5), // on from the rest ledge
    ladder(4548, 5, 6), // to the second secret
    ladder(5216, 4, 5),
    ladder(5556, 4, 5),
    ladder(6316, 4, 5),
    ladder(8288, 6, 7), // to the portal balcony
    ladder(8616, 5, 6),
    ladder(8880, 6, 7),
    ladder(8936, 5, 6),
    ladder(10130, 7, 8),
    ladder(10276, 8, 9),
  ],
  slidingLadders: [
    // 4. Sideways, over the dip.
    { id: 'slide', x: 2472, toX: 2940, topY: at(1) - 130, bottomY: at(1), travelMs: 3200, pauseMs: 2600 },
    // 5. Up and down, two storeys.
    { id: 'lift', x: 3476, topY: at(2), bottomY: at(1), toTopY: at(3), travelMs: 2400, pauseMs: 2800 },
    // 7. Half a cycle apart, so both are at the pier together.
    { id: 'chain1', x: 5172, toX: 5464, topY: at(5) - 130, bottomY: at(5), travelMs: 2600, pauseMs: 2600 },
    { id: 'chain2', x: 5512, toX: 5820, topY: at(5) - 130, bottomY: at(5), travelMs: 2600, pauseMs: 2600, phaseMs: 5200 },
    // 8. Across and up to the deck, where a helper walks.
    { id: 'across', x: 6272, toX: 6616, topY: at(6), bottomY: at(5), travelMs: 3000, pauseMs: 2800 },
  ],
  // 6. It rolls up now and then, and waits while anyone is on it.
  retractingLadders: [{ id: 'roll', x: 4150, topY: at(4), bottomY: at(3), outMs: 6500, warnMs: 2000, awayMs: 2600 }],
  crumbling: [
    { id: 'plank1', x: 8600, y: at(6), w: 105 },
    { id: 'plank2', x: 8705, y: at(6), w: 105 },
    { id: 'plank3', x: 9000, y: at(7), w: 105 },
    { id: 'plank4', x: 9105, y: at(7), w: 95 },
  ],
  // Wide and slow: it can be boarded and left at almost any moment of its swing, and a miss is caught.
  swings: [{ id: 'swing', pivotX: 9700, pivotY: at(7) - 207, length: 240, w: 150, angle: 31.4, periodMs: 3800 }],
  coins,
  hazards: [
    { x: 9330, y: at(7) - 18, w: 48, h: 18 },
    { x: 10540, y: at(9) - 18, w: 48, h: 18 },
  ],
  helpers: [
    { x1: 6820, x2: 6980, y: at(6), speed: 0.55 }, // on the terrace above the sliding ladder
    { x1: 7960, x2: 8090, y: at(6), speed: 0.7 }, // the grove lookout, short of Maya's ledge
    { x1: 8440, x2: 8545, y: at(6), speed: 0.6 }, // two more for Maya to pop
    { x1: 9975, x2: 10085, y: at(7), speed: 0.55 },
    { x1: 10680, x2: 10800, y: at(9), speed: 0.6 },
  ],
  // The two things to look for come last, so nothing else stands in front of their word.
  decor: [...decor, { kind: 'cinnamonWateringCan', x: 1370, y: at(1) }, { kind: 'cinnamonLunchBox', x: 4647, y: at(5) }],
  companion: { x: 8175, y: at(6) - 92, onward: 'up' }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 2760, y: at(0), onward: 'up' },
    { x: 4900, y: at(5), onward: 'up' },
    { x: 6490, y: at(4), onward: 'up' },
  ],
  // Two hidden mini games, each up a ladder of its own, both left of the house.
  secrets: [
    {
      // A star pad on the first balcony.
      id: 'ladder-trail', kind: 'trail', name: 'Balcony dash', skin: 'rung', powerUp: 'quickClimb',
      x: 1345, y: at(2),
      // Two to walk into and two just over the head.
      path: [
        { x: 1385, y: at(2) - 24 },
        { x: 1425, y: at(2) - 64 },
        { x: 1470, y: at(2) - 64 },
        { x: 1505, y: at(2) - 24 },
      ],
    },
    {
      // Bells on the high balcony past the rolling ladder.
      id: 'ladder-chimes', kind: 'chime', name: 'Roof bells', skin: 'rung', powerUp: 'spring',
      x: 4680, y: at(6), chimes: [{ x: 4620, y: at(6) - 100 }, { x: 4685, y: at(6) - 100 }, { x: 4750, y: at(6) - 100 }], coins: 3,
    },
  ],
  peek: [
    { x: 1100, y: at(0) - 130, caption: 'Climb the ladders!' },
    { x: 7640, y: at(6) - 120, caption: "The thief's house, high on a deck" },
    { x: 10900, y: at(9) - 90, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 7500, y: at(6), w: 280, h: 140 }],
  stash: { x: 7700, y: at(6) },
  portalSpots: [
    { x: 80, y: at(0) }, // behind the potted tree at the very start, the opposite way from the path
    { x: 2872, y: at(0) }, // in the far corner of the sliding ladder's dip, behind the planter
    { x: 8385, y: at(7) }, // on a little balcony past the grove
  ],
  levers: [],
  bridges: [],
  pits: [{ x: 9500, w: 400 }],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 1650 },
  ],
};
