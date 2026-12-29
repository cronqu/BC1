import { CONFIG } from '../config';
import { POWER_UPS } from './powerUps';
import { gameSettings, readPreferences, type GameSettings } from './settings';
import type { GameState, HeroLook, WorldId } from './types';
import { currentWorld } from './worldOrder';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadFailure = 'missing' | 'damaged' | 'version';

export type LoadResult =
  | {
      ok: true;
      state: GameState;
      savedAt: number;
      /** The save was made mid race: start again at the countdown, at no cost. */
      restartRace: boolean;
    }
  | { ok: false; reason: LoadFailure };

export type WriteResult = { ok: true } | { ok: false; reason: 'unavailable' | 'badSlot' };

export interface SlotSummary {
  hero: HeroLook;
  /** Null once every world is finished. */
  world: WorldId | null;
  score: number;
  lives: number;
  date: string;
}

export function serialize(state: GameState, savedAt: number = Date.now()): string {
  return JSON.stringify({ version: state.version, savedAt, state });
}

// Each check returns the value with its type, or throws. deserialize catches it.
type Check<T> = (value: unknown) => T;

function fail(): never {
  throw new Error('damaged save');
}

const bool: Check<boolean> = (v) => (typeof v === 'boolean' ? v : fail());
const text: Check<string> = (v) => (typeof v === 'string' ? v : fail());
const num: Check<number> = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : fail());
const amount: Check<number> = (v) => (num(v) >= 0 ? (v as number) : fail());

const whole =
  (min: number, max: number = Number.MAX_SAFE_INTEGER): Check<number> =>
  (v) =>
    Number.isInteger(v) && num(v) >= min && (v as number) <= max ? (v as number) : fail();

const oneOf =
  <T>(options: readonly T[]): Check<T> =>
  (v) =>
    options.includes(v as T) ? (v as T) : fail();

const nullable =
  <T>(check: Check<T>): Check<T | null> =>
  (v) =>
    v === null ? null : check(v);

const list =
  <T>(check: Check<T>): Check<T[]> =>
  (v) =>
    Array.isArray(v) ? v.map(check) : fail();

const record =
  <T>(check: Check<T>): Check<Record<string, T>> =>
  (v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) fail();
    return Object.fromEntries(Object.entries(v as object).map(([key, item]) => [key, check(item)]));
  };

/** A list holding each of the given options exactly once, in any order. */
const permutation =
  <T>(options: readonly T[]): Check<T[]> =>
  (v) => {
    const items = list(oneOf(options))(v);
    const complete = items.length === options.length && new Set(items).size === options.length;
    return complete ? items : fail();
  };

const shape =
  <T>(checks: { [K in keyof T]: Check<T[K]> }): Check<T> =>
  (v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) fail();
    const source = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, check] of Object.entries(checks as Record<string, Check<unknown>>)) {
      out[key] = check(source[key]);
    }
    return out as T;
  };

const present: Check<unknown> = (v) => (v === undefined ? fail() : v);

/** A setting added after the others: a save without it gets its default. */
const added: Check<unknown> = (v) => v;

/**
 * The settings block must be there with its first four entries, but a damaged value in one of them falls back
 * to its default: no setting is worth losing a game over. The grown-up check is on unless the save says off.
 */
const settingsBlock: Check<GameSettings> = (v) => {
  const entries = shape<Record<keyof GameSettings, unknown>>({
    musicVolume: present,
    effectsVolume: present,
    muted: present,
    reducedMotion: present,
    grownUpCheck: added,
  })(v);
  return gameSettings(readPreferences(entries));
};

const world = oneOf<WorldId>(CONFIG.worlds.defaultOrder);
const style = oneOf(CONFIG.mansion.floorStyles);
const floor = whole(CONFIG.mansion.minFloor, CONFIG.mansion.maxFloor);
const maxLives = Math.max(CONFIG.lives.start, CONFIG.lives.easyStart);

const gameState = shape<GameState>({
  version: whole(0),
  score: amount,
  scoreAtWorldEntry: amount,
  lives: whole(0, maxLives),
  worldOrder: permutation<WorldId>(CONFIG.worlds.defaultOrder),
  worldIndex: whole(0, CONFIG.worlds.defaultOrder.length),
  easyMode: bool,
  easyBonusUsed: bool,
  hero: shape({
    name: text,
    skinTone: text,
    hairStyle: text,
    hairColour: text,
    outfitColour: text,
    accessory: text,
  }),
  openingRaceDone: bool,
  slides: permutation<number>(CONFIG.points.slideValues),
  slidePicked: nullable(whole(0, CONFIG.points.slideValues.length - 1)),
  progress: shape({
    entered: bool,
    collectedCoinIds: list(text),
    stashTaken: bool,
    raceActive: bool,
    safeGround: nullable(shape({ x: num, y: num })),
    portal: shape({
      spot: nullable(whole(0, CONFIG.worlds.portalSpotsPerWorld - 1)),
      used: bool,
      swap: nullable(shape({ chosen: world, due: world })),
    }),
    finishedSecretIds: list(text),
    secretCoins: record(amount),
    powerUps: list(oneOf(POWER_UPS)),
    spentPowerUps: list(oneOf(POWER_UPS)),
    companionMs: nullable(amount), // Maya mode
    companionPassed: bool,
    companionHinted: bool,
    companionTotalMs: nullable(amount),
    companionWinged: bool,
    cheeseRefunded: bool,
    breakOwed: bool,
    ballRide: bool,
  }),
  shop: shape({ treats: whole(0), cheese: bool }), // "Treats for Maya"
  shopAtWorldEntry: shape({ treats: whole(0), cheese: bool }),
  mayaPlaces: record(whole(0)), // which hiding place each world's latest visit used
  mansion: shape({
    styleOrder: permutation(CONFIG.mansion.floorStyles),
    visits: list(shape({ floor, style, chased: bool })),
    currentFloor: nullable(floor),
    currentStyle: nullable(style),
  }),
  stats: shape({ playTimeMs: amount, coinsCollected: amount, livesLost: whole(0), foundSecretIds: list(text) }),
  settings: nullable(settingsBlock),
  ball: nullable(whole(0, CONFIG.worlds.defaultOrder.length - 1)),
  breaks: shape({ last: list(text), used: list(text) }),
});

type Loose = Record<string, unknown>;

/** Version 1 had no secrets: add them, empty. Anything else wrong is still found by the checks. */
function fromVersion1(data: Loose): Loose {
  const state = data.state as Loose | null | undefined;
  if (state?.version !== 1) return fail();
  const progress = state.progress as Loose | null | undefined;
  const stats = state.stats as Loose | null | undefined;
  return {
    ...data,
    version: 2,
    state: {
      ...state,
      version: 2,
      progress: progress && { finishedSecretIds: [], secretCoins: {}, ...progress },
      stats: stats && { foundSecretIds: [], ...stats },
    },
  };
}

/** Version 2 had no power-ups: add them, empty. A level gives back those of secrets already finished. */
function fromVersion2(data: Loose): Loose {
  const state = data.state as Loose | null | undefined;
  if (state?.version !== 2) return fail();
  const progress = state.progress as Loose | null | undefined;
  return {
    ...data,
    version: 3,
    state: { ...state, version: 3, progress: progress && { powerUps: [], spentPowerUps: [], ...progress } },
  };
}

/** Version 3 had no Maya mode: the dog is still waiting. */
function fromVersion3(data: Loose): Loose {
  const state = data.state as Loose | null | undefined;
  if (state?.version !== 3) return fail();
  const progress = state.progress as Loose | null | undefined;
  return {
    ...data,
    version: 4,
    state: { ...state, version: 4, progress: progress && { companionMs: null, ...progress } },
  };
}

/**
 * Version 4 had no settings in the save (the device's own are used until the player changes one), and did not
 * remember walking past Maya, or saying that the thief's call waits for her.
 */
function fromVersion4(data: Loose): Loose {
  const state = data.state as Loose | null | undefined;
  if (state?.version !== 4) return fail();
  const progress = state.progress as Loose | null | undefined;
  return {
    ...data,
    version: 5,
    state: { ...state, version: 5, settings: null, progress: progress && { companionPassed: false, companionHinted: false, ...progress } },
  };
}

/**
 * What version 6 added to version 5: treats and cheese for Maya with her hiding places, and the get-ready break
 * with its tennis ball. A version 5 save has none of them. A version 6 save that lacks some (made before they
 * were brought together, or before the grown-up check was a setting) gets the defaults for those it lacks.
 */
function withVersion6Fields(state: Loose): Loose {
  const none = { treats: 0, cheese: false };
  const progress = state.progress as Loose | null | undefined;
  return {
    settings: null,
    shop: none,
    shopAtWorldEntry: none,
    mayaPlaces: {}, // Maya had one hiding place: the first, so she is where she was
    ball: null,
    breaks: { last: [], used: [] },
    ...state,
    progress: progress && { companionTotalMs: null, companionWinged: false, cheeseRefunded: false, breakOwed: false, ballRide: false, ...progress },
  };
}

function fromVersion5(data: Loose): Loose {
  const state = data.state as Loose | null | undefined;
  if (state?.version !== 5) return fail();
  const progress = state.progress as Loose | null | undefined;
  return {
    ...data,
    version: 6,
    // A version 5 from before the settings and the wait for Maya were brought together may lack either.
    state: { ...state, version: 6, progress: progress && { companionPassed: false, companionHinted: false, ...progress } },
  };
}

export function deserialize(saved: string | null | undefined): LoadResult {
  if (saved === null || saved === undefined || saved === '') return { ok: false, reason: 'missing' };
  try {
    let data = JSON.parse(saved) as Record<string, unknown>;
    if (typeof data?.version !== 'number') return { ok: false, reason: 'damaged' };
    if (data.version === 1) data = fromVersion1(data);
    if (data.version === 2) data = fromVersion2(data);
    if (data.version === 3) data = fromVersion3(data);
    if (data.version === 4) data = fromVersion4(data);
    if (data.version === 5) data = fromVersion5(data);
    if (data.version !== CONFIG.saveVersion) return { ok: false, reason: 'version' };
    const savedAt = amount(data.savedAt);
    const state = gameState(withVersion6Fields((data.state ?? fail()) as Loose));
    if (state.version !== CONFIG.saveVersion) fail();
    // The Mansion must stay last.
    if (state.worldOrder[state.worldOrder.length - 1] !== 'mansion') fail();
    return { ok: true, state, savedAt, restartRace: state.progress.raceActive };
  } catch {
    return { ok: false, reason: 'damaged' };
  }
}

export interface SaveStore {
  isAvailable(): boolean;
  /** Slots are numbered from 0. */
  saveSlot(slot: number, state: GameState): WriteResult;
  loadSlot(slot: number): LoadResult | { ok: false; reason: 'unavailable' };
  slotSummary(slot: number): SlotSummary | null;
  /** Only for use after the player has confirmed. */
  eraseSlot(slot: number): WriteResult;
}

/**
 * Takes a function that returns the storage as well as the storage itself, because
 * some browsers throw just for reading window.localStorage.
 */
export function createSaveStore(
  storage: StorageLike | null | undefined | (() => StorageLike | null | undefined),
  now: () => number = Date.now,
): SaveStore {
  const get = (): StorageLike => {
    const found = typeof storage === 'function' ? storage() : storage;
    return found ?? fail();
  };
  const validSlot = (slot: number) => Number.isInteger(slot) && slot >= 0 && slot < CONFIG.save.slots;
  const keyFor = (slot: number) => `${CONFIG.save.storageKeyPrefix}${slot}`;

  const write = (slot: number, action: () => void): WriteResult => {
    if (!validSlot(slot)) return { ok: false, reason: 'badSlot' };
    try {
      action();
      return { ok: true };
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  };

  const loadSlot: SaveStore['loadSlot'] = (slot) => {
    if (!validSlot(slot)) return { ok: false, reason: 'missing' };
    try {
      return deserialize(get().getItem(keyFor(slot)));
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  };

  return {
    isAvailable() {
      try {
        const probe = `${CONFIG.save.storageKeyPrefix}probe`;
        get().setItem(probe, '1');
        get().removeItem(probe);
        return true;
      } catch {
        return false;
      }
    },
    saveSlot: (slot, state) => write(slot, () => get().setItem(keyFor(slot), serialize(state, now()))),
    loadSlot,
    slotSummary(slot) {
      const loaded = loadSlot(slot);
      if (!loaded.ok) return null;
      const { state, savedAt } = loaded;
      const date = new Date(savedAt);
      return {
        hero: state.hero,
        world: currentWorld(state),
        score: state.score,
        lives: state.lives,
        date: Number.isNaN(date.getTime()) ? '' : date.toISOString(),
      };
    },
    eraseSlot: (slot) => write(slot, () => get().removeItem(keyFor(slot))),
  };
}
