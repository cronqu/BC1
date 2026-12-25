import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { Runner, type RacerProfile } from '../src/game/level/race/runner';
import { getLevel, levelIds } from '../src/levels';
import { validateLevel } from '../src/levels/validate';

describe('level data', () => {
  it.each(levelIds())('%s has no mistakes', (id) => {
    expect(validateLevel(getLevel(id)!)).toEqual([]);
  });

  it('reports a world with too little in it', () => {
    const bad = { ...getLevel('test:world')!, coins: [], stash: undefined, portalSpots: [] };
    expect(validateLevel(bad).length).toBeGreaterThanOrEqual(3);
  });
});

describe('coins in a world with a house', () => {
  // "test:" levels are development fixtures for the engine checks, packed with coins on purpose.
  const worlds = levelIds().filter((id) => !id.startsWith('test:') && getLevel(id)!.kind === 'world' && getLevel(id)!.houses?.[0]);

  it('covers the Ice world', () => {
    expect(worlds).toContain('world:ice');
  });

  it.each(worlds)('%s leaves the stash to reach the target', (id) => {
    const level = getLevel(id)!;
    const before = level.coins.filter((c) => c.x < level.houses![0].x);
    const main = before.filter((c) => c.id.startsWith('m'));
    expect(main.length).toBeLessThanOrEqual(CONFIG.points.mainCoinsBeforeHouseMax);
    expect(before.length).toBeLessThanOrEqual(CONFIG.points.coinsBeforeHouseMax);
    const stash = level.stash ? CONFIG.points.stashCoins : 0;
    expect((level.coins.length + stash) * CONFIG.points.perCoin).toBeGreaterThanOrEqual(140);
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

  it('gives the rivals finish times a new player can beat (about 84 to 109 seconds)', () => {
    const times = CONFIG.race.rivals.map((r, i) => typical('openingRace', i, CONFIG.race.openingBaseSpeed, r));
    console.log('opening race, typical rival seconds:', times.map((t) => t.toFixed(1)).join(', '));
    expect(Math.min(...times)).toBeGreaterThan(78);
    expect(Math.min(...times)).toBeLessThan(90);
    expect(Math.max(...times)).toBeGreaterThan(100);
    expect(Math.max(...times)).toBeLessThan(115);
  });

  it('gives the thief a time a competent run can beat', () => {
    const time = typical('race:ice', 0, CONFIG.race.thiefBaseSpeed, CONFIG.race.thief);
    console.log('ice race, typical thief seconds:', time.toFixed(1));
    expect(time).toBeGreaterThan(98);
    expect(time).toBeLessThan(116);
  });
});
