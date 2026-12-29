/** World 5: a child must never be stuck in a turning room, and the race up the block tower must be fair. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { Runner, thiefSpeed } from '../src/game/level/race/runner';
import { getLevel } from '../src/levels';
import { cubeWorld, cubeWorldRooms } from '../src/levels/cube';
import {
  cellCentre, cellsWith, cellSize, coinsOf, heroAfterTurn, isSolid, landingCell, orientRows, roomRect, turnRows,
} from '../src/levels/cubeRoom';
import { placeKey, solver, type Place } from '../src/levels/cubeSolve';
import { validateLevel } from '../src/levels/validate';

const named = cubeWorldRooms.map((room) => [room.id, room] as const);

/** Every cell the hero could be standing in, in one orientation (not only the ones a tidy player gets to). */
function standing(rows: string[], o: number): Place[] {
  return cellsWith(rows, '.o<>')
    .filter(({ r, c }) => r + 1 < rows.length && rows[r + 1][c] === '#' || (r === rows.length - 2 && rows[r + 1][c] === '.'))
    .map(({ r, c }) => ({ o, r, c }));
}

describe('the Cube world', () => {
  it('is a sound level with 7 rooms on the way and 1 off it', () => {
    expect(validateLevel(cubeWorld)).toEqual([]);
    expect(cubeWorldRooms.filter((r) => !r.optional)).toHaveLength(7);
    expect(cubeWorldRooms.filter((r) => r.optional).map((r) => r.id)).toEqual(['toybox']);
  });

  it.each(named)('%s: from any spot in any orientation the way right and the way back stay open', (_, room) => {
    const s = solver(room);
    const stuck: string[] = [];
    for (let o = 0; o < 4; o++) {
      for (const from of standing(s.layouts[o], o)) {
        const sides = new Set([...s.explore(from).values()].map((q) => s.leftRight(q.place)));
        for (const side of ['left', 'right'] as const) if (!sides.has(side)) stuck.push(`${placeKey(from)} cannot reach the ${side}`);
      }
    }
    expect(stuck).toEqual([]);
    expect(s.traps()).toEqual([]);
  });

  it('teaches in steps: the fewest turns each room needs', () => {
    expect(Object.fromEntries(cubeWorldRooms.map((r) => [r.id, solver(r).fewestTurns()]))).toEqual({
      toybox: 0, first: 1, twice: 2, other: 1, choice: 1, stars: 2, prickle: 2, big: 2,
    });
  });

  it('uses only the clockwise switch before the third room, which has only the other one', () => {
    const marks = (id: string): string[] => cellsWith(cubeWorldRooms.find((r) => r.id === id)!.layout, '<>').map((c) => c.char).sort();
    expect(marks('first')).toEqual(['>']);
    expect(marks('twice')).toEqual(['>']);
    expect(marks('other')).toEqual(['<']);
    expect(marks('choice')).toEqual(['<', '>']);
  });

  it.each(named)('%s: every coin can be picked up', (_, room) => {
    for (const [cell, orientations] of solver(room).coinOrientations()) expect(orientations.size, cell).toBeGreaterThan(0);
  });

  it('has coins that only a turned room brings within reach', () => {
    for (const id of ['stars', 'prickle', 'big']) {
      const found = [...solver(cubeWorldRooms.find((r) => r.id === id)!).coinOrientations().values()];
      expect(found.some((orientations) => !orientations.has(0)), id).toBe(true);
    }
  });

  it('keeps each room coin its id through every turn', () => {
    for (const room of cubeWorldRooms) {
      const count = coinsOf(room).length;
      let rows = room.layout;
      for (let i = 0; i < 4; i++) {
        rows = turnRows(rows, 1);
        expect(cellsWith(rows, 'o')).toHaveLength(count);
      }
      expect(rows).toEqual(room.layout);
    }
  });

  it('never drops the hero on the prickly cube when a switch is used', () => {
    const room = cubeWorldRooms.find((r) => r.id === 'prickle')!;
    const size = cellSize(room);
    const rect = roomRect(room);
    let tried = 0;
    for (let o = 0; o < 4; o++) {
      const rows = orientRows(room.layout, o);
      for (const dial of cellsWith(rows, '<>')) {
        const at = cellCentre(room, dial);
        for (let dx = -CONFIG.cube.switchReachX; dx <= CONFIG.cube.switchReachX; dx += 5) {
          for (const { r } of standing(rows, o)) {
            const x = at.x + dx;
            const feet = rect.y + (r + 1) * size;
            const column = Math.floor((x - rect.x) / size);
            if (Math.abs(feet - (at.y + size / 2)) > CONFIG.cube.switchReachY || rows[r + 1]?.[column] !== '#' || isSolid(rows[r][column])) continue;
            const turn = dial.char === '>' ? 1 : -1;
            const next = turnRows(rows, turn);
            const land = landingCell(next, heroAfterTurn(room, rows, x, feet, turn).cell);
            tried += 1;
            expect([next[land.r][land.c - 1], next[land.r][land.c + 1], next[land.r + 1]?.[land.c]], `o${o} x${x} y${feet}`).not.toContain('^');
          }
        }
      }
    }
    expect(tried).toBeGreaterThan(40);
  });

  it('gives its thief a time that leaves a child room for mistakes', () => {
    const level = getLevel('race:cube')!;
    // Cube is the fifth world in the default order, so the thief has had four speed steps.
    const position = CONFIG.worlds.defaultOrder.indexOf('cube');
    const speed = thiefSpeed(level.race!, position);
    let seed = 7;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let total = 0;
    for (let i = 0; i < 100; i++) {
      const runner = new Runner(level.race!.racers[0].path, speed, CONFIG.race.thief, rng);
      while (!runner.finished) {
        runner.update(1000 / 60);
        total += 1 / 60;
      }
    }
    console.log('cube race, typical thief seconds at its default position:', (total / 100).toFixed(1));
    // A clean climb by real keys takes about 37 seconds (scripts/playtest-race.cjs).
    expect(total / 100).toBeGreaterThan(58);
    expect(total / 100).toBeLessThan(72);
  });

  it('puts one turning room in its race, the gentlest one, which cannot trap anyone', () => {
    const rooms = getLevel('race:cube')!.cubeRooms!;
    expect(rooms).toHaveLength(1);
    // The same room that teaches turning in the world: one turn, proven above from every spot.
    const first = cubeWorldRooms.find((r) => r.id === 'first')!;
    expect(rooms[0].layout).toEqual(first.layout);
    const s = solver(rooms[0]);
    expect(s.fewestTurns()).toBe(1);
    expect(s.traps()).toEqual([]);
  });
});
