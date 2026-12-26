/**
 * Development playtest for the turning rooms of the Cube world: flat ground and three rooms.
 *  A: the simplest lesson. Walk in; the way out is too high; one turn brings it to the floor.
 *  B: the way out needs two turns, and two coins can only be reached once the room has turned.
 *  C: a prickly cube and switches for both directions.
 * Loose coins, a stash and portal spots make it a complete "world" for the supply and save rules.
 */
import { NAMES } from '../names';
import type { CoinData, CubeRoomData, LevelData } from './types';

const GROUND = 420;
const DIRT = 200;
const CELL = 52;
/** The floor of a room 9 cubes across is level with the ground outside. */
const ROOM_Y = GROUND - 8 * CELL;

export const testCubeRooms: CubeRoomData[] = [
  {
    id: 'roomA',
    x: 420,
    y: ROOM_Y,
    layout: [
      '#######.#',
      '#....#o.#',
      '#...#...#',
      '##......#',
      '#.#.>.#.#',
      '#...o..##',
      '#...##..#', // a second block: a wider ledge under the switch for the first lesson
      '.o.#..o.#',
      '#########',
    ],
  },
  {
    id: 'roomB',
    x: 1300,
    y: ROOM_Y,
    layout: [
      '#########',
      '.o...#.o#',
      '#...#...#',
      '##......#',
      '#.#.>.#.#',
      '#...o..##',
      '#...#...#',
      '.o.#..o.#',
      '#########',
    ],
  },
  {
    id: 'roomC',
    x: 2200,
    y: ROOM_Y,
    optional: true,
    layout: [
      '#########',
      '#....#.o#',
      '#...#...#',
      '##......#',
      '#.#.>.#^#',
      '#...o..##',
      '#...#...#',
      '.o.#..<.#',
      '#.#######',
    ],
  },
];

const width = 4800;
const end = testCubeRooms[2].x + 9 * CELL;

/** Rows of coins past the last room, so the level holds enough for a world. */
const coins: CoinData[] = Array.from({ length: 96 }, (_, i) => ({
  id: `m${i}`,
  x: end + 220 + (i % 48) * 34,
  y: i < 48 ? 396 : 352,
}));

export const testCube: LevelData = {
  name: NAMES.worlds.cube,
  kind: 'world',
  theme: 'meadow',
  width,
  height: 540,
  spawn: { x: 120, y: GROUND },
  // The ground stops at each room: a room brings its own floor and stands on its own base.
  platforms: [
    { x: 0, y: GROUND, w: testCubeRooms[0].x, h: DIRT, style: 'ground' },
    ...testCubeRooms.map((room, i) => {
      const from = room.x + 9 * CELL;
      const to = testCubeRooms[i + 1]?.x ?? width;
      return { x: from, y: GROUND, w: to - from, h: DIRT, style: 'ground' as const };
    }),
  ],
  oneWay: [],
  cubeRooms: testCubeRooms,
  coins,
  hazards: [],
  helpers: [],
  ladders: [],
  houses: [],
  stash: { x: 4560, y: GROUND },
  portalSpots: [
    { x: 3000, y: GROUND },
    { x: 3600, y: GROUND },
    { x: 4680, y: GROUND },
  ],
  levers: [],
  bridges: [],
  pits: [],
  hints: [],
};
