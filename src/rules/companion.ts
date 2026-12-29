/**
 * Maya mode: a secret ride on Maya, the shiba inu, once in each visit to a world. The ride itself is one number
 * in the world's progress, so it starts afresh with the next world and after a game over, and is saved:
 * null while the dog waits, the time left while riding, 0 once the ride is over. Each visit also picks which
 * of the world's hiding places she is in.
 */
import { CONFIG } from '../config';
import { collectCoins, hasReachedTarget } from './points';
import { randomIndex, type Rng } from './random';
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

/** The whole length of this ride, for the countdown. */
export function rideTotalMs(state: GameState): number {
  return Math.max(state.progress.companionTotalMs ?? CONFIG.companion.rideMs, rideMsLeft(state));
}

/**
 * Hops on. Nothing happens when this visit's ride has already started. Every treat held is eaten now and makes
 * the ride longer, and a cheese held gives this ride wings. (The Mansion has no next world, so no wings there.)
 */
export function startRide(state: GameState, ms: number = CONFIG.companion.rideMs): GameState {
  if (ridePhase(state) !== 'waiting' || !(ms > 0)) return { ...state };
  const total = ms + state.shop.treats * CONFIG.companion.treat.addMs;
  const wings = state.shop.cheese && state.worldOrder[state.worldIndex] !== 'mansion';
  return {
    ...state,
    shop: { treats: 0, cheese: state.shop.cheese && !wings },
    progress: { ...state.progress, companionMs: total, companionTotalMs: total, companionWinged: wings },
  };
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
 * coins in the air are always waited for. A ride with wings holds it until the flight: there is no race to call.
 */
export function holdsThiefAlert(
  state: GameState,
  now: { coinsFlying: number; settling: boolean },
  hold: boolean = CONFIG.companion.holdThiefAlert,
): boolean {
  return state.progress.companionWinged || now.coinsFlying > 0 || (hold && (ridePhase(state) === 'riding' || now.settling));
}

// ----- Where she hides this time -----

/**
 * One of `count` hiding places, at random, but not `last` (the one used on the latest visit to this world)
 * when there is another to choose.
 */
export function pickHidingPlace(rng: Rng, count: number, last: number | null = null): number {
  if (count <= 1) return 0;
  if (last === null || last < 0 || last >= count) return randomIndex(rng, count);
  const pick = randomIndex(rng, count - 1);
  return pick >= last ? pick + 1 : pick;
}

/** Picks her place for a visit that is starting in the current world, which has `count` of them. */
export function chooseMayaPlace(state: GameState, count: number, rng: Rng = Math.random): GameState {
  const world = state.worldOrder[state.worldIndex];
  if (!world || count < 1) return { ...state };
  const last = state.mayaPlaces[world] ?? null;
  return { ...state, mayaPlaces: { ...state.mayaPlaces, [world]: pickHidingPlace(rng, count, last) } };
}

/** Her place in this visit, out of `count`. A save from before there were several has the first. */
export function mayaPlace(state: GameState, count: number): number {
  const world = state.worldOrder[state.worldIndex];
  const at = (world ? state.mayaPlaces[world] : 0) ?? 0;
  return at < count ? at : 0;
}

// ----- The thief's call waits for Maya -----

/** Where Maya hides. `onward` is the way the route goes from her ledge, in a world that climbs or drops. */
export interface HidingSpot {
  x: number;
  y: number;
  onward?: 'up' | 'down';
}

/**
 * True when the hero, at (x, feetY), has gone past her hiding place along the route. Every route goes on to the
 * right from there. In a world that drops, being that far right also has to be no higher up than `slack` above
 * her ledge, and in a world that climbs no lower than `slack` below it: further right but on an earlier storey
 * does not count. Further along the route (lower in the one, higher in the other) always does.
 */
export function isPastCompanion(
  spot: HidingSpot,
  x: number,
  feetY: number,
  passPx: number = CONFIG.companion.passPx,
  slack: number = CONFIG.companion.passSlackPx,
): boolean {
  if (!(x > spot.x + passPx)) return false;
  if (spot.onward === 'down') return feetY >= spot.y - slack;
  if (spot.onward === 'up') return feetY <= spot.y + slack;
  return true;
}

/** The hero walked past her without finding her: she counts as reached for the rest of this visit. */
export function passCompanion(state: GameState): GameState {
  if (ridePhase(state) !== 'waiting' || state.progress.companionPassed) return { ...state };
  return { ...state, progress: { ...state.progress, companionPassed: true } };
}

/**
 * True while the thief's call waits because Maya has not been reached in this visit. `hasMaya` is false in a
 * world with nowhere for her to hide. A ride under way is not this wait: `holdsThiefAlert` holds it.
 */
export function alertAwaitsMaya(state: GameState, hasMaya: boolean, waits: boolean = CONFIG.companion.alertWaitsForMaya): boolean {
  const { raceActive, companionPassed } = state.progress;
  return waits && hasMaya && !raceActive && !companionPassed && ridePhase(state) === 'waiting';
}

/** True when the hint about the wait is due: the score has reached the target, and it has not been said. */
export function waitHintDue(state: GameState, hasMaya: boolean, waits?: boolean): boolean {
  return alertAwaitsMaya(state, hasMaya, waits) && hasReachedTarget(state) && !state.progress.companionHinted;
}

export function markWaitHinted(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, companionHinted: true } };
}

/**
 * The most points a player can hold on reaching her hiding place, having started the world with none: every coin
 * and every secret's payout up to the far side of the spot that finds her, and the stash. Every route runs from
 * left to right up to there, so "before her" is "to the left". Level design keeps this within
 * CONFIG.points.beforeCompanionMax (tests/companion.test.ts).
 */
export function pointsBeforeCompanion(
  spot: HidingSpot,
  lying: { coins: readonly { x: number }[]; secrets: readonly { x: number; pays: number }[]; stash?: { x: number } },
): number {
  const reach = spot.x + CONFIG.companion.touchHalfWidth;
  const coins = lying.coins.filter((c) => c.x <= reach).length;
  const bonus = lying.secrets.filter((s) => s.x <= reach).reduce((sum, s) => sum + s.pays, 0);
  const stash = lying.stash && lying.stash.x <= reach ? CONFIG.points.stashCoins : 0;
  return (coins + bonus + stash) * CONFIG.points.perCoin;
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
