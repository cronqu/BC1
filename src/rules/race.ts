import { loseLife } from './lives';
import type { GameState } from './types';

/** A lost race costs a life. The race stays on, with no points to earn back. */
export function loseRace(state: GameState): GameState {
  return loseLife(state);
}
