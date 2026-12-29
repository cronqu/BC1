/**
 * World 4, Falling: a staircase of sky islands going down and to the right. Each island is a walk; between
 * two islands the hero glides down a drop. The six drops get longer: coins only, cloud shelves, crumbling
 * pieces, prickly ledges to steer around, then all of it together.
 *
 * Fair play: every drop ends on solid ground, so nobody can fall out of the level. No hazard sits below a
 * ledge that the top edge could push the hero off. A rope ladder climbs back up beside every drop, so a
 * coin or a hiding place left behind can always be reached again.
 * Coin ids starting "m" lie on the main path, "o" are optional extras.
 */
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, DropData, LadderData, LevelData, Platform, Rect } from './types';

/** The height of each island, from the start downwards. */
const Y = [420, 940, 1600, 2360, 3220, 4160, 5200] as const;
/** Where each drop's cliff ends: its left side. */
const EDGE = [1100, 2650, 4150, 5650, 8500, 9750] as const;
/** Where each drop's rock pillar stands: its right side. */
const FAR = [1660, 3270, 4810, 6390, 9200, 10510] as const;

const WIDTH = 11400;
const THICK = 120; // island turf and rock; the art hangs roots and rock under it
const DIP = 58; // the safe dips: an easy jump back up
const CLIFF = 160; // the width of the cliff at each island's edge

type Point = [number, number];

const row = (x0: number, y: number, count: number, step = 36): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });

const island = (x1: number, x2: number, y: number): Platform => ({ x: x1, y, w: x2 - x1, h: THICK, style: 'ground' });
/** The tall end of island i, down to the island below: the left side of drop i. */
const cliff = (i: number): Platform => ({ x: EDGE[i] - CLIFF, y: Y[i], w: CLIFF, h: Y[i + 1] - Y[i] + THICK, style: 'ground' });
/** The rock pillar across drop i. It stops high enough to walk under, and starts too high to jump over. */
const pillar = (i: number): Platform => ({ x: FAR[i], y: Y[i] - 170, w: 70, h: Y[i + 1] - Y[i] + 50, style: 'stone' });
/** Drop i. Its left side starts clear of the ladder; a lost life starts it again from the cliff top. */
const drop = (i: number, id: string): DropData => ({
  id,
  x: EDGE[i] + 40,
  y: Y[i],
  w: FAR[i] - EDGE[i] - 40,
  h: Y[i + 1] - Y[i],
  restart: { x: EDGE[i] - 80, y: Y[i] },
});
const ladder = (i: number): LadderData => ({ x: EDGE[i] + 18, topY: Y[i], bottomY: Y[i + 1] });

/** A cloud shelf: jump up through it, land on top. */
const cloud = (x: number, y: number, w: number): Platform => ({ x, y, w, h: 22, style: 'block' });
/** A ledge covered in prickles: a shelf, and the prickles that cover it. */
const prickly = (x: number, y: number, w: number): { ledge: Platform; hazard: Rect } => ({
  ledge: { x, y, w, h: 22, style: 'stone' },
  hazard: { x, y: y - 18, w, h: 18 },
});

const PRICKLY = [
  // Drop 4: over or under the first, rest on the cloud, then stay right of the second.
  prickly(5900, 2640, 220),
  prickly(5740, 2960, 240),
  // Drop 5 and drop 6. Each is placed so that simply gliding right goes past it, and falling
  // down beside the far pillar stays clear of it.
  prickly(9030, 3500, 120),
  prickly(10110, 4600, 140),
];

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // Island 1: the start
  [360, 396], [410, 396], [560, 330],
  // Drop 1: a zigzag to learn gliding with
  [1250, 480], [1370, 540], [1490, 600], [1590, 690], [1470, 770], [1350, 850],
  // Island 2
  ...row(2230, 818, 3, 45),
  // Drop 2: over the cloud shelves
  [3010, 1096], [3070, 1096], [2775, 1276], [2835, 1276], [3110, 1426],
  // Island 3: over the old planks
  [3532, 1560], [3637, 1560],
  // Drop 3: over the crumbling pieces
  [4325, 1746], [4665, 1856], [4395, 1996], [4635, 2126], [4500, 2270],
  // Island 4
  [5035, 2320],
  // Drop 4: the way round the prickles
  [5810, 2600], [5860, 2720], [6010, 2772], [6240, 2806], [6150, 3000],
  // Island 5: past the house
  ...row(7840, 3196, 4, 40),
  ...row(8210, 3196, 3, 36),
  // Drop 5
  [8660, 3300], [8760, 3350], ...row(8620, 3386, 2, 48),
  [8880, 3510], [8960, 3560], ...row(8720, 3690, 4, 80),
  [8760, 3840], [8710, 3872], ...row(8620, 3916, 3, 40),
  ...arc(8880, 9120, 4090, 30, 5),
  // Island 6
  ...row(9290, 4136, 2, 40),
  ...arc(9370, 9460, 4096, 24, 3),
  // Drop 6
  [9880, 4250], ...row(9880, 4326, 3, 40), [10005, 4332],
  [10080, 4390], [10180, 4438], [10280, 4486], [10380, 4556],
  ...row(10390, 4616, 2, 50), ...row(10350, 4796, 2, 50), [10270, 4850],
  ...row(10310, 5006, 3, 40),
  ...arc(10000, 10240, 5130, 40, 5),
  // Island 7: to the wind tower
  ...row(10620, 5176, 3, 40),
  ...row(10920, 5176, 7, 36),
];

const optional: Point[] = [
  // Under the cliff of drop 4, for a careful glider
  [5712, 2830], [5712, 2900],
  // The house roof
  ...row(7530, 3020, 5, 36),
  // Drop 6: skimming over the lookout's shelf
  ...row(9900, 4858, 4, 60),
  // A hop past the tower's lookout
  ...arc(10730, 10850, 5110, 20, 3),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // The cliff top past her island
  m0: [8366, 3196], m4: [8402, 3196], m10: [8438, 3196], m26: [8474, 3196],
  // The landing below, and its cliff top
  m31: [9500, 4136], m33: [9536, 4136], o2: [9620, 4136], o4: [9656, 4136], o6: [9692, 4136],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

export const fallingWorld: LevelData = {
  name: NAMES.worlds.falling,
  kind: 'world',
  theme: 'sky',
  width: WIDTH,
  height: Y[6] + THICK,
  spawn: { x: 220, y: Y[0] },
  glide: true,
  drops: [
    drop(0, 'first'), // coins only
    drop(1, 'shelves'),
    drop(2, 'crumbs'),
    drop(3, 'prickles'),
    drop(4, 'ferry'), // a moving cloud
    drop(5, 'deep'), // everything, and a lookout
  ],
  platforms: [
    // 1. The start island
    island(0, EDGE[0] - CLIFF, Y[0]),
    { x: 520, y: Y[0] - 40, w: 80, h: 40, style: 'block' },
    cliff(0), pillar(0),
    // 2. The first landing
    island(EDGE[0], EDGE[1] - CLIFF, Y[1]),
    cliff(1), pillar(1),
    // 3. The old planks, over a shallow dip
    island(EDGE[1], 3480, Y[2]),
    { x: 3480, y: Y[2] + DIP, w: 210, h: THICK, style: 'ground' },
    island(3690, EDGE[2] - CLIFF, Y[2]),
    cliff(2), pillar(2),
    // 4. The cloud ferry, over another
    island(EDGE[2], 4900, Y[3]),
    { x: 4900, y: Y[3] + DIP, w: 270, h: THICK, style: 'ground' },
    island(5170, EDGE[3] - CLIFF, Y[3]),
    cliff(3), pillar(3),
    // 5. The blossom grove and the thief's house
    island(EDGE[3], EDGE[4] - CLIFF, Y[4]),
    cliff(4), pillar(4),
    // 6. A short breather
    island(EDGE[4], EDGE[5] - CLIFF, Y[5]),
    cliff(5), pillar(5),
    // 7. The wind tower
    island(EDGE[5], WIDTH, Y[6]),
  ],
  oneWay: [
    // 2. A way over the first lookout
    { x: 2215, y: Y[1] - 92, w: 130, h: 20, style: 'slab' },
    // Drop 2: three wide cloud shelves
    cloud(2960, 1130, 180), cloud(2720, 1310, 180), cloud(3030, 1460, 160),
    // 3. A quiet ledge under the bells
    { x: 3750, y: Y[2] - 92, w: 200, h: 20, style: 'slab' },
    // Drop 3: one solid cloud among the crumbling pieces
    cloud(4560, 2160, 160),
    // 4. A high ledge at the top of a ladder
    { x: 5230, y: Y[3] - 160, w: 190, h: 20, style: 'slab' },
    // Drop 4: a cloud to rest on
    cloud(6160, 2840, 170),
    // 5. A way over the grove lookout, and a step up to the house roof
    { x: 6870, y: Y[4] - 92, w: 130, h: 20, style: 'slab' },
    { x: 7360, y: Y[4] - 82, w: 100, h: 20, style: 'stone' },
    // Maya's nook past the house, one jump up
    { x: 8030, y: Y[4] - 92, w: 130, h: 20, style: 'slab' },
    // Drop 5
    cloud(8580, 3950, 170),
    // Drop 6: two clouds, and the lookout's shelf
    cloud(9840, 4360, 180),
    { x: 9820, y: 4920, w: 340, h: 22, style: 'slab' },
    cloud(10290, 5040, 160),
    ...PRICKLY.map((p) => p.ledge),
  ],
  coins,
  hazards: [
    ...PRICKLY.map((p) => p.hazard),
    { x: 9390, y: Y[5] - 18, w: 48, h: 18 },
  ],
  helpers: [
    { x1: 2220, x2: 2340, y: Y[1], speed: 0.6 }, // the first: slow, with a ledge above
    { x1: 5370, x2: 5450, y: Y[3], speed: 0.6 },
    { x1: 6880, x2: 6990, y: Y[4], speed: 0.7 }, // grove lookouts
    { x1: 8190, x2: 8300, y: Y[4], speed: 0.8 }, // past Maya's ledge and well clear of the house door
    { x1: 9870, x2: 10110, y: 4920, speed: 0.7 }, // on a shelf in the last drop
    { x1: 10720, x2: 10860, y: Y[6], speed: 0.7 },
  ],
  // A rope ladder beside every drop climbs back up, and one more reaches the high ledge.
  ladders: [...EDGE.map((_, i) => ladder(i)), { x: 5255, topY: Y[3] - 160, bottomY: Y[3] }],
  crumbling: [
    // Island 3: the old planks
    { id: 'plank1', x: 3480, y: Y[2], w: 105 },
    { id: 'plank2', x: 3585, y: Y[2], w: 105 },
    // Drop 3
    { id: 'crumb1', x: 4260, y: 1780, w: 130 },
    { id: 'crumb2', x: 4600, y: 1890, w: 130 },
    { id: 'crumb3', x: 4330, y: 2030, w: 130 },
    // Drop 5 and drop 6
    { id: 'crumb4', x: 8580, y: 3420, w: 130 },
    { id: 'crumb5', x: 10350, y: 4650, w: 130 },
    { id: 'crumb6', x: 10310, y: 4830, w: 120 },
  ],
  movers: [
    { id: 'ferry', x: 4900, y: Y[3], w: 110, toX: 5060, toY: Y[3], speed: 55, pauseMs: 1500 },
    { id: 'skyFerry', x: 8620, y: 3720, w: 140, toX: 9030, toY: 3720, speed: 60, pauseMs: 1000 },
  ],
  decor: [
    // 1. The start: a windy blossom tree at the far left hides the first portal spot
    { kind: 'skyTree', x: 80, y: Y[0], scale: 1.2 },
    { kind: 'cloudTuft', x: 30, y: Y[0] },
    { kind: 'pinwheels', x: 172, y: Y[0] },
    { kind: 'sign', x: 310, y: Y[0], text: `Welcome to ${NAMES.worlds.falling}!` },
    { kind: 'skyRock', x: 470, y: Y[0], scale: 0.8 },
    { kind: 'birdPerch', x: 660, y: Y[0] },
    { kind: 'sign', x: 850, y: Y[0], text: 'Jump off, then hold jump to glide!' },
    { kind: 'windsock', x: 1050, y: Y[0] },
    { kind: 'waterfall', x: 40, y: Y[0] + 290 },
    { kind: 'hangingVines', x: 560, y: Y[0] + 215 },
    // 2.
    { kind: 'cloudTuft', x: 1230, y: Y[1] },
    { kind: 'sign', x: 1440, y: Y[1], text: 'Ladders take you back up' },
    { kind: 'skyTree', x: 1770, y: Y[1] },
    { kind: 'skyKite', x: 2070, y: Y[1] },
    { kind: 'skyRock', x: 2420, y: Y[1], scale: 0.8 },
    { kind: 'windsock', x: 2600, y: Y[1] },
    { kind: 'hangingVines', x: 1900, y: Y[1] + 215 },
    // 3.
    { kind: 'birdPerch', x: 2930, y: Y[2] },
    { kind: 'skyTree', x: 3400, y: Y[2], flip: true },
    { kind: 'cloudTuft', x: 3690, y: Y[2] },
    { kind: 'sign', x: 4070, y: Y[2], text: 'Old pieces crumble. Keep moving!' },
    { kind: 'waterfall', x: 2980, y: Y[2] + 290 },
    // 4. The high ledge: a tree grows past it and shelters the second portal spot
    { kind: 'skyRock', x: 4340, y: Y[3] },
    { kind: 'pinwheels', x: 4700, y: Y[3] },
    { kind: 'skyTree', x: 5390, y: Y[3], scale: 1.45 },
    { kind: 'sign', x: 5560, y: Y[3], text: 'Prickly ledges below. Steer around them!' },
    { kind: 'hangingVines', x: 4500, y: Y[3] + 215 },
    // 5. The blossom grove
    { kind: 'cloudTuft', x: 5900, y: Y[4] },
    { kind: 'birdPerch', x: 6300, y: Y[4] },
    { kind: 'grove', x: 6590, y: Y[4] },
    { kind: 'grove', x: 6860, y: Y[4], flip: true },
    { kind: 'grove', x: 7130, y: Y[4] },
    { kind: 'grove', x: 7400, y: Y[4], flip: true },
    { kind: 'grove', x: 7670, y: Y[4] },
    { kind: 'grove', x: 7940, y: Y[4], flip: true },
    { kind: 'grove', x: 8210, y: Y[4] },
    { kind: 'sign', x: 6600, y: Y[4], text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'lampPost', x: 6750, y: Y[4] },
    { kind: 'skyTree', x: 7180, y: Y[4] },
    { kind: 'lampPost', x: 7300, y: Y[4] },
    { kind: 'lampPost', x: 7830, y: Y[4] },
    { kind: 'windsock', x: 8440, y: Y[4] },
    // 6. The third portal spot is in the corner behind the drop, the way the path does not go
    { kind: 'skyTree', x: 8600, y: Y[5], scale: 1.15 },
    { kind: 'cloudTuft', x: 8565, y: Y[5] },
    { kind: 'skyRock', x: 9030, y: Y[5] },
    { kind: 'birdPerch', x: 9310, y: Y[5] },
    { kind: 'windsock', x: 9690, y: Y[5] },
    { kind: 'waterfall', x: 8900, y: Y[5] + 290 },
    // 7. The wind tower
    { kind: 'cloudTuft', x: 9860, y: Y[6] },
    { kind: 'skyTree', x: 10640, y: Y[6] },
    { kind: 'sign', x: 11010, y: Y[6], text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'pinwheels', x: 10560, y: Y[6] },
    { kind: 'tower', x: 11220, y: Y[6] },
    { kind: 'skyRock', x: 11370, y: Y[6] },
    { kind: 'hangingVines', x: 10400, y: Y[6] + 215 },
    // Two things to look for. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonKite', x: 1928, y: Y[1] },
    { kind: 'cinnamonAirship', x: 6065, y: Y[4] },
  ],
  companion: { x: 8095, y: Y[4] - 92, onward: 'down' }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 1640, y: Y[1], onward: 'down' },
    { x: 3100, y: Y[2], onward: 'down' },
    { x: 4620, y: Y[3], onward: 'down' },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // A star pad just past the first landing.
      id: 'falling-trail', kind: 'trail', name: 'Feather dash', skin: 'sky', powerUp: 'bigLeaf',
      x: 1800, y: Y[1],
      path: [{ x: 1875, y: 916 }, { x: 1940, y: 862 }, { x: 2005, y: 862 }, { x: 2070, y: 916 }],
    },
    {
      // Wind chimes over a quiet ledge past the old planks.
      id: 'falling-chimes', kind: 'chime', name: 'Wind chimes', skin: 'sky', powerUp: 'cloudBoots',
      x: 3850, y: Y[2] - 92, chimes: [{ x: 3785, y: 1408 }, { x: 3850, y: 1408 }, { x: 3915, y: 1408 }], coins: 3,
    },
  ],
  peek: [
    { x: 1350, y: 620, caption: 'Jump off and glide down' },
    { x: 7480, y: Y[4] - 110, caption: "Find the thief's house" },
    { x: 11100, y: Y[6] - 160, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 7500, y: Y[4], w: 280, h: 140 }],
  stash: { x: 7700, y: Y[4] },
  portalSpots: [
    { x: 75, y: Y[0] }, // behind the blossom tree at the very start, the opposite way from the path
    { x: 5385, y: Y[3] - 160 }, // on the high ledge up the ladder, under the branches
    { x: 8595, y: Y[5] }, // under the drop's cliff, behind the little tree
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 430 },
  ],
};
