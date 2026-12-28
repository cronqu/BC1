/**
 * The rules of the moving ladders (sliding and rolling up) and of easy ladders (stepping off and climbing
 * down without being exact). No Phaser here, so tests and the level checks can read it.
 */
import { CONFIG } from '../../config';
import type { LadderData, Rect, RetractingLadderData, SlidingLadderData } from '../../levels/types';
import { eased } from '../../rules/easyMode';

export type WhenOccupied = 'wait' | 'drop';

/** Where a ladder stands: its centre and its two ends. */
export interface LadderPose {
  x: number;
  topY: number;
  bottomY: number;
}

// ----- Sliding -----

export const slideTimes = (d: SlidingLadderData) => {
  const travel = d.travelMs ?? CONFIG.ladders.travelMs;
  const pause = d.pauseMs ?? CONFIG.ladders.pauseMs;
  return { travel, pause, cycle: 2 * (travel + pause) };
};

/** The ladder's two stops: where it starts, and the far position. */
export function slideStops(d: SlidingLadderData): [LadderPose, LadderPose] {
  const dy = (d.toTopY ?? d.topY) - d.topY;
  return [
    { x: d.x, topY: d.topY, bottomY: d.bottomY },
    { x: d.toX ?? d.x, topY: d.topY + dy, bottomY: d.bottomY + dy },
  ];
}

export interface SlidePose extends LadderPose {
  moving: boolean;
  msToNext: number; // until it sets off, or until it arrives
}

/** Where a sliding ladder is at a time: it rests at each end and glides gently between. */
export function slidePose(d: SlidingLadderData, timeMs: number): SlidePose {
  const { travel, pause, cycle } = slideTimes(d);
  const t = (((timeMs + (d.phaseMs ?? 0)) % cycle) + cycle) % cycle;
  let k: number;
  let moving = false;
  let msToNext: number;
  if (t < pause) [k, msToNext] = [0, pause - t];
  else if (t < pause + travel) [k, msToNext, moving] = [(t - pause) / travel, pause + travel - t, true];
  else if (t < 2 * pause + travel) [k, msToNext] = [1, 2 * pause + travel - t];
  else [k, msToNext, moving] = [1 - (t - 2 * pause - travel) / travel, cycle - t, true];
  const soft = k * k * (3 - 2 * k); // starts and stops without a jerk
  const [a, b] = slideStops(d);
  const mix = (from: number, to: number): number => from + (to - from) * soft;
  return { x: mix(a.x, b.x), topY: mix(a.topY, b.topY), bottomY: mix(a.bottomY, b.bottomY), moving, msToNext };
}

// ----- Rolling up -----

export type RollPhase = 'out' | 'warn' | 'waiting' | 'away';

export interface RollState {
  phase: RollPhase;
  ms: number; // time spent in this phase
}

export const rollTimes = (d: RetractingLadderData, easy = false) => ({
  out: d.outMs ?? CONFIG.ladders.outMs,
  warn: eased(d.warnMs ?? CONFIG.ladders.warnMs, CONFIG.ladders.easyWarnMultiplier, easy),
  away: d.awayMs ?? CONFIG.ladders.awayMs,
});

/** What happened in a step: the warning began, it rolled up (with or without the hero), it came back. */
export type RollEvent = 'warn' | 'roll' | 'drop' | 'wait' | 'back' | null;

/**
 * One step of a rolling ladder: out, then the warning, then away. A ladder the hero is on waits (or, with
 * 'drop', rolls up all the same). Once the hero is off a waiting ladder, it warns afresh.
 */
export function rollStep(
  state: RollState,
  dtMs: number,
  times: { out: number; warn: number; away: number },
  occupied: boolean,
  mode: WhenOccupied,
): { state: RollState; event: RollEvent } {
  const ms = state.ms + dtMs;
  const to = (phase: RollPhase, event: RollEvent) => ({ state: { phase, ms: 0 }, event });
  switch (state.phase) {
    case 'out':
      return ms >= times.out ? to('warn', 'warn') : { state: { phase: 'out', ms }, event: null };
    case 'warn':
      if (ms < times.warn) return { state: { phase: 'warn', ms }, event: null };
      if (!occupied) return to('away', 'roll');
      return mode === 'drop' ? to('away', 'drop') : to('waiting', 'wait');
    case 'waiting':
      if (!occupied) return to('warn', 'warn');
      return mode === 'drop' ? to('away', 'drop') : { state: { phase: 'waiting', ms }, event: null };
    case 'away':
      return ms >= times.away ? to('out', 'back') : { state: { phase: 'away', ms }, event: null };
  }
}

/** Where the cycle is when the level starts: `phaseMs` of the way through it. */
export function rollStart(d: RetractingLadderData): RollState {
  const t = rollTimes(d);
  const cycle = t.out + t.warn + t.away;
  const at = (((d.phaseMs ?? 0) % cycle) + cycle) % cycle;
  if (at < t.out) return { phase: 'out', ms: at };
  if (at < t.out + t.warn) return { phase: 'warn', ms: at - t.out };
  return { phase: 'away', ms: at - t.out - t.warn };
}

// ----- Ledges -----

/** How far a ladder's centre is to the side of a ledge: 0 when the ledge is under or over it. */
const sideGap = (ledge: Rect, x: number): number => Math.max(ledge.x - x, x - (ledge.x + ledge.w), 0);

/** A still ledge the hero can step to from a ladder standing here: level with its top or its foot, close by. */
export function ledgeAtStop(ledges: readonly Rect[], at: LadderPose): Rect | undefined {
  return ledges.find(
    (p) => (Math.abs(p.y - at.topY) <= 2 || Math.abs(p.y - at.bottomY) <= 2) && sideGap(p, at.x) <= CONFIG.ladders.stopReachPx,
  );
}

/** True when a ledge holds up a hero standing at (x, y). */
export function ledgeUnderFoot(ledges: readonly Rect[], x: number, y: number): boolean {
  const half = CONFIG.player.width / 2;
  return ledges.some((p) => Math.abs(p.y - y) <= 3 && x + half > p.x && x - half < p.x + p.w);
}

/**
 * Easy ladders: pressing sideways on a ladder next to a ledge about level with the feet steps onto it.
 * Returns where the hero's feet go, or null when there is nothing to step to on that side.
 */
export function stepOffSpot(ledges: readonly Rect[], x: number, feetY: number, dir: 1 | -1): { x: number; y: number } | null {
  const { stepSnapPx, stepReachPx } = CONFIG.ladders;
  const half = CONFIG.player.width / 2;
  let best: { x: number; y: number } | null = null;
  for (const p of ledges) {
    if (Math.abs(p.y - feetY) > stepSnapPx) continue;
    // The ledge must reach past the hero on the side they press.
    const past = dir > 0 ? p.x + p.w - x : x - p.x;
    const gap = dir > 0 ? p.x - x : x - (p.x + p.w);
    if (past <= 0 || gap > stepReachPx) continue;
    // A few pixels on to the ledge when it starts beside the ladder.
    const on = dir > 0 ? Math.max(x, p.x - half + 6) : Math.min(x, p.x + p.w + half - 6);
    if (!best || Math.abs(p.y - feetY) < Math.abs(best.y - feetY)) best = { x: on, y: p.y };
  }
  return best;
}

// ----- For the level checks -----

/** Everywhere a hero on a moving ladder can be: the ladder's whole sweep, as wide and tall as they are. */
export function riderSweep(stops: readonly LadderPose[]): Rect {
  const { width, height } = CONFIG.player;
  const left = Math.min(...stops.map((s) => s.x)) - width / 2;
  const right = Math.max(...stops.map((s) => s.x)) + width / 2;
  const top = Math.min(...stops.map((s) => s.topY)) - height;
  const bottom = Math.max(...stops.map((s) => s.bottomY));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * True when a straight climb from (x, y0) to (x, y1) goes up a moving ladder rather than a fixed one.
 * Racers must never do that: the ladder would not be there for them.
 */
export function climbsMovingLadder(
  x: number,
  y0: number,
  y1: number,
  moving: readonly (readonly LadderPose[])[],
  fixed: readonly LadderData[],
): boolean {
  const reach = CONFIG.player.ladderGrabDistance;
  const [low, high] = [Math.min(y0, y1), Math.max(y0, y1)];
  if (fixed.some((l) => Math.abs(l.x - x) <= reach && low >= l.topY - 2 && high <= l.bottomY + 2)) return false;
  return moving.some((stops) => {
    const left = Math.min(...stops.map((s) => s.x)) - reach;
    const right = Math.max(...stops.map((s) => s.x)) + reach;
    const top = Math.min(...stops.map((s) => s.topY));
    const bottom = Math.max(...stops.map((s) => s.bottomY));
    return x >= left && x <= right && Math.min(high, bottom) - Math.max(low, top) > 4;
  });
}
