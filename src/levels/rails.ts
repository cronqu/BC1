/** Rails for the outer edges of a tower, so a slip off the end of a ledge does not fall to the street. */
import { CONFIG } from '../config';
import type { Platform, RailData } from './types';

/** A rail on every ledge that reaches the tower's left or right side. */
export function outerRails(ledges: readonly Platform[], left: number, right: number): RailData[] {
  const half = CONFIG.climb.railWidth / 2;
  return ledges.flatMap((p) => [
    ...(p.x <= left ? [{ x: p.x + half, y: p.y }] : []),
    ...(p.x + p.w >= right ? [{ x: p.x + p.w - half, y: p.y }] : []),
  ]);
}
