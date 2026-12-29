/**
 * Development fixtures that show everything a theme can draw, in one short walk.
 * "test:desert" and "test:countryside" are small worlds; "test:race-desert" and "test:race-countryside" are short climbs.
 * "test:sky", "test:cube-demo", "test:race-sky" and "test:race-cube" do the same for the Falling and Cube worlds.
 * "test:rung", "test:spooky", "test:race-rung" and "test:race-spooky" do the same for the Ladder and Scary worlds.
 * "test:rung" is three screens tall; "test:rung-street" is the same walk in a level one screen tall.
 * "test:manor-theme-lobby", "-clock", "-attic", "-basement", "-kitchen", "-ballroom" and "-outside" show the Mansion:
 * six rooms to walk through and the climb up its wall.
 */
import type { CoinData, DecorData, DecorKind, LevelData, PathPoint, Platform } from './types';

const GROUND = 420;
const DIRT = 200;

type Point = [number, number];
const row = (x0: number, y: number, count: number, step = 34): Point[] => Array.from({ length: count }, (_, i): Point => [x0 + i * step, y]);
const asCoins = (points: Point[]): CoinData[] => points.map(([x, y], i) => ({ id: `d${i}`, x, y }));

const coins = asCoins([
  ...row(260, 396, 5), ...row(700, 290, 3), ...row(890, 230, 3), ...row(1090, 290, 3), ...row(1330, 366, 5),
  ...row(1660, 390, 4), ...row(1900, 330, 4), ...row(2330, 396, 6), ...row(2560, 396, 12), ...row(2996, 396, 3), ...row(3010, 236, 6),
  ...row(3400, 396, 8), ...row(5000, 396, 14), ...row(3800, 396, 14), ...row(4400, 396, 14),
]);

/** What the forest is made of, and what lines the path before and after it. */
interface Dressing {
  theme: 'desert' | 'countryside' | 'sky' | 'cube' | 'rung' | 'spooky' | 'manorLobby' | 'manorClock' | 'manorAttic' | 'manorBasement' | 'manorKitchen' | 'manorBallroom' | 'manorOutside';
  name: string;
  start: [DecorKind, number, number?][];
  forest: [DecorKind, number, number?][];
  parade: DecorKind[];
}

function demoWorld({ theme, name, start, forest, parade }: Dressing): LevelData {
  const decor: DecorData[] = [];
  const stand = (list: [DecorKind, number, number?][]): void => {
    for (const [kind, x, scale] of list) decor.push({ kind, x, y: GROUND, scale });
  };
  stand(start);
  const step = theme === 'desert' ? 265 : 230;
  for (let x = 2610, i = 0; x <= 3640; x += step, i++) decor.push({ kind: 'grove', x, y: GROUND, scale: 1 + (i % 3) * 0.06, flip: i % 2 === 1 });
  stand(forest);
  // One of every kind, in a row after the forest.
  parade.forEach((kind, i) => decor.push({ kind, x: 3860 + i * 190, y: GROUND }));
  const width = 3860 + parade.length * 190 + 160;
  return {
    name,
    kind: 'world',
    theme,
    width,
    height: 540,
    spawn: { x: 90, y: GROUND },
    platforms: [
      { x: 0, y: GROUND, w: 1240, h: DIRT, style: 'ground' },
      { x: 560, y: GROUND - 60, w: 96, h: 60, style: 'block' },
      { x: 656, y: GROUND - 34, w: 64, h: 34, style: 'stone' },
      { x: 1450, y: GROUND, w: 190, h: DIRT, style: 'ground' },
      { x: 1860, y: GROUND, w: 220, h: DIRT, style: 'ground' },
      { x: 2290, y: GROUND, w: width - 2290, h: DIRT, style: 'ground' },
    ],
    oneWay: [
      { x: 680, y: 320, w: 130, h: 20, style: 'slab' },
      { x: 870, y: 260, w: 130, h: 22, style: 'block' },
      { x: 1070, y: 320, w: 130, h: 22, style: 'stone' },
      { x: 2380, y: 230, w: 150, h: 20, style: 'slab' },
    ],
    coins,
    hazards: [{ x: 440, y: GROUND - 18, w: 72, h: 18 }],
    helpers: [{ x1: 3330, x2: 3480, y: GROUND, speed: 0.7 }],
    ladders: [{ x: 1040, topY: 260, bottomY: GROUND }],
    ropes: [{ x: 2350, topY: 200, bottomY: GROUND }],
    crumbling: [{ id: 'c1', x: 1240, y: GROUND, w: 105 }, { id: 'c2', x: 1345, y: GROUND, w: 105 }],
    movers: [{ id: 'ferry', x: 1640, y: GROUND, w: 96, toX: 1764, toY: GROUND, speed: 60, pauseMs: 900 }],
    swings: [{ id: 'swing1', pivotX: 2185, pivotY: 190, length: 215, w: 96, angle: 26, periodMs: 3600 }],
    traps: [{ id: 'burst1', kind: 'snowBurst', x: 1960, y: GROUND }],
    decor,
    houses: [{ x: 2920, y: GROUND, w: 240, h: 132 }],
    stash: { x: 3100, y: GROUND },
    portalSpots: [{ x: 1130, y: GROUND }, { x: 2455, y: 230 }, { x: 3700, y: GROUND }],
    levers: [{ id: 'lever1', x: 1480, y: GROUND, opens: 'bridge1' }],
    bridges: [{ id: 'bridge1', x: 1640, y: GROUND - 90, w: 220, h: 18 }],
    pits: [{ x: 1240, w: 210 }, { x: 1640, w: 220 }, { x: 2080, w: 210 }],
    hints: [],
  };
}

export const desertDemo = demoWorld({
  theme: 'desert',
  name: 'Desert demo',
  start: [['palm', 40, 1.15], ['pot', 170], ['sign', 330], ['cactus', 400, 0.9], ['scrub', 830], ['rock', 930], ['lampPost', 1190], ['palm', 1880], ['lampPost', 2300], ['scrub', 2480]],
  forest: [['palm', 2700, 1.1], ['lampPost', 2850], ['lampPost', 3230], ['scrub', 3280], ['palm', 3530, 1.2], ['pot', 3600]],
  parade: ['palm', 'cactus', 'rock', 'pot', 'tent', 'scrub', 'rug', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
});

export const countrysideDemo = demoWorld({
  theme: 'countryside',
  name: 'Countryside demo',
  start: [['appleTree', 40], ['fence', 180], ['sign', 330], ['flowerBed', 400], ['hedge', 840], ['haystack', 960], ['lampPost', 1190], ['appleTree', 1880], ['lampPost', 2300], ['flowerBed', 2480]],
  forest: [['oak', 2690], ['lampPost', 2850], ['lampPost', 3230], ['bush', 3280], ['appleTree', 3530], ['fence', 3620]],
  parade: ['appleTree', 'oak', 'hedge', 'haystack', 'fence', 'marketStall', 'well', 'scarecrow', 'flowerBed', 'cottage', 'windmill', 'washingLine', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
});

const STREET = 900;
const at = (storey: number): number => STREET - storey * 170;
const ledge = (x1: number, x2: number, n: number, style: Platform['style']): Platform => ({ x: x1, y: at(n), w: x2 - x1, h: 20, style });
const p = (x: number, n: number, jump = false): PathPoint => ({ x, y: at(n), jump });
const racePath: PathPoint[] = [p(230, 0), p(1350, 0), p(1350, 1), p(170, 1), p(170, 2), p(1340, 2), p(1340, 3), p(170, 3), p(170, 4), p(600, 4), p(720, 4, true), p(1300, 4)];

const demoRace = (theme: Dressing['theme'], name: string, decor: DecorData[]): LevelData => ({
  name,
  kind: 'thiefRace',
  theme,
  width: 1500,
  height: STREET + 100,
  spawn: { x: 150, y: STREET },
  platforms: [{ x: 0, y: STREET, w: 1500, h: 100, style: 'ground' }],
  oneWay: [
    ledge(90, 760, 1, 'block'), ledge(760, 1420, 1, 'slab'), ledge(90, 640, 2, 'slab'), ledge(640, 1420, 2, 'stone'),
    ledge(90, 900, 3, 'block'), ledge(900, 1200, 3, 'slab'), ledge(1200, 1420, 3, 'stone'), ledge(90, 620, 4, 'slab'), ledge(700, 1420, 4, 'block'),
  ],
  coins: asCoins([[600, at(0) - 24], [640, at(0) - 24], [500, at(1) - 24], [560, at(1) - 60], [620, at(1) - 24], [800, at(2) - 24], [860, at(2) - 24], [660, at(4) - 70]]),
  hazards: [],
  helpers: [],
  ladders: [{ x: 170, topY: at(2), bottomY: at(1) }],
  ropes: [[1350, 0], [1340, 2], [170, 3]].map(([x, n]) => ({ x, topY: at(n + 1), bottomY: at(n), solidTop: true })),
  decor,
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
  race: {
    building: { x: 70, y: at(4), w: 1360, h: STREET - at(4) },
    finish: { x: 1260, y: at(4) - 110, w: 90, h: 110 },
    racers: [{ character: 'thief', path: racePath }],
  },
});

export const desertRaceDemo = demoRace('desert', 'Desert tower demo', [
  { kind: 'palm', x: 30, y: STREET, scale: 1.2 }, { kind: 'pot', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'rug', x: 900, y: STREET }, { kind: 'cactus', x: 1465, y: STREET },
]);

export const countrysideRaceDemo = demoRace('countryside', 'Countryside tower demo', [
  { kind: 'appleTree', x: 30, y: STREET }, { kind: 'flowerBed', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'marketStall', x: 900, y: STREET }, { kind: 'appleTree', x: 1465, y: STREET },
]);

export const skyDemo = demoWorld({
  theme: 'sky',
  name: 'Sky demo',
  start: [['skyTree', 40], ['pinwheels', 190], ['sign', 330], ['skyRock', 400], ['balloon', 850], ['cloudTuft', 990], ['lampPost', 1190], ['skyTree', 1880], ['lampPost', 2300], ['windsock', 2480]],
  forest: [['skyTree', 2690, 1.1], ['lampPost', 2850], ['lampPost', 3230], ['bush', 3280], ['skyTree', 3530], ['skyRock', 3620]],
  parade: ['skyTree', 'hangingVines', 'waterfall', 'balloon', 'skyKite', 'windsock', 'birdPerch', 'cloudTuft', 'pinwheels', 'skyRock', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
});
// Vines and falls hang from a shelf, not from the air.
skyDemo.oneWay.push({ x: 3970, y: 200, w: 340, h: 22, style: 'stone' });
for (const d of skyDemo.decor ?? []) {
  if (d.kind === 'hangingVines') d.y = 336;
  if (d.kind === 'waterfall') d.y = 426;
}

export const cubeDemo = demoWorld({
  theme: 'cube',
  name: 'Cube demo',
  start: [['blockTree', 40], ['blockFlower', 180], ['sign', 330], ['dotBlock', 400, 0.8], ['blockStack', 840], ['blockBush', 960], ['lampPost', 1190], ['blockTree', 1880], ['lampPost', 2300], ['toyFlag', 2480]],
  forest: [['blockTree', 2690, 1.1], ['lampPost', 2850], ['lampPost', 3230], ['bush', 3280], ['blockTree', 3530], ['blockBush', 3620]],
  parade: ['blockTree', 'blockBush', 'blockFlower', 'blockArch', 'toyFlag', 'blockCloud', 'dotBlock', 'spinningTop', 'abacus', 'blockStack', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
});

export const skyRaceDemo = demoRace('sky', 'Wind tower demo', [
  { kind: 'skyTree', x: 30, y: STREET }, { kind: 'pinwheels', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'birdPerch', x: 900, y: STREET }, { kind: 'windsock', x: 1465, y: STREET },
]);

export const cubeRaceDemo = demoRace('cube', 'Block tower demo', [
  { kind: 'blockTree', x: 30, y: STREET }, { kind: 'blockFlower', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'blockStack', x: 900, y: STREET }, { kind: 'blockTree', x: 1465, y: STREET },
]);

const rungDressing: Dressing = {
  theme: 'rung',
  name: 'Rung demo',
  start: [['pottedTree', 40], ['flowerBox', 190], ['sign', 330], ['crateStack', 400, 0.8], ['clothesLine', 850], ['roofGarden', 990], ['lampPost', 1190], ['pottedTree', 1880], ['lampPost', 2300], ['signalFlag', 2480]],
  forest: [['pottedTree', 2690, 1.2], ['lampPost', 2850], ['lampPost', 3230], ['bush', 3280], ['pottedTree', 3530, 1.2], ['flowerBox', 3620]],
  parade: ['stiltHouse', 'waterTower', 'clothesLine', 'flowerBox', 'weatherVane', 'chimneyPot', 'lanternString', 'crateStack', 'roofGarden', 'signalFlag', 'pottedTree', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
};

/** The same level with its street this much lower, and so much more sky above it. */
function raise(level: LevelData, by: number): LevelData {
  const down = <T extends { y: number }>(list: T[] | undefined): T[] => (list ?? []).map((q) => ({ ...q, y: q.y + by }));
  const long = <T extends { topY: number; bottomY: number }>(list: T[] | undefined): T[] => (list ?? []).map((q) => ({ ...q, topY: q.topY + by, bottomY: q.bottomY + by }));
  return {
    ...level,
    height: level.height + by,
    spawn: { ...level.spawn, y: level.spawn.y + by },
    platforms: down(level.platforms), oneWay: down(level.oneWay), coins: down(level.coins), hazards: down(level.hazards), helpers: down(level.helpers),
    ladders: long(level.ladders), ropes: long(level.ropes), crumbling: down(level.crumbling), traps: down(level.traps), decor: down(level.decor),
    houses: down(level.houses), portalSpots: down(level.portalSpots), levers: down(level.levers), bridges: down(level.bridges),
    movers: (level.movers ?? []).map((m) => ({ ...m, y: m.y + by, toY: m.toY + by })),
    swings: (level.swings ?? []).map((s) => ({ ...s, pivotY: s.pivotY + by })),
    stash: level.stash && { ...level.stash, y: level.stash.y + by },
  };
}

export const rungStreetDemo = demoWorld(rungDressing);

const CLIMB = 1080;
export const rungDemo = raise(rungStreetDemo, CLIMB);
{
  // A town to climb above the start: mid-town, then the roofs, then above the chimneys.
  const up = (y: number): number => CLIMB + y;
  rungDemo.oneWay.push(
    { x: 640, y: up(90), w: 420, h: 24, style: 'block' }, { x: 180, y: up(-60), w: 420, h: 20, style: 'slab' }, { x: 680, y: up(-210), w: 460, h: 26, style: 'stone' },
    { x: 240, y: up(-350), w: 380, h: 20, style: 'slab' }, { x: 660, y: up(-500), w: 420, h: 30, style: 'block' }, { x: 260, y: up(-640), w: 340, h: 20, style: 'slab' },
    { x: 660, y: up(-790), w: 480, h: 24, style: 'block' }, { x: 1240, y: up(-300), w: 420, h: 24, style: 'block' }, { x: 1240, y: up(-700), w: 360, h: 20, style: 'slab' },
  );
  rungDemo.platforms.push({ x: 1720, y: up(-120), w: 460, h: 60, style: 'ground' }, { x: 2260, y: up(-420), w: 360, h: 44, style: 'stone' });
  rungDemo.ladders.push(
    { x: 960, topY: up(90), bottomY: up(260) }, { x: 300, topY: up(-350), bottomY: up(-60) }, { x: 1000, topY: up(-500), bottomY: up(-210) }, { x: 1040, topY: up(-790), bottomY: up(-500) },
  );
  rungDemo.ropes?.push({ x: 560, topY: up(-640), bottomY: up(-350), solidTop: true });
  rungDemo.crumbling?.push({ id: 'c3', x: 1080, y: up(-500), w: 105 });
  const shelf = (kind: DecorKind, x: number, y: number, scale = 1): void => void rungDemo.decor?.push({ kind, x, y: up(y), scale });
  shelf('flowerBox', 860, 90);
  shelf('clothesLine', 440, -60);
  shelf('pottedTree', 820, -210);
  shelf('crateStack', 1080, -210, 0.8);
  shelf('roofGarden', 440, -350);
  shelf('chimneyPot', 760, -500);
  shelf('weatherVane', 880, -500);
  shelf('signalFlag', 330, -640);
  shelf('chimneyPot', 780, -790);
  shelf('lanternString', 1450, -300);
  shelf('waterTower', 1900, -120);
  shelf('stiltHouse', 2060, -120);
  rungDemo.coins.push(...[...row(700, 60, 5), ...row(260, -90, 5), ...row(1280, -330, 6), ...row(700, -820, 6), ...row(1760, -150, 6)].map(([x, y], i) => ({ id: `u${i}`, x, y: up(y) })));
}

export const spookyDemo = demoWorld({
  theme: 'spooky',
  name: 'Spooky demo',
  start: [['twistyTree', 40], ['glowshrooms', 190], ['sign', 330], ['pumpkin', 400, 0.8], ['lantern', 850], ['pumpkinPatch', 980], ['lanternLit', 1170], ['bareTree', 1880], ['lampPost', 2300], ['owlPost', 2470]],
  forest: [['twistyTree', 2690], ['lanternLit', 2830], ['lanternLit', 3240], ['bush', 3290], ['bareTree', 3530], ['pumpkin', 3620]],
  parade: ['lantern', 'lanternLit', 'pumpkin', 'pumpkinPatch', 'jackLantern', 'crookedHouse', 'owlPost', 'patchScarecrow', 'cobwebBunting', 'twistyTree', 'bareTree', 'glowshrooms', 'wonkyFence', 'soupPot', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'snowPile', 'tower'],
});

/** Rails at the outer ends of two ledges. */
const RAILS = [{ x: 90, y: at(1) }, { x: 1420, y: at(2) }, { x: 90, y: at(4) }];

export const rungRaceDemo: LevelData = { rails: RAILS, ...demoRace('rung', 'House stack demo', [
  { kind: 'pottedTree', x: 30, y: STREET }, { kind: 'flowerBox', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'crateStack', x: 900, y: STREET }, { kind: 'signalFlag', x: 1465, y: STREET },
]) };

export const spookyRaceDemo: LevelData = { rails: RAILS, ...demoRace('spooky', 'Crooked tower demo', [
  { kind: 'twistyTree', x: 30, y: STREET }, { kind: 'pumpkin', x: 330, y: STREET }, { kind: 'lampPost', x: 480, y: STREET },
  { kind: 'owlPost', x: 900, y: STREET }, { kind: 'bareTree', x: 1465, y: STREET },
]) };

// ----- World 8, the Mansion -----

/** A room: the elevator at the start, the forest round the thief's house, then every piece of the room, and a small house at the end. */
function demoRoom(theme: Dressing['theme'], name: string, start: Dressing['start'], own: DecorKind[]): LevelData {
  const level = demoWorld({
    theme,
    name,
    start: [['elevatorShut', 150], ['elevatorOpen', 260], ['lampPost', 1880], ['lampPost', 2300], ...start],
    // The forest hides the house: big trees at both sides, more of them behind.
    forest: [['pottedTree', 2720, 1.8], ['lampPost', 2850], ['lampPost', 3230], ['pottedTree', 3330, 1.8], ['giantPotPalm', 3560]],
    parade: [...own, 'giantPotOak', 'giantPotPalm', 'giantPotRound', 'marketStall', 'well', 'cottage', 'sign', 'lampPost', 'bush', 'tree', 'birch', 'pine', 'tower'],
  });
  const end = level.width;
  level.width += 420;
  level.platforms[level.platforms.length - 1].w += 420;
  // Only the house with the stash is the thief's. This one belongs to somebody small.
  level.houses?.unshift({ x: end, y: GROUND, w: 220, h: 126 });
  const nooks = [1130, 2620, 3690];
  level.portalSpots = nooks.map((x) => ({ x, y: GROUND }));
  for (const x of nooks) level.decor?.push({ kind: 'dreamNook', x, y: GROUND });
  level.decor?.push({ kind: 'lampPost', x: end - 40, y: GROUND });
  level.coins = [...level.coins, ...row(end + 30, 396, 5).map(([x, y], i) => ({ id: `h${i}`, x, y }))];
  return level;
}

export const manorDemos: Record<string, LevelData> = {
  lobby: demoRoom('manorLobby', 'Entrance hall demo', [['portraitCat', 420], ['coatStand', 830], ['portraitPumpkin', 960], ['velvetBench', 960], ['grandfatherClock', 2480]],
    ['portraitCat', 'portraitPumpkin', 'portraitSnowman', 'portraitOwl', 'grandfatherClock', 'coatStand', 'suitOfArmour', 'floorVase', 'velvetBench', 'wallLamp']),
  clock: demoRoom('manorClock', 'Clock tower demo', [['bigGear', 420], ['cuckooClock', 860], ['pendulumClock', 960], ['springCoil', 2480]],
    ['bigGear', 'pendulumClock', 'gearStack', 'springCoil', 'cuckooClock', 'clockBell']),
  attic: demoRoom('manorAttic', 'Attic demo', [['hatStack', 420], ['trunkPile', 850], ['oldGlobe', 970], ['rockingHorse', 2480]],
    ['trunkPile', 'sheetChair', 'sheetSofa', 'hatStack', 'rockingHorse', 'oldGlobe', 'dressForm']),
  basement: demoRoom('manorBasement', 'Basement demo', [['pipeWheel', 420], ['barrelStack', 850], ['cheeseWheels', 980], ['jamShelf', 2480]],
    ['barrelStack', 'jamShelf', 'pipeWheel', 'boiler', 'crateApples', 'cheeseWheels']),
  kitchen: demoRoom('manorKitchen', 'Kitchen demo', [['copperPots', 420], ['cakeStand', 850], ['flourSacks', 970], ['fruitBowl', 2480]],
    ['giantStove', 'copperPots', 'cakeStand', 'layerCake', 'flourSacks', 'fruitBowl']),
  ballroom: demoRoom('manorBallroom', 'Ballroom demo', [['candelabra', 420], ['harp', 850], ['gramophone', 970], ['flowerUrn', 2480]],
    ['grandPiano', 'harp', 'candelabra', 'gramophone', 'flowerUrn', 'velvetCurtain']),
  outside: { rails: RAILS, ...demoRace('manorOutside', 'Manor wall demo', [
    { kind: 'topiary', x: 30, y: STREET }, { kind: 'stoneUrn', x: 250, y: STREET }, { kind: 'gardenLamp', x: 500, y: STREET },
    { kind: 'gargoyle', x: 900, y: STREET }, { kind: 'topiary', x: 1465, y: STREET },
    { kind: 'drainpipe', x: 690, y: at(1) }, { kind: 'ivyTrellis', x: 1040, y: at(1) }, { kind: 'gargoyleParty', x: 500, y: at(2) }, { kind: 'gargoyle', x: 1100, y: at(3) },
  ]) },
};

// The bells and the star pad in the style of the Mansion.
manorDemos.lobby.secrets = [
  { id: 'manor-demo-bells', kind: 'chime', name: 'Servant bells', skin: 'manor', powerUp: 'spring', x: 7470, y: GROUND, chimes: [7410, 7470, 7530].map((x) => ({ x, y: 330 })), coins: 3 },
  { id: 'manor-demo-trail', kind: 'trail', name: 'Carpet dash', skin: 'manor', powerUp: 'magnet', x: 7620, y: GROUND, path: [7690, 7740, 7790].map((x) => ({ x, y: 396 })) },
];
