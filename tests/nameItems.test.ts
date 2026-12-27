import { describe, expect, it } from 'vitest';
import { CINNAMON_DECOR, CINNAMON_KINDS } from '../src/game/art/decorNames';
import { getLevel, levelIds } from '../src/levels';
import { CINNAMON_THINGS } from '../src/levels/testDogArt';

/** The names these things carried once, put together here so that a search of the code finds none. */
const old = new RegExp([['le', 'ona'], ['bru', 'no']].map((parts) => parts.join('')).join('|'), 'i');
const carries = (kind: string): boolean => (CINNAMON_KINDS as string[]).includes(kind);

describe('the things with a tiny "cinnamon" on them', () => {
  it('are sixteen, and all of them stand in the picture fixture', () => {
    expect(CINNAMON_KINDS).toHaveLength(16);
    const shown = getLevel('test:dog-art')!.decor!.map((d) => d.kind);
    expect([...shown].sort()).toEqual([...CINNAMON_KINDS].sort());
  });

  it('are two for each of the eight worlds, the Mansion\'s on two floors', () => {
    const { manorBallroom, manorKitchen, ...worlds } = CINNAMON_THINGS;
    expect(Object.keys(worlds)).toHaveLength(7);
    for (const pair of Object.values(worlds)) expect(pair.filter(carries)).toHaveLength(2);
    for (const pair of [manorBallroom, manorKitchen]) expect(pair.filter(carries)).toHaveLength(1);
  });

  it.each(CINNAMON_KINDS)('%s reads "cinnamon", and nothing of the old names is left', (kind) => {
    expect(CINNAMON_DECOR[kind].reads).toBe('cinnamon');
    expect(`${kind} ${CINNAMON_DECOR[kind].reads}`).not.toMatch(old);
  });

  it.each(levelIds())('%s never flips one, and has no old name in it', (id) => {
    const decor = getLevel(id)!.decor ?? [];
    expect(decor.filter((d) => carries(d.kind) && d.flip)).toEqual([]);
    expect(decor.filter((d) => old.test(`${d.kind} ${d.text ?? ''}`))).toEqual([]);
  });
});
