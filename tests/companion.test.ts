import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { mansionLevelIds } from '../src/game/level/mansionPlan';
import { getLevel } from '../src/levels';
import { allCoins } from '../src/levels/cubeRoom';
import type { LevelData } from '../src/levels/types';
import { secretPayout, validateLevel } from '../src/levels/validate';
import {
  alertAwaitsMaya, canStartFinalRace, enterFloor, markFloorChased, markWaitHinted, passCompanion, isPastCompanion,
  pointsBeforeCompanion, waitHintDue,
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

describe("the thief's call waits for Maya", () => {
  const spot = { x: 1000, y: 328 };
  const { passPx, passSlackPx } = CONFIG.companion;
  const at = (score: number) => ({ ...game(), score });

  it('is switched on, and waits while she has not been reached', () => {
    expect(CONFIG.companion.alertWaitsForMaya).toBe(true);
    expect(passPx).toBe(260);
    expect(alertAwaitsMaya(at(150), true)).toBe(true);
    expect(alertAwaitsMaya(at(150), true, false)).toBe(false); // switched off
  });

  it('does not wait in a world without her, in a race, or once she has been used', () => {
    expect(alertAwaitsMaya(at(150), false)).toBe(false);
    expect(alertAwaitsMaya(startRace(at(150)), true)).toBe(false);
    expect(alertAwaitsMaya(advanceRide(riding(), rideMs), true)).toBe(false);
  });

  it('leaves a ride to its own hold', () => {
    expect(alertAwaitsMaya(riding(), true)).toBe(false);
    expect(holdsThiefAlert(riding(), { coinsFlying: 0, settling: false })).toBe(true);
  });

  it('ends for the visit once the hero has walked past her', () => {
    const past = passCompanion(at(40));
    expect(alertAwaitsMaya(past, true)).toBe(false);
    expect(ridePhase(past)).toBe('waiting'); // she can still be found
    expect(ridePhase(startRide(past))).toBe('riding');
    expect(passCompanion(riding()).progress.companionPassed).toBe(false); // found, not passed
    expect(alertAwaitsMaya(completeWorld(past), true)).toBe(true);
    expect(alertAwaitsMaya(restartWorldAfterGameOver(past), true)).toBe(true);
  });

  it('counts "past" from passPx beyond her spot', () => {
    expect(isPastCompanion(spot, spot.x + passPx, 420)).toBe(false);
    expect(isPastCompanion(spot, spot.x + passPx + 1, 420)).toBe(true);
    expect(isPastCompanion(spot, spot.x - 2000, 420)).toBe(false);
  });

  it('in a world that drops or climbs, does not count an earlier storey', () => {
    const x = spot.x + passPx + 1;
    const down = { ...spot, onward: 'down' as const };
    const up = { ...spot, onward: 'up' as const };
    expect(isPastCompanion(down, x, spot.y - passSlackPx - 1)).toBe(false); // higher: before her on the way down
    expect(isPastCompanion(down, x, spot.y - passSlackPx)).toBe(true);
    expect(isPastCompanion(down, x, spot.y + 2000)).toBe(true);
    expect(isPastCompanion(up, x, spot.y + passSlackPx + 1)).toBe(false); // lower: before her on the way up
    expect(isPastCompanion(up, x, spot.y + passSlackPx)).toBe(true);
    expect(isPastCompanion(up, x, spot.y - 2000)).toBe(true);
  });

  it('has its hint due once, when the score first reaches the target in the wait', () => {
    expect(waitHintDue(at(99), true)).toBe(false);
    expect(waitHintDue(at(100), true)).toBe(true);
    expect(waitHintDue(at(100), false)).toBe(false);
    const said = markWaitHinted(at(100));
    expect(waitHintDue(said, true)).toBe(false);
    expect(alertAwaitsMaya(said, true)).toBe(true); // still waiting
    expect(waitHintDue({ ...completeWorld(said), score: 100 }, true)).toBe(true); // the next world's own
    for (const words of [CONFIG.companion.waitHint.world, CONFIG.companion.waitHint.mansion]) expect(words).toContain('Maya');
  });

  it('is still waiting, and has said so, after a save and a load', () => {
    const back = deserialize(serialize(markWaitHinted(at(120)), 1));
    expect(back.ok && alertAwaitsMaya(back.state, true)).toBe(true);
    expect(back.ok && waitHintDue(back.state, true)).toBe(false);
    const walked = deserialize(serialize(passCompanion(at(20)), 1));
    expect(walked.ok && alertAwaitsMaya(walked.state, true)).toBe(false);
  });

  it('upgrades a version 4 save: still waiting, nothing said', () => {
    const old = JSON.parse(serialize({ ...at(30), version: 4 }));
    delete old.state.progress.companionPassed;
    delete old.state.progress.companionHinted;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && [loaded.state.version, loaded.state.progress.companionPassed, loaded.state.progress.companionHinted]).toEqual([CONFIG.saveVersion, false, false]);
  });
});

describe('Maya comes before 100 points', () => {
  /** Coins in each world, which moving them from before her to after her leaves as they were. */
  const totals: Record<string, number> = { ice: 114, desert: 103, normal: 103, falling: 108, cube: 103, ladder: 103, scary: 104 };
  const outdoor = Object.keys(totals).map((id) => `world:${id}`);
  const before = (level: LevelData): number =>
    pointsBeforeCompanion(level.companion!, {
      coins: allCoins(level),
      secrets: (level.secrets ?? []).map((s) => ({ x: s.x, pays: secretPayout(s) })),
      stash: level.stash,
    });

  it.each(outdoor)('%s: from nothing, everything before her comes to 89 at most', (id) => {
    const level = getLevel(id)!;
    expect(CONFIG.points.beforeCompanionMax).toBe(89);
    expect(before(level)).toBeLessThanOrEqual(CONFIG.points.beforeCompanionMax);
    expect(allCoins(level).length).toBe(totals[id.split(':')[1]]);
    // With the stash and both secrets before her, the rest of the way there still has coins to find.
    expect(before(level)).toBeGreaterThan(80);
  });

  // The route goes left to right up to her, so "before her" is "to the left": nothing earlier goes further right.
  it.each(outdoor)('%s: walking on always ends the wait', (id) => {
    const level = getLevel(id)!;
    const spot = level.companion!;
    const far = spot.x + CONFIG.companion.passPx;
    const ground = [...level.platforms, ...level.oneWay].filter((p) => p.x + p.w > far + 1);
    expect(ground.length).toBeGreaterThan(0);
    for (const p of ground) expect(isPastCompanion(spot, Math.max(p.x, far) + 1, p.y), `ledge at ${p.x}, ${p.y}`).toBe(true);
    expect(level.width - far).toBeGreaterThan(400);
  });

  it('says which way the route goes in the worlds that drop and climb', () => {
    expect(getLevel('world:falling')!.companion!.onward).toBe('down');
    expect(getLevel('world:ladder')!.companion!.onward).toBe('up');
  });

  describe('in the Mansion, where the race is chosen in the elevator', () => {
    const attic = getLevel('floor:attic')!;

    it('needs the attic, whatever the score', () => {
      let state = { ...game(), score: 500 };
      for (let i = 0; i < CONFIG.mansion.floorStyles.length; i++) {
        state = enterFloor(state, 10 + i).state;
        if (state.mansion.currentStyle !== 'attic') state = markFloorChased(state);
      }
      expect(state.mansion.visits).toHaveLength(mansionLevelIds().length - 1);
      expect(canStartFinalRace(state)).toBe(false);
    });

    it("has the attic's thief beyond her pass point, so chasing the thief walks past her", () => {
      const { x, noticePx = CONFIG.manor.noticePx } = attic.mansion!.thief!;
      expect(x - noticePx).toBeGreaterThan(attic.companion!.x + CONFIG.companion.passPx);
      expect(attic.mansion!.elevators[0].x).toBeLessThan(attic.companion!.x); // and the hero arrives before her
    });
  });
});
