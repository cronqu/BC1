import { CONFIG } from '../config';
import { spendPoints } from './points';
import type { GameState, PortalSwap, WorldId } from './types';
import { swapWorlds } from './worldOrder';

export type PortalRefusal = 'raceActive' | 'used' | 'asleep' | 'notAllowed' | 'points';

/**
 * Worlds that can be traded with the one due next. Finished worlds, the current
 * world, the world already due next and the Mansion are left out.
 */
export function portalChoices(state: GameState): WorldId[] {
  return state.worldOrder.slice(state.worldIndex + 2).filter((world) => world !== 'mansion');
}

export function isPortalAsleep(state: GameState): boolean {
  return portalChoices(state).length === 0;
}

/** The order that would result, without charging. A blocked choice leaves the order as is. */
export function previewPortal(state: GameState, chosen: WorldId): WorldId[] {
  if (!portalChoices(state).includes(chosen)) return [...state.worldOrder];
  return swapWorlds(state.worldOrder, chosen, state.worldOrder[state.worldIndex + 1]);
}

export function usePortal(
  state: GameState,
  chosen: WorldId,
): { ok: boolean; state: GameState; reason?: PortalRefusal; shortBy?: number } {
  const refuse = (reason: PortalRefusal) => ({ ok: false, state: { ...state }, reason });
  const { portal, raceActive, breakOwed } = state.progress;
  if (raceActive || breakOwed) return refuse('raceActive');
  // The config allows one use per world, so a single flag is enough.
  if (portal.used) return refuse('used');
  if (isPortalAsleep(state)) return refuse('asleep');
  if (!portalChoices(state).includes(chosen)) return refuse('notAllowed');

  const paid = spendPoints(state, CONFIG.points.portalCost);
  if (!paid.ok) return { ...refuse('points'), shortBy: paid.shortBy };

  const swap: PortalSwap = { chosen, due: state.worldOrder[state.worldIndex + 1] };
  return {
    ok: true,
    state: {
      ...paid.state,
      worldOrder: previewPortal(state, chosen),
      progress: { ...state.progress, portal: { ...portal, used: true, swap } },
    },
  };
}

export function undoPortalSwap(order: readonly WorldId[], swap: PortalSwap | null): WorldId[] {
  return swap ? swapWorlds(order, swap.chosen, swap.due) : [...order];
}
