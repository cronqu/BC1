import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  advanceRide,
  buyCheese,
  buyTreat,
  defaultPreferences,
  deserialize,
  finishBreak,
  flightDue,
  flyToNextWorld,
  gameSettings,
  oweBreak,
  readPreferences,
  serialize,
  settingsOnLoad,
  startRide,
  usePortal,
  useBallForRide,
  type GameState,
} from '../src/rules';
import { game } from './helpers';

const HISTORY = { last: ['march'], used: ['march'] };

/** As session.startRide does it: the ride, then the tennis ball on it. */
const ride = (state: GameState): GameState => useBallForRide(startRide(state));
/** The ride run out, and the flight if she has wings. */
const toTheEnd = (state: GameState): GameState => flyToNextWorld(advanceRide(state, state.progress.companionMs!));
/** In the second world, with a ball earned by the first world's break. */
const withBall = (patch: Partial<GameState> = {}): GameState => ({ ...finishBreak(game({ score: 200, ...patch }), HISTORY), worldIndex: 1 });

describe('the treat shop and the portal while a break is owed', () => {
  // Owed with no race marked as on: the shop goes by the owed break itself too.
  const owed = oweBreak(game({ score: 200 }));

  it('sells nothing and swaps no world', () => {
    expect(buyTreat(owed)).toMatchObject({ ok: false, reason: 'raceActive' });
    expect(buyCheese(owed)).toMatchObject({ ok: false, reason: 'raceActive' });
    const chosen = owed.worldOrder[2];
    expect(usePortal(owed, chosen)).toMatchObject({ ok: false, reason: 'raceActive' });
    expect([buyTreat(owed).state.score, buyCheese(owed).state.score]).toEqual([200, 200]);
  });

  it('opens again once the break is done', () => {
    expect(buyTreat(finishBreak(owed, HISTORY)).ok).toBe(true);
  });
});

describe('the cheese flight and the break', () => {
  it('owes no break and gives no ball for the world flown out of', () => {
    const before = game({ score: 200, shop: { treats: 0, cheese: true } });
    const riding = ride(before);
    expect(flightDue(advanceRide(riding, riding.progress.companionMs!))).toBe(true);
    const flown = toTheEnd(riding);
    expect([flown.worldIndex, flown.progress.breakOwed, flown.progress.raceActive, flown.ball]).toEqual([1, false, false, null]);
    expect(flown.breaks).toEqual(before.breaks);
  });

  it('leaves a ball that could not be used yet, for the next ride', () => {
    // Earned in this very world (its race was lost until the world began again), so not usable here.
    const earned = finishBreak(game({ score: 200, shop: { treats: 0, cheese: true } }), HISTORY);
    const riding = ride(earned);
    expect([riding.ball, riding.progress.ballRide, riding.progress.companionWinged]).toEqual([0, false, true]);
    const flown = toTheEnd(riding);
    expect([flown.worldIndex, flown.ball, flown.progress.breakOwed]).toEqual([1, 0, false]);
    const next = ride(flown);
    expect([next.ball, next.progress.ballRide]).toEqual([null, true]);
  });
});

describe('the ball, treats and cheese on one ride', () => {
  it('are all taken: a longer ride with high jumps and wings, then the flight', () => {
    const riding = ride(withBall({ shop: { treats: 2, cheese: true } }));
    expect([riding.ball, riding.progress.ballRide, riding.progress.companionWinged]).toEqual([null, true, true]);
    expect(riding.progress.companionMs).toBe(CONFIG.companion.rideMs + 2 * CONFIG.companion.treat.addMs);
    const flown = toTheEnd(riding);
    expect([flown.worldIndex, flown.ball, flown.progress.ballRide, flown.progress.breakOwed]).toEqual([2, null, false, false]);
  });

  it('keeps the high jump for the time a treat bought during the ride adds', () => {
    const riding = advanceRide(ride(withBall()), CONFIG.companion.rideMs - 1000);
    const fed = buyTreat(riding);
    expect(fed.ok).toBe(true);
    expect([fed.state.progress.companionMs, fed.state.progress.ballRide]).toEqual([1000 + CONFIG.companion.treat.addMs, true]);
  });
});

describe('the grown-up check as a setting', () => {
  it('is on until it is switched off, and a damaged value leaves it on', () => {
    expect(defaultPreferences().grownUpCheck).toBe(true);
    expect(readPreferences({ grownUpCheck: 'no' }).grownUpCheck).toBe(true);
    expect(readPreferences({ grownUpCheck: false }).grownUpCheck).toBe(false);
  });

  const off = { ...gameSettings(defaultPreferences()), grownUpCheck: false };

  it('is saved with the game, and comes back with it', () => {
    const loaded = deserialize(serialize(game({ settings: off }), 1));
    expect(loaded.ok && loaded.state.settings).toEqual(off);
    expect(settingsOnLoad(off, false, defaultPreferences(), {}).grownUpCheck).toBe(false);
  });

  it('is on in a save from before it, whose other settings stay', () => {
    const data = JSON.parse(serialize(game({ settings: { ...off, musicVolume: 0.2 } }), 1));
    delete data.state.settings.grownUpCheck;
    const loaded = deserialize(JSON.stringify(data));
    expect(loaded.ok && loaded.state.settings).toEqual({ ...off, musicVolume: 0.2, grownUpCheck: true });
  });
});
