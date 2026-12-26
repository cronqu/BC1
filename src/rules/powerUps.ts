/**
 * Power-ups: winning a secret gives one for the rest of that world attempt, its thief race included.
 * They live in the world's progress, so completing the world or a game over clears them.
 * One that has been used up (the bubble shield) is remembered, so it cannot come back.
 */
import type { GameState } from './types';

export const POWER_UPS = ['grip', 'shield', 'sandShoes', 'goggles', 'spring', 'magnet', 'bigLeaf', 'cloudBoots', 'bigLantern', 'quickClimb'] as const;
export type PowerUpId = (typeof POWER_UPS)[number];

/** True while the power-up is working: gained and not used up. */
export function hasPowerUp(state: GameState, id: PowerUpId): boolean {
  return state.progress.powerUps.includes(id) && !state.progress.spentPowerUps.includes(id);
}

/** The power-ups working now, in the order they were gained. */
export function activePowerUps(state: GameState): PowerUpId[] {
  return state.progress.powerUps.filter((id) => !state.progress.spentPowerUps.includes(id));
}

/** Gaining one twice changes nothing, and a used-up one stays used up. */
export function grantPowerUp(state: GameState, id: PowerUpId): GameState {
  if (state.progress.powerUps.includes(id)) return { ...state };
  return { ...state, progress: { ...state.progress, powerUps: [...state.progress.powerUps, id] } };
}

/** Uses up a working power-up. Nothing changes when it is not working. */
export function spendPowerUp(state: GameState, id: PowerUpId): GameState {
  if (!hasPowerUp(state, id)) return { ...state };
  return { ...state, progress: { ...state.progress, spentPowerUps: [...state.progress.spentPowerUps, id] } };
}
