/**
 * World 5, the Cube world. One idea: turning rooms. A switch turns a whole room a quarter turn, and
 * the door comes round to where you can walk through it. The rooms teach in steps: one turn, two
 * turns, the other way, a choice of two switches, coins that need the room turned, a prickly cube.
 * Between them is ordinary play built from cubes. Every room can be walked out of, both ways, from
 * every state it can reach (tests/cubeWorld.test.ts). Coin ids starting "m" lie on the main path,
 * "o" are optional extras.
 */
import { CONFIG } from '../config';
import { NAMES } from '../names';
import { moveCoins, type CoinMoves } from './moveCoins';
import type { CoinData, CubeRoomData, LevelData, Platform } from './types';

const GROUND = 420;
const DIP = 478; // floor of the safe dips: an easy jump back up
const DIRT = 200;
const CUBE = CONFIG.cube.cell;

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
/** A stack of cubes standing on the ground. */
const cubes = (x: number, wide: number, high: number): Platform => ({
  x, y: GROUND - high * CUBE, w: wide * CUBE, h: high * CUBE, style: 'block',
});

/** A room whose floor is level with the ground outside. */
const room = (id: string, x: number, layout: string[], optional?: boolean): CubeRoomData => ({
  id, x, y: GROUND - (layout.length - 1) * CUBE, layout, optional,
});

export const cubeWorldRooms: CubeRoomData[] = [
  // Off the path, back past the start: a toy box with a few extra coins.
  room('toybox', 240, [
    '#######',
    '#.##..#',
    '#o...##',
    '##.>o##',
    '##....#',
    '...##..',
    '#######',
  ], true),
  // 1. One turn: the door is in the ceiling and comes round to the right. The switch is in reach from the floor.
  room('first', 1800, [
    '###.#',
    '#..o#',
    '#.>.#',
    '..o.#',
    '#####',
  ]),
  // 2. Two turns: the door starts high on the left.
  room('twice', 2760, [
    '#####',
    '.o.o#',
    '#.>.#',
    '....#',
    '#####',
  ]),
  // 3. The other way round: the door starts in the floor.
  room('other', 3900, [
    '#####',
    '#o..#',
    '#.<.#',
    '...o#',
    '#.###',
  ]),
  // 4. Two switches to choose from. Either one gets you out in the end.
  room('choice', 5100, [
    '###.#',
    '#o.o#',
    '#<.>#',
    '....#',
    '#####',
  ]),
  // 5. Four ledges and four coins: some only come down after the room has turned.
  room('stars', 7780, [
    '#######',
    '.o##.o#',
    '#....##',
    '##.>.##',
    '##....#',
    '..o##o#',
    '#######',
  ]),
  // 6. A prickly cube in the floor. The switch before it lifts it out of the way.
  room('prickle', 8760, [
    '#######',
    '......#',
    '#.o.o>#',
    '#.....#',
    '#>..o.#',
    '......#',
    '###^###',
  ]),
  // 7. The big one: two turns the other way.
  room('big', 9680, [
    '#######',
    '.o.##o#',
    '##....#',
    '##.<.##',
    '#o...##',
    '..##.o#',
    '#######',
  ]),
];

// Coins are sparse before the house (see CONFIG.points), so that the stash is what usually reaches 100.
const main: Point[] = [
  // 1. The play mat: two coins at each end of the row of note blocks
  ...row(1354, 396, 2, 44),
  ...row(1486, 396, 2, 44),
  // 2. Block steps
  [2286, 340], [2416, 288], [2546, 340],
  // 3. The loose-cube bridge
  ...arc(3285, 3405, 376, 24, 3),
  // 4. The toy ferry and the first helper
  [4420, 372], [4540, 372],
  ...arc(4790, 4910, 384, 36, 3),
  // 5. On the way to the grove
  ...row(5440, 396, 1),
  // 6. The grove
  [6420, 396],
  ...row(6900, 396, 2, 50), // inside the house
  // 7. The shady hollow
  ...row(7120, 396, 3, 40),
  ...row(7340, 396, 2, 36),
  ...row(7620, 396, 4, 36),
  // Past the star room
  ...row(8175, 396, 4, 36),
  ...arc(8340, 8480, 370, 34, 4), // over the gap
  ...row(8500, 396, 2, 36),
  // Past the prickly room
  ...row(9150, 396, 4, 36),
  ...arc(9310, 9470, 376, 24, 5),
  ...row(9530, 396, 4, 36),
  // To the tall building
  ...row(10100, 396, 8, 40),
  ...row(10120, 344, 6, 40),
  ...row(10160, 292, 4, 40),
];

const optional: Point[] = [
  // The high ledge above the block steps
  ...row(2545, 204, 2, 40),
  // The house roof
  ...row(6865, 228, 5, 36),
  // The little ledges near the far end
  ...row(8215, 288, 3, 30),
  ...row(9555, 288, 3, 30),
];

// Moved from before Maya to past her, so that she is met before 100 points (CONFIG.points.beforeCompanionMax).
const pastMaya: CoinMoves = {
  // A higher line past the shady hollow
  m3: [7620, 340], m14: [7656, 340], m18: [7692, 340],
  // Between the star room and the prickly room
  m20: [8576, 396], m23: [8612, 396], o1: [8648, 396], o3: [8684, 396], o5: [8720, 396],
};

const coins: CoinData[] = moveCoins(
  [
    ...main.map(([x, y], i) => ({ id: `m${i}`, x, y })),
    ...optional.map(([x, y], i) => ({ id: `o${i}`, x, y })),
  ],
  pastMaya,
);

/** The row of note blocks on the play mat (see game/level/noteBlocks.ts): each one rings when stepped on. */
export const NOTE_BLOCKS = [0, 1, 2, 3, 2, 1, 0].map((note, i) => ({ x: 1310 + i * 44, y: GROUND, note }));

export const cubeWorld: LevelData = {
  name: NAMES.worlds.cube,
  kind: 'world',
  theme: 'cube',
  width: 10900,
  height: 540,
  spawn: { x: 1120, y: GROUND },
  // The ground stops at each room: a room brings its own floor and stands on its own base.
  platforms: [
    ground(0, 240), // a nook behind the toy box
    ground(604, 1800),
    // 2. Block steps
    ground(2060, 2760),
    cubes(2260, 2, 1),
    cubes(2364, 2, 2),
    cubes(2468, 2, 1),
    // 3. A safe dip under loose cubes
    ground(3020, 3240),
    dip(3240, 3450),
    ground(3450, 3900),
    // 4. The toy ferry over a gap
    ground(4160, 4340),
    ground(4620, 5100),
    // 5 and 6. To the grove, and through it
    ground(5360, 7400),
    // 7. The shady hollow
    dip(7400, 7560),
    ground(7560, 7780),
    ground(8144, 8340),
    ground(8480, 8760),
    ground(9124, 9310),
    dip(9310, 9490),
    ground(9490, 9680),
    // The tall building
    ground(10044, 10900),
  ],
  oneWay: [
    // 2. A ledge above the steps
    { x: 2520, y: 232, w: 100, h: 20, style: 'stone' },
    // 5. A quiet ledge for the chimes
    { x: 5540, y: 328, w: 210, h: 20, style: 'slab' },
    // Two high ledges near the grove
    { x: 5970, y: 328, w: 110, h: 20, style: 'stone' },
    { x: 6110, y: 236, w: 160, h: 20, style: 'slab' },
    // 6. A step up to the house roof
    { x: 6680, y: 338, w: 100, h: 20, style: 'stone' },
    // Maya's nook past the house, one jump up
    { x: 7310, y: 328, w: 130, h: 20, style: 'slab' },
    // Little ledges near the far end
    { x: 8200, y: 316, w: 100, h: 18, style: 'slab' },
    { x: 9540, y: 316, w: 100, h: 18, style: 'slab' },
  ],
  cubeRooms: cubeWorldRooms,
  coins,
  hazards: [],
  helpers: [
    { x1: 4780, x2: 4920, y: GROUND, speed: 0.7 },
    { x1: 6470, x2: 6610, y: GROUND, speed: 0.7 }, // grove lookouts
    { x1: 7220, x2: 7286, y: GROUND, speed: 0.7 }, // stops short of Maya's ledge
  ],
  ladders: [],
  crumbling: [
    { id: 'dip1', x: 3240, y: GROUND, w: 105 },
    { id: 'dip2', x: 3345, y: GROUND, w: 105 },
    { id: 'gap', x: 8365, y: GROUND, w: 90 },
    { id: 'end1', x: 9310, y: GROUND, w: 90 },
    { id: 'end2', x: 9400, y: GROUND, w: 90 },
  ],
  movers: [{ id: 'ferry', x: 4340, y: GROUND, w: 120, toX: 4500, toY: GROUND, speed: 65, pauseMs: 1500 }],
  decor: [
    // The nook behind the toy box
    { kind: 'blockTree', x: 70, y: GROUND, scale: 1.15 },
    { kind: 'blockBush', x: 190, y: GROUND },
    // 1. The play mat
    { kind: 'sign', x: 730, y: GROUND, text: 'Toy box: extra coins!' },
    { kind: 'blockStack', x: 880, y: GROUND },
    { kind: 'blockFlower', x: 1020, y: GROUND },
    { kind: 'sign', x: 1180, y: GROUND, text: `Welcome to ${NAMES.worlds.cube}!` },
    { kind: 'sign', x: 1660, y: GROUND, text: 'The green arrow is the way out. Turn the room to reach it!' },
    // 2.
    { kind: 'blockFlower', x: 2110, y: GROUND },
    { kind: 'spinningTop', x: 2190, y: GROUND },
    { kind: 'sign', x: 2690, y: GROUND, text: 'Not out yet? Turn again!' },
    // 3.
    { kind: 'blockTree', x: 3100, y: GROUND, scale: 0.9 },
    { kind: 'blockBush', x: 3500, y: GROUND },
    { kind: 'sign', x: 3730, y: GROUND, text: 'This arrow turns the other way' },
    // 4.
    { kind: 'toyFlag', x: 4220, y: GROUND },
    { kind: 'blockStack', x: 4670, y: GROUND, scale: 0.85 },
    { kind: 'dotBlock', x: 4990, y: GROUND, scale: 0.8 },
    // 5.
    { kind: 'blockArch', x: 5460, y: GROUND },
    { kind: 'abacus', x: 5820, y: GROUND },
    { kind: 'blockBush', x: 6190, y: 236, scale: 0.8 }, // hides the high ledge's secret
    { kind: 'blockTree', x: 6170, y: GROUND, scale: 1.1 },
    // 6. The grove
    { kind: 'sign', x: 6390, y: GROUND, text: `${NAMES.thief}'s house. Keep out!` },
    { kind: 'grove', x: 6450, y: GROUND },
    { kind: 'grove', x: 6720, y: GROUND, flip: true },
    { kind: 'grove', x: 6990, y: GROUND },
    { kind: 'grove', x: 7260, y: GROUND, flip: true },
    { kind: 'lampPost', x: 6650, y: GROUND },
    { kind: 'lampPost', x: 7150, y: GROUND },
    // 7.
    { kind: 'blockBush', x: 7430, y: DIP, scale: 1.1 },
    { kind: 'blockTree', x: 7600, y: GROUND, scale: 0.9, flip: true },
    { kind: 'spinningTop', x: 8270, y: GROUND, scale: 0.8 },
    { kind: 'sign', x: 8660, y: GROUND, text: 'Keep off the prickly cube!' },
    { kind: 'blockFlower', x: 9160, y: GROUND },
    { kind: 'blockStack', x: 9600, y: GROUND, scale: 0.85 },
    // The tall building
    { kind: 'toyFlag', x: 10090, y: GROUND },
    { kind: 'sign', x: 10480, y: GROUND, text: 'Reach 100 points and the thief will come out to race' },
    { kind: 'tower', x: 10650, y: GROUND },
    { kind: 'blockTree', x: 10850, y: GROUND, scale: 1.1, flip: true },
    // Two things to look for. They come last, so nothing else stands in front of their word.
    { kind: 'cinnamonBlocks', x: 976, y: GROUND },
    { kind: 'cinnamonTrain', x: 5979, y: GROUND },
  ],
  companion: { x: 7372, y: 328 }, // Maya, past the thief's house
  // Her other hiding places, along the route before that one: each visit picks one of them all.
  companionElsewhere: [
    { x: 2130, y: GROUND },
    { x: 3120, y: GROUND },
    { x: 5780, y: GROUND },
  ],
  // Two hidden mini games, both short side trips before the house.
  secrets: [
    {
      // Coins shower over a quiet stretch past the loose cubes.
      id: 'cube-catch', kind: 'catch', name: 'Block shower', skin: 'cube', powerUp: 'magnet',
      x: 3600, y: GROUND, area: { x: 3560, w: 210, floorY: GROUND }, coins: 3,
    },
    {
      // Chimes on a quiet ledge past the choice room.
      id: 'cube-chimes', kind: 'chime', name: 'Toy chimes', skin: 'cube', powerUp: 'shield',
      x: 5645, y: 328, chimes: [{ x: 5580, y: 228 }, { x: 5645, y: 228 }, { x: 5710, y: 228 }], coins: 3,
    },
  ],
  peek: [
    { x: 1930, y: 270, caption: 'Switches turn these rooms!' },
    { x: 6900, y: 310, caption: "The thief's house, in a block grove" },
    { x: 10600, y: 260, caption: 'Collect 100 coins' },
  ],
  houses: [{ x: 6820, y: GROUND, w: 280, h: 140 }],
  stash: { x: 7020, y: GROUND },
  portalSpots: [
    { x: 130, y: GROUND }, // in the nook behind the toy box
    { x: 6225, y: 236 }, // on the highest ledge before the grove
    { x: 7480, y: DIP }, // in the shady hollow past the grove
  ],
  levers: [],
  bridges: [],
  pits: [
    { x: 4340, w: 280 },
    { x: 8340, w: 140 },
  ],
  hints: [
    { id: 'move', x: 0 },
    { id: 'jump', x: 2150 },
  ],
};
