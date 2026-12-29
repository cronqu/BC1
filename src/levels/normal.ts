/**
 * World 3, the Normal world: a sunny walk from the orchard, over a stream, past the farm and the oak
 * wood, into town and on to the market. No special effect. Instead each thing the game can do appears
 * alone and safe first, then in pairs. Coin ids starting "m" lie on the main path, "o" are extras.
 */
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, LevelData, Platform } from './types';

const GROUND = 420;
const DIP = 478; // floor of the safe dips: an easy jump back up
const DIRT = 200;

type Point = [number, number];

const row = (x0: number, y: number, count: number, step = 36): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });

const ground = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: DIRT, style: 'ground' });
const dip = (x1: number, x2: number): Platform => ({ x: x1, y: DIP, w: x2 - x1, h: DIRT, style: 'ground' });
/** A stepping stone standing in the water. */
const stone = (x: number, w: number): Platform => ({ x, y: GROUND, w, h: DIRT, style: 'stone' });
/** Something solid standing on the ground, too tall to jump when `y` is under 300. */
const wall = (x: number, y: number, w: number, style: Platform['style']): Platform => ({ x, y, w, h: GROUND - y, style });

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. Orchard
  ...row(360, 396, 2, 50),
  [655, 340], [730, 292], // up the haystack steps
  [860, 396],
  // 2. The stream
  [1250, 384], [1390, 384],
  [1875, 366], [2035, 366],
  [2450, 372], [2560, 372], // on the raft
  // 3. The farm
  [2882, 336], ...row(3000, 246, 2, 80),
  // 4. First helpers
  ...arc(3820, 3940, 384, 28, 3),
  ...arc(4190, 4310, 384, 28, 3),
  // 5. The lever bridge
  ...row(4850, 316, 3, 70),
  // 6. Raft, then ladder
  ...row(5910, 372, 2, 80),
  [6230, 256],
  // 7. The oak wood
  [6900, 396], [7060, 396],
  ...row(7280, 396, 2, 50), // inside the house
  ...row(7560, 396, 3, 40),
  ...arc(7720, 7840, 384, 28, 3),
  // 8. The swing into town
  [8110, 366], [8210, 392], [8310, 366],
  ...row(8400, 396, 2, 40),
  // 9. Rooftops
  [8482, 336], ...row(8550, 246, 2, 70), ...row(8775, 246, 2, 60), ...row(8980, 246, 2, 60),
  // 10. Washing lines, and a second swing
  ...row(9175, 396, 2, 30),
  [9222, 340], [9290, 256],
  ...arc(9640, 9740, 384, 16, 3),
  ...row(9810, 396, 2, 44),
  // 11. Old planks
  ...row(9950, 390, 3, 100),
  // 12. Market
  ...row(10260, 396, 6, 44),
  ...row(10560, 396, 4, 44),
];

const optional: Point[] = [
  ...row(965, 300, 2, 40), // on the orchard branch
  ...row(3070, 152, 3, 35), // the hay loft
  // The house roof
  ...row(7250, 228, 5, 32),
  // Riding the second swing, and hopping up from its two ledges
  [9640, 292], [9690, 306], [9740, 292],
  ...row(9520, 290, 2, 40),
  ...row(9815, 290, 3, 30),
  // Past the last oak, and beside the clock tower
  ...row(7900, 396, 3, 40),
  ...row(10755, 396, 3, 34),
  // Down under the old planks
  ...row(9960, 454, 3, 90),
  // Above the market stalls
  ...arc(10300, 10470, 340, 24, 6),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // Before the swing into town
  m1: [8010, 396], m15: [8044, 396], m18: [8368, 396],
  // The street under the rooftops
  m21: [8720, 396], m26: [8756, 396], m29: [8792, 396], m31: [8828, 396], m34: [9145, 396],
  // Past the washing lines
  o1: [9386, 396], o3: [9420, 396], o4: [9454, 396], o6: [9488, 396],
  // On to the second swing
  o7: [9522, 396], o8: [9556, 396], o18: [9590, 396],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

export const normalWorld: LevelData = {
  name: NAMES.worlds.normal,
  kind: 'world',
  theme: 'countryside',
  width: 10900,
  height: 540,
  spawn: { x: 220, y: GROUND },
  platforms: [
    // 1. Orchard, with two haystack steps
    ground(0, 1150),
    wall(620, 372, 70, 'block'),
    wall(690, 324, 80, 'block'),
    // 2. A shallow ford with stones, then stones over deep water, then the raft over shallows
    dip(1150, 1490),
    stone(1210, 80),
    stone(1350, 80),
    ground(1490, 1760),
    stone(1830, 90),
    stone(1990, 90),
    ground(2150, 2380),
    dip(2380, 2620),
    // 3 and 4. The farm bank (a ladder on each side), then the helpers' field
    ground(2620, 4800),
    { x: 2900, y: 270, w: 300, h: 150, style: 'ground' },
    // 5. A step, a shallow ditch and a high bank: the lever's bridge joins them
    wall(4680, 340, 60, 'block'),
    dip(4800, 5040),
    { x: 5040, y: 340, w: 160, h: DIRT, style: 'ground' },
    ground(5200, 5780),
    // 6. Past the raft, a second bank
    ground(6040, 8060),
    { x: 6160, y: 280, w: 140, h: 140, style: 'ground' },
    // 8. The swing hangs over a shallow dip
    dip(8060, 8360),
    // 9 and 10. Town walls, each with a way up on both sides
    ground(8360, 9900),
    wall(8500, 270, 160, 'stone'),
    wall(9240, 280, 100, 'stone'),
    // 11. Old planks over a shallow cellar
    dip(9900, 10200),
    // 12. Market
    ground(10200, 10900),
  ],
  oneWay: [
    // 1. A low branch
    { x: 940, y: 326, w: 100, h: 20, style: 'slab' },
    // 3. The hay loft, and a quiet ledge under the cow bells
    { x: 3040, y: 176, w: 130, h: 20, style: 'slab' },
    { x: 3330, y: 330, w: 200, h: 20, style: 'slab' },
    // 4. Ways over the helpers for anyone who would rather not meet them
    { x: 3815, y: 320, w: 130, h: 20, style: 'slab' },
    { x: 4195, y: 320, w: 110, h: 20, style: 'slab' },
    // 5. The ledge with the star pad
    { x: 5310, y: 326, w: 90, h: 20, style: 'slab' },
    // Maya's nook past the house, one jump up
    { x: 7790, y: 328, w: 124, h: 20, style: 'slab' },
    // 9. Rooftops over the street, and a balcony above them
    { x: 8730, y: 270, w: 140, h: 20, style: 'slab' },
    { x: 8940, y: 270, w: 140, h: 20, style: 'slab' },
    { x: 8750, y: 176, w: 110, h: 20, style: 'slab' },
    // 10. Landings for the swing over the helper
    { x: 9500, y: 326, w: 80, h: 20, style: 'slab' },
    { x: 9800, y: 326, w: 80, h: 20, style: 'slab' },
  ],
  coins,
  hazards: [],
  helpers: [
    { x1: 3820, x2: 3940, y: GROUND, speed: 0.6 }, // the first: slow, with a ledge above
    { x1: 4190, x2: 4310, y: GROUND, speed: 0.7 },
    { x1: 6620, x2: 6790, y: GROUND, speed: 0.7 }, // lookouts in the wood
    { x1: 7650, x2: 7765, y: GROUND, speed: 0.8 }, // just past the house, short of Maya's ledge
    { x1: 8860, x2: 8980, y: GROUND, speed: 0.6 }, // something more for Maya to pop
    // Among the market stalls. Nothing patrols near the second swing: any way off it lands on clear grass.
    { x1: 10450, x2: 10560, y: GROUND, speed: 0.7 },
  ],
  ladders: [
    { x: 2882, topY: 270, bottomY: GROUND },
    { x: 3218, topY: 270, bottomY: GROUND },
    { x: 6142, topY: 280, bottomY: GROUND },
    { x: 6318, topY: 280, bottomY: GROUND },
    { x: 7536, topY: 254, bottomY: GROUND }, // up to the thief's roof
    { x: 8482, topY: 270, bottomY: GROUND },
    { x: 8678, topY: 270, bottomY: GROUND },
  ],
  // Washing-line ropes, one up each side of the second town wall.
  ropes: [
    { x: 9222, topY: 280, bottomY: GROUND, solidTop: true },
    { x: 9358, topY: 280, bottomY: GROUND, solidTop: true },
  ],
  crumbling: [
    { id: 'plank1', x: 9900, y: GROUND, w: 100 },
    { id: 'plank2', x: 10000, y: GROUND, w: 100 },
    { id: 'plank3', x: 10100, y: GROUND, w: 100 },
  ],
  movers: [
    { id: 'raft1', x: 2380, y: GROUND, w: 110, toX: 2510, toY: GROUND, speed: 55, pauseMs: 1500 },
    { id: 'raft2', x: 5780, y: GROUND, w: 120, toX: 5920, toY: GROUND, speed: 65, pauseMs: 1400 },
  ],
  swings: [
    { id: 'treeSwing', pivotX: 8210, pivotY: 180, length: 240, w: 110, angle: 28, periodMs: 3800 },
    { id: 'lineSwing', pivotX: 9690, pivotY: 104, length: 240, w: 110, angle: 28, periodMs: 3800 },
  ],
  decor: [
    // 1. Orchard: a haystack at the very start hides the first portal spot
    { kind: 'haystack', x: 82, y: GROUND, scale: 1.25 },
    { kind: 'appleTree', x: 45, y: GROUND, scale: 1.3 },
    { kind: 'appleTree', x: 135, y: GROUND, flip: true },
    { kind: 'sign', x: 290, y: GROUND, text: `Welcome to ${NAMES.worlds.normal}!` },
    { kind: 'fence', x: 470, y: GROUND },
    { kind: 'flowerBed', x: 560, y: GROUND },
    { kind: 'appleTree', x: 1000, y: GROUND, scale: 1.2 },
    { kind: 'hedge', x: 1100, y: GROUND },
    // 2. The stream
    { kind: 'sign', x: 1140, y: GROUND, text: 'Hop from stone to stone' },
    { kind: 'bush', x: 1540, y: GROUND },
    { kind: 'sign', x: 1650, y: GROUND, text: 'Deep water!' },
    { kind: 'flowerBed', x: 2200, y: GROUND },
    { kind: 'sign', x: 2300, y: GROUND, text: 'Ride the raft' },
    // 3. The farm
    { kind: 'haystack', x: 2700, y: GROUND, scale: 1.1 },
    { kind: 'fence', x: 2800, y: GROUND },
    { kind: 'windmill', x: 3420, y: GROUND },
    { kind: 'haystack', x: 3590, y: GROUND, flip: true },
    // 4.
    { kind: 'sign', x: 3690, y: GROUND, text: `Jump over the ${NAMES.helperSpecies}s` },
    { kind: 'scarecrow', x: 4060, y: GROUND },
    { kind: 'hedge', x: 4400, y: GROUND, scale: 1.1 },
    // 5.
    { kind: 'sign', x: 4520, y: GROUND, text: 'Pull the lever to make a bridge' },
    { kind: 'appleTree', x: 5330, y: GROUND, scale: 1.1, flip: true },
    { kind: 'fence', x: 5500, y: GROUND },
    { kind: 'flowerBed', x: 5640, y: GROUND },
    // 7. The oak wood
    { kind: 'grove', x: 6480, y: GROUND },
    { kind: 'grove', x: 6710, y: GROUND, flip: true },
    { kind: 'grove', x: 6940, y: GROUND },
    { kind: 'grove', x: 7170, y: GROUND, flip: true },
    { kind: 'grove', x: 7400, y: GROUND },
    { kind: 'grove', x: 7630, y: GROUND, flip: true },
    { kind: 'grove', x: 7860, y: GROUND },
    { kind: 'sign', x: 6420, y: GROUND, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'oak', x: 6860, y: GROUND },
    { kind: 'lampPost', x: 7110, y: GROUND },
    { kind: 'oak', x: 7690, y: GROUND, flip: true },
    { kind: 'bush', x: 7930, y: GROUND, scale: 1.2 },
    // 8. Into town
    { kind: 'sign', x: 8022, y: GROUND, text: 'Jump on the swing' }, // clear of Maya's hedge
    { kind: 'lampPost', x: 8410, y: GROUND },
    // 9. Cottages under the rooftops. The second cottage hides a portal spot behind it, and the big oak
    // that grows past the balcony hides the third among its leaves.
    { kind: 'oak', x: 8805, y: GROUND, scale: 1.6 },
    { kind: 'cottage', x: 8800, y: GROUND },
    { kind: 'cottage', x: 9020, y: GROUND, flip: true },
    // 10. Washing lines
    { kind: 'washingLine', x: 9140, y: GROUND },
    { kind: 'washingLine', x: 9460, y: GROUND, flip: true },
    { kind: 'well', x: 9860, y: GROUND },
    // 12. The market and the clock tower
    { kind: 'marketStall', x: 10290, y: GROUND },
    { kind: 'marketStall', x: 10470, y: GROUND, flip: true },
    { kind: 'sign', x: 10630, y: GROUND, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'lampPost', x: 10525, y: GROUND },
    { kind: 'tower', x: 10730, y: GROUND },
    { kind: 'flowerBed', x: 10865, y: GROUND },
    // Two things to look for. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonMailbox', x: 829, y: GROUND },
    { kind: 'cinnamonBarrow', x: 7006, y: GROUND },
  ],
  companion: { x: 7852, y: 328 }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 2760, y: GROUND },
    { x: 3320, y: GROUND },
    { x: 5120, y: 340 },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // Cow bells over a quiet ledge past the farm.
      id: 'normal-cowbells', kind: 'chime', name: 'Cow bells', skin: 'farm', powerUp: 'spring',
      x: 3430, y: 330, chimes: [{ x: 3355, y: 232 }, { x: 3430, y: 232 }, { x: 3505, y: 232 }], coins: 3,
    },
    {
      // A star pad on a little ledge past the lever bridge starts a quick dash.
      id: 'normal-dash', kind: 'trail', name: 'Meadow dash', skin: 'farm', powerUp: 'magnet',
      x: 5345, y: 326, path: [{ x: 5440, y: 300 }, { x: 5510, y: 322 }, { x: 5580, y: 352 }, { x: 5650, y: 392 }],
    },
  ],
  peek: [
    { x: 1800, y: 330, caption: 'Hop across the stream' },
    { x: 4860, y: 310, caption: 'Pull levers, climb ladders' },
    { x: 6700, y: 300, caption: 'A shady oak wood' },
    { x: 7360, y: 310, caption: "Find the thief's house" },
    { x: 10500, y: 260, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 7220, y: GROUND, w: 280, h: 140 }],
  stash: { x: 7430, y: GROUND },
  portalSpots: [
    { x: 75, y: GROUND }, // behind the haystack at the very start, the opposite way from the path
    { x: 9064, y: GROUND }, // down in the quiet street, behind the cottage under the rooftops
    { x: 8805, y: 176 }, // the balcony above the rooftops, among the oak leaves
  ],
  levers: [{ id: 'lever1', x: 4610, y: GROUND, opens: 'plankBridge' }],
  bridges: [{ id: 'plankBridge', x: 4740, y: 340, w: 300, h: 18 }],
  pits: [
    { x: 1760, w: 70 },
    { x: 1920, w: 70 },
    { x: 2080, w: 70 },
    { x: 5780, w: 260 },
  ],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 430 },
  ],
};
