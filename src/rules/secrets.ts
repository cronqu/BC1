/** Secrets: hidden mini games that pay a few bonus coins, each only up to its limit. */
import { CONFIG } from '../config';
import { collectCoins } from './points';
import type { GameState } from './types';

/** Bonus coins this secret has paid in the current world attempt. */
export function secretPaid(state: GameState, secretId: string): number {
  return Object.prototype.hasOwnProperty.call(state.progress.secretCoins, secretId)
    ? state.progress.secretCoins[secretId]
    : 0;
}

export function isSecretFinished(state: GameState, secretId: string): boolean {
  return state.progress.finishedSecretIds.includes(secretId);
}

/** One bonus coin is one point. A finished secret, or one at its limit, pays nothing. */
export function paySecret(
  state: GameState,
  secretId: string,
  coins: number,
  max: number = CONFIG.secrets.maxCoinsPerSecret,
): GameState {
  if (isSecretFinished(state, secretId)) return { ...state };
  const paid = secretPaid(state, secretId);
  const limit = Math.min(max, CONFIG.secrets.maxCoinsPerSecret);
  const count = Math.min(Math.floor(coins), limit - paid);
  if (!(count > 0)) return { ...state };
  const next = collectCoins(state, count);
  const secretCoins = { ...next.progress.secretCoins, [secretId]: paid + count };
  return { ...next, progress: { ...next.progress, secretCoins } };
}

/** Pays what is given (within the limit), then marks the secret finished and found. */
export function finishSecret(
  state: GameState,
  secretId: string,
  coins = 0,
  max: number = CONFIG.secrets.maxCoinsPerSecret,
): GameState {
  if (isSecretFinished(state, secretId)) return { ...state };
  const next = paySecret(state, secretId, coins, max);
  const found = next.stats.foundSecretIds;
  return {
    ...next,
    progress: { ...next.progress, finishedSecretIds: [...next.progress.finishedSecretIds, secretId] },
    stats: { ...next.stats, foundSecretIds: found.includes(secretId) ? found : [...found, secretId] },
  };
}
