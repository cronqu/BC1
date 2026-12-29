import { CONFIG } from '../config';
import type { PowerUpId } from './powerUps';
import type { GameSettings } from './settings';

export type WorldId = (typeof CONFIG.worlds.defaultOrder)[number];
export type FloorStyle = (typeof CONFIG.mansion.floorStyles)[number];

export interface HeroLook {
  name: string;
  skinTone: string;
  hairStyle: string;
  hairColour: string;
  outfitColour: string;
  accessory: string;
}

/** The two worlds that traded places, kept so that game over can undo the trade. */
export interface PortalSwap {
  chosen: WorldId;
  due: WorldId;
}

export interface PortalState {
  /** Hiding spot picked on entering the world (0 based). Null before the world is entered. */
  spot: number | null;
  used: boolean;
  swap: PortalSwap | null;
}

export interface Point {
  x: number;
  y: number;
}

/** What the hero holds for Maya, bought at the portal (rules/shop.ts). */
export interface ShopItems {
  /** Dog treats waiting for the next ride. */
  treats: number;
  /** A wheel of cheese waiting for the next ride. */
  cheese: boolean;
}

export interface WorldProgress {
  entered: boolean;
  collectedCoinIds: string[];
  stashTaken: boolean;
  raceActive: boolean;
  safeGround: Point | null;
  portal: PortalState;
  /** Secrets finished in this world attempt: they pay no more. */
  finishedSecretIds: string[];
  /** Bonus coins each secret has paid in this world attempt, so retries stay within the cap. */
  secretCoins: Record<string, number>;
  /** Power-ups gained from secrets in this world attempt, and those already used up. */
  powerUps: PowerUpId[];
  spentPowerUps: PowerUpId[];
  /** Maya mode (rules/companion.ts): null while the dog waits, the ride time left while riding, 0 once over. */
  companionMs: number | null;
  /** The hero walked past Maya without finding her, so the thief's call no longer waits for her. */
  companionPassed: boolean;
  /** The hint that the call is waiting for her has been said. */
  companionHinted: boolean;
  /** The whole length of the ride, treats included. Null before it starts. */
  companionTotalMs: number | null;
  /** This ride has wings (the cheese): when it ends, Maya flies the hero to the next world. */
  companionWinged: boolean;
  /** A cheese held on reaching the Mansion was turned back into coins, and that has yet to be said. */
  cheeseRefunded: boolean;
  /** The get-ready break is still owed: the thief race has been called and the break is not done (rules/breaks.ts). */
  breakOwed: boolean;
  /** This visit's ride is using the tennis ball. */
  ballRide: boolean;
}

/** Which moves the breaks have used, so that they differ each time (rules/breaks.ts). */
export interface BreakHistory {
  /** The moves of the last break. */
  last: string[];
  /** The moves used in each group's current turn through all its moves. */
  used: string[];
}

export interface FloorVisit {
  floor: number;
  style: FloorStyle;
  /** True once the thief has fled this floor. */
  chased: boolean;
}

export interface MansionState {
  /** Shuffled once per game. */
  styleOrder: FloorStyle[];
  /** One entry for each style played, in the order played. */
  visits: FloorVisit[];
  currentFloor: number | null;
  currentStyle: FloorStyle | null;
}

export interface Stats {
  playTimeMs: number;
  coinsCollected: number;
  livesLost: number;
  /** Every secret ever found in this game, each once. Kept through game over, for the final stats. */
  foundSecretIds: string[];
}

export interface GameState {
  version: number;
  score: number;
  scoreAtWorldEntry: number;
  lives: number;
  worldOrder: WorldId[];
  /** Position of the current world. Equals worldOrder.length once every world is done. */
  worldIndex: number;
  easyMode: boolean;
  /** True once the Easy mode bonus lives were given during this world attempt. */
  easyBonusUsed: boolean;
  hero: HeroLook;
  openingRaceDone: boolean;
  slides: number[];
  slidePicked: number | null;
  progress: WorldProgress;
  /** Treats and cheese held, and as they were on entering the world (a game over goes back to that). */
  shop: ShopItems;
  shopAtWorldEntry: ShopItems;
  /** Which of Maya's hiding places the latest visit to each world used (rules/companion.ts). */
  mayaPlaces: Partial<Record<WorldId, number>>;
  mansion: MansionState;
  stats: Stats;
  /** Sound, motion and the grown-up check as they were for this game. Null in a save from before settings. */
  settings: GameSettings | null;
  /** The tennis ball held for Maya: the world position it was earned in (usable in a later one), or null. */
  ball: number | null;
  breaks: BreakHistory;
}
