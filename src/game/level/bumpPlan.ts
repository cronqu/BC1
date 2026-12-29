/** Which way a bumped hero hops, kept away from pits and hazards. No Phaser here, so tests can read it. */
import { CONFIG } from '../../config';
import type { LevelData, Rect } from '../../levels/types';

/** How far a full hop carries the hero, sideways. */
export const hopDistance = (): number => (CONFIG.bump.hopSpeed * 2 * CONFIG.bump.hopJumpSpeed) / CONFIG.player.gravity;

/**
 * The sideways speed of the hop back from a helper at `helperX`: away from it, or straight up (0) when
 * there is no ground to land on that way, or something there would hurt.
 */
export function hopSpeedAway(level: LevelData, x: number, feetY: number, helperX: number): number {
  const away = x < helperX ? -1 : 1;
  const land = x + away * (hopDistance() + CONFIG.player.width);
  const ground = [...level.platforms, ...level.oneWay].some((p) => land >= p.x && land <= p.x + p.w && p.y >= feetY - 2 && p.y - feetY < 60);
  const harm = (r: Rect): boolean => land > r.x - CONFIG.player.width && land < r.x + r.w + CONFIG.player.width && Math.abs(r.y + r.h - feetY) < 60;
  const sand = (level.quicksand ?? []).some((q) => land > q.x && land < q.x + q.w && Math.abs(q.y - feetY) < 60);
  return ground && !level.hazards.some(harm) && !sand ? away * CONFIG.bump.hopSpeed : 0;
}
