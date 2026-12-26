/** Level data types. A level is plain data; LevelScene builds it. */
import type { ThemeId } from '../game/art/style';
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
  // Both, dressed to match the theme.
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

/** A point on a racer's path (feet). `jump` draws a leap on the way to this point. */
export interface PathPoint {
  x: number;
  y: number;
  jump?: boolean;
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
}
