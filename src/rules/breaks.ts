/**
 * The get-ready break: once a world is completed, the thief race waits until the player has done one (move,
 * water, bathroom or fresh air). Which moves the hero leads, the session's clock, the owed flag and the tennis
 * ball for Maya that the break gives. No Phaser here, so tests can read it.
 */
import { CONFIG } from '../config';
import type { Rng } from './random';
import type { BreakHistory, GameState } from './types';

export type BreakChoice = 'move' | 'water' | 'bathroom' | 'air';
export const BREAK_CHOICES: readonly BreakChoice[] = ['move', 'water', 'bathroom', 'air'];

export type MoveGroup = 'eyes' | 'neck' | 'hands' | 'body';
/** The order the four moves of a Move break are led in. */
export const MOVE_GROUPS: readonly MoveGroup[] = ['eyes', 'neck', 'hands', 'body'];
/** Where the one stand-up-and-stretch move before water, bathroom or fresh air comes from. */
export const LEAD_GROUP: MoveGroup = 'body';

export interface MoveRef {
  id: string;
  group: MoveGroup;
  /** How long it is led, where that is not CONFIG.breaks.moveMs. */
  ms?: number;
}

// ----- Which moves -----

/**
 * One move from each group asked for. None from the last break comes again, and every move in a group is used
 * before any of that group repeats. `rng` returns 0 (included) to 1 (not included).
 */
export function pickMoves(
  moves: readonly MoveRef[],
  groups: readonly MoveGroup[],
  history: BreakHistory,
  rng: Rng,
): { picked: string[]; history: BreakHistory } {
  const picked: string[] = [];
  let used = [...history.used];
  for (const group of groups) {
    const all = moves.filter((m) => m.group === group).map((m) => m.id);
    if (all.length === 0) continue;
    // Every move of the group has had its turn: the group starts again.
    if (all.every((id) => used.includes(id))) used = used.filter((id) => !all.includes(id));
    const fresh = all.filter((id) => !used.includes(id));
    const notJustDone = fresh.filter((id) => !history.last.includes(id));
    const from = notJustDone.length > 0 ? notJustDone : fresh;
    const id = from[Math.min(from.length - 1, Math.max(0, Math.floor(rng() * from.length)))];
    picked.push(id);
    used.push(id);
  }
  return { picked, history: { last: [...picked], used } };
}

/** The moves of one break: four for Move, one to stand up with for the others. */
export function pickBreak(choice: BreakChoice, moves: readonly MoveRef[], history: BreakHistory, rng: Rng): ReturnType<typeof pickMoves> {
  return pickMoves(moves, choice === 'move' ? MOVE_GROUPS : [LEAD_GROUP], history, rng);
}

// ----- The session's clock -----

/**
 * `safety`: the hero's one line before the first move. `move`: the hero leads a move. `show`: pictures of what
 * to do. `wait`: "See you soon!". `show` and `wait` are time away from the device, so they count on while the
 * screen is off.
 */
export interface BreakStep {
  kind: 'safety' | 'move' | 'show' | 'wait';
  moveId?: string;
  ms: number;
}

/** Time away: it counts with the screen off. The rest only counts while it can be seen. */
export const isAway = (step: BreakStep): boolean => step.kind === 'show' || step.kind === 'wait';

/** The session for a choice, leading these moves (four for Move, one for the others). */
export function breakSteps(choice: BreakChoice, moves: readonly Pick<MoveRef, 'id' | 'ms'>[], times = CONFIG.breaks): BreakStep[] {
  const safety: BreakStep = { kind: 'safety', ms: times.safetyMs };
  const led: BreakStep[] = moves.map((m) => ({ kind: 'move', moveId: m.id, ms: m.ms ?? times.moveMs }));
  if (choice === 'move') return [safety, ...led];
  const show = Math.min(times.showMs[choice], times.awayMs[choice]);
  return [safety, ...led.slice(0, 1), { kind: 'show', ms: show }, { kind: 'wait', ms: times.awayMs[choice] - show }];
}

export interface BreakTimer {
  step: number;
  /** Time counted in this step. */
  ms: number;
}

export const newBreakTimer = (): BreakTimer => ({ step: 0, ms: 0 });

export const breakTimeUp = (timer: BreakTimer, steps: readonly BreakStep[]): boolean => timer.step >= steps.length;

/**
 * Moves the clock on by time that counts (rules/handsOff.ts holds back the rest). Time left over goes into the
 * next step, except that no move is ever entered part done: a long gap can end one step, never run through the
 * moves that follow.
 */
export function advanceBreak(timer: BreakTimer, steps: readonly BreakStep[], ms: number): BreakTimer {
  if (!(ms > 0)) return timer;
  let { step } = timer;
  let spent = timer.ms + ms;
  while (step < steps.length && spent >= steps[step].ms) {
    spent -= steps[step].ms;
    step += 1;
    if (steps[step]?.kind === 'move') spent = 0;
  }
  return { step, ms: step < steps.length ? spent : 0 };
}

// ----- Owed -----

/** The thief race has been called: the break comes first. */
export function oweBreak(state: GameState): GameState {
  return { ...state, progress: { ...state.progress, breakOwed: true } };
}

/** These moves have been led: the next break, or the next try at this one, takes others. */
export function rememberMoves(state: GameState, history: BreakHistory): GameState {
  return { ...state, breaks: { last: [...history.last], used: [...history.used] } };
}

/** The break is done: nothing owed, its moves remembered, and one tennis ball for the next world (never two). */
export function finishBreak(state: GameState, history: BreakHistory): GameState {
  return {
    ...rememberMoves(state, history),
    progress: { ...state.progress, breakOwed: false },
    ball: Math.min(state.worldIndex, CONFIG.worlds.defaultOrder.length - 1),
  };
}

// ----- The tennis ball -----

/** As a ride starts: a ball earned in an earlier world is used up on it. */
export function useBallForRide(state: GameState): GameState {
  const riding = (state.progress.companionMs ?? 0) > 0;
  if (!riding || state.ball === null || state.worldIndex <= state.ball) return state;
  return { ...state, ball: null, progress: { ...state.progress, ballRide: true } };
}

/**
 * The launch speed for a jump with the ball: `times` as high as the normal jump from the same ground
 * (height goes with the square of the speed). `room` is how far the feet may rise, so that Maya stays in
 * view: it can shorten the high jump, never the normal one.
 */
export function ballJumpSpeed(
  normalSpeed: number,
  room: number = Infinity,
  times: number = CONFIG.companion.ball.jumpHeightTimes,
  gravity: number = CONFIG.player.gravity,
): number {
  const fits = Math.sqrt(2 * gravity * Math.max(0, room));
  return Math.max(normalSpeed, Math.min(normalSpeed * Math.sqrt(times), fits));
}
