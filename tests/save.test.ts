import { describe, expect, it } from 'vitest';
import {
  collectCoin,
  createNewGame,
  createSaveStore,
  deserialize,
  enterFloor,
  enterWorld,
  serialize,
  setSafeGround,
  startRace,
  usePortal,
  type StorageLike,
} from '../src/rules';
import { deepFreeze, game } from './helpers';

function memory(): StorageLike & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

const blocked: StorageLike = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
  removeItem() {
    throw new Error('blocked');
  },
};

function busyState() {
  let state = enterWorld(game({ score: 100 }), () => 0.5);
  state = setSafeGround(collectCoin(usePortal(state, 'falling').state, 'c1'), { x: 12.5, y: -3 });
  return deepFreeze(enterFloor(state, 42).state);
}

describe('saving', () => {
  it('loads the same state that was saved', () => {
    const state = busyState();
    const loaded = deserialize(serialize(state, 1000));
    expect(loaded).toEqual({ ok: true, state, savedAt: 1000, restartRace: false });
  });

  it('flags a save made during a race, at no cost', () => {
    const state = startRace(busyState());
    expect(deserialize(serialize(state))).toMatchObject({ restartRace: true, state });
  });

  it('reports missing, damaged and old saves without throwing', () => {
    expect(deserialize(null)).toEqual({ ok: false, reason: 'missing' });
    expect(deserialize('')).toEqual({ ok: false, reason: 'missing' });
    for (const bad of ['{oops', 'null', '7', '[]', '"x"', '{}', '{"version":1,"savedAt":1}']) {
      expect(deserialize(bad)).toEqual({ ok: false, reason: 'damaged' });
    }
    expect(deserialize('{"version":99}')).toEqual({ ok: false, reason: 'version' });
  });

  it('rejects any missing or wrongly typed field', () => {
    const good = serialize(busyState());
    const paths: string[][] = [];
    const walk = (value: unknown, path: string[]) => {
      if (path.length > 0) paths.push(path);
      if (typeof value === 'object' && value !== null) {
        for (const [key, child] of Object.entries(value)) walk(child, [...path, key]);
      }
    };
    walk(JSON.parse(good).state, []);
    expect(paths.length).toBeGreaterThan(40);
    for (const path of paths) {
      for (const bad of [undefined, { wrong: true }]) {
        const data = JSON.parse(good);
        let node = data.state;
        for (const key of path.slice(0, -1)) node = node[key];
        const last = path[path.length - 1];
        // Removing a list entry only shortens the list, which can still be a valid save. So does a world with no
        // hiding place remembered yet.
        if (bad === undefined && (Array.isArray(node) || (path[0] === 'mayaPlaces' && path.length === 2))) continue;
        node[last] = bad;
        expect(deserialize(JSON.stringify(data)), path.join('.')).toEqual({ ok: false, reason: 'damaged' });
      }
    }
  });

  it('rejects impossible values', () => {
    const state = createNewGame();
    const order = [...state.worldOrder].reverse();
    for (const patch of [{ score: -1 }, { lives: 99 }, { worldOrder: order }, { slides: [5, 5] }]) {
      expect(deserialize(serialize({ ...state, ...patch })).ok).toBe(false);
    }
  });

  it('keeps 3 slots with a summary and never erases one by itself', () => {
    const storage = memory();
    const store = createSaveStore(storage, () => 0);
    expect(store.isAvailable()).toBe(true);
    expect(store.saveSlot(0, busyState())).toEqual({ ok: true });
    expect(store.saveSlot(3, busyState())).toEqual({ ok: false, reason: 'badSlot' });
    expect(store.slotSummary(0)).toMatchObject({
      world: 'ice',
      score: 42,
      lives: 8,
      date: '1970-01-01T00:00:00.000Z',
    });
    expect(store.slotSummary(1)).toBeNull();
    storage.items.set('coin-chase-slot-2', 'garbage');
    expect(store.loadSlot(2)).toEqual({ ok: false, reason: 'damaged' });
    expect(store.slotSummary(2)).toBeNull();
    expect(storage.items.get('coin-chase-slot-2')).toBe('garbage');
    store.eraseSlot(0);
    expect(store.loadSlot(0)).toEqual({ ok: false, reason: 'missing' });
  });

  it('does not crash when storage is blocked or absent', () => {
    const throwingGetter = () => {
      throw new Error('denied');
    };
    for (const storage of [blocked, null, throwingGetter]) {
      const store = createSaveStore(storage);
      expect(store.isAvailable()).toBe(false);
      expect(store.saveSlot(0, game())).toEqual({ ok: false, reason: 'unavailable' });
      expect(store.loadSlot(0)).toEqual({ ok: false, reason: 'unavailable' });
      expect(store.slotSummary(0)).toBeNull();
      expect(store.eraseSlot(0)).toEqual({ ok: false, reason: 'unavailable' });
    }
  });
});
