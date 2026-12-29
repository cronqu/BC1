import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  dropEntered,
  dropHolding,
  endScroll,
  headRoom,
  nextScroll,
  scrollSpeed,
  startScroll,
  startSpot,
  stillInView,
} from '../src/game/level/fallingPlan';
import { getLevel } from '../src/levels';
import type { DropData, LevelData } from '../src/levels/types';
import { validateLevel } from '../src/levels/validate';

const F = CONFIG.falling;
const VIEW = CONFIG.view.height;
const drop: DropData = { id: 'd', x: 600, y: 420, w: 500, h: 1000, restart: { x: 500, y: 420 } };
const LEVEL_H = 3000;
const end = endScroll(drop, VIEW, LEVEL_H);

/** Runs the view for some seconds with the hero's feet following `feet`. Returns every view top. */
function run(seconds: number, feet: (t: number) => number, from = 100, speed = F.scrollSpeed): number[] {
  const tops = [from];
  const dt = 1 / 60;
  for (let t = dt; t < seconds; t += dt) {
    tops.push(nextScroll({ scroll: tops[tops.length - 1], dt, speed, end, feetY: feet(t), viewH: VIEW, levelH: LEVEL_H }));
  }
  return tops;
}

describe('entering a drop', () => {
  const none = new Set<string>();
  it('starts just below the ledge at the top, inside the shaft', () => {
    expect(dropEntered([drop], 700, 420, none)).toBeNull();
    expect(dropEntered([drop], 700, 420 + F.enterPx + 1, none)).toBe(drop);
    expect(dropEntered([drop], 590, 600, none)).toBeNull();
  });

  it('is not started by a jump on the landing ledge, or once landed', () => {
    const jump = CONFIG.player.jumpSpeed ** 2 / (2 * CONFIG.player.gravity);
    expect(F.rearmPx).toBeGreaterThan(jump);
    expect(dropEntered([drop], 700, 1420 - jump, none)).toBeNull();
    expect(dropEntered([drop], 700, 600, new Set(['d']))).toBeNull();
  });
});

describe('the view in a drop', () => {
  it('goes down at the scroll speed while the hero stands still', () => {
    const tops = run(2, () => 300);
    expect(tops[tops.length - 1] - tops[0]).toBeCloseTo(F.scrollSpeed * 2, -1);
  });

  it('never goes back up, and stops where the normal camera rests on the ledge below', () => {
    const tops = run(30, () => 300);
    expect(tops.every((y, i) => i === 0 || y >= tops[i - 1])).toBe(true);
    expect(tops[tops.length - 1]).toBe(end);
    expect(end).toBeCloseTo(drop.y + drop.h - VIEW * CONFIG.camera.feetAt);
  });

  it('never lets a falling hero out of the bottom', () => {
    const feet = (t: number): number => Math.min(drop.y + drop.h, 430 + CONFIG.player.maxFallSpeed * t);
    run(3, feet).forEach((top, i) => expect(feet(i / 60) - top).toBeLessThanOrEqual(VIEW - F.bottomMargin + 0.001));
  });

  it('starts with the hero well inside it, wherever the camera was', () => {
    for (const camera of [0, 85, 2000]) {
      const top = startScroll(camera, 430, VIEW, LEVEL_H);
      expect(headRoom(430, top)).toBeGreaterThan(100);
      expect(430 - top).toBeLessThanOrEqual(VIEW - F.bottomMargin);
    }
    expect(startScroll(85, 430, VIEW, LEVEL_H)).toBe(85); // no jump when walking off a ledge
  });

  it('is slower with reduced motion', () => {
    expect(scrollSpeed(drop, true)).toBeCloseTo(scrollSpeed(drop, false) * F.reducedMotionSpeedFactor);
    expect(scrollSpeed({ ...drop, speed: 0.5 }, false)).toBe(F.scrollSpeed / 2);
  });
});

describe('coming back in a drop', () => {
  it('uses safe ground only while it is well inside the view', () => {
    expect(stillInView(drop, { x: 700, y: 900 }, 600, VIEW)).toBe(true);
    expect(stillInView(drop, { x: 700, y: 900 }, 800, VIEW)).toBe(false); // gone past the top
    expect(stillInView(drop, { x: 700, y: 1300 }, 600, VIEW)).toBe(false); // below the view
  });

  it('counts the ledge at the top as a fresh start', () => {
    expect(stillInView(drop, drop.restart, 100, VIEW)).toBe(false);
  });

  it('turns a saved spot inside a drop into its top ledge', () => {
    const level = getLevel('test:falling')!;
    const first = level.drops![0];
    expect(startSpot(level, { x: first.x + 40, y: first.y + 200 })).toBe(first.restart);
    expect(startSpot(level, { x: 90, y: 420 })).toEqual({ x: 90, y: 420 });
    expect(dropHolding(level.drops!, level.spawn.x, level.spawn.y)).toBeNull();
  });
});

describe('drop validation', () => {
  const level = getLevel('test:falling')!;
  const problems = (patch: Partial<LevelData>): string => validateLevel({ ...level, ...patch }).join('; ');

  it('wants solid ground across the whole bottom', () => {
    const holed = level.platforms.flatMap((p) => (p.y === 1180 && p.x === 600 ? [{ ...p, x: 900 }] : [p]));
    expect(problems({ platforms: holed })).toContain('drop first does not end on solid ground');
  });

  it('keeps the stash, doors, portals, secrets and the start out of a shaft', () => {
    const at = { x: 800, y: 800 };
    expect(problems({ stash: at })).toContain('the stash is inside a drop');
    expect(problems({ houses: [{ ...at, w: 200, h: 130 }] })).toContain('a house door is inside a drop');
    expect(problems({ portalSpots: [at, at, at] })).toContain('a portal spot is inside a drop');
    expect(problems({ secrets: [{ id: 's', kind: 'catch', name: 'S', ...at, area: { x: 700, w: 200, floorY: 1180 } }] })).toContain(
      'secret s has its trigger inside a drop',
    );
    expect(problems({ spawn: at })).toContain('spawn is inside a drop');
  });

  it('wants a safe restart spot at the top, and no solid block in the way', () => {
    const [first, ...rest] = level.drops!;
    expect(problems({ drops: [{ ...first, restart: { x: 800, y: 900 } }, ...rest] })).toContain('drop first needs a restart spot');
    expect(problems({ platforms: [...level.platforms, { x: 700, y: 700, w: 60, h: 40, style: 'stone' }] })).toContain(
      'drop first has a solid platform inside it',
    );
  });
});
