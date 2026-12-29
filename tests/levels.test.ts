import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { Runner, thiefSpeed, type RacerProfile } from '../src/game/level/race/runner';
import { getLevel, levelIds } from '../src/levels';
import { allCoins } from '../src/levels/cubeRoom'; // loose coins and the ones in turning rooms
import { secretPayout, validateLevel } from '../src/levels/validate';
import { isSafeSpot } from '../src/game/level/safeGround';
import { mansionLevelIds, withSetPiece } from '../src/game/level/mansionPlan';
import { game } from './helpers';

describe('level data', () => {
  it.each(levelIds())('%s has no mistakes', (id) => {
    expect(validateLevel(getLevel(id)!)).toEqual([]);
  });

  it('reports a world with too little in it', () => {
    const bad = { ...getLevel('test:world')!, coins: [], stash: undefined, portalSpots: [] };
    expect(validateLevel(bad).length).toBeGreaterThanOrEqual(3);
  });
});

describe('coins lie apart', () => {
  it.each(levelIds().filter((id) => !id.startsWith('test:')))('%s has no coin on top of another', (id) => {
    const coins = allCoins(getLevel(id)!);
    const stacked = coins.flatMap((a, i) =>
      coins.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 12).map((b) => `${a.id} on ${b.id}`),
    );
    expect(stacked).toEqual([]);
  });
});

describe('coins in a world with a house', () => {
  // "test:" levels are development fixtures for the engine checks, packed with coins on purpose.
  const worlds = levelIds().filter((id) => !id.startsWith('test:') && getLevel(id)!.kind === 'world' && getLevel(id)!.houses?.[0]);

  it('covers every built world', () => {
    for (const id of ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary']) expect(worlds).toContain(`world:${id}`);
  });

  it.each(worlds)('%s leaves the stash to reach the target', (id) => {
    const level = getLevel(id)!;
    const before = allCoins(level).filter((c) => c.x < level.houses![0].x);
    const main = before.filter((c) => c.id.startsWith('m'));
    expect(main.length).toBeLessThanOrEqual(CONFIG.points.mainCoinsBeforeHouseMax);
    // Bonus coins from the secrets on this side of the house count towards the limit too.
    const bonus = (level.secrets ?? [])
      .filter((s) => s.x < level.houses![0].x)
      .reduce((sum, s) => sum + secretPayout(s), 0);
    expect(before.length + bonus).toBeLessThanOrEqual(CONFIG.points.coinsBeforeHouseMax);
    const stash = level.stash ? CONFIG.points.stashCoins : 0;
    expect((allCoins(level).length + stash) * CONFIG.points.perCoin).toBeGreaterThanOrEqual(140);
  });

  // World 8 has its own rule: the house is on whichever floor is visited third, and the race needs all five
  // floors, so there is no "before the house". The coins of the hall and floors count together.
  it('the Mansion has the coins for the target without the stash, and at least 140 with it', () => {
    const levels = mansionLevelIds().map((id) => getLevel(id)!);
    const lying = levels.reduce((n, l) => n + l.coins.length, 0) * CONFIG.points.perCoin;
    expect(lying).toBeGreaterThanOrEqual(CONFIG.points.worldTarget);
    expect(lying + CONFIG.points.stashCoins * CONFIG.points.perCoin).toBeGreaterThanOrEqual(140);
  });

  it.each(mansionLevelIds().slice(1))('%s has the house and its stash when it is the third floor', (id) => {
    const level = getLevel(id)!;
    const floor = level.mansion!.floor!;
    const others = CONFIG.mansion.floorStyles.filter((s) => s !== floor);
    const visits = [others[0], others[1], floor].map((style, i) => ({ floor: i + 1, style, chased: false }));
    const played = withSetPiece(level, game({ mansion: { styleOrder: [...CONFIG.mansion.floorStyles], visits, currentFloor: 3, currentStyle: floor } }));
    expect(played.houses).toHaveLength(1);
    const house = played.houses![0];
    expect(played.stash!.x).toBeGreaterThan(house.x);
    expect(played.stash!.x).toBeLessThan(house.x + house.w);
  });
});

describe('secrets', () => {
  // The Mansion's lobby and floors share two secrets between them: see "World 8 as a whole" in mansionFlow.test.ts.
  const worlds = levelIds().filter((id) => !id.startsWith('test:') && getLevel(id)!.kind === 'world' && !getLevel(id)!.mansion);

  it.each(worlds)('%s has two secrets of different kinds, left of the house', (id) => {
    const level = getLevel(id)!;
    const secrets = level.secrets ?? [];
    expect(secrets).toHaveLength(CONFIG.secrets.perWorld);
    expect(new Set(secrets.map((s) => s.kind)).size).toBe(CONFIG.secrets.perWorld);
    const house = level.houses?.[0];
    if (!house) return;
    for (const secret of secrets) {
      const xs = [secret.x];
      if (secret.kind === 'chime') xs.push(...secret.chimes.map((c) => c.x));
      else if (secret.kind === 'catch') xs.push(secret.area.x + secret.area.w);
      else xs.push(...secret.path.map((p) => p.x));
      expect(Math.max(...xs)).toBeLessThan(house.x);
    }
  });

  it('the Mansion shares two secrets of different kinds between its floors, clear of the thief\'s house', () => {
    const found = mansionLevelIds().flatMap((id) => (getLevel(id)!.secrets ?? []).map((secret) => ({ secret, level: getLevel(id)! })));
    expect(found).toHaveLength(CONFIG.secrets.perWorld);
    expect(new Set(found.map((f) => f.secret.kind)).size).toBe(CONFIG.secrets.perWorld);
    expect(new Set(found.map((f) => f.level.mansion!.floor)).size).toBe(CONFIG.secrets.perWorld);
    for (const { secret, level } of found) {
      const house = level.mansion!.setPiece!.house;
      const xs = [secret.x];
      if (secret.kind === 'chime') xs.push(...secret.chimes.map((c) => c.x));
      else if (secret.kind === 'catch') xs.push(secret.area.x, secret.area.x + secret.area.w);
      else xs.push(...secret.path.map((p) => p.x));
      expect(xs.every((x) => x < house.x || x > house.x + house.w), secret.id).toBe(true);
    }
  });

  it('uses every secret id once, across all levels', () => {
    const ids = levelIds().flatMap((id) => (getLevel(id)!.secrets ?? []).map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  // 18, not the 26 of before: coins were thinned so that Maya comes before 100 points (tests/companion.test.ts).
  it('keeps 18 to 30 main-path coins before the Ice house', () => {
    const ice = getLevel('world:ice')!;
    const main = ice.coins.filter((c) => c.id.startsWith('m') && c.x < ice.houses![0].x).length;
    expect(main).toBeGreaterThanOrEqual(18);
    expect(main).toBeLessThanOrEqual(30);
  });

  it('reports a secret that pays too much or lies outside the level', () => {
    const level = getLevel('test:world')!;
    const bad = { ...level, secrets: [{ id: 'x', kind: 'catch' as const, name: 'X', x: -5, y: 420, area: { x: 0, w: 100, floorY: 420 }, coins: 6 }] };
    expect(validateLevel(bad)).toHaveLength(2);
  });
});

describe('race levels', () => {
  it('reports a path that stops short of the finish', () => {
    const level = getLevel('race:ice')!;
    const short = { ...level.race!.racers[0], path: level.race!.racers[0].path.slice(0, -3) };
    const bad = { ...level, race: { ...level.race!, racers: [short] } };
    expect(validateLevel(bad)).toContain('thief does not end at the finish');
  });

  /** Seconds to the top, averaged over many seeded races. */
  function typical(levelId: string, index: number, base: number, profile: RacerProfile): number {
    let seed = 7;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let total = 0;
    const runs = 200;
    for (let i = 0; i < runs; i++) {
      const runner = new Runner(getLevel(levelId)!.race!.racers[index].path, base, profile, rng);
      let ms = 0;
      while (!runner.finished) {
        runner.update(1000 / 60);
        ms += 1000 / 60;
      }
      total += ms / 1000;
    }
    return total / runs;
  }

  // The speed the game gives a course's thief with this many worlds behind the player.
  const speedAt = (world: string, position: number): number => thiefSpeed(getLevel(`race:${world}`)!.race!, position);

  it('gives the rivals finish times a new player can beat (about 117 to 138 seconds)', () => {
    const times = CONFIG.race.rivals.map((r, i) => typical('openingRace', i, CONFIG.race.openingBaseSpeed, r));
    console.log('opening race, typical rival seconds:', times.map((t) => t.toFixed(1)).join(', '));
    // Even the quickest is half as long again as a clean climb of about 70 seconds.
    expect(Math.min(...times)).toBeGreaterThan(108);
    expect(Math.min(...times)).toBeLessThan(126);
    expect(Math.max(...times)).toBeGreaterThan(128);
    expect(Math.max(...times)).toBeLessThan(148);
  });

  it('gives the thief a time a competent run can beat', () => {
    const time = typical('race:ice', 0, speedAt('ice', 0), CONFIG.race.thief);
    console.log('ice race, typical thief seconds:', time.toFixed(1));
    // As the first world's thief he is slowest: even at his quickest position he must lose to a clean climb by half.
    expect(time).toBeGreaterThan(72);
    expect(time).toBeLessThan(90);
  });

  it('keeps the clock tower thief fair when Meadowmere is the third world', () => {
    const time = typical('race:normal', 0, speedAt('normal', 2), CONFIG.race.thief);
    console.log('normal race, typical thief seconds:', time.toFixed(1));
    const ice = typical('race:ice', 0, speedAt('ice', 0), CONFIG.race.thief);
    const desert = typical('race:desert', 0, speedAt('desert', 1), CONFIG.race.thief);
    console.log('at default positions, ice and desert thief seconds:', ice.toFixed(1), desert.toFixed(1));
    // Short enough to lose by dawdling, long enough that a clean climb of about 37 seconds wins by far.
    expect(time).toBeGreaterThan(64);
    expect(time).toBeLessThan(80);
  });

  it.each([
    ['ladder', 43, 58],
    ['scary', 58, 74],
    ['mansion', 55, 71],
  ] as const)('gives the %s thief, at its default position, a time that leaves a child room for mistakes', (world, least, most) => {
    const position = CONFIG.worlds.defaultOrder.indexOf(world);
    const time = typical(`race:${world}`, 0, speedAt(world, position), CONFIG.race.thief);
    console.log(`${world} race, typical thief seconds at its default position:`, time.toFixed(1));
    expect(time).toBeGreaterThan(least);
    expect(time).toBeLessThan(most);
  });
});

describe('the thief race towers', () => {
  const towers = CONFIG.worlds.defaultOrder.map((world) => [world, getLevel(`race:${world}`)!] as const);

  it.each(towers)('%s: is sound, with four floors from the street to the roof', (_, level) => {
    expect(validateLevel(level)).toEqual([]);
    // Ledge heights above the street; a ledge a little lower than its neighbours (a glide's far side) is the same floor.
    const floors: number[] = [];
    for (const y of [...level.oneWay.map((p) => p.y)].sort((a, b) => a - b)) {
      if (!floors.some((f) => Math.abs(f - y) < 60)) floors.push(y);
    }
    expect(floors).toHaveLength(4);
    expect(level.race!.building.y).toBe(floors[0]);
    expect(level.race!.finish.y + level.race!.finish.h).toBe(floors[0]);
  });

  it.each(towers)('%s: the thief, at its fastest, is at least 50%% slower than a clean run', (world, level) => {
    // The latest place in the world order each can be run at (a portal can move all but the Mansion about).
    const place = CONFIG.worlds.defaultOrder.length - (world === 'mansion' ? 1 : 2);
    let seed = 11;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let fastest = Infinity;
    for (let i = 0; i < 200; i++) {
      const runner = new Runner(level.race!.racers[0].path, thiefSpeed(level.race!, place), CONFIG.race.thief, rng);
      let ms = 0;
      while (!runner.finished) {
        runner.update(1000 / 60);
        ms += 1000 / 60;
      }
      fastest = Math.min(fastest, ms / 1000);
    }
    // cleanSeconds is measured with real keys by scripts/playtest-race.cjs, which checks it is still true.
    expect(level.race!.cleanSeconds).toBeGreaterThan(0);
    expect(fastest).toBeGreaterThanOrEqual(level.race!.cleanSeconds! * 1.5);
  });
});

describe('the Desert world', () => {
  it('gives its thief a time a competent run can beat, close to the Ice race', () => {
    // At position 0, where a portal can put the Desert.
    const level = getLevel('race:desert')!;
    let seed = 7;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let total = 0;
    for (let i = 0; i < 100; i++) {
      const runner = new Runner(level.race!.racers[0].path, thiefSpeed(level.race!, 0), CONFIG.race.thief, rng);
      while (!runner.finished) {
        runner.update(1000 / 60);
        total += 1 / 60;
      }
    }
    console.log('desert race, typical thief seconds:', (total / 100).toFixed(1));
    expect(total / 100).toBeGreaterThan(72);
    expect(total / 100).toBeLessThan(90);
  });
});

describe('desert effects', () => {
  const base = () => getLevel('test:world')!;
  const sand = () => base().quicksand![0];
  const storm = () => base().storms![0];

  it('reports quicksand that cannot be escaped or has ground inside it', () => {
    expect(validateLevel({ ...base(), quicksand: [{ ...sand(), depth: 80 }] })).toContain('quicksand sand1 is too deep to jump out of');
    expect(validateLevel({ ...base(), quicksand: [{ ...sand(), x: 3950 }] })).toContain('quicksand sand1 has a platform inside it');
    expect(validateLevel({ ...base(), quicksand: [{ ...sand(), w: 0 }] })).toContain('quicksand sand1 needs a positive width and depth');
    expect(validateLevel({ ...base(), quicksand: [sand(), sand()] })).toContain('quicksand id "sand1" is used twice');
  });

  it('reports a storm that is unfair or out of place', () => {
    expect(validateLevel({ ...base(), storms: [{ ...storm(), warnMs: 800 }] })).toContain('storm storm1 warns for too short a time');
    expect(validateLevel({ ...base(), storms: [{ ...storm(), strength: 2 }] })).toContain('storm storm1 has a bad strength');
    expect(validateLevel({ ...base(), storms: [{ ...storm(), w: 2000 }] })).toContain('storm storm1 is outside the level');
    expect(validateLevel({ ...base(), storms: [{ ...storm(), activeMs: 0 }] })).toContain('storm storm1 has a bad timing');
  });

  it('never counts quicksand or its rim as safe ground', () => {
    const { x, y, w } = sand();
    for (const at of [x - 10, x + w / 2, x + w + 10]) expect(isSafeSpot(base(), at, y)).toBe(false);
    expect(isSafeSpot(base(), x - 60, y)).toBe(true);
  });
});
