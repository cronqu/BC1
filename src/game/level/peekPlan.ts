/**
 * The camera's fly-over of a level: where it stops and how long each leg takes.
 * No Phaser here, so tests can read it.
 */
import { CONFIG } from '../../config';
import type { LevelData, PeekPoint } from '../../levels/types';

export interface View {
  width: number;
  height: number;
}

/** Camera scroll position (top left corner). */
export interface Scroll {
  x: number;
  y: number;
}

export interface PeekFrame extends Scroll {
  caption: string;
}

export interface PeekPlan {
  totalMs: number;
  stops: number;
  at(ms: number): PeekFrame;
}

/** The level's own stops, or sensible ones worked out from what is in it. */
export function peekPoints(level: LevelData): PeekPoint[] {
  if (level.peek?.length) return level.peek;
  const above = (y: number): number => y - 90;
  if (level.race) {
    const { building, finish } = level.race;
    return [
      { x: building.x + building.w / 2, y: building.y + building.h / 2 },
      { x: finish.x + finish.w / 2, y: finish.y + finish.h / 2, caption: 'Race to the top!' },
    ];
  }
  const points: PeekPoint[] = [];
  const house = level.houses?.[0];
  if (house) points.push({ x: house.x + house.w / 2, y: above(house.y), caption: "Find the thief's house" });
  else if (level.stash) points.push({ x: level.stash.x, y: above(level.stash.y), caption: 'Find the hidden stash' });
  if (level.flag) points.push({ x: level.flag.x, y: above(level.flag.y) });
  // Too little to look at: sweep across the level as well.
  for (const part of [0.35, 0.65, 0.95]) {
    if (points.length >= 3) break;
    points.push({ x: level.width * part, y: above(level.spawn.y) });
  }
  points.sort((a, b) => a.x - b.x);
  if (!points[0].caption) points[0] = { ...points[0], caption: `Collect ${CONFIG.points.worldTarget} coins` };
  return points;
}

const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), Math.max(0, max));
const ease = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

interface Part {
  ms: number;
  from: Scroll;
  to: Scroll;
  caption: string;
  hold: boolean;
}

/** From home, through each stop, and back home. The total is kept within the configured range. */
export function planPeek(level: LevelData, home: Scroll, view: View): PeekPlan {
  const P = CONFIG.story.peek;
  const timing = level.kind === 'world' ? P.world : P.race;
  const points = peekPoints(level);
  const parts: Part[] = [];
  let here = home;
  const travel = (to: Scroll, caption: string): void => {
    const distance = Math.hypot(to.x - here.x, to.y - here.y);
    const ms = Math.min(P.maxLegMs, Math.max(P.minLegMs, (distance / P.pxPerSecond) * 1000));
    parts.push({ ms, from: here, to, caption, hold: false });
    here = to;
  };
  for (const point of points) {
    const to = {
      x: clamp(point.x - view.width / 2, level.width - view.width),
      y: clamp(point.y - view.height / 2, level.height - view.height),
    };
    travel(to, point.caption ?? '');
    parts.push({ ms: point.holdMs ?? timing.holdMs, from: to, to, caption: point.caption ?? '', hold: true });
  }
  travel(home, '');

  const sum = parts.reduce((n, p) => n + p.ms, 0);
  const totalMs = Math.min(timing.maxMs, Math.max(timing.minMs, sum));
  for (const part of parts) part.ms *= totalMs / sum;

  return {
    totalMs,
    stops: points.length,
    at(ms: number): PeekFrame {
      let left = Math.max(0, ms);
      for (const part of parts) {
        if (left < part.ms) {
          const p = part.hold ? 1 : ease(left / part.ms);
          return {
            x: part.from.x + (part.to.x - part.from.x) * p,
            y: part.from.y + (part.to.y - part.from.y) * p,
            caption: part.caption,
          };
        }
        left -= part.ms;
      }
      return { ...home, caption: '' };
    },
  };
}
