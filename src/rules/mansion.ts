import { CONFIG } from '../config';
import { hasReachedTarget } from './points';
import { shuffle, type Rng } from './random';
import type { FloorStyle, GameState, MansionState } from './types';

export function createMansion(rng: Rng = Math.random): MansionState {
  return {
    styleOrder: shuffle<FloorStyle>(CONFIG.mansion.floorStyles, rng),
    visits: [],
    currentFloor: null,
    currentStyle: null,
  };
}

export function isValidFloor(floor: number): boolean {
  return Number.isInteger(floor) && floor >= CONFIG.mansion.minFloor && floor <= CONFIG.mansion.maxFloor;
}

/**
 * While styles remain unplayed, any number gives the next one. Afterwards a number
 * used before gives its first style again, and a new number gives the style that
 * follows the current one in this game's order.
 */
export function enterFloor(
  state: GameState,
  floorNumber: number,
): { ok: boolean; state: GameState; style: FloorStyle | null } {
  if (!isValidFloor(floorNumber)) return { ok: false, state: { ...state }, style: null };
  const { styleOrder, visits, currentStyle } = state.mansion;
  let style: FloorStyle;
  let nextVisits = visits;
  if (visits.length < styleOrder.length) {
    style = styleOrder[visits.length];
    nextVisits = [...visits, { floor: floorNumber, style, chased: false }];
  } else {
    const before = visits.find((visit) => visit.floor === floorNumber);
    const after = currentStyle === null ? 0 : styleOrder.indexOf(currentStyle) + 1;
    style = before ? before.style : styleOrder[after % styleOrder.length];
  }
  const mansion = { styleOrder, visits: nextVisits, currentFloor: floorNumber, currentStyle: style };
  return { ok: true, state: { ...state, mansion }, style };
}

/** Call when the thief flees the current floor. */
export function markFloorChased(state: GameState): GameState {
  const visits = state.mansion.visits.map((visit) =>
    visit.style === state.mansion.currentStyle ? { ...visit, chased: true } : visit,
  );
  return { ...state, mansion: { ...state.mansion, visits } };
}

/** The thief's house is on the third floor visited, until the stash is taken. */
export function hasStashOnFloor(state: GameState): boolean {
  const house = state.mansion.visits[CONFIG.mansion.stashFloorVisit - 1];
  return !state.progress.stashTaken && !!house && house.style === state.mansion.currentStyle;
}

export function allFloorsChased(state: GameState): boolean {
  const chased = state.mansion.visits.filter((visit) => visit.chased).length;
  return chased >= CONFIG.mansion.floorStyles.length;
}

export function canStartFinalRace(state: GameState): boolean {
  return allFloorsChased(state) && hasReachedTarget(state);
}
