/**
 * World 2, the Desert. Two ideas, each met somewhere safe first: quicksand, which slows and sinks,
 * and sandstorms, which push sideways after a warning. No storm can blow the player into a pit or
 * onto spikes. Coin ids starting "m" lie on the main path, "o" are optional extras.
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

const sand = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: DIRT, style: 'ground' });
/** A rock to hide behind: tall enough to stop the wind, low enough to hop over. */
const rock = (x: number): Platform => ({ x, y: GROUND - 56, w: 44, h: 56, style: 'stone' });

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. The caravan camp
  ...row(350, 396, 2, 50),
  ...arc(490, 610, 352, 26, 3),
  // 2. First quicksand
  ...arc(1100, 1220, 374, 26, 3),
  // 3. Planks and stepping stones
  ...row(1876, 328, 3, 34), // on the plank
  ...row(2370, 342, 1), // on the stones
  ...row(2450, 342, 1),
  ...row(2836, 396, 3, 34), // a tempting pool
  // 4. First sandstorm
  ...row(3330, 396, 2, 250),
  ...row(3940, 396, 1),
  // 5. The dry gully
  ...row(4640, 390, 2, 60), // over the dip
  ...arc(4965, 5175, 384, 44, 4), // over the pit
  // 6. Windy ledges
  ...row(5970, 316, 2, 40),
  ...row(6190, 276, 2, 40),
  // 7. The palm grove
  ...row(7120, 396, 3, 36), // inside the house
  ...row(7430, 396, 3),
  ...row(7620, 396, 2),
  ...arc(7880, 7970, 352, 30, 3), // over the spikes
  // 8. A long leap with the wind
  ...row(8240, 396, 3),
  ...arc(8470, 8800, 350, 78, 9),
  ...row(8900, 396, 6, 40),
  ...row(9100, 396, 2, 40),
  // 9. The rug ferry
  ...row(9255, 372, 4, 80),
  // 10. A storm over soft sand
  ...row(9560, 396, 3),
  ...row(9800, 328, 3, 30), // on the plank
  ...row(9930, 396, 3),
  // 11. To the tall building
  ...row(10040, 396, 6, 40),
];

const optional: Point[] = [
  ...row(100, 396, 1), // a clue behind the camp palms
  ...row(5560, 170, 3, 30), // the rope ledge
  // The house roof and the lookout above it
  ...row(7130, 228, 6, 32),
  ...row(7455, 166, 4, 28),
  // High over the soft sand, for a good leap
  ...row(8600, 222, 3, 30),
  // Under the stepping stones at the last pool
  ...row(9785, 396, 3, 30),
  // A little ledge past the long pool
  ...row(8925, 316, 4, 30),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax),
// and one that lay exactly on top of another.
const moves: CoinMoves = {
  // Past the spikes
  m0: [7985, 396], m9: [8015, 396], m14: [8045, 396],
  // After the shady hollow
  m17: [8348, 396], m18: [8381, 396], m22: [8414, 396], m26: [8447, 396],
  // A higher line to jump for
  m28: [8000, 340], m29: [8028, 340], m31: [8056, 340],
  // After the long leap
  m33: [8840, 396], m36: [8870, 396],
  // The two rows before the rug ferry overlapped: this one goes on to the end of the bank
  m58: [9180, 396],
  // The last run to the tall building
  o2: [10270, 396], o5: [10310, 396], o6: [10346, 396], o8: [10382, 396], o9: [10500, 396], o11: [10536, 396], o13: [10572, 396],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  moves,
);

/** The row of clay pots in the camp, one of which hides a friendly lizard (see game/level/lizard.ts). */
export const LIZARD_POTS = [720, 768, 816].map((x) => ({ x, y: GROUND }));

export const desertWorld: LevelData = {
  name: NAMES.worlds.desert,
  kind: 'world',
  theme: 'desert',
  width: 10650,
  height: 540,
  spawn: { x: 220, y: GROUND },
  platforms: [
    // 1. The caravan camp, and the flat run up to the first soft sand
    sand(0, 1100),
    { x: 520, y: 380, w: 80, h: 40, style: 'block' },
    // 2 and 3. Firm banks between the pools
    sand(1220, 1800),
    sand(2020, 2300),
    sand(2520, 2800),
    // 4. A wide, flat stretch with two rocks for the first storm
    sand(2940, 4560),
    rock(3440),
    rock(3740),
    // 5. The dry gully: a shallow dip, then a real pit
    { x: 4560, y: DIP, w: 210, h: DIRT, style: 'ground' },
    sand(4770, 4980),
    // 6 and 7. Firm ground under the windy ledges and through the grove
    sand(5160, 8060),
    { x: 8060, y: DIP, w: 140, h: DIRT, style: 'ground' }, // a shady hollow
    // 8. Either side of the long pool
    sand(8200, 8500),
    sand(8760, 9200),
    // 10. Past the ferry, with a rock before the last pool
    sand(9500, 9760),
    rock(9660),
    // 11. The tall building
    sand(9890, 10650),
  ],
  oneWay: [
    // 3. The dry ways over the soft sand
    { x: 1850, y: 352, w: 120, h: 18, style: 'slab' },
    { x: 2345, y: 366, w: 60, h: 18, style: 'stone' },
    { x: 2425, y: 366, w: 60, h: 18, style: 'stone' },
    // 4. A quiet ledge for the chimes
    { x: 3990, y: 328, w: 210, h: 20, style: 'slab' },
    // 6. The rope ledge, then wide ledges in the wind (firm ground underneath)
    { x: 5525, y: 200, w: 180, h: 20, style: 'slab' },
    { x: 5930, y: 340, w: 170, h: 20, style: 'slab' },
    { x: 6150, y: 300, w: 170, h: 20, style: 'slab' },
    { x: 6370, y: 340, w: 170, h: 20, style: 'slab' },
    // 7. Steps up to the house roof, and a lookout beyond it
    { x: 6940, y: 338, w: 100, h: 20, style: 'stone' },
    { x: 7430, y: 192, w: 130, h: 20, style: 'slab' },
    // Maya's nook past the house, one jump up
    { x: 7660, y: 328, w: 130, h: 20, style: 'slab' },
    // 8. A look back at the leap
    { x: 8905, y: 340, w: 140, h: 18, style: 'slab' },
    // 10.
    { x: 9775, y: 352, w: 100, h: 18, style: 'slab' },
  ],
  coins,
  hazards: [{ x: 7900, y: GROUND - 18, w: 48, h: 18 }],
  helpers: [
    { x1: 5290, x2: 5430, y: GROUND, speed: 0.7 },
    { x1: 6700, x2: 6880, y: GROUND, speed: 0.7 }, // forest lookouts
    { x1: 7560, x2: 7636, y: GROUND, speed: 0.8 }, // stops short of Maya's ledge
    { x1: 8930, x2: 9060, y: GROUND, speed: 0.6 }, // for Maya to pop; the ledge above is the way over
    { x1: 10050, x2: 10170, y: GROUND, speed: 0.7 },
  ],
  ladders: [],
  ropes: [{ x: 5500, topY: 170, bottomY: GROUND }],
  crumbling: [
    { id: 'dip1', x: 4560, y: GROUND, w: 105 },
    { id: 'dip2', x: 4665, y: GROUND, w: 105 },
    { id: 'pit1', x: 4980, y: GROUND, w: 90 },
    { id: 'pit2', x: 5070, y: GROUND, w: 90 },
  ],
  movers: [{ id: 'ferry', x: 9200, y: GROUND, w: 110, toX: 9390, toY: GROUND, speed: 70, pauseMs: 1400 }],
  quicksand: [
    { id: 'first', x: 1100, y: GROUND, w: 120, depth: 30 }, // short and shallow, with nothing near
    { id: 'plank', x: 1800, y: GROUND, w: 220, depth: 40 },
    { id: 'stones', x: 2300, y: GROUND, w: 220, depth: 40 },
    { id: 'coins', x: 2800, y: GROUND, w: 140, depth: 36 },
    { id: 'leap', x: 8500, y: GROUND, w: 260, depth: 40 },
    { id: 'windy', x: 9760, y: GROUND, w: 130, depth: 40 }, // narrow: even against the wind it is safe to wade
  ],
  storms: [
    // Head winds: holding forward still gains ground, and behind each is only firm sand.
    { id: 'first', x: 3200, w: 700, direction: -1, idleMs: 3200, warnMs: 2200, activeMs: 3000 },
    { id: 'ledges', x: 5880, w: 660, direction: -1, strength: 1.1 },
    // A wind at your back: it turns a long jump into an easy one.
    { id: 'leap', x: 8260, w: 600, direction: 1, idleMs: 2200, activeMs: 3600, strength: 1.1 },
    // Across the last pool, with a rock to wait behind. It stops well short of the ferry's pit.
    { id: 'windy', x: 9600, w: 360, direction: -1, idleMs: 3800, strength: 0.9, offsetMs: 800 },
  ],
  decor: [
    // 1. The caravan camp
    { kind: 'palm', x: 45, y: GROUND, scale: 1.2 },
    { kind: 'palm', x: 128, y: GROUND, scale: 0.9, flip: true },
    { kind: 'sign', x: 290, y: GROUND, text: `Welcome to ${NAMES.worlds.desert}!` },
    { kind: 'tent', x: 440, y: GROUND },
    { kind: 'rug', x: 650, y: GROUND, scale: 0.9 },
    { kind: 'tent', x: 910, y: GROUND, scale: 0.85, flip: true },
    // 2 and 3.
    { kind: 'sign', x: 990, y: GROUND, text: 'Soft sand! Keep jumping' },
    { kind: 'rock', x: 1290, y: GROUND, scale: 0.8 },
    { kind: 'cactus', x: 1540, y: GROUND },
    { kind: 'scrub', x: 1690, y: GROUND },
    { kind: 'palm', x: 2090, y: GROUND },
    { kind: 'pot', x: 2220, y: GROUND },
    { kind: 'cactus', x: 2610, y: GROUND, scale: 0.9, flip: true },
    { kind: 'scrub', x: 2730, y: GROUND },
    // 4.
    { kind: 'sign', x: 3090, y: GROUND, text: 'Flags flapping? Hide behind a rock' },
    { kind: 'scrub', x: 3620, y: GROUND },
    { kind: 'cactus', x: 3940, y: GROUND, scale: 0.8 },
    { kind: 'well', x: 4300, y: GROUND },
    { kind: 'palm', x: 4430, y: GROUND, scale: 1.1 },
    // 5 and 6.
    { kind: 'rock', x: 4850, y: GROUND, scale: 0.8 },
    { kind: 'marketStall', x: 5240, y: GROUND },
    { kind: 'cactus', x: 5760, y: GROUND },
    { kind: 'scrub', x: 6050, y: GROUND },
    { kind: 'rock', x: 6320, y: GROUND },
    { kind: 'pot', x: 6480, y: GROUND },
    // 7. The palm grove
    { kind: 'grove', x: 6660, y: GROUND },
    { kind: 'grove', x: 6930, y: GROUND, flip: true },
    { kind: 'grove', x: 7200, y: GROUND },
    { kind: 'grove', x: 7470, y: GROUND, flip: true },
    { kind: 'grove', x: 7740, y: GROUND },
    { kind: 'lampPost', x: 6520, y: GROUND },
    { kind: 'sign', x: 6660, y: GROUND, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'palm', x: 6840, y: GROUND, scale: 1.2 },
    { kind: 'lampPost', x: 7040, y: GROUND },
    { kind: 'lampPost', x: 7400, y: GROUND },
    { kind: 'palm', x: 7820, y: GROUND, scale: 1.1, flip: true },
    { kind: 'scrub', x: 8040, y: GROUND, scale: 1.2 },
    { kind: 'scrub', x: 8225, y: GROUND, flip: true },
    // 8 and 9.
    { kind: 'sign', x: 8385, y: GROUND, text: 'Jump when the wind is behind you!' },
    { kind: 'cactus', x: 8940, y: GROUND },
    { kind: 'palm', x: 9120, y: GROUND, scale: 0.9 },
    // 10 and 11.
    { kind: 'pot', x: 9545, y: GROUND, scale: 0.8 },
    { kind: 'lampPost', x: 9950, y: GROUND },
    { kind: 'scrub', x: 10010, y: GROUND },
    { kind: 'sign', x: 10290, y: GROUND, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'tower', x: 10450, y: GROUND },
    { kind: 'palm', x: 10610, y: GROUND, scale: 1.15, flip: true },
    // Two things to look for. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonJar', x: 1616, y: GROUND },
    { kind: 'cinnamonCamel', x: 5605, y: GROUND },
  ],
  companion: { x: 7725, y: 328 }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 2160, y: GROUND },
    { x: 4200, y: GROUND },
    { x: 6455, y: 340 },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // A star pad between the first two pools.
      id: 'desert-trail', kind: 'trail', name: 'Caravan stars', skin: 'desert', powerUp: 'sandShoes',
      x: 1360, y: GROUND,
      path: [{ x: 1430, y: 396 }, { x: 1500, y: 340 }, { x: 1570, y: 340 }, { x: 1640, y: 396 }],
    },
    {
      // Chimes on a quiet ledge past the first storm.
      id: 'desert-chimes', kind: 'chime', name: 'Camel bells', skin: 'desert', powerUp: 'goggles',
      x: 4095, y: 328, chimes: [{ x: 4030, y: 228 }, { x: 4095, y: 228 }, { x: 4160, y: 228 }], coins: 3,
    },
  ],
  peek: [
    { x: 1900, y: 330, caption: 'Watch out for soft sand' },
    { x: 3500, y: 320, caption: 'Sandstorms! Rocks keep you safe' },
    { x: 7150, y: 310, caption: "The thief's house, in a palm grove" },
    { x: 10300, y: 260, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 7080, y: GROUND, w: 280, h: 140 }],
  stash: { x: 7280, y: GROUND },
  portalSpots: [
    { x: 5660, y: 200 }, // on the high ledge above the rope
    { x: 8130, y: DIP }, // in the shady hollow past the grove
    { x: 9135, y: GROUND }, // past the long leap, by the last palm before the ferry
  ],
  levers: [],
  bridges: [],
  pits: [
    { x: 4980, w: 180 },
    { x: 9200, w: 300 },
  ],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 430 },
  ],
};
