/** Decides whether a spot is a fair place to come back to. Only still, solid ground counts. */
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { ghostReaches } from './ghostPlan';

export function isSafeSpot(level: LevelData, x: number, y: number): boolean {
  const P = CONFIG.player;
  // Bridges, crumbling ice, moving and swinging platforms and ladder tops are not listed, so never count.
  const solid = [...level.platforms, ...level.oneWay].some(
    (p) => Math.abs(p.y - y) < 2 && x >= p.x + P.safeGroundEdgeMargin && x <= p.x + p.w - P.safeGroundEdgeMargin,
  );
  if (!solid) return false;
  const near = (left: number, right: number, at: number, margin: number): boolean =>
    x > left - margin && x < right + margin && Math.abs(at - y) < 80;
  const hazard = level.hazards.some((h) => near(h.x, h.x + h.w, h.y + h.h, P.safeGroundHazardMargin));
  const half = CONFIG.trap.burstWidth / 2;
  const trap = (level.traps ?? []).some((t) =>
    near(t.x - half, t.x + half, t.kind === 'icicle' ? (t.floorY ?? t.y) : t.y, P.safeGroundHazardMargin),
  );
  // Keep clear of a helper's whole route, not only where it is right now.
  const helper = level.helpers.some((h) => near(h.x1, h.x2, h.y, P.safeGroundHelperMargin));
  // Quicksand is never safe, and neither is its rim.
  const sand = (level.quicksand ?? []).some((q) => near(q.x, q.x + q.w, q.y, P.safeGroundEdgeMargin));
  // Nor anywhere a ghost can turn solid on top of the hero.
  const ghost = (level.ghosts ?? []).some((g) => ghostReaches(level, g, x, y));
  return !hazard && !trap && !helper && !sand && !ghost;
}
