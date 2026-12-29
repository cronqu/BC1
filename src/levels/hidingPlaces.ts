/** Where Maya can hide in a level. */
import type { HidingSpot } from '../rules/companion';
import type { LevelData } from './types';

/**
 * Every hiding place in this level, or none. Their order is the number a visit saves: 0 is `companion`, the
 * furthest along the route, and the others follow from the start of the route.
 */
export function hidingPlaces(level: Pick<LevelData, 'companion' | 'companionElsewhere'>): HidingSpot[] {
  return level.companion ? [level.companion, ...(level.companionElsewhere ?? [])] : [];
}
