/**
 * Moves placed coins by id. The level's lines and arcs stay written as they were designed, and each move says
 * which coin went where. Ids do not change, so a saved game keeps the same coins collected and the level the
 * same number of them.
 */
import type { CoinData } from './types';

export type CoinMoves = Record<string, [x: number, y: number]>;

export function moveCoins(coins: CoinData[], moves: CoinMoves): CoinData[] {
  const unknown = Object.keys(moves).filter((id) => !coins.some((c) => c.id === id));
  if (unknown.length) throw new Error(`no such coin: ${unknown.join(', ')}`);
  return coins.map((c) => (moves[c.id] ? { id: c.id, x: moves[c.id][0], y: moves[c.id][1] } : c));
}
