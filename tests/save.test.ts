import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  advanceRide,
  buyCheese,
  buyTreat,
  collectCoin,
  createNewGame,
  createSaveStore,
  defaultPreferences,
  deserialize,
  enterFloor,
  enterWorld,
  finishBreak,
  gameSettings,
  markWaitHinted,
  oweBreak,
  passCompanion,
  serialize,
  setSafeGround,
  startRace,
  startRide,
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

/** The fields version 6 added: a version 6 save that lacks any of them loads with its default. */
const VERSION_6 = {
  state: { settings: null, shop: { treats: 0, cheese: false }, shopAtWorldEntry: { treats: 0, cheese: false }, mayaPlaces: {}, ball: null, breaks: { last: [], used: [] } },
  progress: { companionTotalMs: null, companionWinged: false, cheeseRefunded: false, breakOwed: false, ballRide: false },
};

describe('one save format for the settings, the wait for Maya, the treat shop and the get-ready break', () => {
  // Every group of fields, each away from its default.
  const settings = { ...gameSettings(defaultPreferences()), musicVolume: 0.2, muted: true, reducedMotion: true };
  const everything = () => {
    let state = enterWorld(game({ score: 300, settings }), () => 0.5, 4);
    state = buyTreat(markWaitHinted(passCompanion(state))).state;
    state = buyCheese(state).state;
    state = oweBreak(finishBreak(state, { last: ['turtle'], used: ['turtle', 'march'] }));
    return { ...state, progress: { ...state.progress, ballRide: true } };
  };
  const TREATS = { state: ['shop', 'shopAtWorldEntry', 'mayaPlaces'], progress: ['companionTotalMs', 'companionWinged', 'cheeseRefunded'] };
  const BREAK = { state: ['ball', 'breaks'], progress: ['breakOwed', 'ballRide'] };
  const WAIT = { state: [], progress: ['companionPassed', 'companionHinted'] };
  const SETTINGS = { state: ['settings'], progress: [] };

  type Lacking = { state: string[]; progress: string[] };
  /** A save of `everything()` as `version` wrote it, without the given groups of fields. */
  const older = (version: number, ...lacking: Lacking[]) => {
    const data = JSON.parse(serialize({ ...everything(), version }, 1));
    for (const group of lacking) {
      for (const key of group.state) delete data.state[key];
      for (const key of group.progress) delete data.state.progress[key];
    }
    return JSON.stringify(data);
  };
  const load = (text: string) => {
    const loaded = deserialize(text);
    expect(loaded.ok).toBe(true);
    return (loaded as Extract<typeof loaded, { ok: true }>).state;
  };
  /** What `everything()` becomes when the given groups come back as their defaults. */
  const defaulted = (...lacking: Lacking[]) => {
    const state = JSON.parse(JSON.stringify({ ...everything(), version: CONFIG.saveVersion }));
    const defaults = { state: VERSION_6.state, progress: { ...VERSION_6.progress, companionPassed: false, companionHinted: false } };
    for (const group of lacking) {
      for (const key of group.state) state[key] = defaults.state[key as keyof typeof defaults.state];
      for (const key of group.progress) state.progress[key] = defaults.progress[key as keyof typeof defaults.progress];
    }
    return state;
  };

  it('keeps them all through a save and a load', () => {
    const state = everything();
    expect([state.settings, state.progress.companionPassed, state.progress.companionHinted]).toEqual([settings, true, true]);
    expect([state.shop, Object.keys(state.mayaPlaces).length]).toEqual([{ treats: 1, cheese: true }, 1]);
    expect([state.ball, state.breaks.last, state.progress.breakOwed, state.progress.ballRide]).toEqual([0, ['turtle'], true, true]);
    const loaded = deserialize(serialize(state, 1));
    expect(loaded.ok && loaded.state).toEqual(state);
    const riding = advanceRide(startRide(state), 4000);
    const again = deserialize(serialize(riding, 1));
    expect(again.ok && again.state).toEqual(riding);
  });

  it('upgrades a version 4 save, the released one, which had none of them', () => {
    const lacking = [SETTINGS, WAIT, TREATS, BREAK];
    expect(load(older(4, ...lacking))).toEqual(defaulted(...lacking));
  });

  it.each([
    ['with the settings and the wait for Maya', [TREATS, BREAK]],
    ['from before the settings, as the get-ready break was built on', [SETTINGS, TREATS, BREAK]],
    ['from before the wait for Maya, with the settings only', [WAIT, TREATS, BREAK]],
  ])('upgrades a version 5 save %s, keeping what it has', (_, lacking) => {
    expect(load(older(5, ...lacking))).toEqual(defaulted(...lacking));
  });

  it.each([
    ['made before the get-ready break joined', [BREAK]],
    ['made by the get-ready break before it joined the settings and the treat shop', [SETTINGS, TREATS]],
  ])('loads a version 6 save %s, with defaults for what it lacks', (_, lacking) => {
    expect(load(older(CONFIG.saveVersion, ...lacking))).toEqual(defaulted(...lacking));
  });

  it('loads a version 6 save that lacks any one of the fields version 6 added', () => {
    for (const key of Object.keys(VERSION_6.state)) {
      const lacking = { state: [key], progress: [] };
      expect(load(older(CONFIG.saveVersion, lacking)), key).toEqual(defaulted(lacking));
    }
    for (const key of Object.keys(VERSION_6.progress)) {
      const lacking = { state: [], progress: [key] };
      expect(load(older(CONFIG.saveVersion, lacking)), key).toEqual(defaulted(lacking));
    }
  });
});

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
        // Nor is a field that version 6 added: its default stands in (tested above).
        const added = path.length === 1 ? last in VERSION_6.state : path[0] === 'progress' && path.length === 2 && last in VERSION_6.progress;
        if (bad === undefined && added) continue;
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
