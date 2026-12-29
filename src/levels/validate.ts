/** Checks level data for mistakes. Pure, so tests can run it without a browser. */
import { CONFIG } from '../config';
import { dropHolding, insideDrop } from '../game/level/fallingPlan';
import { litFromStart } from '../game/level/darkPlan';
import { ghostReaches, pathLength } from '../game/level/ghostPlan';
import { isSafeSpot } from '../game/level/safeGround';
import { escapeProblem, nearestDoor } from '../game/level/mansionPlan';
import { Runner } from '../game/level/race/runner';
import { arcAt, jumpArc, jumpProblem } from '../game/level/race/jumpArc';
import { climbsMovingLadder, ledgeAtStop, riderSweep, slideStops, slideTimes, rollTimes, type LadderPose } from '../game/level/ladderPlan';
import { hidingPlaces } from './hidingPlaces';
import { allCoins, cubeRoomProblems, roomRect } from './cubeRoom';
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
  problems.push(...ladderProblems(level));
  problems.push(...darkProblems(level));
  problems.push(...ghostProblems(level));
  problems.push(...companionProblems(level));

  problems.push(...cubeRoomProblems(level));
  problems.push(...mansionProblems(level));
  if (level.kind === 'openingRace' || level.kind === 'thiefRace') {
    const found = raceProblems(level, inBounds);
    problems.push(...found, ...routeProblems(level, found.length === 0));
  }

  // The Mansion's levels share their portal spot, stash and coins: see mansionProblems.
  if (level.kind === 'world' && !level.mansion) {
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

/** The Mansion's lobby and floors: elevators, a thief far from the start, and room for the thief's house. */
function mansionProblems(level: LevelData): string[] {
  const manor = level.mansion;
  if (!manor) return [];
  const problems: string[] = [];
  const M = CONFIG.manor;
  const ledges = [...level.platforms, ...level.oneWay];
  const stands = (x: number, y: number): boolean => ledges.some((p) => Math.abs(p.y - y) < 1 && x >= p.x && x <= p.x + p.w);
  if (level.kind !== 'world') problems.push('a mansion level must be of kind "world"');
  if ((level.portalSpots?.length ?? 0) > 1) problems.push('the Mansion has one portal spot at most in a level');
  if (level.stash) problems.push('a mansion level has no stash of its own: it belongs in mansion.setPiece');

  const doors = manor.elevators;
  if (doors.length === 0) return [...problems, 'a mansion level needs an elevator'];
  for (const d of doors) if (!stands(d.x, d.y)) problems.push(`the elevator at ${d.x},${d.y} stands on nothing`);
  if (Math.hypot(level.spawn.x - doors[0].x, level.spawn.y - doors[0].y) > M.spawnNearPx) {
    problems.push('the hero must arrive beside the first elevator');
  }

  const { floor, thief, setPiece } = manor;
  if (floor === undefined) {
    if (thief || setPiece) problems.push('the lobby has no thief and no set piece');
    return problems;
  }
  if (!CONFIG.mansion.floorStyles.includes(floor)) problems.push(`unknown floor style "${floor}"`);
  if (!thief) problems.push('a floor needs a thief');
  else {
    if (!stands(thief.x, thief.y)) problems.push('the thief stands on nothing');
    if (Math.hypot(thief.x - level.spawn.x, thief.y - level.spawn.y) < M.thiefMinFromStartPx) {
      problems.push(`the thief must wait at least ${M.thiefMinFromStartPx} from where the hero arrives`);
    }
    const why = escapeProblem(thief, nearestDoor(doors, thief), { solid: level.platforms, ledges });
    if (why) problems.push(`the thief cannot jump to the nearest elevator: ${why}`);
  }
  if (!setPiece) return [...problems, 'a floor needs a set piece for the thief\'s house'];
  const { house, stash, forest } = setPiece;
  const { wallWidth, doorHeight } = CONFIG.house;
  if (!ledges.some((p) => Math.abs(p.y - house.y) < 1 && house.x >= p.x && house.x + house.w <= p.x + p.w)) {
    problems.push('the thief\'s house needs level ground under all of it');
  }
  if (house.x < 0 || house.x + house.w > level.width || house.y - house.h < 0) problems.push('the thief\'s house leaves the level');
  if (stash.x <= house.x + wallWidth || stash.x >= house.x + house.w - wallWidth || Math.abs(stash.y - house.y) >= 1) {
    problems.push('the stash must stand on the floor inside the thief\'s house');
  }
  if (!(forest.w > 0) || forest.x < 0 || forest.x + forest.w > level.width) problems.push('the forest leaves the level');
  const walls = [house.x, house.x + house.w - wallWidth].map((x) => ({ x, y: house.y - house.h, w: wallWidth, h: house.h - doorHeight }));
  for (const c of level.coins) {
    if (walls.some((w) => inside(c.x, c.y, w))) problems.push(`coin ${c.id} is inside a wall of the thief's house`);
  }
  if (doors.some((d) => Math.abs(d.y - house.y) < 1 && d.x > house.x - M.doorW / 2 && d.x < house.x + house.w + M.doorW / 2)) {
    problems.push('an elevator stands in the thief\'s house');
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

/** The Scary world's dark: never black, and a light wherever a child must be able to find something. */
function darkProblems(level: LevelData): string[] {
  const dark = level.dark;
  if (!dark) return [];
  const problems: string[] = [];
  const inside = (x: number, y: number): boolean => x >= 0 && x <= level.width && y >= 0 && y <= level.height;
  const darkness = dark.darkness ?? CONFIG.dark.darkness;
  if (darkness <= 0 || darkness > CONFIG.dark.maxDarkness) problems.push(`darkness must be above 0 and at most ${CONFIG.dark.maxDarkness}`);
  for (const id of duplicates((dark.lanterns ?? []).map((l) => l.id))) problems.push(`lantern id "${id}" is used twice`);
  for (const l of dark.lights ?? []) {
    if (!inside(l.x, l.y) || (l.radius ?? CONFIG.dark.lightRadius) <= 0) problems.push(`a light at ${l.x},${l.y} is outside the level or has no size`);
  }
  for (const l of dark.lanterns ?? []) {
    if (!inside(l.x, l.y) || (l.radius ?? CONFIG.dark.lanternRadius) <= 0) problems.push(`lantern ${l.id} is outside the level or has no size`);
  }
  const needs: [string, number, number][] = [['the hero start', level.spawn.x, level.spawn.y]];
  if (level.stash) needs.push(['the stash', level.stash.x, level.stash.y]);
  for (const h of level.houses ?? []) needs.push(['the left house door', h.x, h.y], ['the right house door', h.x + h.w, h.y]);
  (level.portalSpots ?? []).forEach((s, i) => needs.push([`portal spot ${i + 1}`, s.x, s.y]));
  for (const dog of hidingPlaces(level)) needs.push(['the waiting dog', dog.x, dog.y]);
  for (const [what, x, y] of needs) {
    if (!litFromStart(level, x, y)) problems.push(`${what} needs a light (a fixed light or a lit lantern)`);
  }
  return problems;
}

/** Ghosts: short paths, sensible times, and never solid where the hero starts or comes back. */
function ghostProblems(level: LevelData): string[] {
  const problems: string[] = [];
  const G = CONFIG.ghosts;
  const ghosts = level.ghosts ?? [];
  for (const id of duplicates(ghosts.map((g) => g.id))) problems.push(`ghost id "${id}" is used twice`);
  const returns = [level.spawn, ...(level.drops ?? []).map((d) => d.restart)];
  for (const g of ghosts) {
    const bad = (what: string): void => void problems.push(`ghost ${g.id} ${what}`);
    const ends = [{ x: g.x, y: g.y }, { x: g.toX ?? g.x, y: g.toY ?? g.y }];
    if (ends.some((p) => p.x < 0 || p.x > level.width || p.y < 0 || p.y > level.height)) bad('leaves the level');
    if (pathLength(g) > G.maxPatrolPx) bad(`has a path longer than ${G.maxPatrolPx}`);
    if ((g.visibleMs ?? G.visibleMs) <= 0 || (g.hiddenMs ?? G.hiddenMs) <= 0 || (g.offsetMs ?? 0) < 0) bad('has a bad timing');
    if (returns.some((p) => ghostReaches(level, g, p.x, p.y))) bad('can be solid where the hero starts or comes back');
  }
  return problems;
}

/**
 * Maya mode's waiting dog: in a world level, on still, solid ground with room to sit, and clear of anything
 * harmful. That the hero can walk there is for a playtest to show; see the plan's "after the thief's house".
 */
function companionProblems(level: LevelData): string[] {
  if (!level.companion && level.companionElsewhere) return ['the waiting dog has other places but no first one'];
  // The same fault at two places is said once.
  return [...new Set(hidingPlaces(level).flatMap((dog) => hidingPlaceProblems(level, dog)))];
}

function hidingPlaceProblems(level: LevelData, dog: { x: number; y: number }): string[] {
  const problems: string[] = [];
  const bad = (what: string): void => void problems.push(`the waiting dog ${what}`);
  const { standHalfWidth: half, standHeight } = CONFIG.companion;
  const { x, y } = dog;
  if (level.kind !== 'world') bad('belongs in a world level only');
  if (level.mansion && !level.mansion.floor) bad('cannot wait in the lobby');
  if (x - half < 0 || x + half > level.width || y - standHeight < 0 || y > level.height) bad('is outside the level');
  const ground = [...level.platforms, ...level.oneWay];
  if (!ground.some((p) => Math.abs(p.y - y) < 1 && x - half >= p.x && x + half <= p.x + p.w)) bad('needs solid ground under all of it');
  const body: Rect = { x: x - half, y: y - standHeight, w: half * 2, h: standHeight };
  const meets = (r: Rect): boolean => body.x < r.x + r.w && body.x + body.w > r.x && body.y < r.y + r.h && body.y + body.h > r.y;
  if (level.platforms.some(meets)) bad('is inside something solid');
  // Indoors the ride's clock holds, so she does not wait there (the Mansion's house comes and goes).
  const houses = [...(level.houses ?? []), ...(level.mansion?.setPiece ? [level.mansion.setPiece.house] : [])];
  if (houses.some((h) => meets({ x: h.x, y: h.y - h.h, w: h.w, h: h.h }))) bad("is inside the thief's house");
  const traps = (level.traps ?? []).map((t) => ({
    x: t.x - CONFIG.trap.burstWidth / 2,
    y: (t.floorY ?? t.y) - CONFIG.trap.burstHeight,
    w: CONFIG.trap.burstWidth,
    h: CONFIG.trap.burstHeight,
  }));
  const sand = (level.quicksand ?? []).map((q) => ({ x: q.x, y: q.y - 1, w: q.w, h: q.depth }));
  if ([...level.hazards, ...traps, ...sand].some(meets)) bad('is in harm\'s way');
  if (dropHolding(level.drops ?? [], x, y) !== null) bad('is inside a drop');
  if ((level.cubeRooms ?? []).some((room) => meets(roomRect(room)))) bad('is inside a turning room');
  return problems;
}

/** Every moving ladder, as the places it stops at. */
function movingLadderStops(level: LevelData): { id: string; stops: LadderPose[] }[] {
  return [
    ...(level.slidingLadders ?? []).map((s) => ({ id: s.id, stops: slideStops(s) })),
    ...(level.retractingLadders ?? []).map((r) => ({ id: r.id, stops: [{ x: r.x, topY: r.topY, bottomY: r.bottomY }] })),
  ];
}

/**
 * The Ladder world's moving ladders: a ledge at every stop, nothing solid or harmful anywhere a rider can be
 * carried, long enough rests and warnings, and no racer climbing one.
 */
function ladderProblems(level: LevelData): string[] {
  const problems: string[] = [];
  const L = CONFIG.ladders;
  const sliding = level.slidingLadders ?? [];
  const rolling = level.retractingLadders ?? [];
  for (const id of duplicates([...sliding, ...rolling].map((l) => l.id))) problems.push(`ladder id "${id}" is used twice`);
  for (const s of sliding) {
    const { travel, pause } = slideTimes(s);
    if (travel <= 0 || (s.phaseMs ?? 0) < 0) problems.push(`ladder ${s.id} has a bad timing`);
    if (pause < L.minPauseMs) problems.push(`ladder ${s.id} rests for too short a time`);
  }
  for (const r of rolling) {
    const times = rollTimes(r);
    if (times.out <= 0 || times.away <= L.rollMs * 2 || (r.phaseMs ?? 0) < 0) problems.push(`ladder ${r.id} has a bad timing`);
    if (times.warn < L.minWarnMs) problems.push(`ladder ${r.id} warns for too short a time`);
    if (r.whenOccupied !== undefined && r.whenOccupied !== 'wait' && r.whenOccupied !== 'drop') {
      problems.push(`ladder ${r.id} has an unknown whenOccupied`);
    }
  }

  const ledges = [...level.platforms, ...level.oneWay];
  const meets = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const { wallWidth, doorHeight } = CONFIG.house;
  const solid = [
    ...level.platforms,
    ...(level.houses ?? []).flatMap((h) =>
      [h.x, h.x + h.w - wallWidth].map((x) => ({ x, y: h.y - h.h, w: wallWidth, h: h.h - doorHeight })),
    ),
  ];
  const harmful = [
    ...level.hazards,
    ...(level.quicksand ?? []).map((q) => ({ x: q.x, y: q.y, w: q.w, h: q.depth })),
    ...(level.traps ?? []).map((t) => ({
      x: t.x - CONFIG.trap.burstWidth / 2,
      y: t.y,
      w: CONFIG.trap.burstWidth,
      h: Math.max(1, (t.floorY ?? t.y) - t.y),
    })),
  ];
  const moving = movingLadderStops(level);
  for (const { id, stops } of moving) {
    const bad = (what: string): void => void problems.push(`ladder ${id} ${what}`);
    if (stops.some((q) => q.bottomY - q.topY < CONFIG.player.height)) bad('is shorter than the hero');
    if (stops.some((q) => q.x < 0 || q.x > level.width || q.topY < 0 || q.bottomY > level.height)) bad('leaves the level');
    if (stops.some((q) => !ledgeAtStop(ledges, q))) bad('has a stop with no ledge to step to');
    const sweep = riderSweep(stops);
    if (solid.some((p) => meets(sweep, p))) bad('would carry the hero into something solid');
    if (harmful.some((p) => meets(sweep, p))) bad('would carry the hero into a hazard');
  }

  if (moving.length && level.race) {
    const fixed = [...level.ladders, ...(level.ropes ?? [])];
    const sweeps = moving.map((m) => m.stops);
    for (const { character, path } of level.race.racers) {
      const uses = path.some(
        (b, i) =>
          i > 0 &&
          !b.jump &&
          Math.abs(b.y - path[i - 1].y) > Math.abs(b.x - path[i - 1].x) * 2 &&
          climbsMovingLadder(b.x, path[i - 1].y, b.y, sweeps, fixed),
      );
      if (uses) problems.push(`${character} climbs a moving ladder; racers use fixed ladders only`);
    }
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

/**
 * Racers move as a hero could: ground under every walk, a ladder or rope for every climb, every jump within
 * the hero's arc and reach and clear of solid things, and a platform that really comes for every ride.
 */
function routeProblems(level: LevelData, worthRunning: boolean): string[] {
  const race = level.race;
  if (!race) return [];
  const problems: string[] = [];
  const half = CONFIG.race.jump.feetHalfWidth;
  const ledges = [...level.platforms, ...level.oneWay, ...(level.crumbling ?? []).map((c) => ({ x: c.x, y: c.y, w: c.w }))];
  const climbables = [...level.ladders, ...(level.ropes ?? [])];
  const stands = (x: number, y: number): boolean =>
    ledges.some((p) => Math.abs(p.y - y) <= 2 && x + half >= p.x && x - half <= p.x + p.w) ||
    climbables.some((l) => Math.abs(l.topY - y) <= 2 && Math.abs(l.x - x) <= CONFIG.player.ladderGrabDistance);
  const carriers: unknown[] = [...(level.movers ?? []), ...(level.swings ?? []), ...(race.ferries ?? [])];
  const at = (p: { x: number; y: number }): string => `${Math.round(p.x)},${Math.round(p.y)}`;

  for (const { character, path } of race.racers) {
    const before = problems.length;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      const bad = (what: string): void => void problems.push(`${character} ${what} (${at(a)} to ${at(b)})`);
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      if (b.ride) {
        if (!carriers.includes(b.ride)) bad(`rides "${b.ride.id}", which is not in this level`);
        if (!stands(a.x, a.y)) bad('waits on nothing');
        if (!stands(b.x, b.y)) bad('hops off on to nothing');
      } else if (b.jump) {
        const why = jumpProblem(dx, dy);
        if (why) bad(`cannot make a jump that is ${why}`);
        if (!stands(a.x, a.y)) bad('jumps from nothing');
        if (!stands(b.x, b.y)) bad('jumps on to nothing');
        const arc = jumpArc(dx, dy);
        for (let ms = 0; ms <= arc.airMs; ms += 16) {
          const q = arcAt(arc, ms);
          const [x, y] = [a.x + q.x, a.y - q.height - 4];
          if (level.platforms.some((p) => inside(x - half, y, p) || inside(x + half, y, p))) {
            bad('jumps through something solid');
            break;
          }
        }
      } else if (Math.abs(dy) > Math.abs(dx) * 2) {
        const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
        if (!climbables.some((l) => Math.abs(l.x - a.x) <= half + 4 && l.topY <= top + 2 && l.bottomY >= bottom - 2)) {
          bad('climbs with no ladder or rope');
        }
      } else {
        const steps = Math.max(1, Math.ceil(Math.abs(dx) / 8));
        for (let n = 0; n <= steps; n++) {
          if (!stands(a.x + (dx * n) / steps, a.y + (dy * n) / steps)) {
            bad('walks on nothing');
            break;
          }
        }
      }
    }
    // A ride that can never be boarded or left would strand them.
    if (worthRunning && problems.length === before && path.some((p) => p.ride) && !reachesEnd(path)) {
      problems.push(`${character} never gets past a platform they wait for`);
    }
  }
  return problems;
}

/** Whether a steady racer with no slips gets to the end of the path in a few minutes. */
function reachesEnd(path: NonNullable<LevelData['race']>['racers'][number]['path']): boolean {
  const steady = { factor: 1, startFactor: 1, rampMs: 0, mistakeEveryMs: [1e9, 1e9], mistakeMs: [0, 0] };
  const runner = new Runner(path, CONFIG.race.thiefBaseSpeed, steady, () => 0.5);
  for (let ms = 0; ms < 300_000 && !runner.finished; ms += 50) runner.update(50);
  return runner.finished;
}
