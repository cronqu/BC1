import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  completeWorld,
  deserialize,
  enterWorld,
  finishSecret,
  isSecretFinished,
  loseLife,
  paySecret,
  restartWorldAfterGameOver,
  secretPaid,
  serialize,
} from '../src/rules';
import { deepFreeze, game } from './helpers';

const CAP = CONFIG.secrets.maxCoinsPerSecret;
const inWorld = () => deepFreeze(enterWorld(game({ score: 10, scoreAtWorldEntry: 10 }), () => 0.5));

describe('secrets', () => {
  it('pays up to the limit and records the find once', () => {
    const done = finishSecret(inWorld(), 'a', 99);
    expect(done.score).toBe(10 + CAP);
    expect(done.stats.coinsCollected).toBe(CAP);
    expect(done.progress.finishedSecretIds).toEqual(['a']);
    expect(done.stats.foundSecretIds).toEqual(['a']);
  });

  it('pays once when finished twice', () => {
    const once = deepFreeze(finishSecret(inWorld(), 'a', CAP));
    expect(finishSecret(once, 'a', CAP)).toEqual(once);
    expect(paySecret(once, 'a', 1)).toEqual(once);
  });

  it('keeps part payments within the limit over several tries', () => {
    let state = deepFreeze(paySecret(inWorld(), 'a', 2, 3));
    expect(isSecretFinished(state, 'a')).toBe(false);
    state = deepFreeze(paySecret(state, 'a', 5, 3));
    expect(secretPaid(state, 'a')).toBe(3);
    expect(state.score).toBe(13);
    expect(paySecret(state, 'a', 1, 3).score).toBe(13);
    expect(paySecret(state, 'b', -2).score).toBe(13);
  });

  it('game over gives back the secrets and their points, and keeps the permanent list without repeats', () => {
    let state = deepFreeze(finishSecret(inWorld(), 'a', CAP));
    for (let i = 0; i < 8; i++) state = deepFreeze(loseLife(state));
    state = deepFreeze(restartWorldAfterGameOver(state));
    expect(state.progress.finishedSecretIds).toEqual([]);
    expect(state.progress.secretCoins).toEqual({});
    expect(state.score).toBe(10);
    expect(state.stats.foundSecretIds).toEqual(['a']);
    const again = finishSecret(state, 'a', CAP);
    expect(again.score).toBe(10 + CAP);
    expect(again.stats.foundSecretIds).toEqual(['a']);
  });

  it('starts the next world with none finished', () => {
    const state = completeWorld(deepFreeze(finishSecret(inWorld(), 'a', CAP)));
    expect(state.progress.finishedSecretIds).toEqual([]);
    expect(state.stats.foundSecretIds).toEqual(['a']);
  });
});

describe('saving secrets', () => {
  const played = () => deepFreeze(paySecret(deepFreeze(finishSecret(inWorld(), 'a', CAP)), 'b', 2));

  it('keeps both lists through a save', () => {
    const state = played();
    expect(deserialize(serialize(state, 1))).toMatchObject({ ok: true, state });
  });

  it('loads a save made before secrets existed', () => {
    const old = JSON.parse(serialize(played(), 1));
    old.version = 1;
    old.state.version = 1;
    delete old.state.progress.finishedSecretIds;
    delete old.state.progress.secretCoins;
    delete old.state.stats.foundSecretIds;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.version).toBe(CONFIG.saveVersion);
    expect(loaded.state.score).toBe(played().score);
    expect(loaded.state.progress.finishedSecretIds).toEqual([]);
    expect(loaded.state.progress.secretCoins).toEqual({});
    expect(loaded.state.stats.foundSecretIds).toEqual([]);
  });

  it('reports damaged secret data without throwing', () => {
    for (const [where, key, value] of [
      ['progress', 'finishedSecretIds', 'a'],
      ['progress', 'secretCoins', [1]],
      ['progress', 'secretCoins', { a: -1 }],
      ['stats', 'foundSecretIds', [3]],
    ] as const) {
      const data = JSON.parse(serialize(played(), 1));
      data.state[where][key] = value;
      expect(deserialize(JSON.stringify(data))).toEqual({ ok: false, reason: 'damaged' });
    }
  });
});
