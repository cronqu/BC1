/** "Treats for Maya": buying and refusing, what a ride eats, the cheese's flight and the saved game. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  advanceRide, buyCheese, buyTreat, cheeseRefusal, completeWorld, currentWorld, deserialize, enterWorld, flightDue, flyToNextWorld,
  holdsThiefAlert, markRefundSaid, restartWorldAfterGameOver, rideMsLeft, ridePhase, rideTotalMs, serialize, startRace,
  startRide, treatRefusal, usePortal, type GameState,
} from '../src/rules';
import { game, seeded } from './helpers';

const { rideMs, treat, maxTreats, cheese } = CONFIG.companion;
const visit = (score: number, patch: Partial<GameState> = {}): GameState => enterWorld(game({ score, ...patch }), seeded(5), 4);
const mansion = (score: number, patch: Partial<GameState> = {}): GameState => {
  const order = game().worldOrder;
  return enterWorld(game({ score, worldIndex: order.indexOf('mansion'), ...patch }), seeded(5), 3);
};
const nothing = { treats: 0, cheese: false };
const over = (state: GameState): GameState => advanceRide(state, 1e9);

it('the prices and limits', () => {
  expect([treat.cost, treat.addMs, maxTreats, cheese.cost]).toEqual([20, 5000, 4, 100]);
});

describe('a dog treat', () => {
  it('costs 20 and is held', () => {
    const bought = buyTreat(visit(50));
    expect([bought.ok, bought.state.score, bought.state.shop.treats]).toEqual([true, 30, 1]);
  });

  it('is refused without the coins, saying how many are missing', () => {
    const refused = buyTreat(visit(12));
    expect([refused.ok, refused.reason, refused.shortBy, refused.state.score, refused.state.shop]).toEqual([false, 'points', 8, 12, nothing]);
  });

  it('is refused during a race, and at four held', () => {
    expect(buyTreat(startRace(visit(80))).reason).toBe('raceActive');
    let state = visit(200);
    for (let i = 0; i < maxTreats; i++) state = buyTreat(state).state;
    expect([state.shop.treats, state.score]).toEqual([4, 120]);
    expect([buyTreat(state).reason, buyTreat(state).state.score]).toEqual(['full', 120]);
  });

  it('adds 5 seconds each to the next ride, which eats them all', () => {
    let state = visit(100);
    state = buyTreat(buyTreat(state).state).state;
    const on = startRide(state);
    expect([rideMsLeft(on), rideTotalMs(on), on.shop.treats]).toEqual([rideMs + 10_000, rideMs + 10_000, 0]);
    expect(rideTotalMs(advanceRide(on, 7000))).toBe(rideMs + 10_000);
  });

  it('adds 5 seconds at once when bought during a ride, with no limit of four', () => {
    let state = advanceRide(startRide(visit(120)), 3000);
    for (let i = 1; i <= 5; i++) {
      state = buyTreat(state).state;
      expect([rideMsLeft(state), rideTotalMs(state), state.shop.treats]).toEqual([rideMs - 3000 + i * 5000, rideMs + i * 5000, 0]);
    }
  });

  it('is kept into a later world when bought after the ride, but not in the Mansion, where none is left', () => {
    const kept = buyTreat(over(startRide(visit(60))));
    expect([kept.ok, kept.state.shop.treats, completeWorld(kept.state).shop.treats]).toEqual([true, 1, 1]);
    expect(treatRefusal(over(startRide(mansion(60))))).toBe('used');
    expect(buyTreat(mansion(60)).state.shop.treats).toBe(1);
  });
});

describe('a wheel of cheese', () => {
  it('costs 100, and one is held at most', () => {
    const bought = buyCheese(visit(130));
    expect([bought.ok, bought.state.score, bought.state.shop.cheese]).toEqual([true, 30, true]);
    expect(buyCheese({ ...bought.state, score: 300 }).reason).toBe('held');
    expect([buyCheese(visit(99)).reason, buyCheese(visit(99)).shortBy]).toEqual(['points', 1]);
  });

  it('is never sold to be wasted: not in a race, not after the ride, not in the Mansion', () => {
    expect(buyCheese(startRace(visit(150))).reason).toBe('raceActive');
    expect(buyCheese(over(startRide(visit(150)))).reason).toBe('used');
    expect(buyCheese(mansion(150)).reason).toBe('mansion');
  });

  it('gives the ride wings, and the ride runs its time, treats too', () => {
    let state = buyCheese(visit(140)).state;
    state = buyTreat(state).state;
    const on = startRide(state);
    expect([on.progress.companionWinged, on.shop, rideMsLeft(on)]).toEqual([true, nothing, rideMs + 5000]);
    expect(cheeseRefusal(on)).toBe('held');
    expect(flightDue(advanceRide(on, rideMs))).toBe(false);
    expect(flightDue(over(on))).toBe(true);
  });

  it('bought during a ride gives wings at once', () => {
    const bought = buyCheese(startRide(visit(110)));
    expect([bought.state.progress.companionWinged, bought.state.shop.cheese, bought.state.score]).toEqual([true, false, 10]);
  });

  it('holds the thief\'s call all the way to the flight', () => {
    const on = over(startRide(buyCheese(visit(100)).state));
    expect(holdsThiefAlert({ ...on, score: 130 }, { coinsFlying: 0, settling: false })).toBe(true);
    expect(holdsThiefAlert({ ...on, score: 130 }, { coinsFlying: 0, settling: false }, false)).toBe(true);
  });

  it('flies to the next world: finished, with the score carried whole and no race', () => {
    const ready = { ...over(startRide(buyCheese(visit(100)).state)), score: 140 };
    const landed = flyToNextWorld(ready);
    expect([landed.worldIndex, currentWorld(landed), landed.score, landed.scoreAtWorldEntry]).toEqual([1, 'desert', 140, 140]);
    expect([landed.progress.entered, landed.progress.companionWinged, ridePhase(landed), landed.easyBonusUsed]).toEqual([false, false, 'waiting', false]);
    expect(landed.stats).toEqual(ready.stats);
    expect(flightDue(landed)).toBe(false);
    expect(flyToNextWorld(landed)).toEqual(landed);
  });

  it('flies the worlds in the order a portal swap made', () => {
    const swapped = usePortal(visit(200), 'scary').state;
    const landed = flyToNextWorld(over(startRide(buyCheese(swapped).state)));
    expect(currentWorld(landed)).toBe('scary');
  });

  it('does not fly without wings, during the ride, in a race or out of the Mansion', () => {
    expect(flyToNextWorld(over(startRide(visit(100)))).worldIndex).toBe(0);
    expect(flightDue(startRide(buyCheese(visit(100)).state))).toBe(false);
    const inMansion = over(startRide(mansion(0, { shop: { treats: 0, cheese: true } })));
    expect(flightDue(inMansion)).toBe(false);
  });

  it('is given back if a race starts before the flight', () => {
    const race = startRace(startRide(buyCheese(visit(100)).state));
    expect([race.shop.cheese, race.progress.companionWinged]).toEqual([true, false]);
  });

  it('stays held when the world ends another way, with her passed and not found', () => {
    const held = buyCheese(visit(100)).state;
    const next = enterWorld(completeWorld(startRace({ ...held, score: 100 })), seeded(2), 4);
    expect([currentWorld(next), next.shop.cheese]).toEqual(['desert', true]);
    expect(holdsThiefAlert(next, { coinsFlying: 0, settling: false })).toBe(false);
  });

  it('turns back into 100 coins on reaching the Mansion, and says so once', () => {
    const arrived = mansion(7, { shop: { treats: 2, cheese: true } });
    expect([arrived.score, arrived.scoreAtWorldEntry, arrived.shop, arrived.progress.cheeseRefunded]).toEqual([107, 107, { treats: 2, cheese: false }, true]);
    expect(markRefundSaid(arrived).progress.cheeseRefunded).toBe(false);
    const again = restartWorldAfterGameOver(arrived);
    expect([again.score, again.shop]).toEqual([107, { treats: 2, cheese: false }]);
  });
});

describe('a game over', () => {
  it('puts back the score and what was held on entering the world', () => {
    const start = visit(150, { shop: { treats: 1, cheese: false } });
    const spent = buyCheese(buyTreat(start).state).state;
    const again = restartWorldAfterGameOver(spent);
    expect([again.score, again.shop]).toEqual([150, { treats: 1, cheese: false }]);
    // Eaten by a ride, they come back too.
    expect(restartWorldAfterGameOver(startRide(spent)).shop).toEqual({ treats: 1, cheese: false });
  });
});

describe('the saved game', () => {
  it('keeps what is held, the ride\'s length and wings', () => {
    const state = buyTreat(startRide(buyCheese(visit(200)).state)).state;
    const loaded = deserialize(serialize(state, 1));
    expect(loaded.ok && loaded.state).toEqual(state);
  });

  it('upgrades a version 5 save: nothing held, the ride as it was', () => {
    expect(CONFIG.saveVersion).toBe(6);
    const old = JSON.parse(serialize({ ...advanceRide(startRide(visit(40)), 6000), version: 5 }, 1));
    for (const key of ['shop', 'shopAtWorldEntry', 'mayaPlaces']) delete old.state[key];
    for (const key of ['companionTotalMs', 'companionWinged', 'cheeseRefunded']) delete old.state.progress[key];
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect([loaded.state.version, loaded.state.shop, loaded.state.shopAtWorldEntry, loaded.state.mayaPlaces]).toEqual([6, nothing, nothing, {}]);
    expect([rideMsLeft(loaded.state), rideTotalMs(loaded.state), loaded.state.progress.companionWinged]).toEqual([rideMs - 6000, rideMs, false]);
  });
});
