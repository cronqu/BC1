/** The Mansion's floor flow, race gate, set piece, coins, escape and arrow (game/level/mansionPlan.ts). */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  chooseFloor, coinPrefix, coinsElsewhere, escapePose, forestTrees, mansionLevelId, mansionLevelIds, mansionRaceId,
  arrowBox, clearOfBoards, nearestDoor, placeArrow, raceGate, showsSetPiece, toLobby, typeDigit, withSetPiece,
} from '../src/game/level/mansionPlan';
import { getLevel } from '../src/levels';
import { validateLevel } from '../src/levels/validate';
import { createNewGame, markFloorChased, type GameState } from '../src/rules';

const game = (): GameState => ({ ...createNewGame({ rng: () => 0.5 }), worldIndex: 7 });

/** Rides to a floor, which must work. */
function ride(state: GameState, floor: number): GameState {
  const choice = chooseFloor(state, floor);
  if (choice.kind !== 'floor') throw new Error(`floor ${floor}: ${choice.kind}`);
  return choice.state;
}

const five = (): GameState => [11, 22, 33, 44, 55].reduce(ride, game());

describe('the number pad', () => {
  it('holds four digits with no leading zero', () => {
    expect(typeDigit('', '0')).toBe('');
    expect(typeDigit('', '7')).toBe('7');
    expect(typeDigit('100', '0')).toBe('1000');
    expect(typeDigit('1000', '1')).toBe('1000');
    expect(typeDigit('1', 'x')).toBe('1');
  });

  it('accepts 1 to 1000 only', () => {
    for (const n of [0, -3, 1001, 2.5, Number.NaN]) expect(chooseFloor(game(), n).kind).toBe('bad');
    for (const n of [1, 1000]) expect(chooseFloor(game(), n).kind).toBe('floor');
  });
});

describe('floor flow', () => {
  it('gives five new numbers five different styles, in this game order', () => {
    const state = five();
    expect(state.mansion.visits.map((v) => v.style)).toEqual(state.mansion.styleOrder);
    expect(new Set(state.mansion.styleOrder).size).toBe(5);
  });

  it('goes back to a floor by its number, before and after all five are played', () => {
    const two = ride(ride(game(), 11), 22);
    const back = chooseFloor(two, 11);
    expect(back).toMatchObject({ kind: 'floor', isNew: false, style: two.mansion.styleOrder[0] });
    if (back.kind === 'floor') expect(back.state.mansion.visits).toHaveLength(2);
    expect(chooseFloor(toLobby(five()), 33)).toMatchObject({ kind: 'floor', isNew: false, style: five().mansion.styleOrder[2] });
  });

  it('says so for the floor the hero is on, and locks new numbers after five', () => {
    expect(chooseFloor(ride(game(), 11), 11).kind).toBe('here');
    expect(chooseFloor(five(), 66).kind).toBe('locked');
  });
});

describe('the race gate', () => {
  const chaseAll = (state: GameState): GameState =>
    [11, 22, 33, 44, 55].reduce((s, n) => markFloorChased(s.mansion.currentFloor === n ? s : ride(s, n)), state);

  it('needs all five floors chased and 100 coins', () => {
    const rich = { ...five(), score: 100 };
    expect(raceGate(rich, 'Nib')).toMatchObject({ ready: false, chased: 0 });
    const chased = chaseAll({ ...five(), score: 99 });
    expect(raceGate(chased, 'Nib')).toMatchObject({ ready: false, chased: 5, short: 1 });
    expect(raceGate({ ...chased, score: 100 }, 'Nib')).toMatchObject({ ready: true, short: 0 });
  });
});

describe('the set piece', () => {
  it('is on the third floor visited, on revisits too, and after the stash is taken', () => {
    let state = ride(ride(game(), 1), 2);
    const [first, , third] = state.mansion.styleOrder;
    expect(showsSetPiece(state, first)).toBe(false);
    state = ride(state, 3);
    expect(showsSetPiece(state, third)).toBe(true);
    state = { ...ride(state, 1), progress: { ...state.progress, stashTaken: true } };
    expect(showsSetPiece(state, first)).toBe(false);
    expect(showsSetPiece(state, third)).toBe(true);

    const level = getLevel(mansionLevelId(third, 'test'))!;
    const shown = withSetPiece(level, state);
    expect(shown.houses).toHaveLength(1);
    expect(shown.stash).toEqual(level.mansion!.setPiece!.stash);
    expect(shown.decor!.filter((d) => d.kind === 'pottedTree').length).toBeGreaterThan(1);
    expect(shown.mansion).toBe(level.mansion);
    expect(withSetPiece(getLevel(mansionLevelId(first, 'test'))!, state).stash).toBeUndefined();
  });

  it('plants trees from one end of the forest to the other', () => {
    const trees = forestTrees({ x: 100, w: 400 }, 420);
    expect(trees[0].x).toBe(100);
    expect(trees[trees.length - 1].x).toBe(500);
  });
});

describe('coins across the mansion', () => {
  it('counts what is left in the other levels only', () => {
    const levels = mansionLevelIds('test').map((id) => getLevel(id)!);
    const lobby = levels[0];
    const total = levels.reduce((n, l) => n + l.coins.length, 0);
    expect(coinsElsewhere(lobby.mansion!, levels, [])).toBe(total - lobby.coins.length);
    const taken = `${coinPrefix(levels[1].mansion!)}${levels[1].coins[0].id}`;
    expect(coinsElsewhere(lobby.mansion!, levels, [taken])).toBe(total - lobby.coins.length - 1);
    expect(new Set(levels.map((l) => coinPrefix(l.mansion!))).size).toBe(6);
  });
});

describe('the escape and the arrow', () => {
  it('runs to the nearest door', () => {
    const doors = [{ x: 0, y: 420 }, { x: 900, y: 420 }];
    expect(nearestDoor(doors, { x: 600, y: 420 })).toBe(doors[1]);
    expect(escapePose({ x: 600, y: 420 }, doors[1], 500, 260)).toMatchObject({ x: 730, y: 420, done: false });
    expect(escapePose({ x: 600, y: 420 }, doors[1], 5000, 260)).toMatchObject({ x: 900, y: 420, done: true });
  });

  const view = { width: 1000, height: 540 };
  const hero = { x: 200, y: 400 };
  const A = CONFIG.manor.arrow;

  it('marks a target in view from above', () => {
    expect(placeArrow({ x: 600, y: 390 }, 30, hero, view)).toMatchObject({ onScreen: true, x: 600, y: 390 - 30 - A.lift });
  });

  it.each([
    ['right', { x: 1800, y: 390 }, 0],
    ['left', { x: -900, y: 390 }, Math.PI],
    ['up', { x: 500, y: -600 }, -Math.PI / 2],
    ['down', { x: 500, y: 1200 }, Math.PI / 2],
  ])('stays at the edge pointing %s, clear of the score and the buttons', (_name, target, angle) => {
    const at = placeArrow(target, 30, hero, view);
    expect(at.onScreen).toBe(false);
    expect(at.x).toBeGreaterThanOrEqual(A.side);
    expect(at.x).toBeLessThanOrEqual(view.width - A.side);
    expect(at.y).toBeGreaterThanOrEqual(A.top);
    expect(at.y).toBeLessThanOrEqual(view.height - A.bottom);
    expect(Math.abs(Math.cos(at.angle - angle))).toBeGreaterThan(0.9);
    if (target.x > view.width) expect(at.x).toBe(view.width - A.side);
    if (target.x < 0) expect(at.x).toBe(A.side);
  });
});

describe('the arrow and the signs', () => {
  const view = { width: 960, height: 540 };
  const hero = { x: 480, y: 398 };
  const covers = (a: ReturnType<typeof arrowBox>, b: ReturnType<typeof arrowBox>) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  it('keeps off every sign of the hall and floors, wherever the sign has scrolled to', () => {
    const signs = mansionLevelIds().flatMap((id) => (getLevel(id)!.decor ?? []).filter((d) => d.text).map((d) => ({ id, y: d.y })));
    expect(signs.length).toBeGreaterThanOrEqual(6);
    // A board is about 214 by 80 and floats 92 above its post: see buildBoard.
    for (const { id, y } of signs) {
      for (let x = -220; x <= view.width; x += 20) {
        const board = { x, y: y - 132, w: 217, h: 84 };
        for (const target of [{ x: -700, y: 352 }, { x: 1800, y: 392 }]) {
          const at = clearOfBoards(placeArrow(target, 30, hero, view), target, [board]);
          expect(covers(arrowBox(at), board), `${id} board at ${x}`).toBe(false);
          expect(at.y).toBeGreaterThanOrEqual(CONFIG.manor.arrow.top);
        }
      }
    }
  });

  it('leaves the arrow where it was when nothing is in the way, and turns it to the target when it moves', () => {
    const target = { x: -700, y: 352 };
    const at = placeArrow(target, 30, hero, view);
    expect(clearOfBoards(at, target, [{ x: 400, y: 288, w: 217, h: 84 }])).toEqual(at);
    const moved = clearOfBoards(at, target, [{ x: 0, y: 288, w: 217, h: 84 }]);
    expect(moved.y).toBeLessThan(at.y);
    expect(moved.angle).toBeCloseTo(Math.atan2(target.y - moved.y, target.x - moved.x));
  });
});

describe('mansion level data', () => {
  const floor = getLevel(mansionLevelId('attic', 'test'))!;
  const manor = floor.mansion!;

  it('reports a floor with no thief, a thief too close, and a lobby with a thief', () => {
    expect(validateLevel({ ...floor, mansion: { ...manor, thief: undefined } })).toContain('a floor needs a thief');
    expect(validateLevel({ ...floor, mansion: { ...manor, thief: { x: 300, y: 420 } } })).toHaveLength(1);
    const lobby = getLevel('test:manor-lobby')!;
    expect(validateLevel({ ...lobby, mansion: { ...lobby.mansion!, thief: manor.thief } })).toHaveLength(1);
  });

  it('reports a missing set piece, a stash outside the house and two portal spots', () => {
    expect(validateLevel({ ...floor, mansion: { ...manor, setPiece: undefined } })).toHaveLength(1);
    const piece = { ...manor.setPiece!, stash: { x: 100, y: 420 } };
    expect(validateLevel({ ...floor, mansion: { ...manor, setPiece: piece } })).toHaveLength(1);
    expect(validateLevel({ ...floor, portalSpots: [{ x: 1, y: 420 }, { x: 2, y: 420 }] })).toHaveLength(1);
  });

  it('keeps the real level ids apart from the test ones', () => {
    expect(mansionLevelIds()).toEqual(['world:mansion', 'floor:clockTower', 'floor:attic', 'floor:basement', 'floor:kitchen', 'floor:ballroom']);
    expect(mansionRaceId()).toBe('race:mansion');
    expect(mansionRaceId('test')).toBe('test:manor-race');
  });
});

// Rules for the whole of World 8: the hall and the five floors together.
describe('World 8 as a whole', () => {
  const levels = mansionLevelIds().map((id) => getLevel(id)!);

  it('has enough coins, one portal spot and two secrets between its levels', () => {
    expect(levels.reduce((n, l) => n + l.coins.length, 0)).toBeGreaterThanOrEqual(110);
    for (const l of levels) expect(l.coins.length).toBeLessThanOrEqual(30); // "about 25" at most
    expect(levels.flatMap((l) => l.portalSpots ?? [])).toHaveLength(1);
    expect(levels.flatMap((l) => l.secrets ?? [])).toHaveLength(CONFIG.secrets.perWorld);
  });
});
