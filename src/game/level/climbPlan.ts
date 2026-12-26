/**
 * The rules of safe climbing: which ledge the hero goes back to, and when a fall is long enough to catch.
 * No Phaser here, so tests can read it.
 */
import { CONFIG } from '../../config';
import type { ClimbData, LevelData } from '../../levels/types';
import { isSafeSpot } from './safeGround';

export interface Spot {
  x: number;
  y: number; // feet
}

/** The climb settings of a level, or null where falls are left alone. Races are climbs unless they say not. */
export function climbOf(level: LevelData): ClimbData | null {
  if (level.climb === false) return null;
  if (level.climb) return level.climb === true ? {} : level.climb;
  return level.kind === 'thiefRace' || level.kind === 'openingRace' ? {} : null;
}

/** True where the rescue works: the whole level, or within one of its zones (from side to side). */
export function inClimb(climb: ClimbData, x: number): boolean {
  return !climb.zones || climb.zones.some((z) => x >= z.x && x <= z.x + z.w);
}

export interface Climber {
  /** The highest safe ledge reached in this climb. */
  best: Spot | null;
  /** The height the hero last stood, hung on a ladder or rode at: where a fall starts from. */
  support: number;
}

export const freshClimber = (support: number): Climber => ({ best: null, support });

export interface ClimbStep {
  x: number;
  feetY: number;
  vy: number;
  onGround: boolean;
  onLadder: boolean;
  riding: boolean; // on a moving or swinging platform
}

/** Takes in one physics step. Standing on safe ground at least as high as before moves the best ledge there. */
export function follow(level: LevelData, climb: ClimbData, was: Climber, who: ClimbStep): Climber {
  if (!inClimb(climb, who.x)) return freshClimber(who.feetY);
  const held = who.onGround || who.onLadder || who.riding;
  const support = held ? who.feetY : was.support;
  let best = was.best;
  if (who.onGround && !who.riding && !who.onLadder && (!best || who.feetY <= best.y + 2) && isSafeSpot(level, who.x, who.feetY)) {
    best = { x: who.x, y: who.feetY };
  }
  return { best, support };
}

/**
 * True when the hero is falling and has dropped too far below the best ledge. A fall that started far
 * below it already (after climbing down on purpose) is left alone.
 */
export function shouldRescue(climb: ClimbData, now: Climber, who: ClimbStep): boolean {
  if (!now.best || who.onGround || who.onLadder || who.riding || who.vy <= 0) return false;
  const floor = now.best.y + (climb.fallPx ?? CONFIG.climb.rescueFallPx);
  return who.feetY > floor && now.support <= floor;
}

/** Where the hero is put back: the best ledge, a little in from its ends so they do not walk straight off. */
export function returnSpot(level: LevelData, best: Spot): Spot {
  const ledge = [...level.platforms, ...level.oneWay].find(
    (p) => Math.abs(p.y - best.y) < 2 && best.x >= p.x && best.x <= p.x + p.w,
  );
  if (!ledge) return { ...best };
  const inset = Math.min(CONFIG.climb.ledgeInset, ledge.w / 2);
  const x = Math.min(ledge.x + ledge.w - inset, Math.max(ledge.x + inset, best.x));
  return isSafeSpot(level, x, best.y) ? { x, y: best.y } : { ...best };
}

/** The bubble's way from where it caught the hero to the ledge. `t` runs from 0 to 1. */
export function floatPoint(from: Spot, to: Spot, t: number): Spot {
  const k = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; // ease in and out
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * CONFIG.climb.floatArcPx };
}
