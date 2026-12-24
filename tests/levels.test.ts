import { describe, expect, it } from 'vitest';
import { getLevel, levelIds } from '../src/levels';
import { validateLevel } from '../src/levels/validate';

describe('level data', () => {
  it.each(levelIds())('%s has no mistakes', (id) => {
    expect(validateLevel(getLevel(id)!)).toEqual([]);
  });

  it('reports a world with too little in it', () => {
    const bad = { ...getLevel('test:world')!, coins: [], stash: undefined, portalSpots: [] };
    expect(validateLevel(bad).length).toBeGreaterThanOrEqual(3);
  });
});
