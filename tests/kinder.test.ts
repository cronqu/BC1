import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { hopSpeedAway } from '../src/game/level/bumpPlan';
import { climbOf, floatPoint, follow, freshClimber, returnSpot, shouldRescue, type Climber, type ClimbStep } from '../src/game/level/climbPlan';
import { isSafeSpot } from '../src/game/level/safeGround';
import { mansionLevelIds } from '../src/game/level/mansionPlan';
import { getLevel } from '../src/levels';
import { allCoins } from '../src/levels/cubeRoom';
import type { LevelData } from '../src/levels/types';
import { cancelNextCost, chargeBump, chargeHazard, coinsNeededToRespawn, loseRace } from '../src/rules';
import { game } from './helpers';

const RACES = ['openingRace', 'race:ice', 'race:desert', 'race:normal', 'race:falling', 'race:cube', 'race:ladder', 'race:scary', 'race:mansion'];
const TOWER_LEFT = 90;
const TOWER_RIGHT = 1420;

describe('a bump from a helper', () => {
  it('takes coins, never a life, and leaves the stats alone', () => {
    const before = game({ score: 47, lives: 5 });
    const { state, cancelled } = chargeBump(before);
    expect(cancelled).toBe(false);
    expect(state.score).toBe(47 - CONFIG.bump.coinCost);
    expect(state.lives).toBe(5);
    expect(state.stats).toEqual(before.stats);
    expect(before.score).toBe(47);
  });

  it('never takes the score below 0', () => {
    expect(chargeBump(game({ score: 3 })).state.score).toBe(0);
    expect(chargeBump(game({ score: 0 })).state.score).toBe(0);
  });

  it('costs no life even on the last one', () => {
    expect(chargeBump(game({ score: 0, lives: 1 })).state.lives).toBe(1);
  });

  it('still lets the world be won: bumped-away coins come back', () => {
    let state = game({ score: 90 });
    for (let i = 0; i < 4; i++) state = chargeBump(state).state;
    // With only 30 coins still lying about there is not enough left, so the collected ones return.
    expect(coinsNeededToRespawn(30, false, state.score)).toBe(true);
    for (const id of ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary']) {
      const coins = allCoins(getLevel(`world:${id}`)!).length * CONFIG.points.perCoin;
      expect(coins, id).toBeGreaterThanOrEqual(CONFIG.points.worldTarget);
    }
    // The Mansion's coins are spread over the hall and the five floors, and count together.
    const manor = mansionLevelIds().reduce((n, id) => n + getLevel(id)!.coins.length, 0) * CONFIG.points.perCoin;
    expect(manor, 'mansion').toBeGreaterThanOrEqual(CONFIG.points.worldTarget);
  });

  it('leaves a hazard and a lost race costing a life', () => {
    const before = game({ score: 47, lives: 5 });
    expect(chargeHazard(before).state.lives).toBe(4);
    expect(loseRace(before).lives).toBe(4);
  });

  it('asks the one hook first', () => {
    const before = game({ score: 20 });
    expect(cancelNextCost(before, 'bump').cancelled).toBe(false);
    expect(cancelNextCost(before, 'hazard').cancelled).toBe(false);
  });

  const flat = (patch: Partial<LevelData> = {}): LevelData => ({ ...getLevel('test:world')!, platforms: [], oneWay: [{ x: 100, y: 300, w: 400, h: 20, style: 'block' }], hazards: [], quicksand: [], ...patch });

  it('hops the hero away from the helper where there is ground to land on', () => {
    expect(hopSpeedAway(flat(), 300, 300, 320)).toBe(-CONFIG.bump.hopSpeed);
    expect(hopSpeedAway(flat(), 300, 300, 280)).toBe(CONFIG.bump.hopSpeed);
  });

  it('hops straight up rather than into a pit or a hazard', () => {
    expect(hopSpeedAway(flat(), 110, 300, 130)).toBe(0);
    const spikes = flat({ hazards: [{ x: 200, y: 280, w: 40, h: 20 }] });
    expect(hopSpeedAway(spikes, 280, 300, 300)).toBe(0);
  });
});

describe('safe climbing', () => {
  const level = getLevel('race:ice')!;
  const climb = climbOf(level)!;
  const standing = (x: number, feetY: number): ClimbStep => ({ x, feetY, vy: 0, onGround: true, onLadder: false, riding: false });
  const falling = (x: number, feetY: number): ClimbStep => ({ x, feetY, vy: 400, onGround: false, onLadder: false, riding: false });
  const run = (steps: ClimbStep[]): Climber => steps.reduce((c, s) => follow(level, climb, c, s), freshClimber(level.spawn.y));
  /** A safe place on a ledge of the storey `n` from the street. */
  const ledge = (n: number) => {
    const y = level.spawn.y - n * 170;
    for (const p of level.oneWay.filter((q) => q.y === y)) {
      for (let x = p.x + 30; x < p.x + p.w - 30; x += 10) if (isSafeSpot(level, x, y)) return { x, y };
    }
    throw new Error(`no safe spot on storey ${n}`);
  };

  it('is on for every race, off for the first five worlds and the Mansion floors, on for the two with a climb in them', () => {
    for (const id of RACES) expect(climbOf(getLevel(id)!), id).not.toBeNull();
    for (const id of ['ice', 'desert', 'normal', 'falling', 'cube']) expect(climbOf(getLevel(`world:${id}`)!), id).toBeNull();
    // Nothing on a floor is high enough to need the rescue.
    for (const id of mansionLevelIds()) expect(climbOf(getLevel(id)!), id).toBeNull();
    for (const id of ['ladder', 'scary']) expect(climbOf(getLevel(`world:${id}`)!)?.zones?.length, id).toBeGreaterThan(0);
    expect(climbOf({ ...level, climb: false })).toBeNull();
  });

  it('remembers the highest safe ledge stood on', () => {
    const up = run([standing(ledge(1).x, ledge(1).y), standing(ledge(3).x, ledge(3).y), standing(ledge(2).x, ledge(2).y)]);
    expect(up.best).toEqual(ledge(3));
    expect(up.support).toBe(ledge(2).y);
  });

  it('catches a fall of more than one and a half storeys, and not a shorter one', () => {
    const top = ledge(3);
    const up = run([standing(top.x, top.y)]);
    const after = (drop: number) => {
      const who = falling(top.x, top.y + drop);
      return shouldRescue(climb, follow(level, climb, up, who), who);
    };
    expect(after(170)).toBe(false); // one storey: just climb back
    expect(after(CONFIG.climb.rescueFallPx - 1)).toBe(false);
    expect(after(CONFIG.climb.rescueFallPx + 1)).toBe(true);
  });

  it('does not catch someone who is rising, standing, on a ladder or riding', () => {
    const top = ledge(3);
    const up = run([standing(top.x, top.y)]);
    const low = falling(top.x, top.y + 400);
    for (const who of [{ ...low, vy: -10 }, { ...low, onGround: true }, { ...low, onLadder: true }, { ...low, riding: true }]) {
      expect(shouldRescue(climb, up, who)).toBe(false);
    }
  });

  it('leaves a climb down on purpose alone', () => {
    const top = ledge(3);
    const down = run([standing(top.x, top.y), standing(ledge(1).x, ledge(1).y)]);
    const hop = falling(ledge(1).x, ledge(1).y + 20);
    expect(shouldRescue(climb, follow(level, climb, down, hop), hop)).toBe(false);
  });

  it('works only inside its zones when it has some', () => {
    const zoned = { zones: [{ x: 0, y: 0, w: 500, h: level.height }] };
    const inside = follow(level, zoned, freshClimber(0), standing(ledge(3).x > 500 ? 130 : ledge(3).x, ledge(3).y));
    expect(follow(level, zoned, inside, falling(900, ledge(3).y + 400)).best).toBeNull();
  });

  it('puts the hero back in from the ledge ends, on safe ground, in every race', () => {
    for (const id of RACES) {
      const tower = getLevel(id)!;
      for (const p of [...tower.platforms, ...tower.oneWay]) {
        for (let x = p.x + 30; x < p.x + p.w - 30; x += 40) {
          if (!isSafeSpot(tower, x, p.y)) continue;
          const to = returnSpot(tower, { x, y: p.y });
          expect(to.y).toBe(p.y);
          expect(isSafeSpot(tower, to.x, to.y), `${id} ${x},${p.y}`).toBe(true);
        }
      }
    }
  });

  it('floats from where the hero was caught to the ledge', () => {
    const from = { x: 0, y: 900 };
    const to = { x: 200, y: 400 };
    expect(floatPoint(from, to, 0)).toEqual({ x: 0, y: 900 });
    expect(floatPoint(from, to, 1).x).toBeCloseTo(200);
    expect(floatPoint(from, to, 1).y).toBeCloseTo(400);
  });

  it('closes the sides of every tower: each ledge that reaches one ends in a rail', () => {
    for (const id of RACES) {
      const tower = getLevel(id)!;
      for (const p of tower.oneWay) {
        const has = (x: number) => tower.rails!.some((r) => r.y === p.y && Math.abs(r.x - x) <= CONFIG.climb.railWidth);
        if (p.x <= TOWER_LEFT) expect(has(p.x), `${id} left ${p.x},${p.y}`).toBe(true);
        if (p.x + p.w >= TOWER_RIGHT) expect(has(p.x + p.w), `${id} right ${p.x},${p.y}`).toBe(true);
      }
    }
  });

  it('lets the hero walk across the Mansion race\'s window box whenever they like, without dropping a storey', () => {
    const tower = getLevel('race:mansion')!;
    const box = tower.swings!.find((s) => s.id === 'window-box')!;
    const y = tower.spawn.y - 8 * 170;
    const [left, right] = tower.oneWay.filter((p) => p.y === y).sort((a, b) => a.x - b.x);
    for (let t = 0; t <= box.periodMs; t += 10) {
      const angle = ((box.angle * Math.PI) / 180) * Math.sin((t / box.periodMs) * Math.PI * 2);
      const x = box.pivotX + Math.sin(angle) * box.length - box.w / 2;
      const top = box.pivotY + Math.cos(angle) * box.length;
      // Neither opening is as wide as the hero, so one side or the other always holds them.
      expect(x - (left.x + left.w)).toBeLessThan(CONFIG.player.width);
      expect(right.x - (x + box.w)).toBeLessThan(CONFIG.player.width);
      // Below the ledges, so a hero standing on one is not carried off, and near enough to step back up.
      expect(top).toBeGreaterThan(y + 0.5);
      expect(top).toBeLessThanOrEqual(y + 24);
    }
  });

  it('keeps every rival route clear of the rails', () => {
    for (const id of RACES) {
      const tower = getLevel(id)!;
      for (const racer of tower.race!.racers) {
        for (const point of racer.path) {
          for (const rail of tower.rails!) {
            const hits = Math.abs(point.x - rail.x) < CONFIG.climb.railWidth && Math.abs(point.y - rail.y) < 2;
            expect(hits, `${id} ${point.x},${point.y}`).toBe(false);
          }
        }
      }
    }
  });
});

describe('falls in the worlds (no rescue needed)', () => {
  it('always has safe ground within about a screen, so a pit never sends the hero far back', () => {
    // The Ladder world is tall on purpose: its climb zones catch long falls instead.
    for (const id of [...['ice', 'desert', 'normal', 'cube', 'scary'].map((w) => `world:${w}`), ...mansionLevelIds()]) {
      const level = getLevel(id)!;
      const columns: number[] = [];
      for (let x = 20; x < level.width - 20; x += 10) {
        const ys = [...level.platforms, ...level.oneWay].filter((p) => x >= p.x && x <= p.x + p.w).map((p) => p.y);
        if (ys.some((y) => isSafeSpot(level, x, y))) columns.push(x);
      }
      let longest = columns[0];
      for (let i = 1; i < columns.length; i++) longest = Math.max(longest, columns[i] - columns[i - 1]);
      console.log(`${id}: longest stretch without safe ground ${longest}px`);
      expect(longest, id).toBeLessThan(960 * 1.5);
      expect(level.height, id).toBeLessThanOrEqual(540);
    }
  });
});
