/** Level data types. A level is plain data; LevelScene builds it. */
import type { ThemeId } from '../game/art/style';
import type { FloorStyle } from '../rules/types';
import type { PowerUpId } from '../rules/powerUps';

/** What the level is for. It decides what happens on a fall, at the finish and when the target is reached. */
export type LevelKind = 'practice' | 'openingRace' | 'world' | 'thiefRace';

export interface Rect {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

export type PlatformStyle = 'ground' | 'block' | 'slab' | 'stone';

/** How the ground feels underfoot. */
export type SurfaceKind = 'normal' | 'ice';

export interface Platform extends Rect {
  style: PlatformStyle;
  surface?: SurfaceKind; // default 'normal'
}

export interface CoinData {
  id: string;
  x: number;
  y: number;
}

export interface LadderData {
  x: number; // centre
  topY: number;
  bottomY: number;
}

/**
 * A ladder that glides along a rail between two places (game/level/ladders.ts), resting at each. x, topY and
 * bottomY are where it starts; toX and toTopY are the far position (its length stays the same). Each stop needs
 * a still ledge level with the ladder's top or foot.
 */
export interface SlidingLadderData extends LadderData {
  id: string;
  toX?: number; // default x (it only goes up and down)
  toTopY?: number; // default topY (it only goes sideways)
  travelMs?: number; // one way, default CONFIG.ladders.travelMs
  pauseMs?: number; // rest at each stop, default CONFIG.ladders.pauseMs
  phaseMs?: number; // how far through its cycle it starts (0: resting at the start)
}

/** A ladder that rolls away and comes back on a timer, with a warning first. It needs a ledge at its foot or top. */
export interface RetractingLadderData extends LadderData {
  id: string;
  outMs?: number; // ready to climb, default CONFIG.ladders.outMs
  warnMs?: number; // wobbling before it rolls up, default CONFIG.ladders.warnMs
  awayMs?: number; // rolled up, default CONFIG.ladders.awayMs
  phaseMs?: number; // how far through out, warning and away it starts
  whenOccupied?: 'wait' | 'drop'; // default CONFIG.ladders.whenOccupied ('wait': never rolls up under the hero)
}

export interface PatrolRoute {
  x1: number;
  x2: number;
  y: number; // ground the helper walks on
  speed?: number; // multiplier on the standard helper speed
}

export interface RopeData extends LadderData {
  solidTop?: boolean; // can the player stand on top? default false
}

/** A thin bridge piece that cracks when stood on, breaks, and later comes back. */
export interface CrumblingData {
  id: string;
  x: number; // left
  y: number; // top
  w: number;
}

/** A platform travelling back and forth between two places. */
export interface MoverData {
  id: string;
  x: number; // left, at the start
  y: number; // top, at the start
  w: number;
  toX: number; // left, at the far end
  toY: number; // top, at the far end
  speed: number; // pixels per second
  pauseMs?: number; // wait at each end
  surface?: SurfaceKind;
}

/** A platform hanging from a pivot and swinging like a pendulum. */
export interface SwingData {
  id: string;
  pivotX: number;
  pivotY: number;
  length: number; // pivot to the top of the platform
  w: number;
  angle: number; // largest swing to each side, degrees
  periodMs: number; // one full swing there and back
  offsetMs?: number;
  surface?: SurfaceKind;
}

/** Soft sand the player slowly sinks into. It needs a gap in the ground underneath it. */
export interface QuicksandData {
  id: string;
  x: number; // left
  y: number; // the surface, level with the ground around it
  w: number;
  depth: number; // sinking this far costs a life
}

/** A stretch where a sandstorm blows on a cycle: rest, warning, then the push. */
export interface StormData {
  id: string;
  x: number; // left
  w: number;
  y?: number; // top, default the top of the level
  h?: number; // default the full height; the flags stand at y + h
  direction: 1 | -1; // 1 blows to the right
  idleMs?: number;
  warnMs?: number;
  activeMs?: number;
  offsetMs?: number; // extra rest before the first warning, so neighbours differ
  strength?: number; // multiplier on the standard push
}

/** A trap on a cycle: rest, visible warning, then on. */
export interface TrapData {
  id: string;
  kind: 'icicle' | 'snowBurst';
  x: number; // centre
  y: number; // icicle: where it hangs from; snowBurst: the ground it sits on
  floorY?: number; // icicle only: where it lands
  idleMs?: number;
  activeMs?: number;
  offsetMs?: number; // shifts the cycle so neighbours differ
}

export type DecorKind =
  | 'pine' | 'tree' | 'birch' | 'bush' | 'snowPile' | 'sign' | 'lampPost' | 'snowman' | 'grove' | 'tower'
  // Desert.
  | 'palm' | 'cactus' | 'rock' | 'pot' | 'tent' | 'scrub' | 'rug'
  // Countryside.
  | 'appleTree' | 'oak' | 'hedge' | 'haystack' | 'fence' | 'scarecrow' | 'flowerBed' | 'windmill' | 'washingLine'
  // Sky (the Falling world). hangingVines and waterfall hang down: y is their lower end.
  | 'skyTree' | 'hangingVines' | 'waterfall' | 'balloon' | 'skyKite' | 'windsock' | 'birdPerch' | 'cloudTuft' | 'pinwheels' | 'skyRock'
  // Cube.
  | 'blockTree' | 'blockBush' | 'blockFlower' | 'blockArch' | 'toyFlag' | 'blockCloud' | 'dotBlock' | 'spinningTop' | 'abacus' | 'blockStack'
  // Rung (the Ladder world).
  | 'stiltHouse' | 'waterTower' | 'clothesLine' | 'flowerBox' | 'weatherVane' | 'chimneyPot' | 'lanternString' | 'crateStack' | 'roofGarden' | 'signalFlag'
  | 'pottedTree'
  // Spooky (the Scary world). lantern and lanternLit are one lantern, unlit and lit.
  | 'lantern' | 'lanternLit' | 'pumpkin' | 'pumpkinPatch' | 'jackLantern' | 'crookedHouse' | 'owlPost' | 'patchScarecrow' | 'cobwebBunting' | 'twistyTree'
  | 'bareTree' | 'glowshrooms' | 'wonkyFence' | 'soupPot'
  // The Mansion (World 8). Any of these can stand in any room. Portraits, wallLamp, cuckooClock and copperPots hang on the wall: y is still the floor.
  | 'portraitCat' | 'portraitPumpkin' | 'portraitSnowman' | 'portraitOwl' | 'grandfatherClock' | 'coatStand' | 'suitOfArmour' | 'floorVase' | 'velvetBench' | 'wallLamp'
  | 'bigGear' | 'pendulumClock' | 'gearStack' | 'springCoil' | 'cuckooClock' | 'clockBell'
  | 'trunkPile' | 'sheetChair' | 'sheetSofa' | 'hatStack' | 'rockingHorse' | 'oldGlobe' | 'dressForm'
  | 'barrelStack' | 'jamShelf' | 'pipeWheel' | 'boiler' | 'crateApples' | 'cheeseWheels'
  | 'giantStove' | 'copperPots' | 'cakeStand' | 'layerCake' | 'flourSacks' | 'fruitBowl'
  | 'grandPiano' | 'harp' | 'candelabra' | 'gramophone' | 'flowerUrn' | 'velvetCurtain'
  | 'ivyTrellis' | 'gargoyle' | 'gargoyleParty' | 'topiary' | 'drainpipe' | 'stoneUrn' | 'gardenLamp'
  | 'giantPotOak' | 'giantPotPalm' | 'giantPotRound' | 'dreamNook' | 'elevatorShut' | 'elevatorOpen'
  // Things with a tiny "cinnamon" painted on them, two for each world (art/decorNames.ts). Never flip these: the word would read backwards.
  | 'cinnamonSled' | 'cinnamonFlag' | 'cinnamonJar' | 'cinnamonCamel' | 'cinnamonMailbox' | 'cinnamonBarrow' | 'cinnamonKite' | 'cinnamonAirship'
  | 'cinnamonBlocks' | 'cinnamonTrain' | 'cinnamonWateringCan' | 'cinnamonLunchBox' | 'cinnamonTreatBag' | 'cinnamonBatHouse' | 'cinnamonMusicBox' | 'cinnamonMug'
  // All later worlds, dressed to match the theme.
  | 'marketStall' | 'well' | 'cottage';

export interface DecorData {
  kind: DecorKind;
  x: number; // centre
  y: number; // ground it stands on
  scale?: number;
  flip?: boolean;
  text?: string; // words on a board above the decor (signs)
}

/** The thief's house: walk in through either side. The front is cut away. */
export interface HouseData {
  x: number; // left
  y: number; // floor
  w: number;
  h: number; // floor to roof
}

export interface LeverData {
  id: string;
  x: number;
  y: number; // ground the lever stands on
  opens: string; // id of the bridge it extends
}

export interface BridgeData extends Rect {
  id: string;
}

export interface HintZone {
  id: 'move' | 'jump';
  x: number; // shown once the player reaches this x
}

/**
 * A point on a racer's path (feet). `jump`: the hero's jump to this point. `ride`: they get there on this
 * moving or swinging platform (one of the level's, or one of the race's own ferries), waiting for it first.
 */
export interface PathPoint {
  x: number;
  y: number;
  jump?: boolean;
  ride?: MoverData | SwingData;
}

/** The thief's own cloud (a race ferry): it appears when they reach it, crosses once and goes. */
export interface FerryData extends MoverData {
  own: true;
}

export type RacerKey = 'thief' | 'rival0' | 'rival1' | 'rival2';

export interface RacerData {
  character: RacerKey;
  path: PathPoint[];
}

/** A place the camera visits before the level starts. x and y are the middle of the view. */
export interface PeekPoint {
  x: number;
  y: number;
  holdMs?: number;
  caption?: string;
}

/** A race up a building. Touching the finish ends it. */
export interface RaceData {
  finish: Rect;
  building: Rect; // the facade behind the course; its top is the roof
  racers: RacerData[];
  thiefPace?: number; // this course's share of the thief's usual speed, so a clean climb wins by far
  ferries?: FerryData[]; // the thief's own little platforms: not solid, there only while the thief uses one
  win?: { title: string; subtitle: string }; // the winner's banner, when the usual words do not fit
  cleanSeconds?: number; // a thief race: what a clean run with real keys takes, measured by scripts/playtest-race.cjs
}

/** A hidden mini game (see game/level/secrets). Ids are unique across all levels. */
export interface SecretBase {
  id: string;
  name: string; // short, shown when it is found
  x: number; // the trigger: its centre
  y: number; // the trigger: the floor the player stands on
  skin?: string; // art dressing, default "plain" (see art/secretArt.ts)
  powerUp?: PowerUpId; // winning it gives this for the rest of the world (see rules/powerUps.ts)
}

/** Bells light up in an order; the player jumps into them in the same order. */
export interface ChimeSecret extends SecretBase {
  kind: 'chime';
  chimes: { x: number; y: number }[]; // 3 or 4, the middle of each bell
  coins?: number; // payout, default and at most CONFIG.secrets.maxCoinsPerSecret
}

/** Coins fall one after another over a stretch of ground. */
export interface CatchSecret extends SecretBase {
  kind: 'catch';
  area: { x: number; w: number; floorY: number };
  coins?: number; // as above
}

/** A star pad makes a trail of coins appear for a few seconds. */
export interface TrailSecret extends SecretBase {
  kind: 'trail';
  path: { x: number; y: number }[]; // one coin each, at most the cap
}

export type SecretData = ChimeSecret | CatchSecret | TrailSecret;

/** Safe climbing (game/level/climb.ts): a long fall is caught and the hero floats back up. */
export interface ClimbData {
  zones?: Rect[]; // where it works, judged from side to side; without any, the whole level
  fallPx?: number; // how far below the highest safe ledge before a catch, default CONFIG.climb.rescueFallPx
}

/** A low rail on a ledge's end: x is its middle, y the ledge it stands on. */
export interface RailData {
  x: number;
  y: number;
}

/**
 * A tall shaft the view scrolls down (the Falling world). The hero leaves the ledge at the top,
 * and the rectangle's bottom edge (y + h) is the top of a solid ledge across its whole width.
 */
export interface DropData {
  id: string;
  x: number; // left side of the shaft
  y: number; // top: the height of the ledge the hero leaves
  w: number;
  h: number;
  restart: { x: number; y: number }; // feet, on the ledge at the top: where a lost life restarts the drop
  speed?: number; // multiplier on the standard scroll speed
}

/**
 * A turning room (the Cube world): a square chamber of cubes that a switch inside turns a quarter turn.
 * The layout is rows of characters, top to bottom: "#" cube, "." empty, "o" coin, ">" switch turning
 * clockwise, "<" switch turning counter-clockwise, "^" prickly cube. The border is cubes with gaps for
 * doors. The bottom row is the floor: put its top level with the ground outside (y + (rows - 1) * cell).
 */
export interface CubeRoomData {
  id: string;
  x: number; // left
  y: number; // top
  cell?: number; // size of one cube, default CONFIG.cube.cell
  layout: string[]; // as many characters in each row as there are rows
  optional?: boolean; // its coins are optional ones, not main path ones
  lid?: number; // how thick the unseen lid over the room is, default CONFIG.cube.lidPx (thinner when a floor is above)
}

/** A fixed pool of light in a dark level. x and y are its middle. */
export interface LightData {
  x: number;
  y: number;
  radius?: number; // default CONFIG.dark.lightRadius
  warmth?: number; // 0 plain to 1 orange lamplight, default CONFIG.dark.warmth
}

/** A lantern on a post. Walking past lights it; a lit one keeps ghosts faded. */
export interface LanternData {
  id: string;
  x: number; // centre of the post
  y: number; // the ground it stands on
  radius?: number; // its light, default CONFIG.dark.lanternRadius
  lit?: boolean; // default true; false starts dark until the hero walks past
}

/** The Scary world's dark (game/level/dark.ts): a circle of light round the hero, plus these lights. */
export interface DarkData {
  darkness?: number; // default CONFIG.dark.darkness, at most CONFIG.dark.maxDarkness
  lights?: LightData[];
  lanterns?: LanternData[];
}

/** A ghost (game/level/ghosts.ts): it patrols a short way, fading out and, after a tell, turning solid. */
export interface GhostData {
  id: string;
  x: number; // one end of its path (middle of the ghost)
  y: number; // the ground it floats over
  toX?: number; // the other end; without it the ghost hovers in place
  toY?: number;
  visibleMs?: number; // solid, default CONFIG.ghosts.visibleMs
  hiddenMs?: number; // faded before the tell, default CONFIG.ghosts.hiddenMs
  offsetMs?: number; // extra faded time at the start, so neighbours differ
  variant?: 0 | 1 | 2; // nightcap, bow, little hat
}

// ----- World 8, the Mansion (game/level/manor.ts). The lobby and the floors are "world" levels with `mansion`. -----

/** The thief waiting on a floor. */
export interface ManorThiefData {
  x: number;
  y: number; // the floor the thief stands on
  noticePx?: number; // the hero this close starts the escape, default CONFIG.manor.noticePx
}

/** The thief's house, stash and indoor forest. They appear only when this is the third floor visited. */
export interface ManorSetPieceData {
  house: HouseData;
  stash: { x: number; y: number };
  forest: { x: number; w: number }; // giant potted trees are planted across this, at the house's floor
  decor?: DecorData[]; // anything else that belongs to the set piece
}

export interface MansionLevelData {
  floor?: FloorStyle; // left out in the lobby
  elevators: { x: number; y: number }[]; // doors; y is the floor. The first is where the hero arrives
  thief?: ManorThiefData; // every floor, never the lobby
  setPiece?: ManorSetPieceData; // every floor, never the lobby
}

export interface LevelData {
  name: string;
  kind: LevelKind;
  theme: ThemeId;
  width: number;
  height: number;
  spawn: { x: number; y: number }; // y is where the feet go
  platforms: Platform[];
  oneWay: Platform[]; // can be jumped up through
  coins: CoinData[];
  hazards: Rect[];
  helpers: PatrolRoute[];
  ladders: LadderData[];
  ropes?: RopeData[];
  crumbling?: CrumblingData[];
  movers?: MoverData[];
  swings?: SwingData[];
  traps?: TrapData[];
  quicksand?: QuicksandData[];
  storms?: StormData[];
  decor?: DecorData[];
  houses?: HouseData[];
  stash?: { x: number; y: number }; // the chest; y is the floor it stands on
  portalSpots?: { x: number; y: number }[]; // exactly 3 in a world level
  levers: LeverData[];
  bridges: BridgeData[];
  pits: { x: number; w: number }[];
  flag?: { x: number; y: number };
  hints: HintZone[];
  cubeRooms?: CubeRoomData[]; // turning rooms, see game/level/cubeRooms.ts
  race?: RaceData; // race levels only
  climb?: boolean | ClimbData; // race levels have safe climbing unless false; worlds only when set
  rails?: RailData[];
  secrets?: SecretData[]; // two in every world level
  peek?: PeekPoint[]; // fly-over stops in order; without any, they are worked out from the level
  glide?: boolean; // holding jump while falling glides (the Falling world)
  drops?: DropData[]; // scrolling shafts, see game/level/falling.ts
  dark?: DarkData; // the Scary world's dim light, see game/level/dark.ts
  ghosts?: GhostData[];
  // The Ladder world (game/level/ladders.ts).
  slidingLadders?: SlidingLadderData[];
  retractingLadders?: RetractingLadderData[];
  easyLadders?: boolean; // ladders forgive: sideways needs a short hold, climbing down and hopping reach further
  mansion?: MansionLevelData; // the Mansion's lobby and floors: elevators, the thief and the thief's house
  // Maya mode (game/level/companion.ts): where the shiba waits, x its middle and y the ground. World levels only.
  // `onward` says which way the route goes from there in a world that climbs or drops (rules/companion.ts).
  companion?: { x: number; y: number; onward?: 'up' | 'down' };
  // Her other hiding places, in route order, none further along than `companion`. Each visit picks one of all of
  // them (rules/companion.ts); every one has its cover, so see levels/hidingPlaces.ts for the whole list.
  companionElsewhere?: { x: number; y: number; onward?: 'up' | 'down' }[];
}
