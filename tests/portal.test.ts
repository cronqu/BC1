import { describe, expect, it } from 'vitest';
import {
  completeWorld,
  enterWorld,
  isPortalAsleep,
  portalChoices,
  previewPortal,
  startRace,
  usePortal,
  type WorldId,
} from '../src/rules';
import { deepFreeze, game, seeded } from './helpers';

const entered = (score = 100) => deepFreeze(enterWorld(game({ score }), () => 0));
const example: WorldId[] = ['ice', 'falling', 'normal', 'desert', 'cube', 'ladder', 'scary', 'mansion'];

describe('portal', () => {
  it('matches the example in section 8', () => {
    expect(previewPortal(entered(), 'falling')).toEqual(example);
    const used = usePortal(entered(), 'falling');
    expect(used.ok).toBe(true);
    expect(used.state.worldOrder).toEqual(example);
    expect(used.state.worldIndex).toBe(0);
  });

  it('costs 59 points and reports the shortfall', () => {
    expect(usePortal(entered(), 'falling').state.score).toBe(41);
    const poor = usePortal(entered(50), 'falling');
    expect(poor).toMatchObject({ ok: false, reason: 'points', shortBy: 9 });
    expect(poor.state.score).toBe(50);
  });

  it('blocks the current, finished, due and Mansion worlds', () => {
    expect(portalChoices(entered())).toEqual(['normal', 'falling', 'cube', 'ladder', 'scary']);
    for (const blocked of ['ice', 'desert', 'mansion'] as const) {
      expect(usePortal(entered(), blocked)).toMatchObject({ ok: false, reason: 'notAllowed' });
    }
    const second = completeWorld(entered(200));
    expect(portalChoices(second)).not.toContain('ice');
  });

  it('works once per world', () => {
    const first = usePortal(entered(200), 'falling').state;
    expect(usePortal(first, 'cube')).toMatchObject({ ok: false, reason: 'used' });
    const next = enterWorld(completeWorld(first), () => 0);
    expect(usePortal({ ...next, score: 100 }, 'cube').ok).toBe(true);
  });

  it('closes during the race', () => {
    expect(usePortal(startRace(entered()), 'falling')).toMatchObject({ ok: false, reason: 'raceActive' });
  });

  it('sleeps and charges nothing when no world can be chosen', () => {
    for (const worldIndex of [5, 6, 7]) {
      const state = game({ score: 100, worldIndex });
      expect(isPortalAsleep(state)).toBe(true);
      const result = usePortal(state, 'scary');
      expect(result).toMatchObject({ ok: false, reason: 'asleep' });
      expect(result.state.score).toBe(100);
    }
  });

  it('picks one of 3 hiding spots and keeps it', () => {
    const spots = new Set<number>();
    const rng = seeded(3);
    for (let i = 0; i < 100; i++) spots.add(enterWorld(game(), rng).progress.portal.spot!);
    expect([...spots].sort()).toEqual([0, 1, 2]);
    const first = entered();
    expect(enterWorld({ ...first, score: 5 }, () => 0.9)).toMatchObject({
      scoreAtWorldEntry: 100,
      progress: { portal: { spot: 0 } },
    });
  });
});

describe('world order', () => {
  it('always holds all 8 worlds once with the Mansion last', () => {
    const all = [...game().worldOrder].sort();
    for (let seed = 0; seed < 500; seed++) {
      const rng = seeded(seed);
      let state = game();
      while (state.worldIndex < state.worldOrder.length) {
        state = enterWorld(state, rng);
        const choices = portalChoices(state);
        if (choices.length > 0 && rng() < 0.7) {
          const done = state.worldOrder.slice(0, state.worldIndex + 1);
          const chosen = choices[Math.floor(rng() * choices.length)];
          const result = usePortal({ ...state, score: 100 }, chosen);
          expect(result.ok).toBe(true);
          state = result.state;
          expect(state.worldOrder.slice(0, state.worldIndex + 1)).toEqual(done);
          expect(state.worldOrder[state.worldIndex + 1]).toBe(chosen);
        }
        expect([...state.worldOrder].sort()).toEqual(all);
        expect(state.worldOrder[7]).toBe('mansion');
        state = deepFreeze(completeWorld(state));
      }
    }
  });
});
