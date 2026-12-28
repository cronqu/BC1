/**
 * World 8, Thousandstep Manor: the entrance hall and the five floors the elevator reaches. Each floor is
 * about a minute long and has one small idea, made only of things met in earlier worlds: pendulums in the
 * clock tower, ladders and cracking boards in the attic, lanterns in the basement, a just-mopped floor in
 * the kitchen and high swings in the ballroom. Every floor is played in any order.
 *
 * On each floor the thief waits far from where the hero arrives, with a flat run to the second elevator,
 * and a flat stretch half way is kept clear for the thief's house and potted forest (on the third floor
 * visited). There are no ghosts or spikes: this is the finale, and it should feel grand, not hard. The only
 * helpers are three slow ones in the attic, where Maya waits, so that her ride has something to pop.
 */
import { NAMES } from '../names';
import type { CoinData, DecorData, LanternData, LevelData, LightData, ManorSetPieceData, Platform, SecretData } from './types';

const G = 420;
const DIP = 478; // floor of the safe dips: an easy jump back up
const DIRT = 200;
const nib = NAMES.thief.split(' ')[0];

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 50): Point[] =>
  Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);
/** Coins along a gentle arc, to show a jump path. */
const arc = (x0: number, x1: number, y: number, rise: number, count: number): Point[] =>
  Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [Math.round(x0 + (x1 - x0) * t), Math.round(y - rise * 4 * t * (1 - t))];
  });
const coins = (points: Point[]): CoinData[] => points.map(([x, y], i) => ({ id: `c${i}`, x, y }));
/** A coin on the floor. */
const LOW = G - 24;

const ground = (x1: number, x2: number): Platform => ({ x: x1, y: G, w: x2 - x1, h: DIRT, style: 'ground' });
const dip = (x1: number, x2: number): Platform => ({ x: x1, y: DIP, w: x2 - x1, h: DIRT, style: 'ground' });
/** Floor that has just been mopped: as slippery as the ice the player knows. */
const mopped = (x1: number, x2: number): Platform => ({ ...ground(x1, x2), surface: 'ice' });
const shelf = (x: number, y: number, w: number): Platform => ({ x, y, w, h: 20, style: 'slab' });
/** A low thing to hop on to. */
const step = (x: number, w: number, h = 50): Platform => ({ x, y: G - h, w, h, style: 'block' });

const at = (kind: DecorData['kind'], x: number, scale = 1, y = G): DecorData => ({ kind, x, y, scale });
const sign = (x: number, text: string): DecorData => ({ kind: 'sign', x, y: G, text });

/**
 * The thief's house, stash and forest on a clear stretch starting at `x`. The forest's own trees are all one
 * shape, so three giant pots of other shapes stand among them.
 */
function setPiece(x: number): ManorSetPieceData {
  return {
    house: { x: x + 210, y: G, w: 260, h: 132 },
    stash: { x: x + 390, y: G },
    forest: { x: x + 20, w: 640 },
    decor: [
      at('giantPotOak', x + 40),
      at('giantPotPalm', x + 640),
      at('giantPotRound', x + 510, 0.9),
    ],
  };
}

const empty = { hazards: [], helpers: [], ladders: [], levers: [], bridges: [], pits: [], hints: [], oneWay: [] };

// ----- The entrance hall -----

/** Where the little bird lives (see game/level/cuckoo.ts): the door of the clock on the wall. */
export const CUCKOO = { x: 830, y: G };

export const mansionLobby: LevelData = {
  ...empty,
  name: NAMES.worlds.mansion,
  kind: 'world',
  theme: 'manorLobby',
  width: 1500,
  height: 540,
  spawn: { x: 230, y: G },
  platforms: [ground(0, 1500)],
  coins: coins([...row(520, LOW, 4), ...arc(900, 1040, 372, 30, 3), ...row(1180, LOW, 3)]),
  decor: [
    at('grandfatherClock', 110),
    at('coatStand', 390),
    sign(455, 'Ride the elevator! Pick any floor from 1 to 1000.'),
    at('portraitCat', 640),
    { ...at('cuckooClock', CUCKOO.x), y: CUCKOO.y },
    at('portraitOwl', 1010),
    at('velvetBench', 1110),
    at('floorVase', 1260),
    at('suitOfArmour', 1340),
    at('cottage', 1430, 0.9),
  ],
  peek: [
    { x: 300, y: 330, caption: 'Ride the elevator' },
    { x: 1200, y: 330, caption: `Find ${nib} on five floors` },
  ],
  hints: [{ id: 'move', x: 0 }],
  mansion: { elevators: [{ x: 300, y: G }] },
};

// ----- The clock tower: two pendulums over shallow gear pits, and a ferry over a real gap -----

const clockTower: LevelData = {
  ...empty,
  name: NAMES.floorStyles.clockTower,
  kind: 'world',
  theme: 'manorClock',
  width: 3500,
  height: 540,
  spawn: { x: 150, y: G },
  platforms: [ground(0, 760), dip(760, 960), ground(960, 2200), ground(2480, 2720), dip(2720, 2920), ground(2920, 3500)],
  oneWay: [shelf(1080, 320, 220)],
  swings: [
    { id: 'pendulum1', pivotX: 860, pivotY: 200, length: 212, w: 110, angle: 24, periodMs: 3600 },
    { id: 'pendulum2', pivotX: 2820, pivotY: 200, length: 212, w: 110, angle: 24, periodMs: 3600, offsetMs: 900 },
  ],
  movers: [{ id: 'clock-ferry', x: 2200, y: G, w: 120, toX: 2360, toY: G, speed: 60, pauseMs: 1800 }],
  pits: [{ x: 2200, w: 280 }],
  coins: coins([
    ...row(330, LOW, 3),
    ...arc(790, 930, 366, 26, 3),
    [1020, LOW],
    ...row(1140, 296, 3),
    ...row(1450, LOW, 3, 55),
    ...row(1920, LOW, 3, 55),
    ...arc(2260, 2420, 372, 30, 3),
    ...arc(2750, 2890, 366, 26, 3),
    ...row(2990, LOW, 2),
  ]),
  decor: [
    sign(560, 'Tick, tock! Hop on the pendulums.'),
    at('cottage', 660),
    at('gearStack', 1040),
    at('cuckooClock', 1330),
    at('bigGear', 2080),
    at('cottage', 2580),
    at('springCoil', 3040),
    at('pendulumClock', 3230),
  ],
  mansion: {
    floor: 'clockTower',
    elevators: [{ x: 90, y: G }, { x: 3390, y: G }],
    thief: { x: 3120, y: G },
    setPiece: setPiece(1370),
  },
};

// ----- The attic: ladders up to lofts with cracking boards. The floor is under them all, so a fall is free -----

const loft = (x: number, w: number): Platform => shelf(x, 260, w);
const board = (id: string, x: number) => ({ id, x, y: 260, w: 105 });

const attic: LevelData = {
  ...empty,
  name: NAMES.floorStyles.attic,
  kind: 'world',
  theme: 'manorAttic',
  width: 3500,
  height: 540,
  spawn: { x: 465, y: G },
  platforms: [ground(0, 3500), step(1610, 70)],
  oneWay: [loft(760, 240), loft(1315, 240), loft(2440, 200), loft(2850, 150)],
  ladders: [
    { x: 800, topY: 260, bottomY: G },
    { x: 2480, topY: 260, bottomY: G },
  ],
  easyLadders: true,
  // Three slow helpers, for Maya to pop. Each is an easy hop for anyone not riding.
  helpers: [
    { x1: 1380, x2: 1540, y: G, speed: 0.6 },
    { x1: 2250, x2: 2380, y: G, speed: 0.6 },
    { x1: 2720, x2: 2860, y: G, speed: 0.6 },
  ],
  companion: { x: 2570, y: 260 }, // Maya: up the second ladder, on the loft past the small house
  // Her other hiding places, along the route before that one: each visit picks one of them all. All in the attic, so she is
  // always passed on the way to its thief, before the roof race can be chosen.
  companionElsewhere: [
    { x: 960, y: G },
    { x: 1270, y: G },
  ],
  crumbling: [board('attic1', 1000), board('attic2', 1105), board('attic3', 1210), board('attic4', 2640), board('attic5', 2745)],
  coins: coins([
    ...row(560, LOW, 3),
    ...row(860, 236, 3),
    ...row(1052, 236, 3, 105),
    ...row(1370, 236, 3),
    ...row(1110, LOW, 2, 80),
    ...row(1750, LOW, 2, 60),
    ...row(2190, LOW, 2, 60),
    ...row(2456, 236, 2, 32), // at the top of the ladder, clear of where Maya hides
    ...row(2692, 236, 2, 105),
    ...row(2900, 236, 2),
  ]),
  decor: [
    // A quiet corner behind the start elevator: the sleeping place.
    at('dreamNook', 130),
    sign(640, 'Climb up! The old boards creak.'),
    at('sheetChair', 960),
    at('cottage', 1220),
    at('trunkPile', 1520),
    at('oldGlobe', 2370),
    at('rockingHorse', 2610),
    at('sheetSofa', 2960),
    at('hatStack', 3240),
  ],
  portalSpots: [{ x: 130, y: G }],
  mansion: {
    floor: 'attic',
    elevators: [{ x: 400, y: G }, { x: 3390, y: G }],
    thief: { x: 3120, y: G },
    setPiece: setPiece(1690),
  },
};

// ----- The basement: dim, with lanterns. Cracking planks over one drain, a plank raft over another -----

const lantern = (id: string, x: number, lit = true): LanternData => ({ id, x, y: G, lit });
const light = (x: number, y: number, radius: number, warmth: number): LightData => ({ x, y, radius, warmth });

const basement: LevelData = {
  ...empty,
  name: NAMES.floorStyles.basement,
  kind: 'world',
  theme: 'manorBasement',
  width: 3300,
  height: 540,
  spawn: { x: 150, y: G },
  platforms: [ground(0, 900), dip(900, 1080), ground(1080, 2350), dip(2350, 2570), ground(2570, 3300), step(520, 70)],
  oneWay: [shelf(590, 300, 180)],
  crumbling: [
    { id: 'drain1', x: 900, y: G, w: 90 },
    { id: 'drain2', x: 990, y: G, w: 90 },
  ],
  movers: [{ id: 'cellar-raft', x: 2350, y: G, w: 110, toX: 2460, toY: G, speed: 50, pauseMs: 1500 }],
  dark: {
    darkness: 0.55,
    lanterns: [
      lantern('stairs', 330),
      lantern('sleepy', 760, false),
      lantern('drain', 1150),
      lantern('barrels', 2100),
      lantern('dozy', 2270, false),
      lantern('raft', 2650),
    ],
    lights: [
      light(90, 360, 170, 0.6), // the elevators
      light(3180, 360, 190, 0.6),
      light(1620, 320, 250, 0.8), // where the thief's house stands on the third floor
      light(2900, 370, 170, 0.5), // the thief's corner
    ],
  },
  coins: coins([
    ...row(260, LOW, 3),
    ...row(630, 276, 3),
    ...arc(930, 1050, 366, 24, 3),
    ...row(1200, LOW, 2),
    ...row(1330, LOW, 2, 55),
    ...row(1850, LOW, 3, 55),
    ...row(2180, LOW, 2, 55),
    ...arc(2390, 2530, 366, 26, 3),
    ...row(2700, LOW, 3),
  ]),
  decor: [
    at('barrelStack', 450),
    sign(860, 'Careful, wobbly planks!'),
    at('pipeWheel', 1120),
    at('cottage', 1240),
    at('jamShelf', 2010),
    at('boiler', 2290),
    at('cheeseWheels', 2750),
    at('cottage', 3020),
  ],
  mansion: {
    floor: 'basement',
    elevators: [{ x: 90, y: G }, { x: 3180, y: G }],
    thief: { x: 2900, y: G },
    setPiece: setPiece(1300),
  },
};

// ----- The kitchen: a just-mopped floor, layer cakes to hop on and biscuits that crumble -----

/** A star pad lights a path of coins. It gives the cloud boots: cracking floors, and the race's planks, wait. */
const crumbTrail: SecretData = {
  id: 'manor-crumbs',
  kind: 'trail',
  name: 'Sugar trail',
  skin: 'manor',
  powerUp: 'cloudBoots',
  x: 2260,
  y: G,
  path: [
    { x: 2320, y: LOW },
    { x: 2360, y: 366 },
    { x: 2405, y: 366 },
    { x: 2445, y: LOW },
  ],
};

const kitchen: LevelData = {
  ...empty,
  name: NAMES.floorStyles.kitchen,
  kind: 'world',
  theme: 'manorKitchen',
  width: 3500,
  height: 540,
  spawn: { x: 150, y: G },
  platforms: [
    ground(0, 620),
    mopped(620, 1000),
    ground(1000, 1150),
    dip(1150, 1360),
    ground(1360, 2500),
    mopped(2500, 2900),
    ground(2900, 3500),
    step(760, 80),
    step(2560, 70),
  ],
  oneWay: [shelf(890, 300, 180), shelf(2660, 300, 180)],
  crumbling: [
    { id: 'biscuit1', x: 1150, y: G, w: 105 },
    { id: 'biscuit2', x: 1255, y: G, w: 105 },
  ],
  coins: coins([
    ...row(330, LOW, 3),
    ...arc(730, 870, 340, 26, 3),
    ...row(930, 276, 3),
    ...arc(1180, 1330, 366, 24, 3),
    ...row(1420, LOW, 2, 55),
    ...row(2040, LOW, 3, 55),
    ...arc(2530, 2660, 340, 26, 3),
    ...row(2700, 276, 3),
    ...row(2960, LOW, 2),
  ]),
  secrets: [crumbTrail],
  decor: [
    sign(520, 'Just mopped! Slippery!'),
    at('flourSacks', 660),
    at('cottage', 1080),
    at('cakeStand', 1440),
    at('giantStove', 2180),
    at('copperPots', 2420),
    at('cottage', 2960),
    at('fruitBowl', 3170),
    at('cinnamonMug', 911), // something to look for, past the flour sacks
  ],
  mansion: {
    floor: 'kitchen',
    elevators: [{ x: 90, y: G }, { x: 3380, y: G }],
    thief: { x: 3100, y: G },
    setPiece: setPiece(1500),
  },
};

// ----- The ballroom: two swings hung high like chandeliers, and a rope up to the gallery. Parquet under it all -----

/** Bells to ring back in order. They give the quick gloves: faster on ladders and ropes, the race's too. */
const servantBells: SecretData = {
  id: 'manor-bells',
  kind: 'chime',
  name: 'Servant bells',
  skin: 'manor',
  powerUp: 'quickClimb',
  x: 450,
  y: G,
  chimes: [390, 450, 510].map((x) => ({ x, y: 322 })),
  coins: 3,
};

const ballroom: LevelData = {
  ...empty,
  name: NAMES.floorStyles.ballroom,
  kind: 'world',
  theme: 'manorBallroom',
  width: 3400,
  height: 540,
  spawn: { x: 150, y: G },
  platforms: [ground(0, 3400), step(640, 80), step(2390, 80)],
  oneWay: [shelf(720, 330, 100), shelf(1115, 312, 170), shelf(1370, 240, 180), shelf(2470, 330, 90), shelf(2830, 312, 130)],
  ropes: [{ x: 1395, topY: 240, bottomY: G, solidTop: true }],
  swings: [
    { id: 'chandelier1', pivotX: 950, pivotY: 40, length: 270, w: 110, angle: 22, periodMs: 4200 },
    { id: 'chandelier2', pivotX: 2690, pivotY: 40, length: 270, w: 110, angle: 22, periodMs: 4200, offsetMs: 1400 },
  ],
  coins: coins([
    ...row(250, LOW, 2),
    ...arc(880, 1020, 280, -12, 3),
    ...row(1150, 288, 3, 45),
    ...row(1410, 216, 3),
    ...row(1150, LOW, 2, 60),
    ...row(1730, LOW, 2, 60),
    ...row(2180, LOW, 3, 55),
    ...arc(2620, 2760, 280, -12, 3),
    ...row(2860, 288, 2),
    ...row(2980, LOW, 1),
  ]),
  secrets: [servantBells],
  decor: [
    at('velvetCurtain', 570),
    sign(610, 'Hop on the swings!'),
    at('candelabra', 1070),
    at('grandPiano', 1560),
    at('cottage', 1690),
    at('gramophone', 2350),
    at('cottage', 2990),
    at('flowerUrn', 3190),
    at('cinnamonMusicBox', 1310), // something to look for
  ],
  mansion: {
    floor: 'ballroom',
    elevators: [{ x: 90, y: G }, { x: 3290, y: G }],
    thief: { x: 3040, y: G },
    setPiece: setPiece(1680),
  },
};

export const mansionFloors: Record<string, LevelData> = {
  'floor:clockTower': clockTower,
  'floor:attic': attic,
  'floor:basement': basement,
  'floor:kitchen': kitchen,
  'floor:ballroom': ballroom,
};
