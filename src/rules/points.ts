import { CONFIG } from '../config';
import type { GameState, Point } from './types';

export function addPoints(state: GameState, amount: number): GameState {
  if (!Number.isFinite(amount)) return { ...state };
  return { ...state, score: Math.max(0, state.score + amount) };
}

/** Adds the points for some coins and counts them in the stats. */
export function collectCoins(state: GameState, count = 1): GameState {
  if (!Number.isFinite(count) || count <= 0) return { ...state };
  const next = addPoints(state, count * CONFIG.points.perCoin);
  return { ...next, stats: { ...state.stats, coinsCollected: state.stats.coinsCollected + count } };
}

/** Collects one placed coin. A coin that is already collected gives nothing. */
export function collectCoin(state: GameState, coinId: string): GameState {
  if (state.progress.collectedCoinIds.includes(coinId)) return { ...state };
  const next = collectCoins(state, 1);
  const collectedCoinIds = [...state.progress.collectedCoinIds, coinId];
  return { ...next, progress: { ...next.progress, collectedCoinIds } };
}

export function spendPoints(
  state: GameState,
  amount: number,
): { ok: boolean; state: GameState; shortBy: number } {
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, state: { ...state }, shortBy: 0 };
  if (state.score < amount) {
    return { ok: false, state: { ...state }, shortBy: amount - state.score };
  }
  return { ok: true, state: { ...state, score: state.score - amount }, shortBy: 0 };
}

export function hasReachedTarget(state: GameState): boolean {
  return state.score >= CONFIG.points.worldTarget;
}

/** The stash pays out once per world. */
export function takeStash(state: GameState): GameState {
  if (state.progress.stashTaken) return { ...state };
  const next = collectCoins(state, CONFIG.points.stashCoins);
  return { ...next, progress: { ...next.progress, stashTaken: true } };
}

/**
 * True when the coins still lying in the world (plus the stash, if untaken)
 * cannot lift the score to the target, so collected coins should come back.
 */
export function coinsNeededToRespawn(
  remainingCoinValue: number,
  stashAvailable: boolean,
  score: number,
): boolean {
  const stash = stashAvailable ? CONFIG.points.stashCoins * CONFIG.points.perCoin : 0;
  return score + remainingCoinValue + stash < CONFIG.points.worldTarget;
}

/** Brings collected coins back. The stash stays taken. */
export function respawnCoins(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, collectedCoinIds: [] } };
}

export function setSafeGround(state: GameState, point: Point): GameState {
  const safeGround = { x: point.x, y: point.y };
  return { ...state, progress: { ...state.progress, safeGround } };
}

export function addPlayTime(state: GameState, ms: number): GameState {
  if (!Number.isFinite(ms) || ms <= 0) return { ...state };
  return { ...state, stats: { ...state.stats, playTimeMs: state.stats.playTimeMs + ms } };
}
