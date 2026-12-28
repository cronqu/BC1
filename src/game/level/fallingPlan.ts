/** The rules of gliding levels' drops: where the view goes and what the top edge does. No Phaser here, so tests can read it. */
import { CONFIG } from '../../config';
import type { DropData, LevelData } from '../../levels/types';
import { eased } from '../../rules/easyMode';

const F = CONFIG.falling;

/** True for a point inside the shaft. The ledges it starts from and lands on are outside. */
export const insideDrop = (drop: DropData, x: number, y: number): boolean =>
  x >= drop.x && x <= drop.x + drop.w && y > drop.y && y < drop.y + drop.h;

export const dropHolding = (drops: DropData[], x: number, y: number): DropData | null =>
  drops.find((d) => insideDrop(d, x, y)) ?? null;

/** The drop the hero has just fallen into. `done` drops were landed and wait until the hero is above them again. */
export function dropEntered(drops: DropData[], x: number, feetY: number, done: ReadonlySet<string>): DropData | null {
  return (
    drops.find(
      (d) => !done.has(d.id) && x >= d.x && x <= d.x + d.w && feetY > d.y + F.enterPx && feetY < d.y + d.h - F.rearmPx,
    ) ?? null
  );
}

/** Where the normal camera rests with the hero standing on the landing ledge: the scrolling ends here. */
export function endScroll(drop: DropData, viewH: number, levelH: number): number {
  return Math.min(Math.max(0, drop.y + drop.h - viewH * CONFIG.camera.feetAt), Math.max(0, levelH - viewH));
}

/** The view's top when a drop starts: where it already is, but with the hero well inside it. */
export function startScroll(cameraY: number, feetY: number, viewH: number, levelH: number): number {
  const low = feetY - (viewH - F.bottomMargin);
  const high = feetY - viewH * F.followFeetAt;
  return Math.min(Math.max(0, levelH - viewH), Math.max(0, Math.min(high, Math.max(low, cameraY))));
}

export function scrollSpeed(drop: DropData, reduced: boolean, easy = false): number {
  return eased(F.scrollSpeed * (drop.speed ?? 1) * (reduced ? F.reducedMotionSpeedFactor : 1), F.easySpeedFactor, easy);
}

export interface ScrollStep {
  scroll: number; // the view's top now
  dt: number; // seconds
  speed: number;
  end: number;
  feetY: number;
  viewH: number;
  levelH: number;
}

/**
 * The view's next top. It goes down at least at the scroll speed, catches up when the hero falls faster,
 * stops at the end, never lets the hero out of the bottom and never goes back up.
 */
export function nextScroll({ scroll, dt, speed, end, feetY, viewH, levelH }: ScrollStep): number {
  let next = scroll + speed * dt;
  const want = feetY - viewH * F.followFeetAt;
  if (want > next) next = Math.max(next, scroll + (want - scroll) * (1 - Math.exp(-CONFIG.camera.followPerSecond * dt)));
  next = Math.min(next, end);
  next = Math.max(next, feetY - (viewH - F.bottomMargin));
  next = Math.min(next, Math.max(0, levelH - viewH));
  return Math.max(next, scroll);
}

/** How far the hero's head is below the line where the top edge catches. Zero or less: caught. */
export const headRoom = (feetY: number, scroll: number): number => feetY - CONFIG.player.height - (scroll + F.topEdgePx);

/** Whether a safe spot is far enough inside the view to come back to without starting the drop again. */
export function stillInView(drop: DropData, spot: { x: number; y: number }, scroll: number, viewH: number): boolean {
  return (
    spot.y > drop.y && // the ledge at the top counts as a fresh start
    spot.y <= drop.y + drop.h &&
    headRoom(spot.y, scroll) >= F.respawnHeadroomPx &&
    spot.y <= scroll + viewH - F.bottomMargin
  );
}

/** A saved spot inside a drop becomes the top of that drop, so loading never starts in mid-shaft. */
export function startSpot(level: LevelData, spot: { x: number; y: number }): { x: number; y: number } {
  return dropHolding(level.drops ?? [], spot.x, spot.y)?.restart ?? spot;
}
