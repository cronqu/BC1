/** Where Maya can hide in each world, and how one place is picked for a visit. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MAYA_COVER } from '../src/game/art/companionCovers';
import { CINNAMON_KINDS } from '../src/game/art/decorNames';
import { getLevel } from '../src/levels';
import { allCoins } from '../src/levels/cubeRoom';
import { hidingPlaces } from '../src/levels/hidingPlaces';
import type { LevelData } from '../src/levels/types';
import { secretPayout, validateLevel } from '../src/levels/validate';
import {
  chooseMayaPlace, completeWorld, deserialize, enterWorld, isPastCompanion, mayaPlace, pickHidingPlace, pointsBeforeCompanion,
  restartWorldAfterGameOver, serialize,
} from '../src/rules';
import { game, seeded } from './helpers';

const worlds = ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary'].map((id) => `world:${id}`);
const dogLevels = [...worlds, 'floor:attic'];
/** Every place in every level, the present one included. */
const every = dogLevels.flatMap((id) => hidingPlaces(getLevel(id)!).map((spot, i) => [id, i, spot.x, spot] as const));
const before = (level: LevelData, spot: { x: number; y: number }): number =>
  pointsBeforeCompanion(spot, {
    coins: allCoins(level),
    secrets: (level.secrets ?? []).map((s) => ({ x: s.x, pays: secretPayout(s) })),
    stash: level.stash,
  });

describe('the hiding places in the level data', () => {
  it.each(worlds)('%s has four, the present one first and the others before it, spread along the route', (id) => {
    const level = getLevel(id)!;
    const [present, ...others] = hidingPlaces(level);
    expect(present).toEqual(level.companion);
    expect(others.length).toBeGreaterThanOrEqual(3);
    const along = others.map((p) => p.x);
    expect(along).toEqual([...along].sort((a, b) => a - b));
    expect(Math.max(...along)).toBeLessThan(present.x);
    // Well after the start, and each a fair walk from the next.
    expect(along[0] - level.spawn.x).toBeGreaterThanOrEqual(1000);
    const all = [...along, present.x];
    for (let i = 1; i < all.length; i++) expect(all[i] - all[i - 1], `${all[i - 1]} to ${all[i]}`).toBeGreaterThanOrEqual(500);
  });

  it('the Mansion keeps them all on the attic floor, which the roof race needs', () => {
    const attic = getLevel('floor:attic')!;
    const places = hidingPlaces(attic);
    expect(places).toHaveLength(3);
    const { x, noticePx = CONFIG.manor.noticePx } = attic.mansion!.thief!;
    for (const p of places) {
      // Chasing the attic's thief walks past every one of them.
      expect(x - noticePx).toBeGreaterThan(p.x + CONFIG.companion.passPx);
      expect(attic.mansion!.elevators[0].x).toBeLessThan(p.x); // and the hero arrives before it
    }
    for (const id of ['world:mansion', ...CONFIG.mansion.floorStyles.filter((f) => f !== 'attic').map((f) => `floor:${f}`)]) {
      expect(hidingPlaces(getLevel(id)!), id).toEqual([]);
    }
  });

  it.each(every)('%s place %i (x %i): from nothing, everything before her comes to 89 at most', (id, _i, _x, spot) => {
    expect(before(getLevel(id)!, spot)).toBeLessThanOrEqual(CONFIG.points.beforeCompanionMax);
  });

  it.each(every)('%s place %i (x %i): walking on ends the wait', (id, _i, _x, spot) => {
    const level = getLevel(id)!;
    const far = spot.x + CONFIG.companion.passPx;
    if (level.mansion) return; // no alert waits on a floor of the Mansion
    // Ledges well past the place, past its ledge-height condition too, exist and count as past her.
    const beyond = [...level.platforms, ...level.oneWay].filter((p) => p.x + p.w > far + 1);
    expect(beyond.some((p) => isPastCompanion(spot, Math.max(p.x, far) + 1, p.y))).toBe(true);
    expect(level.width - far).toBeGreaterThan(400);
  });

  it.each(every)('%s place %i (x %i): safe ground, and the cover fits and hides nothing', (id, _i, _x, spot) => {
    const level = getLevel(id)!;
    const { x, y } = spot;
    const ledge = [...level.platforms, ...level.oneWay].find((p) => p.y === y && x >= p.x && x <= p.x + p.w)!;
    expect(ledge).toBeDefined();
    expect(x - MAYA_COVER.halfFoot).toBeGreaterThanOrEqual(ledge.x);
    expect(x + MAYA_COVER.halfFoot).toBeLessThanOrEqual(ledge.x + ledge.w);
    // No helper walks through the spot, so a child can wait there.
    const half = CONFIG.helper.width / 2;
    expect(level.helpers.filter((h) => Math.abs(h.y - y) < 60 && h.x2 + half > x - MAYA_COVER.half && h.x1 - half < x + MAYA_COVER.half)).toEqual([]);
    const behind = (at: number, foot: number, halfWide: number, tall: number): boolean =>
      Math.abs(at - x) < MAYA_COVER.half + halfWide && foot > y - MAYA_COVER.tall && foot - tall < y;
    expect(allCoins(level).filter((c) => behind(c.x, c.y + 12, 12, 24)), 'coins').toEqual([]);
    expect((level.decor ?? []).filter((d) => d.text && behind(d.x, d.y, 100, 150)), 'signs').toEqual([]);
    expect((level.decor ?? []).filter((d) => (CINNAMON_KINDS as string[]).includes(d.kind) && behind(d.x, d.y, 100, 240)), '"cinnamon" things').toEqual([]);
    const houses = [...(level.houses ?? []), ...(level.mansion?.setPiece ? [level.mansion.setPiece.house] : [])];
    expect(houses.filter((h) => behind(h.x + h.w / 2, h.y, h.w / 2, h.h)), 'houses').toEqual([]);
    expect(level.levers.filter((l) => behind(l.x, l.y, 22, 50)), 'levers').toEqual([]);
    expect((level.portalSpots ?? []).filter((s) => behind(s.x, s.y, 45, 130)), 'portal spots').toEqual([]);
    expect((level.mansion?.elevators ?? []).filter((e) => behind(e.x, e.y, 80, 180)), 'elevators').toEqual([]);
    if (level.stash) expect(behind(level.stash.x, level.stash.y, 32, 48), 'the stash').toBe(false);
  });

  it.each(every)('%s place %i (x %i): there is something to pop within a ride, and level left to ride', (id, _i, _x, spot) => {
    const level = getLevel(id)!;
    expect(validateLevel(level)).toEqual([]);
    const near = level.helpers.filter((h) => Math.abs(h.x1 - spot.x) <= 4500).length + (level.ghosts ?? []).filter((g) => Math.abs(g.x - spot.x) <= 4500).length;
    expect(near).toBeGreaterThanOrEqual(1);
    expect(level.width - spot.x).toBeGreaterThan(900);
  });
});

describe('picking a place for a visit', () => {
  it('is spread over all of them', () => {
    const rng = seeded(7);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[pickHidingPlace(rng, 4)]++;
    for (const n of counts) expect(n).toBeGreaterThan(850);
  });

  it('never takes the one used last time, and still reaches all the others', () => {
    const rng = seeded(8);
    for (let last = 0; last < 4; last++) {
      const seen = new Set(Array.from({ length: 200 }, () => pickHidingPlace(rng, 4, last)));
      expect([...seen].sort()).toEqual([0, 1, 2, 3].filter((i) => i !== last));
    }
  });

  it('has nothing to choose with one place', () => {
    expect(pickHidingPlace(seeded(1), 1, 0)).toBe(0);
    expect(mayaPlace(game(), 1)).toBe(0);
  });

  const entered = enterWorld(game(), seeded(3), 4);
  const place = mayaPlace(entered, 4);

  it('happens on entering a world, and is kept while the visit lasts', () => {
    expect(entered.mayaPlaces.ice).toBe(place);
    expect(mayaPlace(enterWorld(entered, seeded(4), 4), 4)).toBe(place);
    const loaded = deserialize(serialize(entered, 1));
    expect(loaded.ok && mayaPlace(loaded.state, 4)).toBe(place);
  });

  it('picks another after a game over, and again on a later visit', () => {
    const rng = seeded(9);
    let state = entered;
    for (let i = 0; i < 20; i++) {
      const again = restartWorldAfterGameOver(state, rng, 4);
      expect(mayaPlace(again, 4)).not.toBe(mayaPlace(state, 4));
      state = again;
    }
    // Each world remembers its own.
    const next = enterWorld(completeWorld(entered), rng, 4);
    expect(next.mayaPlaces.ice).toBe(place);
    expect(next.mayaPlaces.desert).toBeDefined();
    const back = chooseMayaPlace({ ...next, worldIndex: 0 }, 4, rng);
    expect(back.mayaPlaces.ice).not.toBe(place);
  });

  it('falls back to the first for a number the level no longer has', () => {
    expect(mayaPlace(game({ mayaPlaces: { ice: 9 } }), 4)).toBe(0);
  });
});
