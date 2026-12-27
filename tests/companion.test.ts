import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { getLevel } from '../src/levels';
import { validateLevel } from '../src/levels/validate';
import {
  advanceRide, barkGapMs, barkHeard, chargeBump, chargeHazard, collectCoins, completeWorld, createSaveStore, deserialize, endRide, grantPowerUp, hasPowerUp,
  hasReachedTarget, holdsThiefAlert, insideHouse, startRace, takeStash,
  popEnemy, restartWorldAfterGameOver, rideMsLeft, ridePhase, serialize, setRideTime, startRide, type StorageLike,
} from '../src/rules';
import { game } from './helpers';

const { rideMs, coinsPerEnemy } = CONFIG.companion;
const riding = () => startRide({ ...game(), score: 40 });

describe("Maya mode's ride", () => {
  it('lasts 20 seconds and pays 10 coins an enemy', () => {
    expect(rideMs).toBe(20_000);
    expect(coinsPerEnemy).toBe(10);
  });

  it('waits, then rides, then is over', () => {
    const before = game();
    expect(ridePhase(before)).toBe('waiting');
    const on = startRide(before);
    expect([ridePhase(on), rideMsLeft(on)]).toEqual(['riding', rideMs]);
    const off = advanceRide(on, rideMs);
    expect([ridePhase(off), rideMsLeft(off)]).toEqual(['done', 0]);
  });

  it('counts down only while the level is being played, and never below 0', () => {
    const on = riding();
    expect(rideMsLeft(advanceRide(on, 1000))).toBe(rideMs - 1000);
    expect(rideMsLeft(advanceRide(on, 1000, false))).toBe(rideMs);
    expect(rideMsLeft(advanceRide(on, rideMs * 3))).toBe(0);
  });

  it('is once in each visit: a second hop does nothing', () => {
    const over = advanceRide(riding(), rideMs);
    expect(ridePhase(startRide(over))).toBe('done');
    const half = advanceRide(riding(), rideMs / 2);
    expect(rideMsLeft(startRide(half))).toBe(rideMs / 2);
  });

  it('waits again in the next world and after a game over', () => {
    const over = advanceRide(riding(), rideMs);
    expect(ridePhase(completeWorld(over))).toBe('waiting');
    expect(ridePhase(restartWorldAfterGameOver(over))).toBe('waiting');
  });

  it('ends when a race starts, and leaves a waiting dog waiting', () => {
    expect(ridePhase(endRide(riding()))).toBe('done');
    expect(ridePhase(endRide(game()))).toBe('waiting');
  });

  it('gives exactly 10 coins for a popped enemy, as score and as coins collected', () => {
    const on = riding();
    const after = popEnemy(on);
    expect(after.score).toBe(on.score + 10);
    expect(after.stats.coinsCollected).toBe(on.stats.coinsCollected + 10);
    expect(popEnemy(game()).score).toBe(game().score);
  });

  it('lets off every cost, and keeps the bubble shield for later', () => {
    const on = grantPowerUp(riding(), 'shield');
    for (const charge of [chargeBump(on), chargeHazard(on)]) {
      expect(charge.cancelled).toBe(true);
      expect([charge.state.score, charge.state.lives, charge.state.stats.livesLost]).toEqual([on.score, on.lives, 0]);
      expect(hasPowerUp(charge.state, 'shield')).toBe(true);
    }
    const over = advanceRide(riding(), rideMs);
    expect(chargeHazard(over).state.lives).toBe(over.lives - 1);
    expect(chargeBump(over).state.score).toBe(over.score - CONFIG.bump.coinCost);
  });

  it('can have its time set in development only while riding', () => {
    expect(rideMsLeft(setRideTime(riding(), 4000))).toBe(4000);
    expect(ridePhase(setRideTime(game(), 4000))).toBe('waiting');
  });

  it('holds its clock inside a house', () => {
    const house = [{ x: 100, y: 420, w: 200, h: 132 }];
    expect(insideHouse(house, 200, 420)).toBe(true);
    expect(insideHouse(house, 90, 420)).toBe(false);
    expect(insideHouse(house, 200, 270)).toBe(false); // on the roof
  });
});

describe("the thief's call during the ride", () => {
  const still = { coinsFlying: 0, settling: false };
  const at = (score: number) => startRide({ ...game(), score });

  it('is switched on, and waits for the whole ride however the 100 points came', () => {
    expect(CONFIG.companion.holdThiefAlert).toBe(true);
    const bySource = [popEnemy(at(90)), collectCoins(at(99)), takeStash(at(60)), { ...at(0), score: 250 }];
    for (const state of bySource) {
      expect(hasReachedTarget(state)).toBe(true); // the score counts
      expect(holdsThiefAlert(state, still)).toBe(true);
      expect(holdsThiefAlert(advanceRide(state, rideMs - 1), still)).toBe(true);
    }
  });

  it('comes once the ride is over, the coins have landed and the hero stands on something', () => {
    const over = advanceRide(popEnemy(at(90)), rideMs);
    expect(holdsThiefAlert(over, { coinsFlying: 3, settling: false })).toBe(true);
    expect(holdsThiefAlert(over, { coinsFlying: 0, settling: true })).toBe(true);
    expect(holdsThiefAlert(over, still)).toBe(false);
  });

  it('is not held when no ride was taken', () => {
    expect(holdsThiefAlert({ ...game(), score: 100 }, still)).toBe(false);
  });

  it('waits again for a ride loaded half way through', () => {
    const half = advanceRide(popEnemy(at(95)), rideMs / 2);
    const back = deserialize(serialize(half, 1));
    expect(back.ok && holdsThiefAlert(back.state, still)).toBe(true);
  });

  it('waits only for the coins when the flag is off', () => {
    expect(holdsThiefAlert(at(100), still, false)).toBe(false);
    expect(holdsThiefAlert(at(100), { coinsFlying: 1, settling: false }, false)).toBe(true);
  });

  it('leaves no ride behind when the world ends by another road', () => {
    const riding100 = popEnemy(at(90));
    expect(ridePhase(endRide(startRace(riding100)))).toBe('done'); // a race starting (the Mansion's elevator)
    expect(ridePhase(completeWorld(riding100))).toBe('waiting'); // the next world starts afresh
    expect(ridePhase(restartWorldAfterGameOver(riding100))).toBe('waiting');
  });
});

describe('her barking while she hides', () => {
  const bark = CONFIG.companion.bark;
  const waiting = game();

  it('is louder the nearer the hero is', () => {
    const far = barkHeard(waiting, 1500, 0)!;
    const nearer = barkHeard(waiting, 700, 0)!;
    const close = barkHeard(waiting, 100, 0)!;
    expect(far.volume).toBeLessThan(nearer.volume);
    expect(nearer.volume).toBeLessThan(close.volume);
    expect(close.volume).toBe(bark.maxVolume);
    expect(barkHeard(waiting, bark.rangePx, 0)!.volume).toBeCloseTo(bark.minVolume);
  });

  it('comes from her side, and from the middle when she is right above', () => {
    expect(barkHeard(waiting, -900, 0)!.pan).toBe(-1);
    expect(barkHeard(waiting, 900, 0)!.pan).toBe(1);
    expect(barkHeard(waiting, -bark.panPx / 2, 0)!.pan).toBeCloseTo(-0.5);
    expect(barkHeard(waiting, 0, -92)!.pan).toBe(0);
  });

  it('is silent out of earshot, up and down too', () => {
    expect(barkHeard(waiting, bark.rangePx + 1, 0)).toBeNull();
    expect(barkHeard(waiting, 0, -(bark.rangePx + 1))).toBeNull();
    expect(barkHeard(waiting, -bark.rangePx, bark.rangePx)).toBeNull();
  });

  it('stops once she is found and does not start again', () => {
    expect(barkHeard(riding(), 100, 0)).toBeNull();
    expect(barkHeard(advanceRide(riding(), rideMs), 100, 0)).toBeNull();
    expect(barkHeard(completeWorld(advanceRide(riding(), rideMs)), 100, 0)).not.toBeNull(); // the next world's dog
  });

  it('comes every few seconds, a little unevenly, and listens sooner when unheard', () => {
    expect(barkGapMs(true, 0.5)).toBe(bark.everyMs);
    expect(barkGapMs(true, 0)).toBe(bark.everyMs - bark.jitterMs);
    expect(barkGapMs(true, 1)).toBe(bark.everyMs + bark.jitterMs);
    expect(barkGapMs(false, 1)).toBe(bark.listenMs);
  });
});

describe('a saved ride', () => {
  it('comes back with the time it had left', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    };
    const store = createSaveStore(storage);
    store.saveSlot(0, advanceRide(riding(), 12_000));
    const loaded = store.loadSlot(0);
    expect(loaded.ok && rideMsLeft(loaded.state)).toBe(rideMs - 12_000);
  });

  it('loads a save from before Maya mode with the dog waiting', () => {
    const old = JSON.parse(serialize(game()));
    old.version = 3;
    old.state.version = 3;
    delete old.state.progress.companionMs;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && ridePhase(loaded.state)).toBe('waiting');
  });

  it('refuses a damaged ride time', () => {
    const bad = JSON.parse(serialize(game()));
    bad.state.progress.companionMs = -5;
    expect(deserialize(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe("the waiting dog's place in a level", () => {
  const flat = getLevel('test:dog-flat')!;
  const says = (level: typeof flat, words: RegExp): void => expect(validateLevel(level).join('; ')).toMatch(words);

  it('has fixtures that pass', () => {
    for (const id of ['flat', 'dark', 'ladders', 'cube', 'fall']) expect(validateLevel(getLevel(`test:dog-${id}`)!)).toEqual([]);
  });

  it('must be on solid ground, clear of harm', () => {
    says({ ...flat, companion: { x: 420, y: 300 } }, /solid ground/);
    says({ ...flat, companion: { x: 1640, y: 420 } }, /solid ground|harm/);
    says({ ...flat, companion: { x: flat.hazards[0].x, y: 420 } }, /harm/);
    says({ ...flat, companion: { x: 2900, y: 420 } }, /thief's house/);
  });

  it('is never in a race or the Mansion lobby', () => {
    says({ ...getLevel('race:ice')!, companion: { x: 100, y: 420 } }, /world level/);
    says({ ...getLevel('world:mansion')!, companion: { x: 200, y: 420 } }, /lobby/);
  });
});
