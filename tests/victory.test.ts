import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/game/audio/tracks';
import { FOLK_STEPS, lineAt, playTimeLabel, statRows, victorySteps } from '../src/game/story/victory';
import { NAMES } from '../src/names';
import * as R from '../src/rules';
import { CONFIG } from '../src/config';

const steps = victorySteps('Pip');

describe('the victory scene', () => {
  it('returns the coins, then shows the stats, the credits and the last buttons', () => {
    expect(steps.map((s) => s.id)).toEqual(['arrive', 'sorry', ...FOLK_STEPS, 'bun', 'cheer', 'stats', 'credits', 'end']);
  });

  it('gives every townsperson a step of their own with their own words', () => {
    expect(FOLK_STEPS).toHaveLength(NAMES.townspeople.length);
    const said = FOLK_STEPS.map((id) => lineAt(steps.find((s) => s.id === id)!, 0));
    NAMES.townspeople.forEach((name, i) => expect(said[i].startsWith(`${name.split(' the ')[0]}:`)).toBe(true));
    expect(new Set(said).size).toBe(said.length);
  });

  it('plays the story steps by themselves and waits at the cards', () => {
    for (const s of steps) {
      const card = s.id === 'stats' || s.id === 'credits' || s.id === 'end';
      expect(s.ms === null).toBe(card);
      if (s.ms !== null) {
        expect(s.ms).toBeGreaterThan(CONFIG.victory.pressAfterMs);
        for (const [at] of s.lines) expect(at).toBeLessThan(s.ms);
      }
    }
  });

  it('changes the caption part way through a step', () => {
    const sorry = steps.find((s) => s.id === 'sorry')!;
    expect(lineAt(sorry, 0)).toContain('sorry');
    expect(lineAt(sorry, CONFIG.victory.stepMs - 1)).toContain('help give them back');
    expect(lineAt(steps.find((s) => s.id === 'stats')!, 5000)).toBe('');
  });

  it('cheers for the hero by name', () => {
    expect(lineAt(steps.find((s) => s.id === 'cheer')!, 0)).toContain('Pip');
  });

  it('has its own looping tune', () => {
    expect(TRACKS.victory.loop).toBe(true);
  });
});

describe('the final stats', () => {
  it('writes the time played in plain words', () => {
    expect(playTimeLabel(0)).toBe('0 seconds');
    expect(playTimeLabel(1999)).toBe('1 second');
    expect(playTimeLabel(59_000)).toBe('59 seconds');
    expect(playTimeLabel(60_000)).toBe('1 min 0 s');
    expect(playTimeLabel(725_000)).toBe('12 min 5 s');
    expect(playTimeLabel(5_432_000)).toBe('1 h 30 min');
  });

  it('counts every coin picked up, stashes and secrets too, not the score', () => {
    let state = R.createNewGame({ rng: () => 0.5 });
    state = R.finishOpeningRace(state, true); // points, not coins
    state = R.pickSlide(state, 0); // points, not coins
    expect(state.stats.coinsCollected).toBe(0);
    state = R.enterWorld(state);
    state = R.collectCoin(state, 'world:ice:a');
    state = R.collectCoins(state, 2);
    state = R.takeStash(state);
    state = R.paySecret(state, 'nook', 3);
    const coins = 1 + 2 + CONFIG.points.stashCoins + 3;
    expect(state.stats.coinsCollected).toBe(coins);
    // Spending, losing a life, winning a world and game over take none of them away.
    state = R.chargeBump(state).state;
    state = R.loseLife(state);
    state = R.completeWorld(state);
    state = R.restartWorldAfterGameOver(state);
    expect(state.stats.coinsCollected).toBe(coins);
    expect(state.stats.livesLost).toBe(1);
    expect(statRows(state.stats).map((r) => r.value)).toEqual(['0 seconds', `${coins}`, '1']);
  });

  it('keeps the stats and the finished mark through a save', () => {
    let state = R.addPlayTime(R.createNewGame({ rng: () => 0.5 }), 90_500);
    state = R.loseLife(R.collectCoins(state, 7));
    while (!R.isGameComplete(state)) state = R.completeWorld(state);
    const loaded = R.deserialize(R.serialize(state, 1));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(R.isGameComplete(loaded.state)).toBe(true);
    expect(R.currentWorld(loaded.state)).toBeNull();
    expect(loaded.state.stats).toEqual(state.stats);
  });
});
