/** Checks level data for mistakes. Pure, so tests can run it without a browser. */
import { CONFIG } from '../config';
import type { LevelData, Rect } from './types';

const inside = (x: number, y: number, r: Rect): boolean => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

const duplicates = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Returns a list of problems. An empty list means the level is fine. */
export function validateLevel(level: LevelData): string[] {
  const problems: string[] = [];
  const inBounds = (x: number, y: number): boolean => x >= 0 && x <= level.width && y >= 0 && y <= level.height;

  const idLists = {
    coin: level.coins.map((c) => c.id),
    crumbling: (level.crumbling ?? []).map((c) => c.id),
    mover: (level.movers ?? []).map((c) => c.id),
    swing: (level.swings ?? []).map((c) => c.id),
    trap: (level.traps ?? []).map((c) => c.id),
  };
  for (const [kind, ids] of Object.entries(idLists)) {
    for (const id of duplicates(ids)) problems.push(`${kind} id "${id}" is used twice`);
  }

  for (const coin of level.coins) {
    if (!inBounds(coin.x, coin.y)) problems.push(`coin ${coin.id} is outside the level`);
    if (level.platforms.some((p) => inside(coin.x, coin.y, p))) problems.push(`coin ${coin.id} is inside a platform`);
  }

  const { x, y } = level.spawn;
  const floor = [...level.platforms, ...level.oneWay].some((p) => x >= p.x && x <= p.x + p.w && p.y >= y);
  if (!inBounds(x, y) || !floor || level.platforms.some((p) => inside(x, y - 1, p))) {
    problems.push('spawn is not above ground');
  }

  for (const trap of level.traps ?? []) {
    if (trap.kind === 'icicle' && trap.floorY === undefined) problems.push(`icicle ${trap.id} needs floorY`);
  }

  for (const spot of level.portalSpots ?? []) {
    if (!inBounds(spot.x, spot.y)) problems.push('a portal spot is outside the level');
  }

  if (level.kind === 'world') {
    const wanted = CONFIG.worlds.portalSpotsPerWorld;
    const spots = level.portalSpots?.length ?? 0;
    if (spots !== wanted) problems.push(`a world needs ${wanted} portal spots, this has ${spots}`);
    if (!level.stash) problems.push('a world needs a stash');
    else if (!inBounds(level.stash.x, level.stash.y)) problems.push('the stash is outside the level');
    const value =
      level.coins.length * CONFIG.points.perCoin + (level.stash ? CONFIG.points.stashCoins * CONFIG.points.perCoin : 0);
    if (value < CONFIG.world.minCoinValue) {
      problems.push(`coins and stash are worth ${value}, a world needs ${CONFIG.world.minCoinValue}`);
    }
  }
  return problems;
}
