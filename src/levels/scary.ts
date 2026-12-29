/**
 * World 7, the Scary world: a cosy walk through Glimmer Hollow at night. Two ideas, each met somewhere safe
 * first: the dark (your lantern, glowing coins and lanterns that light as you pass) and silly ghosts, which
 * can only bump while they glow. Waiting is always safe: a ghost keeps to its own short path, and in a lit
 * lantern's light it stays shy. A bump costs coins, never a life; only the two pits and the puff trap can
 * cost a life. Coin ids starting "m" lie on the main path, "o" are optional extras.
 */
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, GhostData, LanternData, LevelData, LightData, Platform, RailData } from './types';

const GROUND = 420;
const DIP = 478; // floor of the safe dips: an easy jump back up
const DIRT = 200;

type Point = [number, number];

const row = (x0: number, y: number, count: number, step = 40): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);

/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });

const ground = (x1: number, x2: number): Platform => ({ x: x1, y: GROUND, w: x2 - x1, h: DIRT, style: 'ground' });
const dip = (x1: number, x2: number): Platform => ({ x: x1, y: DIP, w: x2 - x1, h: DIRT, style: 'ground' });

/**
 * The old lookout: a short climb in the dark. Two ladders lead up its left side (ladders, so it can be
 * climbed down again), a wall holds up its right side, and stone steps come down from the wall.
 */
export const LOOKOUT = { x: 5700, top: 132, mid: 276, wall: 300 } as const;
const T = LOOKOUT.x;
const step = (x: number, w: number, y: number): Platform => ({ x, y, w, h: GROUND - y, style: 'stone' });

/** Where the shy ghost's window stands (see game/level/shyGhost.ts). */
export const SHY_WINDOW = { x: 1150, y: GROUND };

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. The home glade
  ...row(640, 396, 3, 75),
  // 2. The dark walk: a long, safe trail to follow
  ...row(900, 396, 7, 75),
  // 3. Past the first sleeping lantern
  ...row(1610, 396, 2, 60),
  // 4. Past the first ghost
  ...row(2300, 396, 2, 50),
  // 5 and 6. Between the two ghosts
  [3150, 396], [3250, 396],
  // 7. Stepping ledges
  [3765, 336], [3940, 296], [4000, 296],
  // 8. The lantern that needs waking
  [4545, 396], [4655, 396],
  // 9. Over the gap after the puff trap
  ...arc(5355, 5495, 372, 34, 3),
  // 10. Up the old lookout
  [T + 30, 330], [T + 180, 196], [T + 100, 108],
  // 12. Inside the thief's house
  ...row(7040, 396, 2, 50),
  // 13. Past the house
  ...row(7720, 396, 4),
  ...row(7935, 396, 4, 50), // over the creaky bridge
  ...row(8160, 396, 3),
  ...row(8460, 396, 4),
  // 14. The floating ferry
  ...row(8840, 372, 4, 45),
  ...row(9180, 396, 3),
  // 15. Ghosts that take turns
  ...row(9480, 396, 5),
  ...row(9700, 396, 4),
  ...row(9980, 396, 5),
  ...row(10190, 396, 4),
  // Higher rows, a jump away
  ...row(8470, 340, 3),
  ...row(9500, 340, 4),
  ...row(10000, 340, 4),
  ...row(10210, 340, 3),
  // 16. To the crooked tower: the coins stop short of its sign and its lit windows.
  ...row(10480, 396, 6, 36),
];

const optional: Point[] = [
  // The far end of the lookout, over the big drop
  [T - 50, 108], [T - 10, 108],
  // Down in the hollow under the stepping ledges
  ...row(3920, 454, 2, 60),
  // Down the lookout's steps
  [T + 475, 252],
  // The house roof
  ...row(7010, 260, 6, 36),
  // High over the floating ferry
  ...row(8845, 280, 4, 45),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // A higher line past the little hollow
  m1: [7690, 340], m5: [7724, 340], m7: [7758, 340], m13: [7792, 340],
  // After the lantern before the ferry
  m28: [8640, 396], o6: [8672, 396], o8: [8704, 396], o10: [8736, 396],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

const lantern = (id: string, x: number, y = GROUND, lit = true): LanternData => ({ id, x, y, lit });

/** Lanterns: rests beside the ghosts, and two that sleep until the hero walks past. */
export const scaryLanterns: LanternData[] = [
  lantern('gate', 420),
  lantern('sleepy', 1500, GROUND, false),
  lantern('first', 1900),
  lantern('between', 3200),
  lantern('stones', 3640),
  lantern('wake', 4600, GROUND, false),
  lantern('lookout-foot', 5570),
  lantern('lookout-top', T + 150, LOOKOUT.top),
  lantern('grove-left', 6850),
  lantern('grove-right', 7320),
  lantern('bridge', 7830),
  lantern('before-ferry', 8610),
  lantern('after-ferry', 9120),
  lantern('turns', 9650),
  lantern('last', 10140),
];

const light = (x: number, y: number, radius: number, warmth: number): LightData => ({ x, y, radius, warmth });

const lights: LightData[] = [
  light(80, 392, 100, 0.15), // the nook behind the start
  light(SHY_WINDOW.x, 300, 96, 0.5), // the shy ghost's window
  light(T + 30, 345, 110, 0.4), // the ladders
  light(T + 180, 215, 100, 0.3),
  // The grove: the brightest, cosiest place.
  light(6780, 330, 190, 1),
  light(7100, 325, 220, 1),
  light(7420, 330, 190, 1),
  light(7600, 440, 110, 0.15), // the little hollow past the grove
  light(10650, 236, 110, 0.15), // the high ledge
  light(10960, 300, 160, 0.8), // the crooked tower
];

/**
 * Each ghost drifts a short way and takes its turn. Faded it cannot bump: a whole shimmer and giggle comes
 * before it glows. The first ones rest a long while; later ones keep different times.
 */
export const scaryGhosts: GhostData[] = [
  { id: 'first', x: 2100, y: GROUND, toX: 2220, variant: 0, visibleMs: 2200, hiddenMs: 3000 },
  { id: 'left', x: 2900, y: GROUND, toX: 3000, variant: 1, visibleMs: 2200, hiddenMs: 2800 },
  { id: 'right', x: 3390, y: GROUND, toX: 3450, variant: 2, visibleMs: 2200, hiddenMs: 2800, offsetMs: 1600 },
  { id: 'stepper', x: 3920, y: 320, toX: 4020, variant: 0, visibleMs: 2200, hiddenMs: 3000 },
  { id: 'wake', x: 4520, y: GROUND, toX: 4720, variant: 1, visibleMs: 2400, hiddenMs: 3000 },
  { id: 'bridge', x: 8290, y: GROUND, toX: 8400, variant: 2, visibleMs: 2200, hiddenMs: 2800 },
  { id: 'sleepy', x: 9330, y: GROUND, toX: 9450, variant: 0, visibleMs: 1800, hiddenMs: 3600 },
  { id: 'quick', x: 9850, y: GROUND, toX: 9940, variant: 1, visibleMs: 1600, hiddenMs: 2200 },
  { id: 'slow', x: 10340, y: GROUND, toX: 10420, variant: 2, visibleMs: 3200, hiddenMs: 3400 },
];

/** Rails on the lookout's outer edge. A jump clears them, and the bubble catches the long drop beyond. */
const rails: RailData[] = [
  { x: T - 80 + 6, y: LOOKOUT.top },
  { x: T + 6, y: LOOKOUT.mid },
];

export const scaryWorld: LevelData = {
  name: NAMES.worlds.scary,
  kind: 'world',
  theme: 'spooky',
  width: 11100,
  height: 540,
  spawn: { x: 300, y: GROUND },
  platforms: [
    ground(0, 3670),
    dip(3670, 4210), // 7. a safe hollow under the stepping ledges
    ground(4210, 5380),
    ground(5470, 7520), // 9. a gap to hop
    // 10. The lookout's wall, and the steps down from it
    step(T + LOOKOUT.wall, 70, LOOKOUT.top),
    step(T + 370, 70, 204),
    step(T + 440, 70, 276),
    step(T + 510, 70, 348),
    dip(7520, 7680), // a little hollow past the grove
    ground(7680, 7900),
    dip(7900, 8110), // under the creaky bridge
    ground(8110, 8750),
    ground(9030, 11100),
  ],
  oneWay: [
    // 5. A ledge with the moonbeam pad
    { x: 2430, y: 340, w: 170, h: 20, style: 'slab' },
    // 7. Stepping ledges
    { x: 3710, y: 360, w: 110, h: 20, style: 'block' },
    { x: 3890, y: 320, w: 150, h: 20, style: 'block' },
    { x: 4095, y: 370, w: 85, h: 20, style: 'block' },
    // 10. The lookout
    { x: T, y: LOOKOUT.mid, w: LOOKOUT.wall, h: 20, style: 'slab' },
    { x: T - 80, y: LOOKOUT.top, w: LOOKOUT.wall + 80, h: 20, style: 'block' },
    // 11. A quiet ledge for the owl bells
    { x: 6340, y: 340, w: 170, h: 20, style: 'slab' },
    // Maya's nook past the house, one jump up, in the grove's light
    { x: 7430, y: 328, w: 130, h: 20, style: 'slab' },
    // 16. Up to a high, quiet ledge
    { x: 10475, y: 340, w: 90, h: 18, style: 'slab' },
    { x: 10580, y: 262, w: 120, h: 18, style: 'slab' },
  ],
  // The zone reaches well to the left: a running jump over the top rail carries that far before the catch.
  climb: { zones: [{ x: T - 400, y: 0, w: 400 + LOOKOUT.wall + 70, h: 540 }] },
  rails,
  easyLadders: true,
  coins,
  hazards: [],
  helpers: [],
  ladders: [
    { x: T + 34, topY: LOOKOUT.mid, bottomY: GROUND },
    { x: T + 180, topY: LOOKOUT.top, bottomY: LOOKOUT.mid },
  ],
  crumbling: [
    { id: 'creak1', x: 7900, y: GROUND, w: 105 },
    { id: 'creak2', x: 8005, y: GROUND, w: 105 },
  ],
  movers: [{ id: 'ferry', x: 8750, y: GROUND, w: 120, toX: 8910, toY: GROUND, speed: 60, pauseMs: 1800 }],
  traps: [{ id: 'puff', kind: 'snowBurst', x: 5150, y: GROUND, idleMs: 2800 }],
  dark: { lanterns: scaryLanterns, lights },
  ghosts: scaryGhosts,
  decor: [
    // 1. The home glade, with a nook at its back
    { kind: 'crookedHouse', x: 120, y: GROUND, scale: 0.85 },
    { kind: 'glowshrooms', x: 190, y: GROUND, scale: 0.8 },
    { kind: 'sign', x: 540, y: GROUND, text: `Welcome to ${NAMES.worlds.scary}!` },
    // 2. The dark walk
    { kind: 'twistyTree', x: 830, y: GROUND },
    { kind: 'glowshrooms', x: 1010, y: GROUND, scale: 0.8 },
    { kind: 'wonkyFence', x: 1290, y: GROUND },
    { kind: 'bareTree', x: 1390, y: GROUND },
    // 3 and 4. The first lanterns and the first ghost
    { kind: 'bush', x: 1700, y: GROUND },
    { kind: 'sign', x: 1800, y: GROUND, text: 'Ghost ahead! Wait till it fades.' },
    { kind: 'twistyTree', x: 2280, y: GROUND, flip: true },
    // 5.
    { kind: 'owlPost', x: 2350, y: GROUND },
    { kind: 'glowshrooms', x: 2780, y: GROUND, scale: 0.8 },
    // 6.
    { kind: 'bareTree', x: 3050, y: GROUND },
    { kind: 'bush', x: 3330, y: GROUND },
    // 7.
    { kind: 'glowshrooms', x: 3810, y: DIP },
    { kind: 'glowshrooms', x: 4110, y: DIP, flip: true },
    // 8.
    { kind: 'sign', x: 4330, y: GROUND, text: 'Walk by the lantern to light it' },
    { kind: 'twistyTree', x: 4860, y: GROUND },
    // 9.
    { kind: 'wonkyFence', x: 4990, y: GROUND, scale: 0.8 },
    { kind: 'sign', x: 5030, y: GROUND, text: 'Watch for the puff!' },
    { kind: 'bareTree', x: 5290, y: GROUND, flip: true },
    // 10. and 11.
    { kind: 'owlPost', x: 6320, y: GROUND, flip: true },
    { kind: 'glowshrooms', x: 6560, y: GROUND },
    // 12. The grove
    { kind: 'sign', x: 6720, y: GROUND, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'grove', x: 6660, y: GROUND },
    { kind: 'grove', x: 6940, y: GROUND, flip: true },
    { kind: 'grove', x: 7220, y: GROUND },
    { kind: 'grove', x: 7420, y: GROUND, flip: true },
    { kind: 'cobwebBunting', x: 6790, y: GROUND, scale: 0.8 },
    { kind: 'lampPost', x: 6920, y: GROUND },
    { kind: 'lampPost', x: 7270, y: GROUND, flip: true },
    { kind: 'soupPot', x: 7390, y: GROUND },
    // 13.
    { kind: 'glowshrooms', x: 7640, y: DIP },
    { kind: 'twistyTree', x: 7710, y: GROUND, flip: true },
    { kind: 'sign', x: 8160, y: GROUND, text: 'Creak, creak!' },
    { kind: 'bareTree', x: 8520, y: GROUND },
    // 14.
    { kind: 'wonkyFence', x: 8680, y: GROUND, scale: 0.7 },
    { kind: 'glowshrooms', x: 9070, y: GROUND, scale: 0.8 },
    // 15.
    { kind: 'sign', x: 9210, y: GROUND, text: 'These ghosts take turns' },
    { kind: 'patchScarecrow', x: 9570, y: GROUND },
    { kind: 'twistyTree', x: 9760, y: GROUND },
    { kind: 'bareTree', x: 10060, y: GROUND, flip: true },
    { kind: 'owlPost', x: 10230, y: GROUND },
    // 16. The crooked tower
    { kind: 'sign', x: 10790, y: GROUND, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'tower', x: 10990, y: GROUND },
    { kind: 'twistyTree', x: 11090, y: GROUND, flip: true },
    // Two things to look for, each by a light. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonBatHouse', x: 1981, y: GROUND }, // by the first lantern
    { kind: 'cinnamonTreatBag', x: 5745, y: LOOKOUT.top }, // up the lookout, in its lantern's light and clear of the ladder
  ],
  companion: { x: 7495, y: 328 }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 3560, y: GROUND },
    { x: 5610, y: GROUND },
    { x: 6890, y: GROUND },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // A star pad on a ledge lights a path of coins. It is early, so the big lantern helps for longest.
      id: 'scary-trail', kind: 'trail', name: 'Moonbeam path', skin: 'spooky', powerUp: 'bigLantern',
      x: 2465, y: 340, path: [{ x: 2540, y: 316 }, { x: 2580, y: 316 }, { x: 2650, y: 336 }, { x: 2715, y: 396 }],
    },
    {
      // Bells on a quiet ledge after the lookout.
      id: 'scary-chimes', kind: 'chime', name: 'Owl bells', skin: 'spooky', powerUp: 'shield',
      x: 6425, y: 340, chimes: [{ x: 6370, y: 240 }, { x: 6425, y: 240 }, { x: 6480, y: 240 }], coins: 3,
    },
  ],
  peek: [
    { x: 2000, y: 270, caption: 'Shy ghosts! Wait, then go.' },
    { x: 7100, y: 310, caption: "The thief's house, warm and bright" },
    { x: 10780, y: 260, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 6960, y: GROUND, w: 280, h: 132 }],
  stash: { x: 7160, y: GROUND },
  portalSpots: [
    { x: 80, y: GROUND }, // in the nook behind the start
    { x: 7600, y: DIP }, // in the little hollow past the grove
    { x: 10650, y: 262 }, // on the high ledge near the tower
  ],
  levers: [],
  bridges: [],
  pits: [
    { x: 5380, w: 90 },
    { x: 8750, w: 280 },
  ],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 2350 },
  ],
};
