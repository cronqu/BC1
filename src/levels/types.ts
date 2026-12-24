/** Level data types. A level is plain data; LevelScene builds it. */
import type { ThemeId } from '../game/art/style';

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

export type DecorKind = 'pine' | 'tree' | 'birch' | 'bush' | 'snowPile' | 'sign' | 'lampPost' | 'snowman' | 'grove' | 'tower';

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
  decor?: DecorData[];
  houses?: HouseData[];
  stash?: { x: number; y: number }; // the chest; y is the floor it stands on
  portalSpots?: { x: number; y: number }[]; // exactly 3 in a world level
  levers: LeverData[];
  bridges: BridgeData[];
  pits: { x: number; w: number }[];
  flag?: { x: number; y: number };
  hints: HintZone[];
  race?: RaceData; // race levels only
  peek?: PeekPoint[]; // fly-over stops in order; without any, they are worked out from the level
}
