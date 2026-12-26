import { CONFIG } from '../config';
import { undoPortalSwap } from './portal';
import { freshProgress } from './progress';
import type { GameState } from './types';

export function startingLives(easyMode: boolean): number {
  return easyMode ? CONFIG.lives.easyStart : CONFIG.lives.start;
}

export function loseLife(state: GameState): GameState {
  return {
    ...state,
    lives: Math.max(0, state.lives - 1),
    score: Math.max(0, state.score - CONFIG.lives.lifeLostPointCost),
    stats: { ...state.stats, livesLost: state.stats.livesLost + 1 },
  };
}

export function isGameOver(state: GameState): boolean {
  return state.lives <= 0;
}

/** Puts the current world back to how it was on entry. The portal keeps its hiding spot. */
export function restartWorldAfterGameOver(state: GameState): GameState {
  const { entered, portal } = state.progress;
  return {
    ...state,
    lives: startingLives(state.easyMode),
    score: state.scoreAtWorldEntry,
    easyBonusUsed: false,
    worldOrder: undoPortalSwap(state.worldOrder, portal.swap),
    progress: { ...freshProgress(), entered, portal: { spot: portal.spot, used: false, swap: null } },
    mansion: { ...state.mansion, visits: [], currentFloor: null, currentStyle: null },
  };
}
