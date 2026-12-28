/**
 * The break's "hands off" rule: a session's clock runs only while the device is left alone. A touch, a press,
 * a key or a real movement of the mouse stops it, and it starts again after a short quiet. Time can only be
 * held back by this, never added. No Phaser here, so tests can read it.
 */
import { CONFIG } from '../config';

export type DeviceInput =
  /** A finger, mouse button or key went down (or a key is repeating). */
  | { kind: 'down'; id: string }
  | { kind: 'up'; id: string }
  /** The mouse is here now. */
  | { kind: 'move'; x: number; y: number }
  /** A nudge with nothing held, like the mouse wheel. */
  | { kind: 'nudge' }
  /** The page lost its focus, so no release will come for anything held. */
  | { kind: 'releaseAll' };

export interface HandsOff {
  held: readonly string[];
  /** Quiet still needed before the clock runs. */
  quietMs: number;
  /** Where the mouse was last counted from. */
  mouse: { x: number; y: number } | null;
}

export const newHandsOff = (): HandsOff => ({ held: [], quietMs: 0, mouse: null });

export const handsBusy = (state: HandsOff): boolean => state.held.length > 0 || state.quietMs > 0;

export interface HandsRule {
  enabled: boolean;
  resumeAfterMs: number;
  mouseMovePx: number;
}

export function handsInput(state: HandsOff, input: DeviceInput, rule: HandsRule = CONFIG.breaks.handsOff): HandsOff {
  if (!rule.enabled) return state;
  const stirred = { ...state, quietMs: rule.resumeAfterMs };
  switch (input.kind) {
    case 'down':
      return { ...stirred, held: state.held.includes(input.id) ? state.held : [...state.held, input.id] };
    case 'up':
      // A release of something pressed before the clock started (the choice itself) is not a touch.
      return state.held.includes(input.id) ? { ...stirred, held: state.held.filter((id) => id !== input.id) } : state;
    case 'nudge':
      return stirred;
    case 'releaseAll':
      return state.held.length > 0 ? { ...stirred, held: [] } : state;
    case 'move': {
      const mouse = { x: input.x, y: input.y };
      if (!state.mouse) return { ...state, mouse };
      return Math.hypot(mouse.x - state.mouse.x, mouse.y - state.mouse.y) > rule.mouseMovePx ? { ...stirred, mouse } : state;
    }
  }
}

/** `ms` have gone by: how much of it the session's clock may count. */
export function handsPass(state: HandsOff, ms: number): { state: HandsOff; counted: number } {
  if (!(ms > 0) || state.held.length > 0) return { state, counted: 0 };
  const waited = Math.min(state.quietMs, ms);
  return { state: { ...state, quietMs: state.quietMs - waited }, counted: ms - waited };
}
