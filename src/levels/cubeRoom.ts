/**
 * Turning rooms, as plain data. A room is a square grid of cubes; a switch inside turns the whole
 * room a quarter turn. Gravity never changes: the room's contents move to their turned places.
 *
 * Layout characters: "#" solid cube, "." empty, "o" coin, ">" switch turning clockwise,
 * "<" switch turning counter-clockwise, "^" prickly cube (solid, and it hurts).
 *
 * An "orientation" is the number of clockwise quarter turns from the layout as written, 0 to 3.
 * A "home" cell is a cell's place in the layout as written; it is what gives a coin its identity.
 * A gap that turns into the floor is covered by a sill on the room's stand: the floor stays flat to
 * walk on. The sill only catches someone falling on it, so whoever a turn puts into the gap can
 * jump back up through it.
 * No Phaser here, so tests can read it.
 */
import { CONFIG } from '../config';
import type { CoinData, CubeRoomData, LevelData, Rect } from './types';

/** 1 turns clockwise, -1 counter-clockwise. */
export type Turn = 1 | -1;

export interface Cell {
  r: number; // row, 0 at the top
  c: number; // column, 0 at the left
}

export interface Spot {
  x: number; // centre
  y: number; // feet
}

export const CUBE_CHARS = '#.o<>^';

export const roomSize = (room: CubeRoomData): number => room.layout.length;
export const cellSize = (room: CubeRoomData): number => room.cell ?? CONFIG.cube.cell;

export function roomRect(room: CubeRoomData): Rect {
  const side = roomSize(room) * cellSize(room);
  return { x: room.x, y: room.y, w: side, h: side };
}

export const isSolid = (char: string | undefined): boolean => char === '#' || char === '^';

/** Where a cell goes when a room of n by n cells turns. */
export function turnCell({ r, c }: Cell, n: number, turn: Turn): Cell {
  return turn === 1 ? { r: c, c: n - 1 - r } : { r: n - 1 - c, c: r };
}

export const nextOrientation = (orientation: number, turn: Turn): number => (orientation + turn + 4) % 4;

/** Where a home cell is in the given orientation. */
export function orientCell(home: Cell, n: number, orientation: number): Cell {
  let cell = home;
  for (let i = 0; i < ((orientation % 4) + 4) % 4; i++) cell = turnCell(cell, n, 1);
  return cell;
}

/** A square layout turned a quarter turn. */
export function turnRows(rows: string[], turn: Turn): string[] {
  const n = rows.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (__, c) => {
      const from = turnCell({ r, c }, n, turn === 1 ? -1 : 1);
      return rows[from.r][from.c];
    }).join(''),
  );
}

export function orientRows(rows: string[], orientation: number): string[] {
  let out = rows;
  for (let i = 0; i < ((orientation % 4) + 4) % 4; i++) out = turnRows(out, 1);
  return out;
}

/** Every cell holding one of these characters, in reading order. */
export function cellsWith(rows: string[], chars: string): (Cell & { char: string })[] {
  return rows.flatMap((row, r) => [...row].flatMap((char, c) => (chars.includes(char) ? [{ r, c, char }] : [])));
}

export function cellRect(room: CubeRoomData, { r, c }: Cell): Rect {
  const size = cellSize(room);
  return { x: room.x + c * size, y: room.y + r * size, w: size, h: size };
}

export function cellCentre(room: CubeRoomData, cell: Cell): { x: number; y: number } {
  const { x, y, w, h } = cellRect(room, cell);
  return { x: x + w / 2, y: y + h / 2 };
}

/** The cell holding a point, or null outside the room. */
export function cellAt(room: CubeRoomData, x: number, y: number): Cell | null {
  const size = cellSize(room);
  const r = Math.floor((y - room.y) / size);
  const c = Math.floor((x - room.x) / size);
  const n = roomSize(room);
  return r >= 0 && r < n && c >= 0 && c < n ? { r, c } : null;
}

// ----- Coins -----

export interface RoomCoin {
  id: string;
  home: Cell;
}

/**
 * A room's coins with their ids. An id starts with "m" (main path) or "o" (optional), like the
 * coins outside rooms, and is tied to the coin's home cell, so it survives every turn.
 */
export function coinsOf(room: CubeRoomData): RoomCoin[] {
  const kind = room.optional ? 'o' : 'm';
  return cellsWith(room.layout, 'o').map(({ r, c }) => ({ id: `${kind}-${room.id}-${r}-${c}`, home: { r, c } }));
}

/** Where a room's coins are in one orientation. */
export function roomCoinsAt(room: CubeRoomData, orientation: number): CoinData[] {
  return coinsOf(room).map(({ id, home }) => ({ id, ...cellCentre(room, orientCell(home, roomSize(room), orientation)) }));
}

/** The coins in every room of a level, as the level starts. */
export const roomCoins = (level: LevelData): CoinData[] => (level.cubeRooms ?? []).flatMap((room) => roomCoinsAt(room, 0));

/** Every coin of a level: the loose ones and the ones in rooms. The coin budget counts these. */
export const allCoins = (level: LevelData): CoinData[] => [...level.coins, ...roomCoins(level)];

// ----- Solid shapes -----

/** The cells holding one of these characters, joined into as few rectangles as is simple (rows, then columns). */
export function mergedRects(room: CubeRoomData, rows: string[], chars: string): Rect[] {
  const size = cellSize(room);
  const runs: { c: number; r: number; w: number; h: number }[] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (!chars.includes(row[c])) continue;
      const start = c;
      while (c + 1 < row.length && chars.includes(row[c + 1])) c++;
      const w = c - start + 1;
      const above = runs.find((q) => q.c === start && q.w === w && q.r + q.h === r);
      if (above) above.h += 1;
      else runs.push({ c: start, r, w, h: 1 });
    }
  });
  return runs.map((q) => ({ x: room.x + q.c * size, y: room.y + q.r * size, w: q.w * size, h: q.h * size }));
}

// ----- Standing, turning and coming back -----

/** A fair cell to come back to: empty, standing on a plain cube, with no prickles beside or above. */
export function isSafeCell(rows: string[], { r, c }: Cell): boolean {
  const at = (row: number, col: number): string | undefined => rows[row]?.[col];
  if (at(r, c) === undefined || isSolid(at(r, c)) || at(r + 1, c) !== '#') return false;
  return at(r, c - 1) !== '^' && at(r, c + 1) !== '^' && at(r - 1, c) !== '^';
}

/** Where something let go in this cell comes to rest. A gap in the floor has a sill over it, so nothing drops into one. */
export function landingCell(rows: string[], cell: Cell): Cell {
  let { r } = cell;
  while (r + 2 < rows.length && !isSolid(rows[r + 1][cell.c])) r++;
  return { r, c: cell.c };
}

const spotIn = (room: CubeRoomData, cell: Cell): Spot => {
  const rect = cellRect(room, cell);
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h };
};

/** The safe spot under feet at (x, y), snapped to the middle of its cube, or null. */
export function roomSafeSpot(room: CubeRoomData, rows: string[], x: number, y: number): Spot | null {
  const cell = cellAt(room, x, y - 1);
  if (!cell || !isSafeCell(rows, cell)) return null;
  const spot = spotIn(room, cell);
  return Math.abs(spot.y - y) < 2 ? spot : null;
}

/**
 * The spot to come back to after a turn, before the hero has landed: where they are about to land,
 * or, if that is not fair, the closest fair cell.
 */
export function safeSpotAfterTurn(room: CubeRoomData, rows: string[], cell: Cell): Spot | null {
  const land = landingCell(rows, cell);
  if (isSafeCell(rows, land)) return spotIn(room, land);
  const far = (q: Cell): number => Math.abs(q.c - cell.c) * 2 + Math.abs(q.r - land.r);
  const fair = rows
    .flatMap((row, r) => [...row].map((_, c) => ({ r, c })))
    .filter((q) => isSafeCell(rows, q))
    .sort((a, b) => far(a) - far(b));
  return fair.length ? spotIn(room, fair[0]) : null;
}

/** A box, given as centre x and feet, turned about the middle of the room with the room. */
export function turnedPoint(room: CubeRoomData, x: number, y: number, angle: number, scale = 1): { x: number; y: number } {
  const { x: left, y: top, w, h } = roomRect(room);
  const mx = left + w / 2;
  const my = top + h / 2;
  const dx = (x - mx) * scale;
  const dy = (y - my) * scale;
  return { x: mx + dx * Math.cos(angle) - dy * Math.sin(angle), y: my + dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/**
 * Where the hero stands (upright) after a turn: the hero's middle goes round with the room, and the
 * hero's box is then kept inside the empty cell holding that point, so it is never inside a cube.
 * `rows` is the layout before the turn.
 */
export function heroAfterTurn(
  room: CubeRoomData,
  rows: string[],
  x: number,
  feetY: number,
  turn: Turn,
  hero: { width: number; height: number } = CONFIG.player,
): { spot: Spot; cell: Cell } {
  const n = roomSize(room);
  const middle = feetY - hero.height / 2;
  const clampIndex = (v: number): number => Math.min(n - 1, Math.max(0, v));
  const size = cellSize(room);
  let from: Cell = { r: clampIndex(Math.floor((middle - room.y) / size)), c: clampIndex(Math.floor((x - room.x) / size)) };
  // Should the middle ever be in a cube, take the cell the feet are in instead.
  if (isSolid(rows[from.r][from.c])) from = { r: clampIndex(Math.floor((feetY - 1 - room.y) / size)), c: from.c };
  const cell = turnCell(from, n, turn);
  const at = turnedPoint(room, x, middle, (turn * Math.PI) / 2);
  const box = cellRect(room, cell);
  const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
  return {
    cell,
    spot: {
      x: clamp(at.x, box.x + hero.width / 2, box.x + box.w - hero.width / 2),
      y: clamp(at.y + hero.height / 2, box.y + hero.height, box.y + box.h),
    },
  };
}

/** True when a box can be said to touch a prickly cube. Its corners are forgiving. */
export function touchesPrickle(box: Rect, cube: Rect, inset: number = CONFIG.effects.hazardInset, reach: number = CONFIG.cube.prickleReach): boolean {
  const meets = (b: Rect): boolean => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y;
  return (
    meets({ x: cube.x + inset, y: cube.y - reach, w: cube.w - inset * 2, h: cube.h + reach * 2 }) ||
    meets({ x: cube.x - reach, y: cube.y + inset, w: cube.w + reach * 2, h: cube.h - inset * 2 })
  );
}

// ----- Mistakes -----

const meet = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Everything else in a level that takes up room, with a name for the message. */
function levelShapes(level: LevelData): [string, Rect][] {
  const out: [string, Rect][] = [];
  const add = (what: string, x: number, y: number, w = 1, h = 1): void => void out.push([what, { x, y, w, h }]);
  for (const p of [...level.platforms, ...level.oneWay]) add('a platform', p.x, p.y, p.w, p.h);
  for (const h of level.hazards) add('a hazard', h.x, h.y, h.w, h.h);
  for (const h of level.helpers) add('a helper', h.x1, h.y - CONFIG.helper.height, h.x2 - h.x1 + 1, CONFIG.helper.height);
  for (const m of level.movers ?? []) {
    add(`mover ${m.id}`, Math.min(m.x, m.toX), Math.min(m.y, m.toY), Math.abs(m.toX - m.x) + m.w, Math.abs(m.toY - m.y) + 18);
  }
  for (const s of level.swings ?? []) add(`swing ${s.id}`, s.pivotX - s.length, s.pivotY, s.length * 2, s.length + 18);
  for (const c of level.crumbling ?? []) add(`crumbling piece ${c.id}`, c.x, c.y, c.w, CONFIG.crumble.height);
  for (const t of level.traps ?? []) add(`trap ${t.id}`, t.x, t.y - 1);
  for (const q of level.quicksand ?? []) add(`quicksand ${q.id}`, q.x, q.y, q.w, q.depth);
  for (const l of [...level.ladders, ...(level.ropes ?? [])]) add('a ladder', l.x - 14, l.topY, 28, l.bottomY - l.topY);
  for (const b of level.bridges) add(`bridge ${b.id}`, b.x, b.y, b.w, b.h);
  for (const l of level.levers) add(`lever ${l.id}`, l.x, l.y - 1);
  for (const h of level.houses ?? []) add('a house', h.x, h.y - h.h, h.w, h.h);
  if (level.stash) add('the stash', level.stash.x, level.stash.y - 1);
  for (const s of level.portalSpots ?? []) add('a portal spot', s.x, s.y - 1);
  for (const s of level.secrets ?? []) {
    add(`secret ${s.id}`, s.x, s.y - 1);
    if (s.kind === 'chime') for (const q of s.chimes) add(`secret ${s.id}`, q.x, q.y);
    else if (s.kind === 'catch') add(`secret ${s.id}`, s.area.x, s.area.floorY - 1, s.area.w);
    else for (const q of s.path) add(`secret ${s.id}`, q.x, q.y);
  }
  for (const c of level.coins) add(`coin ${c.id}`, c.x, c.y);
  add('the spawn point', level.spawn.x, level.spawn.y - 1);
  if (level.flag) add('the flag', level.flag.x, level.flag.y - 1);
  return out;
}

export function cubeRoomProblems(level: LevelData): string[] {
  const rooms = level.cubeRooms ?? [];
  const problems: string[] = [];
  const least = CONFIG.player.height + CONFIG.cube.minHeadroom;
  const shapes = rooms.length ? levelShapes(level) : [];
  rooms.forEach((room, i) => {
    const bad = (what: string): void => void problems.push(`cube room ${room.id} ${what}`);
    if (rooms.findIndex((q) => q.id === room.id) !== i) bad('uses its id twice');
    const n = roomSize(room);
    if (n < 3 || room.layout.some((row) => row.length !== n)) {
      bad('is not square');
      return;
    }
    const chars = room.layout.join('');
    const strange = [...new Set(chars)].filter((char) => !CUBE_CHARS.includes(char));
    if (strange.length) bad(`has an unknown character "${strange.join('')}"`);
    if (!/[<>]/.test(chars)) bad('has no switch');
    const border = cellsWith(room.layout, 'o<>').some(({ r, c }) => r === 0 || c === 0 || r === n - 1 || c === n - 1);
    if (border) bad('has a coin or a switch in its border');
    if (cellSize(room) < least) bad(`has cells too small for the hero (at least ${least})`);
    const rect = roomRect(room);
    if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > level.width || rect.y + rect.h > level.height) bad('is outside the level');
    for (const other of rooms.slice(0, i)) if (meet(rect, roomRect(other))) bad(`overlaps cube room ${other.id}`);
    for (const what of new Set(shapes.filter(([, shape]) => meet(rect, shape)).map(([name]) => name))) bad(`has ${what} inside it`);
  });
  return problems;
}
