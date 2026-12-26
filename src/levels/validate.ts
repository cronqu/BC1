/** Checks level data for mistakes. Pure, so tests can run it without a browser. */
import { CONFIG } from '../config';
import { dropHolding, insideDrop } from '../game/level/fallingPlan';
import { isSafeSpot } from '../game/level/safeGround';
import { allCoins, cubeRoomProblems } from './cubeRoom';
import type { LevelData, Rect, SecretData } from './types';
import { POWER_UPS } from '../rules/powerUps';

const inside = (x: number, y: number, r: Rect): boolean => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

const duplicates = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** Returns a list of problems. An empty list means the level is fine. */
export function validateLevel(level: LevelData): string[] {
  const problems: string[] = [];
  const inBounds = (x: number, y: number): boolean => x >= 0 && x <= level.width && y >= 0 && y <= level.height;

  const idLists = {
    secret: (level.secrets ?? []).map((c) => c.id),
    coin: allCoins(level).map((c) => c.id),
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
  problems.push(...dropProblems(level));
  problems.push(...climbProblems(level));

  problems.push(...cubeRoomProblems(level));
  if (level.kind === 'openingRace' || level.kind === 'thiefRace') problems.push(...raceProblems(level, inBounds));

  if (level.kind === 'world') {
    const wanted = CONFIG.worlds.portalSpotsPerWorld;
    const spots = level.portalSpots?.length ?? 0;
    if (spots !== wanted) problems.push(`a world needs ${wanted} portal spots, this has ${spots}`);
    if (!level.stash) problems.push('a world needs a stash');
    else if (!inBounds(level.stash.x, level.stash.y)) problems.push('the stash is outside the level');
    const value =
      allCoins(level).length * CONFIG.points.perCoin + (level.stash ? CONFIG.points.stashCoins * CONFIG.points.perCoin : 0);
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

/** Rails stand on a ledge, and climb zones lie inside the level. */
function climbProblems(level: LevelData): string[] {
  const problems: string[] = [];
  const ledges = [...level.platforms, ...level.oneWay];
  for (const r of level.rails ?? []) {
    if (!ledges.some((p) => Math.abs(p.y - r.y) < 1 && r.x >= p.x && r.x <= p.x + p.w)) {
      problems.push(`a rail at ${r.x},${r.y} has no ledge under it`);
    }
  }
  const zones = typeof level.climb === 'object' ? (level.climb.zones ?? []) : [];
  for (const z of zones) {
    if (z.w <= 0 || z.h <= 0 || z.x < 0 || z.x + z.w > level.width || z.y < 0 || z.y + z.h > level.height) {
      problems.push('a climb zone is outside the level');
    }
  }
  return problems;
}

/** The Falling world's scrolling shafts. */
function dropProblems(level: LevelData): string[] {
  const problems: string[] = [];
  const drops = level.drops ?? [];
  for (const id of duplicates(drops.map((d) => d.id))) problems.push(`drop id "${id}" is used twice`);
  for (const d of drops) {
    const bad = (what: string): void => void problems.push(`drop ${d.id} ${what}`);
    const bottom = d.y + d.h;
    if (d.w <= 0 || d.h < CONFIG.falling.minDropHeight) bad(`needs a width and a height of ${CONFIG.falling.minDropHeight} or more`);
    if (d.x < 0 || d.x + d.w > level.width || d.y < 0 || bottom > level.height) bad('is outside the level');
    if ((d.speed ?? 1) <= 0) bad('has a bad speed');

    // Solid ground right across the bottom, so every fall ends on the ledge.
    let reached = d.x;
    for (const p of level.platforms.filter((q) => Math.abs(q.y - bottom) < 1).sort((a, b) => a.x - b.x)) {
      if (p.x <= reached) reached = Math.max(reached, p.x + p.w);
    }
    if (reached < d.x + d.w) bad('does not end on solid ground across its width');
    // The top edge pushes the hero down, which only works through one-way platforms.
    if (level.platforms.some((p) => p.x < d.x + d.w && p.x + p.w > d.x && p.y < bottom && p.y + p.h > d.y)) {
      bad('has a solid platform inside it');
    }
    if (drops.some((o) => o !== d && o.x < d.x + d.w && o.x + o.w > d.x && o.y < bottom && o.y + o.h > d.y)) {
      bad('overlaps another drop');
    }
    const { x, y } = d.restart;
    if (y > d.y || !isSafeSpot(level, x, y)) bad('needs a restart spot on safe ground at its top');
  }

  const within = (x: number, y: number): boolean => dropHolding(drops, x, y) !== null;
  if (level.stash && within(level.stash.x, level.stash.y)) problems.push('the stash is inside a drop');
  for (const h of level.houses ?? []) {
    if (within(h.x, h.y) || within(h.x + h.w, h.y) || drops.some((d) => insideDrop(d, h.x + h.w / 2, h.y))) {
      problems.push('a house door is inside a drop');
    }
  }
  for (const spot of level.portalSpots ?? []) {
    if (within(spot.x, spot.y)) problems.push('a portal spot is inside a drop');
  }
  for (const s of level.secrets ?? []) {
    if (within(s.x, s.y)) problems.push(`secret ${s.id} has its trigger inside a drop`);
  }
  if (within(level.spawn.x, level.spawn.y)) problems.push('spawn is inside a drop');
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
  if (secret.powerUp !== undefined && !POWER_UPS.includes(secret.powerUp)) bad(`gives an unknown power-up "${secret.powerUp}"`);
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
