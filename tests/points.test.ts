import { describe, expect, it } from 'vitest';
import {
  addPoints,
  coinsNeededToRespawn,
  collectCoin,
  collectCoins,
  completeWorld,
  finishOpeningRace,
  hasReachedTarget,
  pickSlide,
  respawnCoins,
  shuffleSlides,
  spendPoints,
  takeStash,
} from '../src/rules';
import { game, seeded } from './helpers';

const values = [5, 10, 15, 20, 25, 30, 35, 40];

describe('slides', () => {
  it('hold the 8 values once each', () => {
    for (let seed = 0; seed < 100; seed++) {
      expect([...shuffleSlides(seeded(seed))].sort((a, b) => a - b)).toEqual(values);
    }
    expect([...game().slides].sort((a, b) => a - b)).toEqual(values);
  });

  it('pay the picked slide once', () => {
    const state = game();
    const once = pickSlide(state, 3);
    expect(once.score).toBe(state.slides[3]);
    expect(once.slidePicked).toBe(3);
    expect(pickSlide(once, 4).score).toBe(once.score);
    expect(pickSlide(state, 8).slidePicked).toBeNull();
  });

  it('adds 20 for an opening race win and 0 for a loss', () => {
    expect(finishOpeningRace(game(), true).score).toBe(20);
    expect(finishOpeningRace(game(), false).score).toBe(0);
  });
});

describe('points', () => {
  it('reaches the target at 100', () => {
    expect(hasReachedTarget(game({ score: 99 }))).toBe(false);
    expect(hasReachedTarget(game({ score: 100 }))).toBe(true);
  });

  it('carries 130 over as 30', () => {
    const next = completeWorld(game({ score: 130 }));
    expect(next.score).toBe(30);
    expect(next.scoreAtWorldEntry).toBe(30);
    expect(next.worldIndex).toBe(1);
  });

  it('never goes below zero', () => {
    expect(completeWorld(game({ score: 40 })).score).toBe(0);
    expect(addPoints(game({ score: 5 }), -50).score).toBe(0);
  });

  it('spends only what the player has', () => {
    const poor = spendPoints(game({ score: 40 }), 59);
    expect(poor).toMatchObject({ ok: false, shortBy: 19 });
    expect(poor.state.score).toBe(40);
    expect(spendPoints(game({ score: 59 }), 59).state.score).toBe(0);
  });

  it('counts coins and ignores a repeat of the same coin', () => {
    expect(collectCoins(game(), 3)).toMatchObject({ score: 3, stats: { coinsCollected: 3 } });
    const once = collectCoin(game(), 'a');
    expect(collectCoin(once, 'a').score).toBe(1);
    expect(respawnCoins(once).progress.collectedCoinIds).toEqual([]);
  });

  it('pays the stash once, even after coins respawn', () => {
    const once = takeStash(game());
    expect(once.score).toBe(50);
    expect(takeStash(respawnCoins(once)).score).toBe(50);
  });

  it('knows when coins must respawn', () => {
    expect(coinsNeededToRespawn(100, false, 0)).toBe(false);
    expect(coinsNeededToRespawn(49, true, 0)).toBe(true);
    expect(coinsNeededToRespawn(50, true, 0)).toBe(false);
    expect(coinsNeededToRespawn(10, false, 89)).toBe(true);
    expect(coinsNeededToRespawn(0, false, 100)).toBe(false);
  });
});
