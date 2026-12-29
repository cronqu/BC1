import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { BREAK_MOVES, breakMove } from '../src/data/breakMoves';
import { hasPose, poseAt, stillPoseAt } from '../src/game/art/breakPoses';
import {
  BREAK_CHOICES, MOVE_GROUPS, advanceBreak, ballJumpSpeed, breakSteps, breakTimeUp, completeWorld, deserialize, finishBreak,
  newBreakTimer, oweBreak, pickBreak, pickMoves, rememberMoves, restartWorldAfterGameOver, serialize, startRace, startRide, useBallForRide,
  type BreakHistory, type GameState,
} from '../src/rules';
import { game, seeded } from './helpers';

const NONE: BreakHistory = { last: [], used: [] };
const idsOf = (group: string) => BREAK_MOVES.filter((m) => m.group === group).map((m) => m.id);

describe('the moves', () => {
  it('have their own ids and poses, two or more in every group so that they can differ', () => {
    expect(new Set(BREAK_MOVES.map((m) => m.id)).size).toBe(BREAK_MOVES.length);
    for (const group of MOVE_GROUPS) expect(idsOf(group).length).toBeGreaterThanOrEqual(2);
    for (const move of BREAK_MOVES) expect(hasPose(move.pose), move.id).toBe(true);
  });

  it('are three for the eyes and four in each other group', () => {
    expect(MOVE_GROUPS.map((g) => idsOf(g).length)).toEqual([3, 4, 4, 4]);
  });

  it('are each led for their own time, 13 s unless the move says otherwise', () => {
    expect(breakMove('farLook').ms).toBe(20_000);
    for (const move of BREAK_MOVES.filter((m) => m.id !== 'farLook')) expect(move.ms, move.id).toBe(CONFIG.breaks.moveMs);
  });

  it('claim nothing for the body', () => {
    const words = BREAK_MOVES.flatMap((m) => [m.name, ...m.lines]).join(' ').toLowerCase();
    expect(words).not.toMatch(/stretch|neck|eyesight|strain|prevent|better|health|train/);
  });

  /** The stretches of time, in ms, in which `held` is true, sampling a move every 20 ms. */
  const holds = (id: string, held: (pose: ReturnType<typeof poseAt>) => boolean): number[] => {
    const { pose, ms } = breakMove(id);
    const runs: number[] = [];
    let run = 0;
    for (let t = 0; t <= ms; t += 20) {
      if (held(poseAt(pose, t, ms))) run += 20;
      else if (run) [runs[runs.length], run] = [run, 0];
    }
    if (run) runs.push(run);
    return runs;
  };

  it.each([
    ['shrugDrop', 2, 4000, (p: ReturnType<typeof poseAt>) => p.shoulderY < -5.4],
    ['turtle', 2, 5000, (p: ReturnType<typeof poseAt>) => p.headX < -4.4],
    ['openWings', 1, 8000, (p: ReturnType<typeof poseAt>) => p.shoulderY > 1.4],
  ] as const)('%s holds %i times for about %i ms', (id, times, about, held) => {
    const runs = holds(id, held);
    expect(runs).toHaveLength(times);
    for (const run of runs) expect(Math.abs(run - about)).toBeLessThan(400);
  });

  it('keep the head level in the turtle and the chest as it is with open wings', () => {
    for (let t = 0; t <= 13_000; t += 97) {
      expect(poseAt('turtle', t, 13_000).headTilt).toBe(0);
      expect(poseAt('openWings', t, 13_000).chest).toBe(1);
    }
  });

  it('say what to do in one or two lines of eight words at most', () => {
    for (const { id, lines } of BREAK_MOVES) {
      expect(lines.length, id).toBeGreaterThanOrEqual(1);
      expect(lines.length, id).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(8);
    }
  });

  it('give numbers to draw at every moment of their loops', () => {
    for (const move of BREAK_MOVES) {
      for (let t = 0; t <= CONFIG.breaks.moveMs; t += 97) {
        const pose = poseAt(move.pose, t, CONFIG.breaks.moveMs);
        for (const n of [...pose.armL, ...pose.armR, pose.lean, pose.headTilt, pose.headX, pose.eyeX, pose.eyeY]) expect(Number.isFinite(n), move.id).toBe(true);
      }
    }
  });
});

describe('which moves a break leads', () => {
  it('takes one from each group, in order, exactly as the random source says', () => {
    const list = MOVE_GROUPS.flatMap((group) => ['a', 'b', 'c', 'd'].map((n) => ({ id: `${group}-${n}`, group })));
    expect(pickMoves(list, MOVE_GROUPS, NONE, () => 0).picked).toEqual(['eyes-a', 'neck-a', 'hands-a', 'body-a']);
    expect(pickMoves(list, MOVE_GROUPS, NONE, () => 0.999).picked).toEqual(['eyes-d', 'neck-d', 'hands-d', 'body-d']);
    const rng = seeded(7);
    const again = seeded(7);
    expect(pickBreak('move', BREAK_MOVES, NONE, rng)).toEqual(pickBreak('move', BREAK_MOVES, NONE, again));
  });

  it('leads one whole-body move before water, bathroom and fresh air', () => {
    for (const choice of BREAK_CHOICES.filter((c) => c !== 'move')) {
      const { picked } = pickBreak(choice, BREAK_MOVES, NONE, seeded(3));
      expect(picked).toHaveLength(1);
      expect(idsOf('body')).toContain(picked[0]);
    }
  });

  it('never repeats the last break, and uses a whole group before any of it comes again', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed);
      let history = NONE;
      const turns: Record<string, string[]> = {};
      for (let n = 0; n < 60; n++) {
        const last = history.last;
        const made = pickBreak(BREAK_CHOICES[Math.floor(rng() * 4)], BREAK_MOVES, history, rng);
        history = made.history;
        expect(made.picked.filter((id) => last.includes(id)), `seed ${seed}`).toEqual([]);
        for (const id of made.picked) (turns[BREAK_MOVES.find((m) => m.id === id)!.group] ??= []).push(id);
      }
      for (const [group, seen] of Object.entries(turns)) {
        const all = idsOf(group).sort();
        for (let at = 0; at + all.length <= seen.length; at += all.length) expect(seen.slice(at, at + all.length).sort(), `seed ${seed} ${group}`).toEqual(all);
      }
    }
  });

  it('leaves the history it was given alone', () => {
    const history = { last: ['march'], used: ['march'] };
    pickBreak('move', BREAK_MOVES, history, seeded(2));
    expect(history).toEqual({ last: ['march'], used: ['march'] });
  });
});

describe('the session clock', () => {
  const led = ['farLook', 'turtle', 'march', 'shakeOut'].map(breakMove);
  const moves = breakSteps('move', led);

  it('opens with the safety line, then leads each move for its own time', () => {
    expect(moves.map((s) => [s.kind, s.ms])).toEqual([['safety', 3000], ['move', 20_000], ['move', 13_000], ['move', 13_000], ['move', 13_000]]);
    for (const choice of ['water', 'bathroom', 'air'] as const) {
      const steps = breakSteps(choice, [breakMove('march')]);
      expect(steps.map((s) => s.kind)).toEqual(['safety', 'move', 'show', 'wait']);
      expect(steps[1].ms).toBe(13_000);
      expect(steps[2].ms + steps[3].ms).toBe(CONFIG.breaks.awayMs[choice]);
    }
    expect(CONFIG.breaks.awayMs).toEqual({ water: 30_000, bathroom: 45_000, air: 45_000 });
    // Fresh air: five slow breaths, then a slow count of 20 looking far away.
    expect(CONFIG.breaks.showMs.air / CONFIG.breaks.breathMs).toBe(5);
    expect(CONFIG.breaks.awayMs.air - CONFIG.breaks.showMs.air).toBe(20_000);
  });

  it('is up only when all of every step has passed', () => {
    let timer = newBreakTimer();
    for (let i = 0; i < 619; i++) timer = advanceBreak(timer, moves, 100);
    expect(breakTimeUp(timer, moves)).toBe(false);
    timer = advanceBreak(timer, moves, 100);
    expect(breakTimeUp(timer, moves)).toBe(true);
  });

  it('never runs through a move in one long gap', () => {
    const timer = advanceBreak(newBreakTimer(), moves, 3_600_000);
    expect(timer).toMatchObject({ step: 1, ms: 0 });
    expect(advanceBreak(timer, moves, 3_600_000)).toMatchObject({ step: 2, ms: 0 });
  });

  it('counts a long gap away from the screen', () => {
    const steps = breakSteps('water', [breakMove('march')]);
    const timer = advanceBreak({ step: 2, ms: 0 }, steps, 60_000);
    expect(breakTimeUp(timer, steps)).toBe(true);
  });
});

describe('the break is owed until done', () => {
  const race = (patch: Partial<GameState> = {}): GameState => oweBreak(startRace(game(patch)));

  it('is not owed in a new game, and is owed once the race is called', () => {
    expect(game().progress.breakOwed).toBe(false);
    expect(race().progress.breakOwed).toBe(true);
  });

  it('is still owed after a save and a load', () => {
    const back = deserialize(serialize(race(), 1));
    expect(back.ok && back.state.progress.breakOwed).toBe(true);
  });

  it('is paid by finishing, which remembers the moves and gives one ball', () => {
    const history = { last: ['march'], used: ['march'] };
    const done = finishBreak(race(), history);
    expect([done.progress.breakOwed, done.ball, done.breaks]).toEqual([false, 0, history]);
    expect(finishBreak(done, history).ball).toBe(0);
    const back = deserialize(serialize(done, 1));
    expect(back.ok && [back.state.ball, back.state.breaks]).toEqual([0, history]);
  });

  it('remembers moves led even before it is paid', () => {
    const history = { last: ['march'], used: ['march'] };
    const led = rememberMoves(race(), history);
    expect([led.breaks, led.progress.breakOwed, led.ball]).toEqual([history, true, null]);
  });

  it('keeps the moves through a game over, so a second break differs', () => {
    const history = { last: ['march'], used: ['march'] };
    const after = restartWorldAfterGameOver(finishBreak(race(), history));
    expect([after.breaks, after.progress.breakOwed, after.ball]).toEqual([history, false, 0]);
  });
});

describe('the tennis ball', () => {
  const held = finishBreak(oweBreak(startRace(game())), NONE);

  it('waits for the next world', () => {
    const again = startRide(restartWorldAfterGameOver(held));
    expect(useBallForRide(again)).toBe(again);
  });

  it('is used up as the next world\'s ride starts, and lasts that visit only', () => {
    const next = completeWorld(held);
    expect([next.ball, next.progress.ballRide]).toEqual([0, false]);
    expect(useBallForRide(next)).toBe(next); // no ride yet
    const riding = useBallForRide(startRide(next));
    expect([riding.ball, riding.progress.ballRide]).toEqual([null, true]);
    expect(completeWorld(riding).progress.ballRide).toBe(false);
  });

  it('jumps three times as high, not three times as fast', () => {
    const { jumpSpeed, gravity } = CONFIG.player;
    const height = (v: number) => (v * v) / (2 * gravity);
    expect(CONFIG.companion.ball.jumpHeightTimes).toBe(3);
    expect(height(ballJumpSpeed(jumpSpeed))).toBeCloseTo(3 * height(jumpSpeed), 6);
    expect(ballJumpSpeed(jumpSpeed)).toBeCloseTo(jumpSpeed * Math.sqrt(3), 6);
  });

  it('can be shortened by the room in a drop, never below the normal jump', () => {
    expect(ballJumpSpeed(590, 200) ** 2 / 3000).toBeCloseTo(200, 6);
    expect(ballJumpSpeed(590, 10)).toBe(590);
    expect(ballJumpSpeed(590, -50)).toBe(590);
  });
});

describe('a version 5 save', () => {
  it('gets no owed break, no ball and no used moves', () => {
    const old = JSON.parse(serialize({ ...game(), version: 5 }));
    delete old.state.ball;
    delete old.state.breaks;
    delete old.state.progress.breakOwed;
    delete old.state.progress.ballRide;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && [loaded.state.version, loaded.state.ball, loaded.state.breaks, loaded.state.progress.breakOwed, loaded.state.progress.ballRide])
      .toEqual([6, null, NONE, false, false]);
  });
});

describe('the moves with reduced motion', () => {
  /** The different poses shown, looking every 20 ms of the move, and how many times the picture changes. */
  const looks = (id: string, at: typeof poseAt) => {
    const { pose, ms } = breakMove(id);
    // Rounded, and whole turns of a circling hand taken off: two poses that are drawn alike count as one.
    const drawn = (key: string, value: unknown): unknown => {
      if (typeof value !== 'number') return value;
      const v = key === 'spin' ? ((value % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) : value;
      return Math.round(v * 10) % Math.round(key === 'spin' ? Math.PI * 20 : 1e9);
    };
    const seen = Array.from({ length: Math.floor(ms / 20) }, (_, i) => JSON.stringify(at(pose, i * 20, ms), drawn));
    return { poses: new Set(seen).size, changes: seen.filter((q, i) => i > 0 && q !== seen[i - 1]).length, seconds: ms / 1000 };
  };

  it.each(BREAK_MOVES.map((m) => m.id))('%s is shown in a few poses, cut at most twice a second', (id) => {
    const still = looks(id, stillPoseAt);
    expect(still.poses).toBeLessThanOrEqual(8);
    expect(still.changes).toBeLessThanOrEqual(still.seconds * 2);
    expect(still.poses).toBeLessThanOrEqual(looks(id, poseAt).poses);
  });
});
