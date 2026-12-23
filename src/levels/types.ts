/** Level data types. A level is plain data; LevelScene builds it. */
export interface Rect {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

export type PlatformStyle = 'ground' | 'block' | 'slab' | 'stone';

export interface Platform extends Rect {
  style: PlatformStyle;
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

export interface LevelData {
  name: string;
  width: number;
  height: number;
  spawn: { x: number; y: number }; // y is where the feet go
  platforms: Platform[];
  oneWay: Platform[]; // can be jumped up through
  coins: CoinData[];
  hazards: Rect[];
  helpers: PatrolRoute[];
  ladders: LadderData[];
  levers: LeverData[];
  bridges: BridgeData[];
  pits: { x: number; w: number }[];
  flag: { x: number; y: number };
  hints: HintZone[];
}
