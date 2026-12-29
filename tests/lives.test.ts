import { describe, expect, it } from 'vitest';
import {
  completeWorld,
  createNewGame,
  enterWorld,
  isGameOver,
  loseLife,
  loseRace,
  restartWorldAfterGameOver,
  setEasyMode,
  startRace,
  takeStash,
  collectCoin,
  usePortal,
} from '../src/rules';
import { deepFreeze, game } from './helpers';

describe('lives', () => {
  it('costs a life and 10 points, never below zero', () => {
    const next = loseLife(game({ score: 25 }));
    expect(next).toMatchObject({ lives: 7, score: 15, stats: { livesLost: 1 } });
    expect(loseLife(game({ score: 4 })).score).toBe(0);
  });

  it('gives 8 lives for the whole game', () => {
    let state = game();
    expect(state.lives).toBe(8);
    state = completeWorld(loseLife(state));
    expect(state.lives).toBe(7);
    for (let i = 0; i < 7; i++) state = loseLife(state);
    expect(isGameOver(state)).toBe(true);
  });

  it('restores the world on game over', () => {
    let state = enterWorld(game({ score: 70 }), () => 0.5);
    state = collectCoin(takeStash(state), 'a');
    state = usePortal(state, 'falling').state;
    expect(state.worldOrder[1]).toBe('falling');
    state = deepFreeze(startRace({ ...state, lives: 1 }));
    const restarted = restartWorldAfterGameOver(loseLife(state));
    expect(restarted).toMatchObject({ lives: 8, score: 70, scoreAtWorldEntry: 70 });
    expect(restarted.worldOrder).toEqual(createNewGame().worldOrder);
    expect(restarted.progress).toMatchObject({
      entered: true,
      collectedCoinIds: [],
      stashTaken: false,
      raceActive: false,
      portal: { spot: 1, used: false, swap: null },
    });
  });

  it('keeps the race on after a loss', () => {
    const next = loseRace(startRace(game({ score: 100 })));
    expect(next).toMatchObject({ lives: 7, score: 90, progress: { raceActive: true } });
  });
});

describe('easy mode', () => {
  it('starts a new game with 12 lives', () => {
    expect(createNewGame({ easyMode: true }).lives).toBe(12);
  });

  it('adds 4 lives once per world attempt', () => {
    const on = setEasyMode(game({ lives: 3 }), true);
    expect(on.lives).toBe(7);
    const again = setEasyMode(setEasyMode(on, false), true);
    expect(again.lives).toBe(7);
    const nextWorld = setEasyMode(setEasyMode(completeWorld(again), false), true);
    expect(nextWorld.lives).toBe(11);
  });

  it('caps lives at 8 when turned off, with no other change', () => {
    const state = deepFreeze(createNewGame({ easyMode: true }));
    const off = setEasyMode(state, false);
    expect(off).toEqual({ ...state, easyMode: false, lives: 8 });
  });

  it('changes nothing about the treats, the cheese, the break or the tennis ball', () => {
    const fresh = game({ lives: 5 });
    const state = deepFreeze({ ...fresh, shop: { treats: 2, cheese: true }, ball: 1, progress: { ...fresh.progress, breakOwed: true, ballRide: true } });
    for (const on of [true, false]) {
      const after = setEasyMode({ ...state, easyMode: !on }, on);
      expect(after).toEqual({ ...state, easyMode: on, easyBonusUsed: after.easyBonusUsed, lives: after.lives });
    }
  });

  it('restarts with 12 lives and a fresh bonus after game over', () => {
    const state = game({ easyMode: true, easyBonusUsed: true, lives: 0 });
    expect(restartWorldAfterGameOver(state)).toMatchObject({ lives: 12, easyBonusUsed: false });
  });
});
