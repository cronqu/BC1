import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  climbsMovingLadder,
  ledgeAtStop,
  ledgeUnderFoot,
  riderSweep,
  rollStart,
  rollStep,
  slidePose,
  slideStops,
  stepOffSpot,
  type RollState,
} from '../src/game/level/ladderPlan';
import { getLevel } from '../src/levels';
import type { LevelData, RetractingLadderData, SlidingLadderData } from '../src/levels/types';
import { validateLevel } from '../src/levels/validate';
import { activePowerUps, completeWorld, endRace, enterWorld, grantPowerUp, POWER_UPS, startRace } from '../src/rules';
import { deepFreeze, game } from './helpers';

const slide: SlidingLadderData = { id: 's', x: 100, toX: 400, topY: 200, bottomY: 340, travelMs: 2000, pauseMs: 1600 };

describe('a sliding ladder', () => {
  it('rests at each end and glides between', () => {
    expect(slidePose(slide, 0)).toMatchObject({ x: 100, topY: 200, bottomY: 340, moving: false, msToNext: 1600 });
    expect(slidePose(slide, 2600)).toMatchObject({ x: 250, moving: true, msToNext: 1000 });
    expect(slidePose(slide, 3600)).toMatchObject({ x: 400, moving: false });
    expect(slidePose(slide, 6200)).toMatchObject({ x: 250, moving: true });
    expect(slidePose(slide, 7200)).toMatchObject({ x: 100, moving: false });
  });

  it('never jumps, and starts where its phase says', () => {
    let last = slidePose(slide, 0).x;
    for (let t = 0; t <= 14_400; t += 1000 / 60) {
      const { x } = slidePose(slide, t);
      expect(Math.abs(x - last)).toBeLessThan(5);
      last = x;
    }
    expect(slidePose({ ...slide, phaseMs: 3600 }, 0).x).toBe(400);
  });

  it('can go up and down, keeping its length', () => {
    const lift = { id: 'l', x: 50, topY: 300, bottomY: 450, toTopY: 150 };
    expect(slideStops(lift)).toEqual([{ x: 50, topY: 300, bottomY: 450 }, { x: 50, topY: 150, bottomY: 300 }]);
    expect(riderSweep(slideStops(lift))).toEqual({ x: 36, y: 106, w: 28, h: 344 });
  });
});

describe('a ladder that rolls up', () => {
  const times = { out: 1000, warn: 1800, away: 500 };
  const run = (from: RollState, ms: number, occupied: boolean, mode: 'wait' | 'drop' = 'wait') => {
    let state = from;
    const events: string[] = [];
    for (let t = 0; t < ms; t += 10) {
      const next = rollStep(state, 10, times, occupied, mode);
      state = next.state;
      if (next.event) events.push(next.event);
    }
    return { state, events };
  };
  const out: RollState = { phase: 'out', ms: 0 };

  it('warns, rolls up and comes back', () => {
    expect(run(out, 990, false).state.phase).toBe('out');
    expect(run(out, 1000, false)).toMatchObject({ state: { phase: 'warn' }, events: ['warn'] });
    expect(run(out, 2790, false).state.phase).toBe('warn');
    expect(run(out, 2800, false)).toMatchObject({ state: { phase: 'away' }, events: ['warn', 'roll'] });
    expect(run(out, 3300, false)).toMatchObject({ state: { phase: 'out' }, events: ['warn', 'roll', 'back'] });
  });

  it('waits for as long as the hero is on it, then warns again', () => {
    const waiting = run(out, 30_000, true);
    expect(waiting.state.phase).toBe('waiting');
    expect(waiting.events).toEqual(['warn', 'wait']);
    const left = run(waiting.state, 10, false);
    expect(left).toMatchObject({ state: { phase: 'warn', ms: 0 }, events: ['warn'] });
    expect(run(left.state, 1800, false).state.phase).toBe('away');
  });

  it("with 'drop' rolls up all the same", () => {
    expect(run(out, 2800, true, 'drop')).toMatchObject({ state: { phase: 'away' }, events: ['warn', 'drop'] });
    expect(run({ phase: 'waiting', ms: 0 }, 10, true, 'drop').events).toEqual(['drop']);
  });

  it('starts part of the way through when asked', () => {
    const d: RetractingLadderData = { id: 'r', x: 0, topY: 0, bottomY: 100, outMs: 1000, warnMs: 1800, awayMs: 500 };
    expect(rollStart(d)).toEqual({ phase: 'out', ms: 0 });
    expect(rollStart({ ...d, phaseMs: 1400 })).toEqual({ phase: 'warn', ms: 400 });
    expect(rollStart({ ...d, phaseMs: 3000 })).toEqual({ phase: 'away', ms: 200 });
  });

  it('warns long enough by default', () => {
    expect(CONFIG.ladders.warnMs).toBeGreaterThanOrEqual(1200);
    expect(CONFIG.ladders.minWarnMs).toBeGreaterThanOrEqual(1200);
    expect(CONFIG.ladders.whenOccupied).toBe('wait');
  });
});

describe('ledges beside ladders', () => {
  const ledges = [{ x: 0, y: 400, w: 200, h: 100 }, { x: 220, y: 250, w: 100, h: 20 }];

  it('finds the one at a stop, level with the top or the foot', () => {
    expect(ledgeAtStop(ledges, { x: 210, topY: 250, bottomY: 400 })).toBeDefined();
    expect(ledgeAtStop(ledges, { x: 600, topY: 250, bottomY: 400 })).toBeUndefined();
    expect(ledgeAtStop(ledges, { x: 210, topY: 100, bottomY: 180 })).toBeUndefined();
  });

  it('knows what is under a foot', () => {
    expect(ledgeUnderFoot(ledges, 210, 400)).toBe(true);
    expect(ledgeUnderFoot(ledges, 215, 400)).toBe(false);
  });

  it('steps onto a ledge about level with the feet, only on the side pressed', () => {
    expect(stepOffSpot(ledges, 210, 260, 1)).toEqual({ x: 212, y: 250 });
    expect(stepOffSpot(ledges, 210, 260, -1)).toBeNull();
    expect(stepOffSpot(ledges, 208, 390, -1)).toEqual({ x: 208, y: 400 });
    expect(stepOffSpot(ledges, 210, 320, 1)).toBeNull();
    expect(stepOffSpot(ledges, 210, 320, -1)).toBeNull();
  });
});

describe('the moving ladder level checks', () => {
  const level = getLevel('test:ladder')!;
  const withLadder = (patch: Partial<LevelData>): string[] => validateLevel({ ...level, ...patch });
  const sliding = (patch: Partial<SlidingLadderData>): string[] =>
    withLadder({ slidingLadders: [{ ...level.slidingLadders![0], ...patch }] });

  it('pass the fixture', () => {
    expect(validateLevel(level)).toEqual([]);
    expect(level.height - Math.min(...level.oneWay.map((p) => p.y))).toBeGreaterThanOrEqual(1400);
  });

  it('report a stop with no ledge', () => {
    expect(sliding({ toX: 1070 }).join()).toContain('slide1 has a stop with no ledge');
  });

  it('report a rider carried into something solid or harmful', () => {
    const block = { x: 1000, y: 1700, w: 40, h: 60, style: 'stone' as const };
    expect(withLadder({ platforms: [...level.platforms, block] }).join()).toContain('into something solid');
    expect(withLadder({ hazards: [{ x: 1000, y: 1800, w: 40, h: 20 }] }).join()).toContain('into a hazard');
  });

  it('report short rests, short warnings and a shared id', () => {
    expect(sliding({ pauseMs: 800 }).join()).toContain('rests for too short');
    expect(withLadder({ retractingLadders: [{ ...level.retractingLadders![0], warnMs: 900 }] }).join()).toContain('warns for too short');
    expect(sliding({ id: 'roll1' }).join()).toContain('used twice');
  });

  it('let racers use fixed ladders only', () => {
    const stops = slideStops(slide);
    expect(climbsMovingLadder(250, 340, 200, [stops], [])).toBe(true);
    expect(climbsMovingLadder(250, 340, 200, [stops], [{ x: 250, topY: 200, bottomY: 340 }])).toBe(false);
    expect(climbsMovingLadder(600, 340, 200, [stops], [])).toBe(false);

    const race = getLevel('race:ice')!;
    const rope = race.ropes![0];
    const moving = { id: 'bad', x: rope.x, topY: rope.topY, bottomY: rope.bottomY };
    const problems = validateLevel({ ...race, ropes: race.ropes!.slice(1), slidingLadders: [moving] });
    expect(problems.join()).toContain('thief climbs a moving ladder');
    expect(validateLevel({ ...race, slidingLadders: [{ ...moving, x: 700 }] }).join()).not.toContain('climbs a moving ladder');
  });
});

describe('the quick gloves', () => {
  it('are a power-up: kept through the race, gone once the world is done', () => {
    expect(POWER_UPS).toContain('quickClimb');
    expect(CONFIG.powerUps.quickClimbSpeed).toBe(1.4);
    const state = deepFreeze(grantPowerUp(deepFreeze(enterWorld(game({ score: 40, scoreAtWorldEntry: 40 }), () => 0.5)), 'quickClimb'));
    expect(activePowerUps(state)).toEqual(['quickClimb']);
    const racing = deepFreeze(startRace(state));
    expect(activePowerUps(racing)).toEqual(['quickClimb']);
    expect(activePowerUps(completeWorld(deepFreeze(endRace(racing))))).toEqual([]);
  });

  it('are hidden in the fixture', () => {
    expect(getLevel('test:ladder')!.secrets!.map((s) => s.powerUp)).toContain('quickClimb');
  });
});
