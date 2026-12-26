import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { eraseAt, edgePoints, lanternLight, litFromStart, noticeSeconds, readableReach } from '../src/game/level/darkPlan';
import {
  ghostBox,
  ghostReaches,
  lanternHolds,
  pathPoint,
  startClock,
  stepClock,
  type GhostClock,
} from '../src/game/level/ghostPlan';
import { isSafeSpot } from '../src/game/level/safeGround';
import { getLevel } from '../src/levels';
import type { GhostData, LevelData } from '../src/levels/types';
import { validateLevel } from '../src/levels/validate';

const level = (): LevelData => structuredClone(getLevel('test:scary')!);
const ghost: GhostData = { id: 'g', x: 100, y: 420, toX: 200 };

describe('the dark', () => {
  it('takes all the dark away in the middle of a light and none at its rim', () => {
    expect(eraseAt(0)).toBe(1);
    expect(eraseAt(CONFIG.dark.core)).toBe(1);
    expect(eraseAt(1)).toBe(0);
    expect(eraseAt(0.7)).toBeGreaterThan(eraseAt(0.9));
  });

  it('is never black, even if a level asks for more', () => {
    expect(CONFIG.dark.darkness).toBeLessThanOrEqual(CONFIG.dark.maxDarkness);
    const bad = level();
    bad.dark!.darkness = 1;
    expect(validateLevel(bad).join()).toContain('darkness');
  });

  it('shows things long enough before they can be touched at full speed', () => {
    expect(noticeSeconds()).toBeGreaterThanOrEqual(CONFIG.dark.minNoticeS);
    expect(noticeSeconds(CONFIG.dark.heroRadius, CONFIG.dark.maxDarkness)).toBeGreaterThanOrEqual(CONFIG.dark.minNoticeS);
    expect(readableReach(CONFIG.dark.heroRadius * CONFIG.powerUps.bigLanternLight)).toBeGreaterThan(
      readableReach(CONFIG.dark.heroRadius) * 1.4,
    );
  });

  it('finds both sides of a gap, and not the ends of the level', () => {
    expect(edgePoints(level()).map((p) => p.x).sort()).toEqual([2140, 2240]);
  });

  it('counts a lantern that starts unlit as no light', () => {
    const l = level();
    expect(litFromStart(l, 720, 420)).toBe(false);
    l.dark!.lanterns![1].lit = true;
    expect(litFromStart(l, 720, 420)).toBe(true);
  });

  it('asks for a light at the start, the stash, the door and each portal spot', () => {
    expect(validateLevel(level())).toEqual([]);
    const bare = level();
    bare.dark = { lanterns: [], lights: [] };
    const problems = validateLevel(bare).join('\n');
    for (const what of ['hero start', 'stash', 'door', 'portal']) expect(problems).toContain(what);
  });
});

describe('ghosts', () => {
  const run = (clock: GhostClock, ms: number, held = false): GhostClock => stepClock(clock, ms, ghost, held);

  it('warn for at least 1.2 seconds, and are slower than helpers', () => {
    expect(CONFIG.ghosts.minTellMs).toBeGreaterThanOrEqual(1200);
    expect(CONFIG.ghosts.tellMs).toBeGreaterThanOrEqual(CONFIG.ghosts.minTellMs);
    expect(CONFIG.ghosts.speed).toBeLessThan(CONFIG.helper.speed * CONFIG.helper.easySpeedMultiplier);
  });

  it('go faded, tell, solid, fading and round again', () => {
    let clock = startClock(ghost);
    const seen = [clock.phase];
    const lasted: Record<string, number> = {};
    for (let i = 0; i < 1000 && seen.length < 6; i++) {
      lasted[clock.phase] = (lasted[clock.phase] ?? 0) + 10;
      const next = run(clock, 10);
      if (next.phase !== clock.phase) seen.push(next.phase);
      clock = next;
    }
    expect(seen).toEqual(['hidden', 'tell', 'solid', 'fading', 'hidden', 'tell']);
    expect(lasted.tell).toBeGreaterThanOrEqual(CONFIG.ghosts.tellMs);
  });

  it('never cut the tell short, even after a long frame', () => {
    const next = run({ phase: 'hidden', leftMs: 5 }, 500);
    expect(next).toEqual({ phase: 'tell', leftMs: CONFIG.ghosts.tellMs });
  });

  it('stay faded in lantern light, and tell again after leaving it', () => {
    let clock = run({ phase: 'solid', leftMs: 900 }, 10, true);
    expect(clock.phase).toBe('held');
    for (let i = 0; i < 500; i++) clock = run(clock, 16, true);
    expect(clock.phase).toBe('held');
    clock = run(clock, 16);
    expect(clock.phase).toBe('hidden');
    while (clock.phase === 'hidden') clock = run(clock, 16);
    expect(clock).toEqual({ phase: 'tell', leftMs: CONFIG.ghosts.tellMs });
  });

  it('drift to and fro along their path', () => {
    expect(pathPoint(ghost, 0)).toMatchObject({ x: 100, facing: 1 });
    expect(pathPoint(ghost, 100).x).toBe(200);
    expect(pathPoint(ghost, 150)).toMatchObject({ x: 150, facing: -1 });
    expect(pathPoint(ghost, 200).x).toBe(100);
    expect(pathPoint({ id: 'still', x: 5, y: 9 }, 999)).toMatchObject({ x: 5, y: 9 });
  });

  it('are held by a lantern as soon as any part of them is in its light', () => {
    const light = lanternLight({ id: 'l', x: 500, y: 420, radius: 100 });
    expect(lanternHolds(500, 420, [light])).toBe(true);
    const box = ghostBox(500, 420);
    expect(lanternHolds(500 - 110, 420, [light])).toBe(true);
    expect(lanternHolds(500 - 130 - box.w, 420, [light])).toBe(false);
  });

  it('reach a spot on their path, unless a lit lantern holds them off it', () => {
    const l = level();
    const open = l.ghosts!.find((g) => g.id === 'sheet')!;
    expect(ghostReaches(l, open, 1200, 420)).toBe(true);
    expect(ghostReaches(l, open, 1200, 250)).toBe(false); // high above it
    const beside = l.ghosts!.find((g) => g.id === 'bow')!;
    expect(ghostReaches(l, beside, 2580, 420)).toBe(false); // in the light of the lantern
  });

  it('never have a restart place within their reach', () => {
    expect(isSafeSpot(level(), 1200, 420)).toBe(false);
    expect(isSafeSpot(level(), 600, 420)).toBe(true);
  });

  it('may not be solid where the hero starts, or wander too far', () => {
    const atStart = level();
    atStart.dark!.lanterns![0].lit = false;
    atStart.dark!.lights!.push({ x: 90, y: 390 });
    atStart.ghosts!.push({ id: 'rude', x: 100, y: 420 });
    expect(validateLevel(atStart).join()).toContain('rude');
    const far = level();
    far.ghosts!.push({ id: 'far', x: 2900, y: 420, toX: 2900 + CONFIG.ghosts.maxPatrolPx + 1 });
    expect(validateLevel(far).join()).toContain('far');
  });
});
