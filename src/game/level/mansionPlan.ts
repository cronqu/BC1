/**
 * The Mansion's floor flow, final race gate, thief escape and pointing arrow, as plain logic.
 * No Phaser here, so tests can read it. The mansion rules themselves are in rules/mansion.ts.
 */
import { CONFIG } from '../../config';
import { allFloorsChased, canStartFinalRace, enterFloor, isValidFloor } from '../../rules/mansion';
import type { FloorStyle, GameState } from '../../rules/types';
import type { DecorData, LevelData, MansionLevelData, Rect } from '../../levels/types';
import { overlaps } from './context';

const M = CONFIG.manor;

// ----- Level ids -----

/** 'test' is the small fixtures the playtest uses; 'real' is World 8 itself. */
export type ManorSet = 'real' | 'test';

export const mansionLevelId = (style: FloorStyle | null, set: ManorSet = 'real'): string => {
  if (set === 'test') return style ? `test:manor-floor-${style}` : 'test:manor-lobby';
  return style ? `floor:${style}` : 'world:mansion';
};

export const mansionRaceId = (set: ManorSet = 'real'): string => (set === 'test' ? 'test:manor-race' : 'race:mansion');

/** The lobby and the five floors. */
export const mansionLevelIds = (set: ManorSet = 'real'): string[] =>
  [null, ...CONFIG.mansion.floorStyles].map((style) => mansionLevelId(style, set));

// ----- The elevator's number pad -----

/** What is typed after one more digit: no leading zero, and no more digits than the pad holds. */
export function typeDigit(typed: string, digit: string): string {
  if (!/^\d$/.test(digit) || typed.length >= M.padDigits || (typed === '' && digit === '0')) return typed;
  return typed + digit;
}

export type FloorChoice =
  | { kind: 'floor'; floor: number; style: FloorStyle; isNew: boolean; state: GameState }
  /** Not a number from 1 to 1000. */
  | { kind: 'bad' }
  /** The hero is on that floor already. */
  | { kind: 'here' }
  /** All five styles are played and this number is a new one. */
  | { kind: 'locked' };

/**
 * A floor already played keeps its number, so typing it again goes back to it. A new number gives
 * the next unplayed style (rules/mansion.ts). After all five, only the known numbers work.
 */
export function chooseFloor(state: GameState, floor: number): FloorChoice {
  if (!isValidFloor(floor)) return { kind: 'bad' };
  const { mansion } = state;
  if (mansion.currentFloor === floor) return { kind: 'here' };
  const before = mansion.visits.find((visit) => visit.floor === floor);
  if (before) {
    const next = { ...mansion, currentFloor: floor, currentStyle: before.style };
    return { kind: 'floor', floor, style: before.style, isNew: false, state: { ...state, mansion: next } };
  }
  if (mansion.visits.length >= mansion.styleOrder.length) return { kind: 'locked' };
  const entered = enterFloor(state, floor);
  return { kind: 'floor', floor, style: entered.style!, isNew: true, state: entered.state };
}

/** Back down to the entrance hall. */
export function toLobby(state: GameState): GameState {
  return { ...state, mansion: { ...state.mansion, currentFloor: null, currentStyle: null } };
}

export function isChased(state: GameState, style: FloorStyle): boolean {
  return state.mansion.visits.some((visit) => visit.style === style && visit.chased);
}

export const PAD_NOTES = {
  empty: 'Type a floor number first.',
  bad: `Pick a number from ${CONFIG.mansion.minFloor} to ${CONFIG.mansion.maxFloor}.`,
  here: 'You are on that floor now!',
  locked: 'That floor is locked up tight. Try one you know!',
} as const;

// ----- The final race -----

export interface RaceGate {
  /** All five floors chased and the score at the target. */
  ready: boolean;
  chased: number;
  total: number;
  /** Coins still wanted for the target. */
  short: number;
  words: string;
}

export function raceGate(state: GameState, thief: string): RaceGate {
  const total = CONFIG.mansion.floorStyles.length;
  const chased = state.mansion.visits.filter((visit) => visit.chased).length;
  const short = Math.max(0, CONFIG.points.worldTarget - state.score);
  const ready = canStartFinalRace(state);
  let words = `${thief} is on the roof! Are you ready?`;
  if (!allFloorsChased(state)) words = `Chase ${thief} off all ${total} floors first: ${chased} of ${total} done.`;
  else if (short > 0) words = `You need ${short} more ${short === 1 ? 'coin' : 'coins'} for the roof race. Look around the floors!`;
  return { ready, chased, total, short, words };
}

// ----- The thief's house -----

/** The house and its indoor forest stand on the third floor visited, and stay there. */
export function showsSetPiece(state: GameState, style: FloorStyle | undefined): boolean {
  const third = state.mansion.visits[CONFIG.mansion.stashFloorVisit - 1];
  return !!third && third.style === style;
}

/** Giant potted trees across the forest, on the floor the house stands on. */
export function forestTrees(forest: { x: number; w: number }, floorY: number): DecorData[] {
  const count = Math.max(2, Math.round(forest.w / M.forestEveryPx) + 1);
  return Array.from({ length: count }, (_, i): DecorData => ({
    kind: 'pottedTree',
    x: Math.round(forest.x + (forest.w * i) / (count - 1)),
    y: floorY,
    scale: M.forestScale * (1 - (i % 3) * 0.12),
    flip: i % 2 === 1,
  }));
}

/** The level as it is played: with the thief's house, stash and forest on the floor that has them. */
export function withSetPiece(level: LevelData, state: GameState): LevelData {
  const piece = level.mansion?.setPiece;
  if (!piece || !showsSetPiece(state, level.mansion!.floor)) return level;
  return {
    ...level,
    houses: [...(level.houses ?? []), piece.house],
    stash: piece.stash,
    decor: [...(level.decor ?? []), ...forestTrees(piece.forest, piece.house.y), ...(piece.decor ?? [])],
  };
}

// ----- Coins across the whole mansion -----

/** Keeps the coin ids of the lobby and each floor apart in the save. */
export const coinPrefix = (mansion: MansionLevelData): string => `manor:${mansion.floor ?? 'lobby'}:`;

/** Coins still lying in the other mansion levels, so they count before any coin is brought back. */
export function coinsElsewhere(here: MansionLevelData, levels: LevelData[], collected: readonly string[]): number {
  const taken = new Set(collected);
  return levels
    .filter((level) => level.mansion && coinPrefix(level.mansion) !== coinPrefix(here))
    .reduce((sum, level) => sum + level.coins.filter((c) => !taken.has(coinPrefix(level.mansion!) + c.id)).length, 0);
}

// ----- The thief's escape -----

export interface Spot {
  x: number;
  y: number;
}

export function nearestDoor<T extends Spot>(doors: readonly T[], from: Spot): T {
  const far = (d: Spot): number => Math.hypot(d.x - from.x, d.y - from.y);
  return doors.reduce((best, door) => (far(door) < far(best) ? door : best));
}

/** Where the running thief is after this long. A door at another height is reached in one big leap. */
export function escapePose(from: Spot, door: Spot, ms: number, speed: number): Spot & { done: boolean } {
  const length = Math.hypot(door.x - from.x, door.y - from.y);
  const k = length === 0 ? 1 : Math.min(1, (speed * ms) / 1000 / length);
  const leap = Math.abs(door.y - from.y) > 2 ? Math.sin(k * Math.PI) * M.leapPx : 0;
  return { x: from.x + (door.x - from.x) * k, y: from.y + (door.y - from.y) * k - leap, done: k >= 1 };
}

// ----- The arrow -----

export interface ArrowPlace {
  onScreen: boolean;
  x: number;
  y: number;
  /** Where it points, in radians: 0 is right, a quarter turn is down. */
  angle: number;
}

/**
 * The target and the hero are in screen pixels. A target in view gets a small marker just above it;
 * one outside gets an arrow at the screen's edge, clear of the score and the touch buttons.
 */
export function placeArrow(target: Spot, above: number, hero: Spot, view: { width: number; height: number }): ArrowPlace {
  const A = M.arrow;
  const onScreen = target.x >= 0 && target.x <= view.width && target.y >= 0 && target.y <= view.height;
  if (onScreen) {
    const x = Math.min(view.width - A.side, Math.max(A.side, target.x));
    return { onScreen, x, y: Math.max(A.top, target.y - above - A.lift), angle: Math.PI / 2 };
  }
  const [left, right, top, bottom] = [A.side, view.width - A.side, A.top, view.height - A.bottom];
  const within = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
  const from = { x: within(hero.x, left, right), y: within(hero.y, top, bottom) };
  let x = within(target.x, left, right);
  let y = target.y < from.y ? top : bottom;
  if (target.x !== x) {
    // Off to one side: at that edge, on the line from the hero, kept inside the band.
    y = within(from.y + (target.y - from.y) * ((x - from.x) / (target.x - from.x)), top, bottom);
  }
  return { onScreen, x, y, angle: Math.atan2(target.y - y, target.x - x) };
}

/** The room the arrow takes on screen, its bob included: the badge and pointer, or the small marker alone. */
export function arrowBox(at: ArrowPlace): Rect {
  const half = at.onScreen ? M.arrow.markerPx : M.arrow.clearPx;
  return { x: at.x - half, y: at.y - half, w: half * 2, h: half * 2 };
}

/**
 * Moves the arrow above any sign board it would cover, or below where there is no room above, and turns it
 * towards the target from there. The boards and the target are in screen pixels.
 */
export function clearOfBoards(at: ArrowPlace, target: Spot, boards: readonly Rect[]): ArrowPlace {
  const box = arrowBox(at);
  const hit = boards.filter((b) => overlaps(box, b));
  if (hit.length === 0) return at;
  const half = box.h / 2;
  let y = Math.min(...hit.map((b) => b.y)) - M.arrow.signGapPx - half;
  if (y < M.arrow.top) y = Math.max(...hit.map((b) => b.y + b.h)) + M.arrow.signGapPx + half;
  return { ...at, y, angle: at.onScreen ? at.angle : Math.atan2(target.y - y, target.x - at.x) };
}
