import { describe, expect, it } from 'vitest';
import {
  canStartFinalRace,
  createNewGame,
  enterFloor,
  hasStashOnFloor,
  markFloorChased,
  restartWorldAfterGameOver,
  type GameState,
} from '../src/rules';
import { deepFreeze, game, seeded } from './helpers';

function visit(floors: number[], start: GameState = game()) {
  let state = start;
  const styles = floors.map((floor) => {
    const result = enterFloor(state, floor);
    state = deepFreeze(markFloorChased(deepFreeze(result.state)));
    return result.style;
  });
  return { state, styles };
}

describe('mansion', () => {
  it('gives 5 different styles for any 5 floor numbers', () => {
    const rng = seeded(9);
    for (let run = 0; run < 200; run++) {
      const floors = Array.from({ length: 5 }, () => 1 + Math.floor(rng() * (run % 2 ? 1000 : 3)));
      const { styles } = visit(floors, createNewGame({ rng }));
      expect(new Set(styles).size).toBe(5);
    }
    expect(new Set(visit([7, 7, 7, 7, 7]).styles).size).toBe(5);
  });

  it('rejects numbers outside 1 to 1000', () => {
    for (const floor of [0, 1001, 1.5, NaN]) {
      expect(enterFloor(game(), floor)).toMatchObject({ ok: false, style: null });
    }
    expect(enterFloor(game(), 1).ok).toBe(true);
    expect(enterFloor(game(), 1000).ok).toBe(true);
  });

  it('replays styles on revisits, and new numbers cycle through them', () => {
    const { state, styles } = visit([10, 20, 30, 40, 50]);
    expect(enterFloor(state, 20).style).toBe(styles[1]);
    expect(visit([99, 98, 97, 96, 95], state).styles).toEqual(styles);
  });

  it('puts the stash on the third floor visited', () => {
    expect(hasStashOnFloor(visit([1, 2]).state)).toBe(false);
    expect(hasStashOnFloor(visit([1, 2, 3]).state)).toBe(true);
  });

  it('needs all 5 floors chased and 100 points for the final race', () => {
    const four = visit([1, 2, 3, 4], game({ score: 100 })).state;
    expect(canStartFinalRace(four)).toBe(false);
    const five = visit([5], four).state;
    expect(canStartFinalRace(five)).toBe(true);
    expect(canStartFinalRace({ ...five, score: 99 })).toBe(false);
  });

  it('clears floors on game over but keeps the style order', () => {
    const { state } = visit([1, 2, 3]);
    const next = restartWorldAfterGameOver(state);
    expect(next.mansion.visits).toEqual([]);
    expect(next.mansion.styleOrder).toEqual(state.mansion.styleOrder);
  });
});
