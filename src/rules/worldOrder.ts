import { CONFIG } from '../config';
import { freshProgress } from './progress';
import { randomIndex, type Rng } from './random';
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

/** Records the score on entry and hides the portal. Calling it again changes nothing. */
export function enterWorld(state: GameState, rng: Rng = Math.random): GameState {
  if (state.progress.entered || isGameComplete(state)) return { ...state };
  const spot = randomIndex(rng, CONFIG.worlds.portalSpotsPerWorld);
  return {
    ...state,
    scoreAtWorldEntry: state.score,
    progress: { ...state.progress, entered: true, portal: { spot, used: false, swap: null } },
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

export function startRace(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, raceActive: true } };
}

export function endRace(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, raceActive: false } };
}
