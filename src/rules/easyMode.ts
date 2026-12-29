import { CONFIG } from '../config';
import type { GameState } from './types';

/** A hazard's warning time, or a speed, as it is in this game: Easy mode multiplies it. */
export const eased = (value: number, factor: number, easy: boolean): number => (easy ? value * factor : value);

/** On: bonus lives, once per world attempt. Off: lives are capped at the normal start. */
export function setEasyMode(state: GameState, on: boolean): GameState {
  if (state.easyMode === on) return { ...state };
  if (!on) return { ...state, easyMode: false, lives: Math.min(state.lives, CONFIG.lives.start) };
  const bonus = state.easyBonusUsed ? 0 : CONFIG.lives.easyBonus;
  return { ...state, easyMode: true, easyBonusUsed: true, lives: state.lives + bonus };
}
