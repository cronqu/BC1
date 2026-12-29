/**
 * Where a moving or swinging platform is at any moment (its left edge and top). The level draws them from
 * this (movingPlatforms.ts) and a racer who rides one reads the same numbers. No Phaser here.
 */
import type { MoverData, SwingData } from '../../../levels/types';

export type CarrierData = MoverData | SwingData;

export interface Spot {
  x: number;
  y: number;
}

export const isSwing = (c: CarrierData): c is SwingData => 'periodMs' in c;

/** How long one way takes, and the rest at each end. */
export function moverTimes(m: MoverData): { travel: number; pause: number } {
  return { travel: (Math.hypot(m.toX - m.x, m.toY - m.y) / m.speed) * 1000, pause: m.pauseMs ?? 0 };
}

export function moverAt(m: MoverData, timeMs: number): Spot {
  const { travel, pause } = moverTimes(m);
  const t = timeMs % (2 * (travel + pause));
  let k: number;
  if (t < pause) k = 0;
  else if (t < pause + travel) k = (t - pause) / travel;
  else if (t < pause * 2 + travel) k = 1;
  else k = 1 - (t - pause * 2 - travel) / travel;
  return { x: m.x + (m.toX - m.x) * k, y: m.y + (m.toY - m.y) * k };
}

export function swingAt(s: SwingData, timeMs: number): Spot {
  const phase = (((timeMs + (s.offsetMs ?? 0)) % s.periodMs) / s.periodMs) * Math.PI * 2;
  const angle = ((s.angle * Math.PI) / 180) * Math.sin(phase);
  return { x: s.pivotX + Math.sin(angle) * s.length - s.w / 2, y: s.pivotY + Math.cos(angle) * s.length };
}

export const carrierAt = (c: CarrierData, timeMs: number): Spot => (isSwing(c) ? swingAt(c, timeMs) : moverAt(c, timeMs));
