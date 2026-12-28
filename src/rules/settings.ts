/**
 * The player's settings: sound, motion and Easy mode. Stored values are read one by one, so a damaged
 * entry loses only itself. The device keeps them between games, and every save carries them too.
 */
import { CONFIG } from '../config';

export interface GameSettings {
  musicVolume: number;
  effectsVolume: number;
  muted: boolean;
  /** Null until the player chooses: until then the device's own wish is followed. */
  reducedMotion: boolean | null;
  /** The get-ready break ends with a grown-up's held "Yes" (game/scenes/BreakScene.ts). */
  grownUpCheck: boolean;
}

/** What this device remembers between games. A save keeps Easy mode with the game itself. */
export interface Preferences extends GameSettings {
  easyMode: boolean;
}

export function defaultPreferences(): Preferences {
  const { musicVolume, effectsVolume } = CONFIG.audio;
  return { musicVolume, effectsVolume, muted: false, reducedMotion: null, grownUpCheck: true, easyMode: false };
}

export function readPreferences(raw: unknown): Preferences {
  const out = defaultPreferences();
  if (typeof raw !== 'object' || raw === null) return out;
  const from = raw as Record<string, unknown>;
  for (const key of ['musicVolume', 'effectsVolume'] as const) {
    const value = from[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = Math.min(1, Math.max(0, value));
  }
  if (typeof from.muted === 'boolean') out.muted = from.muted;
  if (typeof from.reducedMotion === 'boolean') out.reducedMotion = from.reducedMotion;
  if (typeof from.grownUpCheck === 'boolean') out.grownUpCheck = from.grownUpCheck;
  if (typeof from.easyMode === 'boolean') out.easyMode = from.easyMode;
  return out;
}

export function gameSettings({ musicVolume, effectsVolume, muted, reducedMotion, grownUpCheck }: GameSettings): GameSettings {
  return { musicVolume, effectsVolume, muted, reducedMotion, grownUpCheck };
}

/** The player's own choice wins; before there is one, the device's wish does. */
export function effectiveReducedMotion(choice: boolean | null, deviceAsks: boolean): boolean {
  return choice ?? deviceAsks;
}

/**
 * Which settings apply when a saved game is opened: the save's own, but anything changed since the last
 * game (on the title screen) wins. A save from before settings keeps what the device has.
 */
export function settingsOnLoad(
  saved: GameSettings | null,
  savedEasyMode: boolean,
  device: Preferences,
  changed: Partial<Preferences>,
): Preferences {
  return { ...gameSettings(saved ?? device), easyMode: savedEasyMode, ...changed };
}
