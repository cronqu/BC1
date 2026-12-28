import { CONFIG } from '../config';
import { chooseMayaPlace } from './companion';
import { freshProgress } from './progress';
import { randomIndex, type Rng } from './random';
import { refundCheese } from './shop';
import type { GameState, WorldId } from './types';

export function currentWorld(state: GameState): WorldId | null {
  return state.worldOrder[state.worldIndex] ?? null;
}

export function isGameComplete(state: GameState): boolean {
  return state.worldIndex >= state.worldOrder.length;
}

/** Swaps two worlds in a copy of the order. */
export function swapWorlds(order: readonly WorldId[], a: WorldId, b: WorldId): WorldId[] {
  return order.map((world) => (world === a ? b : world === b ? a : world));
}

/**
 * Records the score and what is held on entry, hides the portal and picks which of Maya's `mayaPlaces` hiding
 * places she is in. Calling it again changes nothing.
 */
export function enterWorld(state: GameState, rng: Rng = Math.random, mayaPlaces = 1): GameState {
  if (state.progress.entered || isGameComplete(state)) return { ...state };
  const spot = randomIndex(rng, CONFIG.worlds.portalSpotsPerWorld);
  const arrived = chooseMayaPlace(refundCheese(state), mayaPlaces, rng);
  return {
    ...arrived,
    scoreAtWorldEntry: arrived.score,
    shopAtWorldEntry: { ...arrived.shop },
    progress: { ...arrived.progress, entered: true, portal: { spot, used: false, swap: null } },
  };
}

export function completeWorld(state: GameState): GameState {
  if (isGameComplete(state)) return { ...state };
  const score = Math.max(0, state.score - CONFIG.points.worldTarget);
  return {
    ...state,
    score,
    scoreAtWorldEntry: score,
    worldIndex: state.worldIndex + 1,
    easyBonusUsed: false,
    progress: freshProgress(),
  };
}

/** True once a ride with wings is over: Maya is ready to fly the hero on (never from the Mansion). */
export function flightDue(state: GameState): boolean {
  const { companionWinged, companionMs, raceActive } = state.progress;
  return companionWinged && companionMs === 0 && !raceActive && !isGameComplete(state) && currentWorld(state) !== 'mansion';
}

/**
 * The cheese's flight: the world counts as finished with no thief race. The cheese was paid for at the shop,
 * so nothing more is taken: the score at take-off goes on into the next world.
 */
export function flyToNextWorld(state: GameState): GameState {
  if (!flightDue(state)) return { ...state };
  return {
    ...state,
    scoreAtWorldEntry: state.score,
    worldIndex: state.worldIndex + 1,
    easyBonusUsed: false,
    progress: freshProgress(),
  };
}

export function startRace(state: GameState): GameState {
  // A race starting by any other road gives back the cheese of a flight not yet taken: it is never wasted.
  const { companionWinged } = state.progress;
  const shop = companionWinged ? { ...state.shop, cheese: true } : state.shop;
  return { ...state, shop, progress: { ...state.progress, raceActive: true, companionWinged: false } };
}

export function endRace(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, raceActive: false } };
}
