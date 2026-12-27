/**
 * A racer's jump: the hero's jump, under the game's gravity. No Phaser here, so tests and level
 * validation can read it.
 *
 * The heights run from the hero's shortest hop (jump let go at once) to a fully held jump, and the
 * fastest a jump covers ground is the hero's run speed. A short gap gets a low hop, a long one a full
 * leap; a gap the hero could not clear has no arc at all.
 */
import { CONFIG } from '../../../config';

const P = CONFIG.player;
const J = CONFIG.race.jump;

export const JUMP_LIMITS = {
  /** A fully held jump. */
  fullHeight: P.jumpSpeed ** 2 / (2 * P.gravity),
  /** Jump let go at once. */
  tapHeight: (P.jumpSpeed * P.jumpCutMultiplier) ** 2 / (2 * P.gravity),
  /** How far above a full jump a landing may still be. */
  slack: J.slackPx,
  runSpeed: P.runSpeed,
} as const;

export interface JumpArc {
  /** Sideways, take off to landing (signed). */
  dx: number;
  /** How much higher the landing is (negative: lower). */
  rise: number;
  /** The top of the jump, above the take off. */
  apex: number;
  upMs: number;
  airMs: number;
}

/** Seconds to fall this far from rest, the hero's top fall speed included. */
function fallSeconds(drop: number): number {
  const capAt = P.maxFallSpeed ** 2 / (2 * P.gravity);
  if (drop <= capAt) return Math.sqrt((2 * drop) / P.gravity);
  return P.maxFallSpeed / P.gravity + (drop - capAt) / P.maxFallSpeed;
}

/** How far something falls from rest in this many seconds. */
function fallen(seconds: number): number {
  const capS = P.maxFallSpeed / P.gravity;
  if (seconds <= capS) return (P.gravity * seconds * seconds) / 2;
  return (P.gravity * capS * capS) / 2 + P.maxFallSpeed * (seconds - capS);
}

const upSeconds = (apex: number): number => Math.sqrt((2 * apex) / P.gravity);
const airSeconds = (apex: number, rise: number): number => upSeconds(apex) + fallSeconds(apex - rise);

/** The highest apex a jump landing this much higher may have. */
const highest = (rise: number): number => Math.max(JUMP_LIMITS.fullHeight, rise);

/** The longest a hero-like jump stays in the air when it lands this much higher. */
export const longestAirMs = (rise: number): number => airSeconds(highest(rise), rise) * 1000;

/** The furthest a hero-like jump carries to a landing this much higher; 0 when it is too high to reach. */
export function longestReach(rise: number): number {
  return rise > JUMP_LIMITS.fullHeight + JUMP_LIMITS.slack ? 0 : (JUMP_LIMITS.runSpeed * longestAirMs(rise)) / 1000;
}

/** Why a hero could not make this jump, or null when they could. `dy` is in screen pixels: up is negative. */
export function jumpProblem(dx: number, dy: number): string | null {
  const rise = -dy;
  if (rise > JUMP_LIMITS.fullHeight + JUMP_LIMITS.slack) {
    return `too high (${Math.round(rise)} up, a full jump is ${Math.round(JUMP_LIMITS.fullHeight)})`;
  }
  const reach = longestReach(rise);
  return Math.abs(dx) > reach ? `too wide (${Math.round(Math.abs(dx))} across, a full jump carries ${Math.round(reach)})` : null;
}

/**
 * The arc from the take off to a landing `dx` across and `dy` down. The racer leaves at the start and
 * lands exactly on the end. An impossible jump (see jumpProblem) still lands, faster than a hero could.
 */
export function jumpArc(dx: number, dy: number): JumpArc {
  const rise = -dy;
  const top = highest(rise);
  const bottom = Math.min(top, Math.max(Math.max(0, rise) + J.clearPx, JUMP_LIMITS.tapHeight));
  const wanted = Math.abs(dx) / J.paceX;
  let low = bottom;
  let high = top;
  // Airtime grows with the apex, so halve the range until it matches the time wanted.
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (airSeconds(mid, rise) < wanted) low = mid;
    else high = mid;
  }
  const apex = airSeconds(bottom, rise) >= wanted ? bottom : airSeconds(top, rise) <= wanted ? top : high;
  return { dx, rise, apex, upMs: upSeconds(apex) * 1000, airMs: airSeconds(apex, rise) * 1000 };
}

/** Where the jumper is this long after take off: sideways from the start, and height above it. */
export function arcAt(arc: JumpArc, ms: number): { x: number; height: number } {
  if (ms <= 0) return { x: 0, height: 0 };
  if (ms >= arc.airMs) return { x: arc.dx, height: arc.rise };
  const t = ms / 1000;
  const up = arc.upMs / 1000;
  const height = t <= up ? arc.apex - (P.gravity * (up - t) ** 2) / 2 : arc.apex - fallen(t - up);
  return { x: (arc.dx * ms) / arc.airMs, height };
}
