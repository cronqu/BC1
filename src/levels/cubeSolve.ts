/**
 * A careful walk-through of one turning room on a grid, used by the tests (and handy for a level
 * designer) to prove that a room can be solved and that no spot in it traps the player.
 *
 * The hero fits in one cell. They can walk, step off ledges, jump up one or two cells, or leap two
 * cells across, and use a switch in the next cell along. Outside the room there is level ground,
 * level with the room's floor (the top of its bottom row), on both sides.
 */
import { heroAfterTurn, isSolid, nextOrientation, orientRows, roomRect, safeSpotAfterTurn, cellAt, cellCentre, cellSize, type Turn } from './cubeRoom';
import type { CubeRoomData } from './types';

export interface Place {
  o: number; // orientation
  r: number;
  c: number; // below 0 or past the last column is outside the room
}

export interface Step {
  to: Place;
  /** The cells passed through, for coins. In the same orientation as `to`. */
  through: { r: number; c: number }[];
  turn?: Turn;
}

/** How far outside the room counts as having left it. */
const OUT = 2;

export const placeKey = ({ o, r, c }: Place): string => `${o}:${r}:${c}`;

export function solver(room: CubeRoomData) {
  const n = room.layout.length;
  const layouts = [0, 1, 2, 3].map((o) => orientRows(room.layout, o));
  const outside = (c: number): boolean => c < 0 || c >= n;

  const char = (o: number, r: number, c: number): string => {
    if (outside(c)) return r >= n - 1 ? '#' : '.';
    if (r < 0 || r >= n) return '#'; // the lid above the room and the base below it
    return layouts[o][r][c];
  };
  const open = (o: number, r: number, c: number): boolean => c >= -OUT && c < n + OUT && !isSolid(char(o, r, c));

  /** Lets go at a cell and returns where the hero rests, or null if that is on prickles. */
  const fall = (o: number, r: number, c: number, through: { r: number; c: number }[]): Place | null => {
    let row = r;
    // A gap in the room's floor has a sill over it, which catches anyone coming from above.
    const sill = (): boolean => !outside(c) && row === n - 2;
    while (!sill() && open(o, row + 1, c)) through.push({ r: ++row, c });
    return char(o, row + 1, c) === '^' ? null : { o, r: row, c };
  };

  /** Up `up` cells, then `along` cells sideways, then down. */
  const move = (from: Place, up: number, along: number, dir: 1 | -1): Step | null => {
    const { o } = from;
    const through: { r: number; c: number }[] = [];
    for (let i = 1; i <= up; i++) {
      if (!open(o, from.r - i, from.c)) return null;
      through.push({ r: from.r - i, c: from.c });
    }
    let c = from.c;
    for (let i = 0; i < along; i++) {
      c += dir;
      if (!open(o, from.r - up, c)) return null;
      through.push({ r: from.r - up, c });
    }
    const to = fall(o, from.r - up, c, through);
    return to && { to, through };
  };

  /** The switches the hero can reach from here. */
  const switches = (at: Place): { turn: Turn; r: number; c: number }[] => {
    if (outside(at.c)) return [];
    const out: { turn: Turn; r: number; c: number }[] = [];
    for (let r = at.r - 1; r <= at.r + 1; r++) {
      for (let c = at.c - 1; c <= at.c + 1; c++) {
        const found = r >= 0 && r < n && !outside(c) ? layouts[at.o][r][c] : '';
        if (found === '>' || found === '<') out.push({ turn: found === '>' ? 1 : -1, r, c });
      }
    }
    return out;
  };

  /** Turns the room with the hero standing at `at`, as the game does it. */
  const turned = (at: Place, turn: Turn): Step => {
    const rect = roomRect(room);
    const size = cellSize(room);
    const x = cellCentre(room, { r: at.r, c: at.c }).x;
    const { cell } = heroAfterTurn(room, layouts[at.o], x, rect.y + (at.r + 1) * size, turn);
    const o = nextOrientation(at.o, turn);
    const through = [{ ...cell }];
    let to = fall(o, cell.r, cell.c, through);
    if (!to) {
      // Landing on prickles costs a life; the hero comes back on the fair spot chosen at the turn.
      const spot = safeSpotAfterTurn(room, layouts[o], cell);
      const back = spot && cellAt(room, spot.x, spot.y - 1);
      to = back ? { o, r: back.r, c: back.c } : { o, r: -99, c: 0 };
    }
    return { to, through, turn };
  };

  const steps = (at: Place): Step[] => {
    const out: (Step | null)[] = [];
    for (const dir of [-1, 1] as const) {
      out.push(move(at, 0, 1, dir)); // walk
      out.push(move(at, 1, 1, dir), move(at, 1, 2, dir), move(at, 2, 1, dir)); // hop and leap
    }
    for (const { turn } of switches(at)) out.push(turned(at, turn));
    return out.filter((s): s is Step => s !== null);
  };

  /** Just outside the left wall, as the level starts. */
  const start: Place = { o: 0, r: n - 2, c: -OUT };

  /** Every place that can be got to, with the shortest way there. */
  const explore = (from: Place = start): Map<string, { place: Place; path: Step[] }> => {
    const seen = new Map([[placeKey(from), { place: from, path: [] as Step[] }]]);
    for (const { place, path } of seen.values()) {
      for (const step of steps(place)) {
        const key = placeKey(step.to);
        if (!seen.has(key)) seen.set(key, { place: step.to, path: [...path, step] });
      }
    }
    return seen;
  };

  const leftRight = (place: Place): 'left' | 'right' | null =>
    place.c <= -OUT ? 'left' : place.c >= n - 1 + OUT ? 'right' : null;

  /** The fewest turns that get out of the right-hand side from the start, or null if nothing does. */
  const fewestTurns = (): number | null => {
    const best = new Map([[placeKey(start), 0]]);
    let frontier = [start];
    for (let turns = 0; frontier.length; turns++) {
      const next: Place[] = [];
      for (let i = 0; i < frontier.length; i++) {
        const place = frontier[i];
        if (leftRight(place) === 'right') return turns;
        for (const step of steps(place)) {
          const key = placeKey(step.to);
          if (best.has(key)) continue;
          best.set(key, turns);
          if (step.turn) next.push(step.to);
          else frontier.push(step.to);
        }
      }
      // A place found through a switch waits for the next round.
      frontier = next;
    }
    return null;
  };

  /** Places from which the hero can no longer get to a side of the room. Empty in a fair room. */
  const traps = (): string[] => {
    const out: string[] = [];
    for (const { place } of explore().values()) {
      const sides = new Set([...explore(place).values()].map((q) => leftRight(q.place)));
      for (const side of ['left', 'right'] as const) if (!sides.has(side)) out.push(`${placeKey(place)} cannot reach the ${side}`);
    }
    return out;
  };

  /** For each coin (by home cell "r,c"), the orientations in which it can be picked up. */
  const coinOrientations = (): Map<string, Set<number>> => {
    const found = new Map<string, Set<number>>();
    const homes = [0, 1, 2, 3].map(() => new Map<string, string>());
    room.layout.forEach((row, r) =>
      [...row].forEach((mark, c) => {
        if (mark !== 'o') return;
        found.set(`${r},${c}`, new Set());
        let cell = { r, c };
        for (let o = 0; o < 4; o++) {
          homes[o].set(`${cell.r},${cell.c}`, `${r},${c}`);
          cell = { r: cell.c, c: n - 1 - cell.r };
        }
      }),
    );
    for (const { place } of explore().values()) {
      for (const step of steps(place)) {
        for (const cell of step.through) {
          const home = homes[step.to.o].get(`${cell.r},${cell.c}`);
          if (home) found.get(home)!.add(step.to.o);
        }
      }
    }
    return found;
  };

  return { start, steps, explore, fewestTurns, traps, coinOrientations, leftRight, switches, layouts };
}
