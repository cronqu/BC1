/**
 * The one reduced motion switch: the player's choice in the settings, else what the device asks.
 * Whatever moves for show asks here each time, so a change applies at once.
 */
import { effectiveReducedMotion } from '../rules/settings';
import { preferences } from './preferences';

export const motion = {
  /** Development hook: reduced motion without touching the stored choice. */
  forced: false,
};

let query: MediaQueryList | null = null;

function deviceAsks(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  query ??= window.matchMedia('(prefers-reduced-motion: reduce)');
  return query.matches;
}

export function reducedMotion(): boolean {
  return motion.forced || effectiveReducedMotion(preferences().reducedMotion, deviceAsks());
}

/** A small showy movement, or none of it with reduced motion on. */
export const calm = (amount: number): number => (reducedMotion() ? 0 : amount);
