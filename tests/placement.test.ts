/** Where Maya waits and where the two "cinnamon" things stand in the eight real worlds. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MAYA_COVER } from '../src/game/art/companionCovers';
import { CINNAMON_KINDS } from '../src/game/art/decorNames';
import { getLevel } from '../src/levels';
import type { LevelData } from '../src/levels/types';
import { allCoins } from '../src/levels/cubeRoom';
import { validateLevel } from '../src/levels/validate';

const floors = CONFIG.mansion.floorStyles.map((style) => `floor:${style}`);
const worlds = ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary'].map((id) => `world:${id}`);
const things = (level: LevelData) => (level.decor ?? []).filter((d) => (CINNAMON_KINDS as string[]).includes(d.kind));
/** Where Maya waits in each world: the seven walked ones, and the one floor of the Mansion. */
const dogLevels = [...worlds, 'floor:attic'];
/** Every enemy within `reach` of the dog, behind her too: the ride can run back. */
const enemiesNear = (level: LevelData, x: number, reach: number): number =>
  level.helpers.filter((h) => h.x2 >= x - reach && h.x1 <= x + reach).length +
  (level.ghosts ?? []).filter((g) => Math.abs(g.x - x) <= reach).length;

describe('Maya in the real worlds', () => {
  it('waits once in each world, in the Mansion on one floor only', () => {
    for (const id of dogLevels) expect(getLevel(id)!.companion, id).toBeDefined();
    for (const id of ['world:mansion', ...floors.filter((f) => f !== 'floor:attic')]) expect(getLevel(id)!.companion, id).toBeUndefined();
  });

  it.each(worlds)('%s: past the thief\'s house and up a short ledge', (id) => {
    const level = getLevel(id)!;
    const { x, y } = level.companion!;
    const house = level.houses![0];
    // Far enough from the door that its bubble and hers never compete: a child under her reads hers.
    expect(x - (house.x + house.w)).toBeGreaterThanOrEqual(CONFIG.actionPrompts.walkInPx + CONFIG.companion.promptPx);
    // Soon enough past the house to be found before 100 points call the thief out.
    expect(x - (house.x + house.w)).toBeLessThan(400);
    // One jump above the walking line under it (the house's floor), and too high to walk into by accident.
    const jump = CONFIG.player.jumpSpeed ** 2 / (2 * CONFIG.player.gravity);
    expect(house.y - y).toBeGreaterThan(CONFIG.companion.touchReach);
    expect(house.y - y).toBeLessThan(jump - 16);
  });

  it('floor:attic: past the floor\'s small house, up a ladder, clear of the thief\'s house', () => {
    const level = getLevel('floor:attic')!;
    const { x, y } = level.companion!;
    const small = level.decor!.find((d) => d.kind === 'cottage')!;
    const { house } = level.mansion!.setPiece!;
    expect(x).toBeGreaterThan(small.x);
    expect(x).toBeGreaterThan(house.x + house.w);
    expect(level.ladders.some((l) => l.topY === y && Math.abs(l.x - x) < 120)).toBe(true);
  });

  it.each(dogLevels)('%s: no helper walks under her ledge, so a child can wait there', (id) => {
    const level = getLevel(id)!;
    const { x, y } = level.companion!;
    const ledge = [...level.platforms, ...level.oneWay].find((p) => p.y === y && x >= p.x && x <= p.x + p.w)!;
    const half = CONFIG.helper.width / 2;
    const under = level.helpers.filter((h) => h.y >= y && h.x2 + half > ledge.x && h.x1 - half < ledge.x + ledge.w);
    expect(under).toEqual([]);
  });

  it.each(dogLevels)('%s: her cover fits the ledge and hides nothing else', (id) => {
    const level = getLevel(id)!;
    const { x, y } = level.companion!;
    const ledge = [...level.platforms, ...level.oneWay].find((p) => p.y === y && x >= p.x && x <= p.x + p.w)!;
    expect(x - MAYA_COVER.halfFoot).toBeGreaterThanOrEqual(ledge.x);
    expect(x + MAYA_COVER.halfFoot).toBeLessThanOrEqual(ledge.x + ledge.w);
    /** True when a box of this half width and height, standing on `foot`, shows behind the cover. */
    const behind = (at: number, foot: number, half: number, tall: number): boolean =>
      Math.abs(at - x) < MAYA_COVER.half + half && foot > y - MAYA_COVER.tall && foot - tall < y;
    expect(allCoins(level).filter((c) => behind(c.x, c.y + 12, 12, 24)), 'coins').toEqual([]);
    expect((level.decor ?? []).filter((d) => d.text && behind(d.x, d.y, 100, 150)), 'signs').toEqual([]);
    expect(things(level).filter((d) => behind(d.x, d.y, 100, 240)), '"cinnamon" things').toEqual([]);
    const houses = [...(level.houses ?? []), ...(level.mansion?.setPiece ? [level.mansion.setPiece.house] : [])];
    expect(houses.filter((h) => behind(h.x + h.w / 2, h.y, h.w / 2, h.h)), 'houses').toEqual([]);
    expect(level.levers.filter((l) => behind(l.x, l.y, 22, 50)), 'levers').toEqual([]);
    expect((level.portalSpots ?? []).filter((s) => behind(s.x, s.y, 45, 130)), 'portal spots').toEqual([]);
    expect((level.mansion?.elevators ?? []).filter((e) => behind(e.x, e.y, 80, 180)), 'elevators').toEqual([]);
    if (level.stash) expect(behind(level.stash.x, level.stash.y, 32, 48), 'the stash').toBe(false);
  });

  it.each(dogLevels)('%s: validates, with something to pop near her and level left to ride', (id) => {
    const level = getLevel(id)!;
    const { x } = level.companion!;
    expect(validateLevel(level)).toEqual([]);
    expect(enemiesNear(level, x, 1600)).toBeGreaterThanOrEqual(id === 'world:scary' ? 1 : 2);
    expect(enemiesNear(level, x, level.width)).toBeGreaterThanOrEqual(3);
    // She can also ride back over earlier ground; ahead there is several seconds' running at least.
    expect(level.width - x).toBeGreaterThan(900);
  });
});

describe('the "cinnamon" things in the real worlds', () => {
  it.each(worlds)('%s has its two, well apart', (id) => {
    const [a, b, ...more] = things(getLevel(id)!);
    expect(more).toEqual([]);
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(1000);
  });

  it('the Mansion has one on the ballroom floor and one on the kitchen floor', () => {
    const count = Object.fromEntries(['world:mansion', ...floors].map((id) => [id, things(getLevel(id)!).length]));
    expect(count).toEqual({ 'world:mansion': 0, 'floor:clockTower': 0, 'floor:attic': 0, 'floor:basement': 0, 'floor:kitchen': 1, 'floor:ballroom': 1 });
  });

  it('are sixteen different things', () => {
    const all = [...worlds, ...floors].flatMap((id) => things(getLevel(id)!).map((d) => d.kind));
    expect(all).toHaveLength(16);
    expect(new Set(all).size).toBe(16);
  });

  it.each([...worlds, 'floor:kitchen', 'floor:ballroom'])('%s: each stands on ground, clear of signs, levers and doors', (id) => {
    const level = getLevel(id)!;
    for (const thing of things(level)) {
      const ground = [...level.platforms, ...level.oneWay];
      expect(ground.some((p) => p.y === thing.y && thing.x >= p.x && thing.x <= p.x + p.w), thing.kind).toBe(true);
      expect(thing.scale ?? 1).toBe(1);
      const near = (x: number, gap: number): boolean => Math.abs(x - thing.x) < gap;
      expect((level.decor ?? []).some((d) => d.text && d.y === thing.y && near(d.x, 150)), `${thing.kind} by a sign`).toBe(false);
      expect(level.levers.some((l) => l.y === thing.y && near(l.x, 120))).toBe(false);
      expect((level.houses ?? []).some((h) => h.y === thing.y && thing.x > h.x - 90 && thing.x < h.x + h.w + 90)).toBe(false);
      expect((level.mansion?.elevators ?? []).some((e) => near(e.x, 100))).toBe(false);
      // A child stops to read it, so no helper walks in front of it.
      expect(level.helpers.some((h) => h.y === thing.y && thing.x > h.x1 - 80 && thing.x < h.x2 + 80), `${thing.kind} on a helper's walk`).toBe(false);
    }
  });

  it('in Glimmer Hollow each stands by a lantern', () => {
    const level = getLevel('world:scary')!;
    for (const thing of things(level)) {
      const lit = level.dark!.lanterns!.some((l) => Math.hypot(l.x - thing.x, l.y - thing.y) < CONFIG.dark.lanternRadius);
      expect(lit, thing.kind).toBe(true);
    }
  });
});
