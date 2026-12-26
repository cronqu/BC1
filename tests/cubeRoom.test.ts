import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  allCoins, cellAt, cellCentre, cellRect, cellsWith, coinsOf, heroAfterTurn, isSolid, mergedRects, orientCell, orientRows,
  roomCoinsAt, roomSafeSpot, safeSpotAfterTurn, turnCell, turnRows, touchesPrickle,
} from '../src/levels/cubeRoom';
import { solver } from '../src/levels/cubeSolve';
import { testCube, testCubeRooms } from '../src/levels/testCube';
import type { CubeRoomData } from '../src/levels/types';
import { validateLevel } from '../src/levels/validate';

const [roomA, roomB, roomC] = testCubeRooms;
const rows = ['#a#', 'b.c', 'def'].map((row) => row); // letters only mark places

describe('turning a room', () => {
  it('turns clockwise and counter-clockwise', () => {
    expect(turnRows(rows, 1)).toEqual(['db#', 'e.a', 'fc#']);
    expect(turnRows(rows, -1)).toEqual(['#cf', 'a.e', '#bd']);
  });

  it.each(testCubeRooms.map((r) => [r.id, r] as const))('%s: four turns and there-and-back give the start', (_, room) => {
    for (const turn of [1, -1] as const) {
      let out = room.layout;
      for (let i = 0; i < 4; i++) out = turnRows(out, turn);
      expect(out).toEqual(room.layout);
      expect(turnRows(turnRows(room.layout, turn), turn === 1 ? -1 : 1)).toEqual(room.layout);
    }
    expect(orientRows(room.layout, -1)).toEqual(orientRows(room.layout, 3));
  });

  it.each(testCubeRooms.map((r) => [r.id, r] as const))('%s: every coin keeps its id and follows its cell', (_, room) => {
    const n = room.layout.length;
    const ids = coinsOf(room).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let o = 0; o < 4; o++) {
      const turned = orientRows(room.layout, o);
      expect(cellsWith(turned, 'o')).toHaveLength(ids.length);
      expect(roomCoinsAt(room, o).map((c) => c.id)).toEqual(ids);
      for (const coin of coinsOf(room)) {
        const cell = orientCell(coin.home, n, o);
        expect(turned[cell.r][cell.c]).toBe('o');
      }
    }
  });

  it('moves a cell the same way as the rows', () => {
    const turned = turnRows(roomC.layout, 1);
    for (const { r, c, char } of cellsWith(roomC.layout, '#.o<>^')) {
      const to = turnCell({ r, c }, 9, 1);
      expect(turned[to.r][to.c]).toBe(char);
    }
  });

  it('covers every cube with rectangles, once each', () => {
    for (let o = 0; o < 4; o++) {
      const turned = orientRows(roomC.layout, o);
      const rects = mergedRects(roomC, turned, '#^');
      const area = rects.reduce((sum, r) => sum + r.w * r.h, 0);
      expect(area).toBe(cellsWith(turned, '#^').length * 52 * 52);
      for (const cell of cellsWith(turned, '#^')) {
        const { x, y } = cellCentre(roomC, cell);
        expect(rects.filter((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)).toHaveLength(1);
      }
    }
  });
});

describe('the hero and a turn', () => {
  it('ends inside an empty cell from every spot in every orientation, never inside a cube', () => {
    const { width: w, height: h } = CONFIG.player;
    for (const room of testCubeRooms) {
      for (let o = 0; o < 4; o++) {
        const before = orientRows(room.layout, o);
        for (const cell of cellsWith(before, '.o<>')) {
          const box = cellRect(room, cell);
          for (const x of [box.x + 1, box.x + 26, box.x + 51]) {
            for (const feet of [box.y + h, box.y + 52]) {
              for (const turn of [1, -1] as const) {
                const after = turnRows(before, turn);
                const { spot, cell: to } = heroAfterTurn(room, before, x, feet, turn);
                expect(isSolid(after[to.r][to.c])).toBe(false);
                const dest = cellRect(room, to);
                expect(spot.x - w / 2).toBeGreaterThanOrEqual(dest.x - 1e-6);
                expect(spot.x + w / 2).toBeLessThanOrEqual(dest.x + dest.w + 1e-6);
                expect(spot.y - h).toBeGreaterThanOrEqual(dest.y - 1e-6);
                expect(spot.y).toBeLessThanOrEqual(dest.y + dest.h + 1e-6);
              }
            }
          }
        }
      }
    }
  });

  it('counts only plain floor away from prickles as safe, snapped to the middle of the cube', () => {
    const turned = orientRows(roomC.layout, 1); // the prickly cube is on the floor, in column 4
    expect(turned[7][4]).toBe('^');
    const floor = roomC.y + 8 * 52;
    const at = (column: number) => roomSafeSpot(roomC, turned, roomC.x + column * 52 + 10, floor);
    expect(at(1)).toEqual({ x: roomC.x + 1.5 * 52, y: floor });
    expect(at(4)).toBeNull();
    expect(at(5)).toBeNull(); // beside the prickles
    expect(roomSafeSpot(roomC, turned, roomC.x + 1.5 * 52, floor - 20)).toBeNull(); // in the air
  });

  it('picks a fair spot when the hero is about to land on prickles', () => {
    const turned = orientRows(roomC.layout, 1);
    // From the cell under the block in column 4 there is only the prickly cube below.
    const spot = safeSpotAfterTurn(roomC, turned, { r: 7, c: 5 })!;
    const cell = cellAt(roomC, spot.x, spot.y - 1)!;
    expect(roomSafeSpot(roomC, turned, spot.x, spot.y)).toEqual(spot);
    expect(Math.abs(cell.c - 4)).toBeGreaterThan(1);
  });

  it('is pricked by touching a prickly cube from above or the side, not from a gap', () => {
    const cube = { x: 100, y: 100, w: 52, h: 52 };
    const hero = (x: number, feet: number) => ({ x: x - 14, y: feet - 44, w: 28, h: 44 });
    expect(touchesPrickle(hero(126, 100), cube)).toBe(true); // standing on it
    expect(touchesPrickle(hero(86, 150), cube)).toBe(true); // walking into it
    expect(touchesPrickle(hero(78, 150), cube)).toBe(false);
    expect(touchesPrickle(hero(89, 100), cube)).toBe(false); // only a corner
  });
});

describe('the fixture rooms', () => {
  it('can each be solved: one turn, two turns, one turn', () => {
    expect(solver(roomA).fewestTurns()).toBe(1);
    expect(solver(roomB).fewestTurns()).toBe(2);
    expect(solver(roomC).fewestTurns()).toBe(1);
  });

  it.each(testCubeRooms.map((r) => [r.id, r] as const))('%s has no spot that traps the player', (_, room) => {
    expect(solver(room).traps()).toEqual([]);
  });

  it.each(testCubeRooms.map((r) => [r.id, r] as const))('%s: every coin can be picked up in some orientation', (_, room) => {
    for (const [, orientations] of solver(room).coinOrientations()) expect(orientations.size).toBeGreaterThan(0);
  });

  it('has coins in room B that need the room turned', () => {
    const coins = solver(roomB).coinOrientations();
    expect(coins.get('1,1')!.has(0)).toBe(false);
    expect(coins.get('1,7')!.has(0)).toBe(false);
  });

  it('spots a trap: a room whose switch ends up out of reach', () => {
    const bad: CubeRoomData = {
      id: 'bad', x: 0, y: 0,
      layout: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '.....>.', '#######'],
    };
    expect(solver(bad).traps().length).toBeGreaterThan(0);
  });

  it('counts room coins with the level, main path or optional', () => {
    const coins = allCoins(testCube);
    const inRooms = testCubeRooms.reduce((sum, r) => sum + coinsOf(r).length, 0);
    expect(coins).toHaveLength(testCube.coins.length + inRooms);
    expect(coinsOf(roomA).every((c) => c.id.startsWith('m'))).toBe(true);
    expect(coinsOf(roomC).every((c) => c.id.startsWith('o'))).toBe(true);
  });
});

describe('cube room mistakes', () => {
  const problems = (changes: Partial<CubeRoomData>) => validateLevel({ ...testCube, cubeRooms: [{ ...roomA, ...changes }] });
  const layout = (row: number, text: string) => roomA.layout.map((old, i) => (i === row ? text : old));

  it('accepts the fixture', () => {
    expect(validateLevel(testCube)).toEqual([]);
  });

  it('reports a room that is not square, has strange characters or no switch', () => {
    expect(problems({ layout: roomA.layout.slice(1) })).toContain('cube room roomA is not square');
    expect(problems({ layout: layout(1, '#..x....#') })).toContain('cube room roomA has an unknown character "x"');
    expect(problems({ layout: layout(4, '#.#...#.#') })).toContain('cube room roomA has no switch');
    expect(problems({ layout: layout(7, 'o..#..o.#') })).toContain('cube room roomA has a coin or a switch in its border');
    expect(problems({ cell: 46 })).toContain('cube room roomA has cells too small for the hero (at least 50)');
  });

  it('reports anything else inside a room, and rooms on top of each other', () => {
    const at = { x: roomA.x + 100, y: 420 };
    const found = validateLevel({
      ...testCube,
      platforms: [...testCube.platforms, { ...at, w: 100, h: 20, style: 'block' }],
      helpers: [{ x1: at.x, x2: at.x + 50, y: at.y }],
      movers: [{ id: 'm', x: at.x - 500, y: 200, w: 90, toX: at.x, toY: 200, speed: 60 }],
      stash: at,
      portalSpots: [at, at, at],
      secrets: [{ id: 's', kind: 'catch', name: 'S', x: at.x, y: at.y, area: { x: at.x, w: 50, floorY: at.y } }],
      coins: [...testCube.coins, { id: 'x', x: at.x, y: 200 }],
    });
    for (const what of ['a platform', 'a helper', 'mover m', 'the stash', 'a portal spot', 'secret s', 'coin x']) {
      expect(found).toContain(`cube room roomA has ${what} inside it`);
    }
    expect(validateLevel({ ...testCube, cubeRooms: [roomA, { ...roomB, x: roomA.x + 200 }] })).toContain('cube room roomB overlaps cube room roomA');
  });
});
