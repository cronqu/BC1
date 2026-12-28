import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { handsBusy, handsInput, handsPass, newHandsOff, type DeviceInput, type HandsOff } from '../src/rules';
import { seeded } from './helpers';

const feed = (state: HandsOff, ...inputs: DeviceInput[]): HandsOff => inputs.reduce((s, i) => handsInput(s, i), state);
const QUIET = CONFIG.breaks.handsOff.resumeAfterMs;

describe('hands off', () => {
  it('has the numbers asked for', () => {
    expect(CONFIG.breaks.handsOff).toEqual({ enabled: true, resumeAfterMs: 1500, mouseMovePx: 12 });
    expect(CONFIG.breaks.grownUp).toEqual({ enabled: true, holdMs: 2000 });
  });

  it('counts all the time while nothing is touched', () => {
    expect(handsPass(newHandsOff(), 400).counted).toBe(400);
    expect(handsBusy(newHandsOff())).toBe(false);
  });

  it('stops for as long as a key or a finger is held, and a quiet after', () => {
    let state = feed(newHandsOff(), { kind: 'down', id: 'key:Space' }, { kind: 'down', id: 'pointer:1' });
    expect(handsPass(state, 60_000).counted).toBe(0);
    state = feed(state, { kind: 'up', id: 'key:Space' });
    expect(handsPass(state, 60_000).counted).toBe(0);
    state = feed(state, { kind: 'up', id: 'pointer:1' });
    const early = handsPass(state, QUIET - 100);
    expect([early.counted, handsBusy(early.state)]).toEqual([0, true]);
    const after = handsPass(early.state, 400);
    expect([after.counted, handsBusy(after.state)]).toEqual([300, false]);
  });

  it('takes no notice of letting go of what was pressed before it started', () => {
    const start = newHandsOff();
    expect(feed(start, { kind: 'up', id: 'key:Enter' }, { kind: 'releaseAll' })).toBe(start);
  });

  it('stops for a mouse movement past the threshold only', () => {
    let state = feed(newHandsOff(), { kind: 'move', x: 100, y: 100 }, { kind: 'move', x: 108, y: 108 });
    expect(handsBusy(state)).toBe(false);
    state = feed(state, { kind: 'move', x: 100, y: 113 });
    expect(handsBusy(state)).toBe(true);
    // Slow creeping adds up.
    let creep = feed(newHandsOff(), { kind: 'move', x: 0, y: 0 });
    for (let x = 1; x <= 13; x++) creep = feed(creep, { kind: 'move', x, y: 0 });
    expect(handsBusy(creep)).toBe(true);
  });

  it('forgets what was held when the page loses its focus', () => {
    const state = feed(newHandsOff(), { kind: 'down', id: 'key:KeyA' }, { kind: 'releaseAll' });
    expect([state.held, handsPass(state, QUIET + 200).counted]).toEqual([[], 200]);
  });

  it('can be switched off', () => {
    const state = handsInput(newHandsOff(), { kind: 'down', id: 'key:A' }, { enabled: false, resumeAfterMs: 1500, mouseMovePx: 12 });
    expect(handsBusy(state)).toBe(false);
  });

  it('never counts more than the time that went by, whatever is done', () => {
    const rng = seeded(11);
    let state = newHandsOff();
    let went = 0;
    let counted = 0;
    for (let n = 0; n < 5000; n++) {
      const id = `k${Math.floor(rng() * 3)}`;
      const inputs: DeviceInput[] = [
        { kind: 'down', id }, { kind: 'up', id }, { kind: 'releaseAll' }, { kind: 'nudge' },
        { kind: 'move', x: rng() * 40, y: rng() * 40 },
      ];
      if (rng() < 0.3) state = handsInput(state, inputs[Math.floor(rng() * inputs.length)]);
      const ms = rng() < 0.01 ? -500 : rng() * 300;
      const passed = handsPass(state, ms);
      state = passed.state;
      went += Math.max(0, ms);
      counted += passed.counted;
      expect(passed.counted).toBeGreaterThanOrEqual(0);
      expect(passed.counted).toBeLessThanOrEqual(Math.max(0, ms));
    }
    expect(counted).toBeLessThanOrEqual(went);
  });
});
