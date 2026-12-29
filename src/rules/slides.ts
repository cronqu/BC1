import { CONFIG } from '../config';
import { addPoints } from './points';
import { shuffle, type Rng } from './random';
import type { GameState } from './types';

export function shuffleSlides(rng: Rng = Math.random): number[] {
  return shuffle<number>(CONFIG.points.slideValues, rng);
}

/** Ends the opening race. Only a win pays points. */
export function finishOpeningRace(state: GameState, won: boolean): GameState {
  if (state.openingRaceDone) return { ...state };
  const next = won ? addPoints(state, CONFIG.points.openingRaceWin) : state;
  return { ...next, openingRaceDone: true };
}

/** Only one slide can be ridden per game. */
export function pickSlide(state: GameState, index: number): GameState {
  if (state.slidePicked !== null || !Number.isInteger(index)) return { ...state };
  if (index < 0 || index >= state.slides.length) return { ...state };
  return { ...addPoints(state, state.slides[index]), slidePicked: index };
}
