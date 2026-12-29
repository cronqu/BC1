/**
 * A ghost's round: faded, then a tell, then solid, then fading out again. Only a solid ghost can bump.
 * A lit lantern holds a ghost faded. No Phaser here, so tests and the level checker can read it.
 */
import { CONFIG } from '../../config';
import type { GhostData, LevelData, Rect } from '../../levels/types';
import { lanternLight, type Light } from './darkPlan';

export type GhostPhase = 'hidden' | 'tell' | 'solid' | 'fading' | 'held';

export interface GhostClock {
  phase: GhostPhase;
  /** Time left in this phase. A held ghost waits for as long as the light does. */
  leftMs: number;
}

export function startClock(g: GhostData): GhostClock {
  return { phase: 'hidden', leftMs: (g.hiddenMs ?? CONFIG.ghosts.hiddenMs) + (g.offsetMs ?? 0) };
}

/**
 * Moves a ghost's round on. `held` is true while a lantern's light is on it. Every way into "solid"
 * goes through a whole tell, also after leaving a light.
 */
export function stepClock(clock: GhostClock, ms: number, g: GhostData, held: boolean, tellMs: number = CONFIG.ghosts.tellMs): GhostClock {
  const G = CONFIG.ghosts;
  if (held) return { phase: 'held', leftMs: 0 };
  if (clock.phase === 'held') return { phase: 'hidden', leftMs: G.releaseMs };
  const leftMs = clock.leftMs - ms;
  if (leftMs > 0) return { phase: clock.phase, leftMs };
  if (clock.phase === 'hidden') return { phase: 'tell', leftMs: tellMs };
  if (clock.phase === 'tell') return { phase: 'solid', leftMs: g.visibleMs ?? G.visibleMs };
  if (clock.phase === 'solid') return { phase: 'fading', leftMs: G.fadeMs };
  return { phase: 'hidden', leftMs: g.hiddenMs ?? G.hiddenMs };
}

export const pathLength = (g: GhostData): number => Math.hypot((g.toX ?? g.x) - g.x, (g.toY ?? g.y) - g.y);

/** Where a ghost is after travelling this far, to and fro. `y` is the ground under it. */
export function pathPoint(g: GhostData, travelled: number): { x: number; y: number; facing: 1 | -1 } {
  const length = pathLength(g);
  if (length === 0) return { x: g.x, y: g.y, facing: -1 };
  const round = travelled % (length * 2);
  const back = round > length;
  const k = (back ? length * 2 - round : round) / length;
  const right = (g.toX ?? g.x) >= g.x;
  return { x: g.x + ((g.toX ?? g.x) - g.x) * k, y: g.y + ((g.toY ?? g.y) - g.y) * k, facing: right !== back ? 1 : -1 };
}

/** The area a solid ghost bumps in. */
export function ghostBox(x: number, groundY: number): Rect {
  const { width, height, lift } = CONFIG.ghosts;
  return { x: x - width / 2, y: groundY - lift - height, w: width, h: height };
}

/** True when any part of a ghost here would be in one of these lantern lights. */
export function lanternHolds(x: number, groundY: number, lights: readonly Light[]): boolean {
  const { width, height, lift } = CONFIG.ghosts;
  const y = groundY - lift - height / 2;
  return lights.some((l) => Math.hypot(x - l.x, y - l.y) < l.radius + width / 2);
}

/**
 * True when this ghost can ever be solid touching a hero standing at (x, feetY). Only lanterns lit from
 * the start are counted on, since the others may still be dark.
 */
export function ghostReaches(level: LevelData, g: GhostData, x: number, feetY: number): boolean {
  // Most ghosts are nowhere near: the level asks this every step.
  const near = CONFIG.ghosts.width + CONFIG.player.width + CONFIG.ghosts.reachMargin;
  if (x < Math.min(g.x, g.toX ?? g.x) - near || x > Math.max(g.x, g.toX ?? g.x) + near) return false;
  const lit = (level.dark?.lanterns ?? []).filter((l) => l.lit !== false).map(lanternLight);
  const { width: heroW, height: heroH } = CONFIG.player;
  const margin = CONFIG.ghosts.reachMargin;
  const length = pathLength(g);
  const steps = Math.max(1, Math.ceil(length / 4));
  for (let i = 0; i <= steps; i++) {
    const at = pathPoint(g, (length * i) / steps);
    const box = ghostBox(at.x, at.y);
    const touches =
      x + heroW / 2 + margin > box.x && x - heroW / 2 - margin < box.x + box.w && feetY > box.y && feetY - heroH < box.y + box.h;
    if (touches && !lanternHolds(at.x, at.y, lit)) return true;
  }
  return false;
}
