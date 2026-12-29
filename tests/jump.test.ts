/** Racers and the fleeing thief jump as the hero does, and never cross a gap on nothing. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { escapePose, escapeProblem, escapeRoute } from '../src/game/level/mansionPlan';
import { carrierAt } from '../src/game/level/race/carriers';
import { arcAt, jumpArc, JUMP_LIMITS, jumpProblem, longestAirMs, longestReach } from '../src/game/level/race/jumpArc';
import { Runner, type RacerProfile } from '../src/game/level/race/runner';
import { getLevel, levelIds } from '../src/levels';
import type { LevelData, PathPoint } from '../src/levels/types';
import { validateLevel } from '../src/levels/validate';

const P = CONFIG.player;
const steady: RacerProfile = { factor: 1, startFactor: 1, rampMs: 0, mistakeEveryMs: [1e9, 1e9], mistakeMs: [0, 0] };

describe('the jump arc', () => {
  it('has the hero\'s own height and airtime', () => {
    expect(JUMP_LIMITS.fullHeight).toBeCloseTo(P.jumpSpeed ** 2 / (2 * P.gravity), 6);
    expect(longestAirMs(0)).toBeCloseTo((2 * P.jumpSpeed * 1000) / P.gravity, 3);
    expect(longestReach(0)).toBeCloseTo((P.runSpeed * 2 * P.jumpSpeed) / P.gravity, 3);
  });

  it.each([
    [160, 0],
    [60, 0],
    [110, -56],
    [100, 56],
    [-150, 40],
    [30, 340],
  ])('leaves the start and lands exactly on the end (%i across, %i down)', (dx, dy) => {
    const arc = jumpArc(dx, dy);
    expect(arcAt(arc, 0)).toEqual({ x: 0, height: 0 });
    expect(arcAt(arc, arc.airMs)).toEqual({ x: dx, height: -dy });
    // No jump in the picture: just short of the end it is all but there.
    const nearly = arcAt(arc, arc.airMs - 0.001);
    expect(nearly.x).toBeCloseTo(dx, 1);
    expect(nearly.height).toBeCloseTo(-dy, 1);
  });

  it('rises to its apex and falls under the game\'s gravity, so it never glides flat', () => {
    const arc = jumpArc(170, 0);
    const step = 10;
    const heights = Array.from({ length: Math.floor(arc.airMs / step) }, (_, i) => arcAt(arc, i * step).height);
    expect(Math.max(...heights)).toBeCloseTo(arc.apex, 0);
    expect(arcAt(arc, arc.upMs).height).toBeCloseTo(arc.apex, 6);
    for (let i = 2; i < heights.length; i++) {
      const bend = (heights[i] - 2 * heights[i - 1] + heights[i - 2]) / (step / 1000) ** 2;
      expect(bend).toBeCloseTo(-P.gravity, 1);
    }
  });

  it('hops low over a short gap and leaps fully over a long one, never faster than the hero runs', () => {
    expect(jumpArc(50, 0).apex).toBeLessThan(40);
    expect(jumpArc(50, 0).apex).toBeGreaterThanOrEqual(JUMP_LIMITS.tapHeight);
    expect(jumpArc(180, 0).apex).toBeCloseTo(JUMP_LIMITS.fullHeight, 6);
    for (const dx of [20, 80, 140, 180]) expect((dx / jumpArc(dx, 0).airMs) * 1000).toBeLessThanOrEqual(P.runSpeed);
  });

  it('refuses what the hero could not do', () => {
    expect(jumpProblem(180, 0)).toBeNull();
    expect(jumpProblem(380, 40)).toMatch(/too wide/);
    expect(jumpProblem(-460, 0)).toMatch(/too wide/);
    expect(jumpProblem(20, -JUMP_LIMITS.fullHeight - JUMP_LIMITS.slack - 1)).toMatch(/too high/);
    expect(jumpProblem(20, -JUMP_LIMITS.fullHeight)).toBeNull();
    // Higher landings leave less time, so less distance.
    expect(longestReach(100)).toBeLessThan(longestReach(0));
  });
});

describe('a racer jumping', () => {
  const path: PathPoint[] = [{ x: 0, y: 400 }, { x: 100, y: 400 }, { x: 270, y: 400, jump: true }, { x: 400, y: 400 }];

  it('is in the air for the arc\'s own time, whatever their running speed', () => {
    for (const speed of [60, 103, 160]) {
      const runner = new Runner(path, speed, steady, () => 0.5);
      let air = 0;
      let highest = 400;
      for (let i = 0; i < 2000 && !runner.finished; i++) {
        runner.update(2);
        const pose = runner.pose();
        if (pose.leaping) air += 2;
        highest = Math.min(highest, pose.y);
      }
      expect(Math.abs(air - jumpArc(170, 0).airMs)).toBeLessThanOrEqual(4);
      expect(400 - highest).toBeCloseTo(JUMP_LIMITS.fullHeight, 0);
    }
  });
});

describe('every race', () => {
  const races = levelIds().filter((id) => getLevel(id)!.race);

  /** True when there is something under, or in the hands of, a racer standing or climbing here. */
  function held(level: LevelData, x: number, y: number, clockMs: number): boolean {
    const half = CONFIG.race.jump.feetHalfWidth;
    const ledges = [...level.platforms, ...level.oneWay, ...(level.crumbling ?? [])];
    if (ledges.some((p) => Math.abs(p.y - y) <= 2 && x + half >= p.x && x - half <= p.x + p.w)) return true;
    if ([...level.ladders, ...(level.ropes ?? [])].some((l) => Math.abs(l.x - x) <= half + 4 && y >= l.topY - 2 && y <= l.bottomY + 2)) return true;
    return [...(level.movers ?? []), ...(level.swings ?? [])].some((c) => {
      const spot = carrierAt(c, clockMs);
      return Math.abs(spot.y - y) <= 2 && x >= spot.x && x <= spot.x + c.w;
    });
  }

  it.each(races)('%s: nobody is ever in mid-air except during a jump', (id) => {
    const level = getLevel(id)!;
    for (const { character, path } of level.race!.racers) {
      // The level's own clock, as the game passes it, from several starting moments.
      for (const start of [3000, 4700, 6900]) {
        const runner = new Runner(path, CONFIG.race.thiefBaseSpeed * 1.2, CONFIG.race.thief, () => 0.4);
        let clockMs = start;
        while (!runner.finished && clockMs < start + 400_000) {
          clockMs += 1000 / 60;
          runner.update(1000 / 60, 1, { clockMs });
          const pose = runner.pose();
          if (pose.leaping) continue;
          const onCloud = runner.ferry && Math.abs(runner.ferry.y - pose.y) <= 2 && pose.x >= runner.ferry.x && pose.x <= runner.ferry.x + runner.ferry.data.w;
          if (!onCloud && !held(level, pose.x, pose.y, clockMs)) {
            expect.fail(`${character} is on nothing at ${pose.x.toFixed(0)},${pose.y.toFixed(0)} (${JSON.stringify(pose)})`);
          }
        }
        expect(runner.finished, `${character} finishes`).toBe(true);
      }
    }
  });

  it('waits for a platform and rides it, rather than drift across', () => {
    const level = getLevel('race:desert')!;
    const runner = new Runner(level.race!.racers[0].path, 110, steady, () => 0.5);
    const seen = new Set<string>();
    let waited = 0;
    for (let i = 0; i < 20000 && !runner.finished; i++) {
      runner.update(1000 / 60);
      const pose = runner.pose();
      if (pose.waiting) waited++;
      const leg = pose.riding ? 'riding' : pose.waiting ? 'waiting' : null;
      if (leg) seen.add(leg);
    }
    expect([...seen].sort()).toEqual(['riding', 'waiting']);
    expect(waited).toBeGreaterThan(0);
  });

  it('never misses its platform, however long the frames or fast the development speed', () => {
    for (const id of races) {
      for (const { path } of getLevel(id)!.race!.racers) {
        for (const [dt, speedUp] of [[250, 1], [1000 / 60, 8], [1000 / 60, 40], [250, 100]]) {
          const runner = new Runner(path, CONFIG.race.thiefBaseSpeed, CONFIG.race.thief, () => 0.5);
          let clockMs = 3000;
          for (let ms = 0; ms < 600_000 && !runner.finished; ms += dt * speedUp) runner.update(dt, speedUp, { clockMs: (clockMs += dt) });
          expect(runner.finished, `${id} with ${dt.toFixed(0)} ms frames at x${speedUp}`).toBe(true);
        }
      }
    }
  });

  it('stops at a broken plank until it is back', () => {
    const path: PathPoint[] = [{ x: 0, y: 400 }, { x: 600, y: 400 }];
    const runner = new Runner(path, 100, steady, () => 0.5);
    const broken = (x: number): boolean => x > 200 && x < 300;
    for (let i = 0; i < 600; i++) runner.update(1000 / 60, 1, { broken });
    expect(runner.pose().x).toBeLessThanOrEqual(200);
    for (let i = 0; i < 600; i++) runner.update(1000 / 60);
    expect(runner.finished).toBe(true);
  });

  it('reports a jump no hero could make, and a walk over nothing', () => {
    const level = getLevel('race:ice')!;
    const [thief] = level.race!.racers;
    const reroute = (path: PathPoint[]): string[] => validateLevel({ ...level, race: { ...level.race!, racers: [{ ...thief, path }] } });
    // Straight from one side of the sled's gap to the other, as the first build did.
    const sled = thief.path.findIndex((q) => q.ride?.id === 'sled1');
    const jumped = thief.path.map((q, i) => (i === sled ? { x: q.x, y: q.y, jump: true } : q));
    expect(reroute(jumped).join('; ')).toMatch(/thief cannot make a jump that is too wide/);
    const walked = thief.path.map((q, i) => (i === sled ? { x: q.x, y: q.y } : q));
    expect(reroute(walked).join('; ')).toMatch(/thief walks on nothing/);
  });
});

describe('the thief fleeing to the elevator', () => {
  const from = { x: 100, y: 420 };
  const floor = { x: 0, y: 420, w: 900, h: 200 };

  it('runs along a clear floor', () => {
    expect(escapeRoute(from, { x: 400, y: 420 }, { solid: [floor], ledges: [floor] })).toHaveLength(2);
  });

  it('hops over a block with the hero\'s jump, never through it', () => {
    const block = { x: 250, y: 370, w: 70, h: 50 };
    const ground = { solid: [floor, block], ledges: [floor, block] };
    const door = { x: 500, y: 420 };
    expect(escapeProblem(from, door, ground)).toBeNull();
    let jumped = false;
    for (let ms = 0; ms < 3000; ms += 8) {
      const pose = escapePose(from, door, ms, 260, ground);
      jumped ||= pose.leaping;
      const inside = pose.x + 8 > block.x && pose.x - 8 < block.x + block.w && pose.y - 4 > block.y;
      expect(inside, `at ${pose.x.toFixed(0)},${pose.y.toFixed(0)}`).toBe(false);
    }
    expect(jumped).toBe(true);
    expect(escapePose(from, door, 5000, 260, ground)).toMatchObject({ x: 500, y: 420, done: true });
  });

  it('reaches a door at another height in one real jump, and refuses one too high', () => {
    const door = { x: 400, y: 340 };
    expect(escapeProblem(from, door)).toBeNull();
    let highest = 420;
    for (let ms = 0; ms < 3000; ms += 8) highest = Math.min(highest, escapePose(from, door, ms, 260).y);
    expect(420 - highest).toBeGreaterThanOrEqual(80);
    expect(420 - highest).toBeLessThanOrEqual(JUMP_LIMITS.fullHeight + 0.01);
    expect(escapeProblem(from, { x: 400, y: 200 })).toMatch(/too high/);
  });
});
