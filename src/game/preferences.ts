/**
 * The settings this device remembers (sound, motion, Easy mode): the one place that reads and writes them.
 * Blocked or damaged storage is not an error: the choices then last until the page is closed.
 */
import { CONFIG } from '../config';
import { readPreferences, type Preferences } from '../rules/settings';

let current: Preferences | null = null;

function read(): Preferences {
  try {
    return readPreferences(JSON.parse(window.localStorage.getItem(CONFIG.audio.storageKey) ?? '{}'));
  } catch {
    return readPreferences(null);
  }
}

export function preferences(): Readonly<Preferences> {
  current ??= read();
  return current;
}

export function storePreferences(patch: Partial<Preferences>): void {
  current = { ...preferences(), ...patch };
  try {
    window.localStorage.setItem(CONFIG.audio.storageKey, JSON.stringify(current));
  } catch {
    // Blocked storage: kept in memory only.
  }
}
