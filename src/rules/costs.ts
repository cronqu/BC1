/**
 * What a bump from a helper or a hit from a hazard costs.
 * A helper costs some coins, never a life; pits, hazards and traps cost a life.
 * Losing the thief race is not charged here (see race.ts).
 */
import { CONFIG } from '../config';
import { ridePhase } from './companion';
import { loseLife } from './lives';
import { hasPowerUp, spendPowerUp } from './powerUps';
import type { GameState } from './types';

export type CostKind = 'bump' | 'hazard';

export interface Charge {
  state: GameState;
  /** True when the cost was let off: nothing was taken. */
  cancelled: boolean;
}

/**
 * The one place a cost can be called off. It runs just before a bump takes coins or a hazard takes a life.
 * To let the hero off, return `cancelled: true` with the state that records it.
 */
export function cancelNextCost(state: GameState, kind: CostKind): Charge {
  // Maya mode: nothing costs during the ride, and a bubble shield is kept for later.
  if (ridePhase(state) === 'riding') return { state: { ...state }, cancelled: true };
  // The bubble shield (a power-up from a secret) lets off one cost of either kind, then it is used up.
  // A bump with no coins to drop costs nothing anyway, so the bubble is kept for later.
  if (hasPowerUp(state, 'shield') && (kind === 'hazard' || state.score > 0)) return { state: spendPowerUp(state, 'shield'), cancelled: true };
  return { state: { ...state }, cancelled: false };
}

/** Takes the coins a bump costs. The score never goes below 0, and lives and stats stay as they are. */
export function chargeBump(state: GameState): Charge {
  const letOff = cancelNextCost(state, 'bump');
  if (letOff.cancelled) return letOff;
  return { state: { ...state, score: Math.max(0, state.score - CONFIG.bump.coinCost) }, cancelled: false };
}

/** A pit, a hazard or a trap: a life and its points. */
export function chargeHazard(state: GameState): Charge {
  const letOff = cancelNextCost(state, 'hazard');
  if (letOff.cancelled) return letOff;
  return { state: loseLife(state), cancelled: false };
}
