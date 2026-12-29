import { describe, expect, it } from 'vitest';
import { MAYA_COVER, mayaCoverRustle, woofMarkRise } from '../src/game/art/companionCovers';

describe("Maya's hiding place", () => {
  it('rustles only for a moment, gently, and comes back to rest', () => {
    const rest = { x: 0, angle: 0, scaleX: 1, scaleY: 1 };
    for (const ms of [-1, 0, MAYA_COVER.rustleMs, 5000]) expect(mayaCoverRustle(ms)).toEqual(rest);
    let most = 0;
    for (let ms = 1; ms < MAYA_COVER.rustleMs; ms += 5) {
      const r = mayaCoverRustle(ms);
      most = Math.max(most, Math.abs(r.x));
      expect(Math.abs(r.x)).toBeLessThanOrEqual(3);
      expect(Math.abs(r.angle)).toBeLessThanOrEqual(2);
      expect(r.scaleY).toBeGreaterThanOrEqual(1); // never shorter: she must stay hidden
    }
    expect(most).toBeGreaterThan(1);
  });

  it('lets the "Woof!" rise and fade away', () => {
    expect(woofMarkRise(200).alpha).toBe(1);
    expect(woofMarkRise(600).y).toBeLessThan(woofMarkRise(100).y);
    for (const ms of [-1, MAYA_COVER.markMs, 9000]) expect(woofMarkRise(ms).alpha).toBe(0);
  });
});
