import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { scrollSpeed } from '../src/game/level/fallingPlan';
import { stepClock } from '../src/game/level/ghostPlan';
import { rollTimes } from '../src/game/level/ladderPlan';
import {
  createNewGame, defaultPreferences, deserialize, effectiveReducedMotion, gameSettings, readPreferences, serialize,
  eased, setEasyMode, settingsOnLoad, type GameSettings, type GameState,
} from '../src/rules';

const chosen: GameSettings = { musicVolume: 0.2, effectsVolume: 1, muted: true, reducedMotion: true, grownUpCheck: true };

const loaded = (saved: string): GameState => {
  const result = deserialize(saved);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};

describe('stored settings', () => {
  it('starts with the configured volumes, sound on, motion following the device and Easy mode off', () => {
    expect(readPreferences(null)).toEqual({
      musicVolume: CONFIG.audio.musicVolume, effectsVolume: CONFIG.audio.effectsVolume, muted: false, reducedMotion: null, grownUpCheck: true, easyMode: false,
    });
  });

  it('reads each value by itself, so a damaged one loses only itself', () => {
    const got = readPreferences({ musicVolume: 'loud', effectsVolume: 7, muted: true, reducedMotion: 'yes', easyMode: 1 });
    expect(got).toEqual({ ...defaultPreferences(), effectsVolume: 1, muted: true });
    expect(readPreferences('nonsense')).toEqual(defaultPreferences());
  });

  it('reads the sound settings stored before there was a settings panel', () => {
    const old = { musicVolume: 0.4, effectsVolume: 0.2, muted: true };
    expect(readPreferences(old)).toEqual({ ...old, reducedMotion: null, grownUpCheck: true, easyMode: false });
  });
});

describe('reduced motion', () => {
  it('follows the device until the player chooses, and then the choice wins', () => {
    expect(effectiveReducedMotion(null, false)).toBe(false);
    expect(effectiveReducedMotion(null, true)).toBe(true);
    expect(effectiveReducedMotion(false, true)).toBe(false);
    expect(effectiveReducedMotion(true, false)).toBe(true);
  });
});

describe('settings when a game is opened', () => {
  const device = { ...defaultPreferences(), musicVolume: 0.8, easyMode: true };

  it('uses the ones saved with the game', () => {
    expect(settingsOnLoad(chosen, false, device, {})).toEqual({ ...chosen, easyMode: false });
  });

  it('lets what was changed on the title screen win', () => {
    expect(settingsOnLoad(chosen, false, device, { muted: false, easyMode: true })).toEqual({ ...chosen, muted: false, easyMode: true });
  });

  it('keeps the device settings for a save from before settings, with the game’s own Easy mode', () => {
    expect(settingsOnLoad(null, false, device, {})).toEqual({ ...gameSettings(device), easyMode: false });
  });
});

describe('settings in a save (version 5)', () => {
  it('keeps them with the game', () => {
    const state = createNewGame({ easyMode: true, settings: chosen });
    const back = loaded(serialize(state));
    expect(back.settings).toEqual(chosen);
    expect(back.easyMode).toBe(true);
    expect(back.lives).toBe(CONFIG.lives.easyStart);
  });

  it('upgrades a version 4 save, which had none', () => {
    const data = JSON.parse(serialize(createNewGame()));
    data.version = 4;
    data.state.version = 4;
    delete data.state.settings;
    const state = loaded(JSON.stringify(data));
    expect(state.version).toBe(CONFIG.saveVersion);
    expect(state.settings).toBeNull();
    expect(state.lives).toBe(CONFIG.lives.start);
  });

  it('still loads a game whose saved settings hold a damaged value', () => {
    const data = JSON.parse(serialize(createNewGame({ settings: chosen })));
    data.state.settings.musicVolume = 'loud';
    data.state.settings.muted = { wrong: true };
    expect(loaded(JSON.stringify(data)).settings).toEqual({ ...chosen, musicVolume: CONFIG.audio.musicVolume, muted: false });
  });
});

describe('Easy mode lives, switched from the settings', () => {
  it('adds the bonus once per world attempt however often it is switched', () => {
    let state = createNewGame();
    state = setEasyMode(state, true);
    expect(state.lives).toBe(12);
    state = setEasyMode(setEasyMode(state, false), true);
    expect(state.lives).toBe(CONFIG.lives.start); // capped when it went off, and no second bonus
  });

  it('keeps fewer lives than the normal start when it goes off', () => {
    const state = setEasyMode({ ...createNewGame({ easyMode: true }), lives: 5 }, false);
    expect(state.lives).toBe(5);
  });
});

describe('Easy mode hazard times and speeds', () => {
  it('leaves every number alone when Easy mode is off', () => {
    expect(eased(1000, 1.5, false)).toBe(1000);
    expect(rollTimes({} as never).warn).toBe(CONFIG.ladders.warnMs);
    expect(scrollSpeed({} as never, false)).toBe(CONFIG.falling.scrollSpeed);
    expect(scrollSpeed({} as never, false, false)).toBe(CONFIG.falling.scrollSpeed);
  });

  it('lengthens every warning and slows everything that comes after the player', () => {
    const { crumble, desert, trap, ladders, ghosts, falling, helper, race } = CONFIG;
    for (const longer of [
      crumble.easyCrackMultiplier, desert.quicksand.easySinkMultiplier, desert.storm.easyWarnMultiplier,
      trap.easyWarnMultiplier, ladders.easyWarnMultiplier, ghosts.easyTellMultiplier,
    ]) {
      expect(longer).toBeGreaterThan(1);
    }
    for (const slower of [falling.easySpeedFactor, helper.easySpeedMultiplier, race.easySpeedMultiplier]) {
      expect(slower).toBeGreaterThan(0.5);
      expect(slower).toBeLessThan(1);
    }
  });

  it('gives a longer ladder warning, the same time out and away, and a slower view in the Falling world', () => {
    const easy = rollTimes({} as never, true);
    expect(easy.warn).toBe(CONFIG.ladders.warnMs * CONFIG.ladders.easyWarnMultiplier);
    expect([easy.out, easy.away]).toEqual([CONFIG.ladders.outMs, CONFIG.ladders.awayMs]);
    expect(scrollSpeed({} as never, false, true)).toBe(CONFIG.falling.scrollSpeed * CONFIG.falling.easySpeedFactor);
    expect(scrollSpeed({} as never, true, true)).toBeLessThan(scrollSpeed({} as never, true, false));
  });

  it('gives a ghost the longer warning it is handed', () => {
    const out = stepClock({ phase: 'hidden', leftMs: 1 }, 2, {} as never, false, 2100);
    expect(out).toEqual({ phase: 'tell', leftMs: 2100 });
    expect(stepClock({ phase: 'hidden', leftMs: 1 }, 2, {} as never, false).leftMs).toBe(CONFIG.ghosts.tellMs);
  });
});
