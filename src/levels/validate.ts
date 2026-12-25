/** Checks level data for mistakes. Pure, so tests can run it without a browser. */
import { CONFIG } from '../config';
import type { LevelData, Rect, SecretData } from './types';

const inside = (x: number, y: number, r: Rect): boolean => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

const duplicates = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Returns a list of problems. An empty list means the level is fine. */
export function validateLevel(level: LevelData): string[] {
  const problems: string[] = [];
  const inBounds = (x: number, y: number): boolean => x >= 0 && x <= level.width && y >= 0 && y <= level.height;

  const idLists = {
    secret: (level.secrets ?? []).map((c) => c.id),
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

  for (const secret of level.secrets ?? []) problems.push(...secretProblems(secret, inBounds));

  for (const stop of level.peek ?? []) {
    if (!inBounds(stop.x, stop.y)) problems.push('a peek stop is outside the level');
  }

  problems.push(...desertProblems(level));

  if (level.kind === 'openingRace' || level.kind === 'thiefRace') problems.push(...raceProblems(level, inBounds));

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

function desertProblems(level: LevelData): string[] {
  const problems: string[] = [];
  const Q = CONFIG.desert.quicksand;
  const S = CONFIG.desert.storm;
  const sand = level.quicksand ?? [];
  const storms = level.storms ?? [];
  for (const id of duplicates(sand.map((q) => q.id))) problems.push(`quicksand id "${id}" is used twice`);
  for (const id of duplicates(storms.map((s) => s.id))) problems.push(`storm id "${id}" is used twice`);

  // The deepest a player can be and still jump clear.
  const jumpHeight = (CONFIG.player.jumpSpeed * Q.jumpMultiplier) ** 2 / (2 * CONFIG.player.gravity);
  for (const q of sand) {
    if (q.w <= 0 || q.depth <= 0) problems.push(`quicksand ${q.id} needs a positive width and depth`);
    if (q.depth > jumpHeight - Q.minJumpClearPx) problems.push(`quicksand ${q.id} is too deep to jump out of`);
    if (q.x < 0 || q.x + q.w > level.width || q.y < 0 || q.y + q.depth > level.height) {
      problems.push(`quicksand ${q.id} is outside the level`);
    }
    const covered = [...level.platforms, ...level.oneWay].some(
      (p) => p.x < q.x + q.w && p.x + p.w > q.x && p.y < q.y + q.depth && p.y + p.h > q.y,
    );
    if (covered) problems.push(`quicksand ${q.id} has a platform inside it`);
  }

  for (const s of storms) {
    const top = s.y ?? 0;
    const height = s.h ?? level.height - top;
    if (s.w <= 0 || height <= 0) problems.push(`storm ${s.id} needs a positive size`);
    if (s.x < 0 || s.x + s.w > level.width || top < 0 || top + height > level.height) {
      problems.push(`storm ${s.id} is outside the level`);
    }
    if (s.direction !== 1 && s.direction !== -1) problems.push(`storm ${s.id} needs a direction of 1 or -1`);
    if ((s.warnMs ?? S.warnMs) < S.minWarnMs) problems.push(`storm ${s.id} warns for too short a time`);
    if ((s.idleMs ?? S.idleMs) <= 0 || (s.activeMs ?? S.activeMs) <= 0 || (s.offsetMs ?? 0) < 0) {
      problems.push(`storm ${s.id} has a bad timing`);
    }
    const strength = s.strength ?? 1;
    if (strength <= 0 || strength > S.maxStrength) problems.push(`storm ${s.id} has a bad strength`);
  }
  return problems;
}

/** The most coins a secret pays. */
export function secretPayout(secret: SecretData): number {
  if (secret.kind === 'trail') return secret.path.length;
  return secret.coins ?? CONFIG.secrets.maxCoinsPerSecret;
}

function secretProblems(secret: SecretData, inBounds: (x: number, y: number) => boolean): string[] {
  const problems: string[] = [];
  const bad = (what: string): void => void problems.push(`secret ${secret.id} ${what}`);
  const points = [{ x: secret.x, y: secret.y }];
  if (secret.kind === 'chime') {
    if (secret.chimes.length < CONFIG.secrets.chimeNotes || secret.chimes.length > 4) bad('needs 3 or 4 chimes');
    points.push(...secret.chimes);
  } else if (secret.kind === 'catch') {
    const { x, w, floorY } = secret.area;
    if (!(w > 0)) bad('has an empty area');
    points.push({ x, y: floorY }, { x: x + w, y: floorY });
  } else points.push(...secret.path);
  if (!secret.name) bad('needs a name');
  if (points.some((p) => !inBounds(p.x, p.y))) bad('is outside the level');
  const pays = secretPayout(secret);
  if (!Number.isInteger(pays) || pays < 1 || pays > CONFIG.secrets.maxCoinsPerSecret) {
    bad(`must pay 1 to ${CONFIG.secrets.maxCoinsPerSecret} coins, not ${pays}`);
  }
  return problems;
}

function raceProblems(level: LevelData, inBounds: (x: number, y: number) => boolean): string[] {
  const race = level.race;
  if (!race) return ['a race level needs race data'];
  const problems: string[] = [];
  const { finish, building, racers } = race;
  if (!inBounds(finish.x, finish.y) || !inBounds(finish.x + finish.w, finish.y + finish.h)) {
    problems.push('the finish is outside the level');
  }
  if (!inBounds(building.x, building.y) || !inBounds(building.x + building.w, building.y + building.h)) {
    problems.push('the building is outside the level');
  }
  const wanted =
    level.kind === 'thiefRace' ? ['thief'] : ['rival0', 'rival1', 'rival2'];
  if (racers.map((r) => r.character).join() !== wanted.join()) problems.push(`this race needs ${wanted.join(', ')}`);
  for (const { character, path } of racers) {
    const first = path[0];
    const last = path[path.length - 1];
    if (path.length < 2) {
      problems.push(`${character} has no path`);
      continue;
    }
    if (path.some((q) => !inBounds(q.x, q.y))) problems.push(`${character} leaves the level`);
    if (Math.hypot(first.x - level.spawn.x, first.y - level.spawn.y) > CONFIG.race.startNearPx) {
      problems.push(`${character} does not start near the start`);
    }
    if (last.x < finish.x || last.x > finish.x + finish.w || last.y < finish.y || last.y > finish.y + finish.h) {
      problems.push(`${character} does not end at the finish`);
    }
  }
  return problems;
}
