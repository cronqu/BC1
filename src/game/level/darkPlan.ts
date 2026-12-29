/**
 * The sums behind the dark: how far a light lets you see, which lights a level gives, and where the
 * edges of its ledges are. No Phaser here, so tests and the level checker can read it.
 */
import { CONFIG } from '../../config';
import type { LanternData, LevelData } from '../../levels/types';

export interface Light {
  x: number;
  y: number;
  radius: number;
}

/** How much of the dark a light takes away at this fraction of its radius: 1 is all of it. */
export function eraseAt(fraction: number): number {
  const core = CONFIG.dark.core;
  if (fraction <= core) return 1;
  if (fraction >= 1) return 0;
  const t = (fraction - core) / (1 - core);
  return 1 - t * t * (3 - 2 * t);
}

/** The furthest from a light's middle that things are still clearly visible. */
export function readableReach(radius: number, darkness: number = CONFIG.dark.darkness): number {
  if (darkness <= CONFIG.dark.readableDarkness) return radius;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (darkness * (1 - eraseAt(mid)) <= CONFIG.dark.readableDarkness) low = mid;
    else high = mid;
  }
  return radius * low;
}

/**
 * How long, running flat out, between seeing something clearly ahead and touching it. The circle sits a
 * little ahead of the hero and trails a little behind their running.
 */
export function noticeSeconds(radius: number = CONFIG.dark.heroRadius, darkness: number = CONFIG.dark.darkness): number {
  const D = CONFIG.dark;
  const run = CONFIG.player.runSpeed;
  const ahead = readableReach(radius, darkness) + D.leadPx - run / D.followPerSecond - CONFIG.player.width / 2;
  return ahead / run;
}

/** The light of a lit lantern. */
export function lanternLight(l: LanternData): Light {
  return { x: l.x, y: l.y - CONFIG.dark.lanternHeight, radius: l.radius ?? CONFIG.dark.lanternRadius };
}

/** The lights a level has from the start: its fixed lights and the lanterns already lit. */
export function startingLights(level: LevelData): Light[] {
  const dark = level.dark;
  if (!dark) return [];
  return [
    ...(dark.lights ?? []).map((l) => ({ x: l.x, y: l.y, radius: l.radius ?? CONFIG.dark.lightRadius })),
    ...(dark.lanterns ?? []).filter((l) => l.lit !== false).map(lanternLight),
  ];
}

/** True when one of the level's own lights shows this spot clearly. `y` is the ground there. */
export function litFromStart(level: LevelData, x: number, y: number): boolean {
  const darkness = level.dark?.darkness ?? CONFIG.dark.darkness;
  const at = y - CONFIG.player.height / 2;
  return startingLights(level).some((l) => Math.hypot(l.x - x, l.y - at) <= readableReach(l.radius, darkness));
}

/** The ends of ledges and ground with open air beside them: the sides of every gap. */
export function edgePoints(level: LevelData): { x: number; y: number }[] {
  const all = [...level.platforms, ...level.oneWay];
  const points: { x: number; y: number }[] = [];
  for (const p of all) {
    for (const [end, beyond] of [[p.x, p.x - 2], [p.x + p.w, p.x + p.w + 2]]) {
      if (end <= 0 || end >= level.width) continue;
      const carriesOn = all.some((q) => q !== p && beyond >= q.x && beyond <= q.x + q.w && p.y + 1 >= q.y && p.y + 1 <= q.y + q.h);
      if (!carriesOn) points.push({ x: end, y: p.y });
    }
  }
  return points;
}
