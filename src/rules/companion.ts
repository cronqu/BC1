/**
 * Maya mode: a secret ride on Maya, the shiba inu, once in each visit to a world. The whole state is one number
 * in the world's progress, so it starts afresh with the next world and after a game over, and is saved:
 * null while the dog waits, the time left while riding, 0 once the ride is over.
 */
import { CONFIG } from '../config';
import { collectCoins } from './points';
import type { GameState } from './types';

export type RidePhase = 'waiting' | 'riding' | 'done';

export function ridePhase(state: GameState): RidePhase {
  const ms = state.progress.companionMs;
  if (ms === null) return 'waiting';
  return ms > 0 ? 'riding' : 'done';
}

export function rideMsLeft(state: GameState): number {
  return state.progress.companionMs ?? 0;
}

const withRide = (state: GameState, companionMs: number | null): GameState => ({
  ...state,
  progress: { ...state.progress, companionMs },
});

/** Hops on. Nothing happens when this visit's ride has already started. */
export function startRide(state: GameState, ms: number = CONFIG.companion.rideMs): GameState {
  if (ridePhase(state) !== 'waiting' || !(ms > 0)) return { ...state };
  return withRide(state, ms);
}

/** Moves the ride's clock on. `playing` is false whenever the level is not being played: the clock holds. */
export function advanceRide(state: GameState, ms: number, playing = true): GameState {
  if (!playing || ridePhase(state) !== 'riding' || !(ms > 0)) return { ...state };
  return withRide(state, Math.max(0, rideMsLeft(state) - ms));
}

/** Ends a ride at once (a race is starting). A dog still waiting keeps waiting. */
export function endRide(state: GameState): GameState {
  return ridePhase(state) === 'riding' ? withRide(state, 0) : { ...state };
}

/** Development only: sets the time left in a ride. */
export function setRideTime(state: GameState, ms: number): GameState {
  return ridePhase(state) === 'riding' && ms >= 0 ? withRide(state, ms) : { ...state };
}

/** One enemy popped during a ride: its coins count as collected coins and as score. */
export function popEnemy(state: GameState): GameState {
  return ridePhase(state) === 'riding' ? collectCoins(state, CONFIG.companion.coinsPerEnemy) : { ...state };
}

/**
 * True while the thief's call (the 100 point alert) has to wait, so that a ride keeps its whole time.
 * The score counts all the while. It waits during the ride, while popped coins are still on their way to
 * the hero, and after the ride until the hero stands on something (`settling`). A ride saved half way holds
 * it again when loaded. `hold` (CONFIG.companion.holdThiefAlert) switches off the wait for the ride;
 * coins in the air are always waited for.
 */
export function holdsThiefAlert(
  state: GameState,
  now: { coinsFlying: number; settling: boolean },
  hold: boolean = CONFIG.companion.holdThiefAlert,
): boolean {
  return now.coinsFlying > 0 || (hold && (ridePhase(state) === 'riding' || now.settling));
}

export interface Bark {
  /** 0 to 1, a share of the effects volume. */
  volume: number;
  /** -1 all left, 1 all right: the side she is on. */
  pan: number;
}

/**
 * What the hidden dog's bark sounds like to the hero; `dx` and `dy` are from the hero to her, in pixels.
 * Null when out of earshot, and once she has been found: she does not bark again in that visit.
 */
export function barkHeard(state: GameState, dx: number, dy: number, bark = CONFIG.companion.bark): Bark | null {
  const far = Math.hypot(dx, dy);
  if (ridePhase(state) !== 'waiting' || !(far <= bark.rangePx)) return null;
  const close = Math.min(1, (bark.rangePx - far) / (bark.rangePx - bark.nearPx));
  return {
    volume: bark.minVolume + (bark.maxVolume - bark.minVolume) * close,
    pan: Math.max(-1, Math.min(1, dx / bark.panPx)),
  };
}

/** How long until she barks again. `random` is from 0 to 1. Out of earshot she only listens for the hero. */
export function barkGapMs(heard: boolean, random: number, bark = CONFIG.companion.bark): number {
  return heard ? bark.everyMs + (random * 2 - 1) * bark.jitterMs : bark.listenMs;
}

/** True while the hero's feet are inside a house (the thief's house): the ride's clock holds there. */
export function insideHouse(
  houses: readonly { x: number; y: number; w: number; h: number }[],
  x: number,
  feetY: number,
): boolean {
  return houses.some((house) => x > house.x && x < house.x + house.w && feetY <= house.y + 1 && feetY > house.y - house.h);
}
