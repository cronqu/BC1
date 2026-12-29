/**
 * "Treats for Maya", the shop at the time travel portal. Coins are the score, so buying spends points, with the
 * same refusals as the world swap. A dog treat makes a ride longer; a wheel of cheese gives one ride wings, and
 * that ride ends with a flight to the next world (rules/worldOrder.ts). What is held is eaten when a ride
 * starts (rules/companion.ts).
 */
import { CONFIG } from '../config';
import { spendPoints } from './points';
import type { GameState, ShopItems } from './types';

export type ShopRefusal =
  | 'raceActive' // not while the thief race is on, or the get-ready break before it is owed
  | 'points' // not enough coins
  | 'full' // as many treats as can be held
  | 'held' // a cheese is ready already, or the ride has its wings
  | 'used' // Maya has had her run here, so it would be wasted
  | 'mansion'; // no cheese in the last world: there is nowhere to fly on to

export interface Purchase {
  ok: boolean;
  state: GameState;
  reason?: ShopRefusal;
  shortBy?: number;
}

export const noItems = (): ShopItems => ({ treats: 0, cheese: false });

/** The thief has called the race: the break before it, and the race, come first. */
const raceCalled = ({ progress }: GameState): boolean => progress.raceActive || progress.breakOwed;
const inMansion = (state: GameState): boolean => state.worldOrder[state.worldIndex] === 'mansion';
const riding = (state: GameState): boolean => (state.progress.companionMs ?? 0) > 0;
const rideOver = (state: GameState): boolean => state.progress.companionMs === 0;

/** Why a treat cannot be bought, coins aside. Null when it can. */
export function treatRefusal(state: GameState): ShopRefusal | null {
  if (raceCalled(state)) return 'raceActive';
  // During a ride a treat is eaten at once, so none is held and there is no limit.
  if (!riding(state) && state.shop.treats >= CONFIG.companion.maxTreats) return 'full';
  // Held treats go on to the next world. After the Mansion's ride there is none left to eat them on.
  if (inMansion(state) && rideOver(state)) return 'used';
  return null;
}

/** Why a cheese cannot be bought, coins aside. Null when it can. */
export function cheeseRefusal(state: GameState): ShopRefusal | null {
  if (raceCalled(state)) return 'raceActive';
  if (inMansion(state)) return 'mansion';
  if (state.shop.cheese || state.progress.companionWinged) return 'held';
  if (rideOver(state)) return 'used';
  return null;
}

function pay(state: GameState, refusal: ShopRefusal | null, cost: number): Purchase {
  if (refusal) return { ok: false, state: { ...state }, reason: refusal };
  const paid = spendPoints(state, cost);
  if (!paid.ok) return { ok: false, state: { ...state }, reason: 'points', shortBy: paid.shortBy };
  return { ok: true, state: paid.state };
}

/** A dog treat: held for the next ride, or, during a ride, eaten at once for more time. */
export function buyTreat(state: GameState): Purchase {
  const bought = pay(state, treatRefusal(state), CONFIG.companion.treat.cost);
  if (!bought.ok) return bought;
  const next = bought.state;
  const { addMs } = CONFIG.companion.treat;
  if (!riding(next)) return { ok: true, state: { ...next, shop: { ...next.shop, treats: next.shop.treats + 1 } } };
  const { companionMs, companionTotalMs } = next.progress;
  const total = (companionTotalMs ?? CONFIG.companion.rideMs) + addMs;
  return { ok: true, state: { ...next, progress: { ...next.progress, companionMs: companionMs! + addMs, companionTotalMs: total } } };
}

/** A wheel of cheese: held for the next ride, or, during a ride, wings at once. */
export function buyCheese(state: GameState): Purchase {
  const bought = pay(state, cheeseRefusal(state), CONFIG.companion.cheese.cost);
  if (!bought.ok) return bought;
  const next = bought.state;
  if (riding(next)) return { ok: true, state: { ...next, progress: { ...next.progress, companionWinged: true } } };
  return { ok: true, state: { ...next, shop: { ...next.shop, cheese: true } } };
}

/** On entering the Mansion a cheese still held turns back into its coins. */
export function refundCheese(state: GameState): GameState {
  if (!inMansion(state) || !state.shop.cheese) return { ...state };
  return {
    ...state,
    score: state.score + CONFIG.companion.cheese.cost,
    shop: { ...state.shop, cheese: false },
    progress: { ...state.progress, cheeseRefunded: true },
  };
}

/** The word about the refund has been said. */
export function markRefundSaid(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, cheeseRefunded: false } };
}
