/** Which surface is underfoot, and how it feels. */
import { CONFIG } from '../../config';
import type { LevelData, SurfaceKind } from '../../levels/types';
import { NORMAL_SURFACE, type Surface } from '../player/PlayerController';
import { standsOn } from './context';

export const surfaceFeel = (kind: SurfaceKind): Surface => (kind === 'ice' ? CONFIG.surfaces.ice : NORMAL_SURFACE);

/** Surface of the still ground at the feet. Ice wins where the two meet only if the centre is over it. */
export function surfaceAt(level: LevelData, x: number, feetY: number): SurfaceKind {
  const under = [...level.platforms, ...level.oneWay].filter((p) =>
    standsOn(x, feetY, p.x, p.y, p.w, CONFIG.player.width / 2),
  );
  const centred = under.find((p) => x >= p.x && x < p.x + p.w) ?? under[0];
  return centred?.surface ?? 'normal';
}
