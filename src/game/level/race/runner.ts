/**
 * How a computer racer moves: along its path at a varying speed, with the odd slip.
 * No Phaser here, so tests can run whole races.
 */
import { CONFIG } from '../../../config';
import type { PathPoint } from '../../../levels/types';

export interface RacerProfile {
  factor: number;
  startFactor: number;
  rampMs: number;
  mistakeEveryMs: readonly number[];
  mistakeMs: readonly number[];
}

export interface RunnerPose {
  x: number;
  y: number; // feet, including any leap
  facing: 1 | -1;
  climbing: boolean;
  leaping: boolean;
}

const between = ([low, high]: readonly number[], rng: () => number): number => low + (high - low) * rng();

export class Runner {
  /** Distance covered along the path. */
  distance = 0;
  /** Time left standing still after a slip. */
  slipMs = 0;
  private timeMs = 0;
  private lengths: number[] = [0];
  private wobble = 1;
  private wobbleTarget = 1;
  private wobbleMs = 0;
  private nextSlipMs: number;
  private facing: 1 | -1 = 1;

  constructor(
    private path: readonly PathPoint[],
    private baseSpeed: number,
    private profile: RacerProfile,
    private rng: () => number = Math.random,
  ) {
    for (let i = 1; i < path.length; i++) {
      this.lengths.push(this.lengths[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    }
    this.nextSlipMs = between(profile.mistakeEveryMs, rng);
  }

  get length(): number {
    return this.lengths[this.lengths.length - 1];
  }

  get finished(): boolean {
    return this.distance >= this.length;
  }

  update(dtMs: number, speedMultiplier = 1): void {
    if (this.finished) return;
    // The multiplier (development only) speeds up the whole racer, slips and ramp included.
    const ms = dtMs * speedMultiplier;
    this.timeMs += ms;
    if (this.slipMs > 0) {
      this.slipMs = Math.max(0, this.slipMs - ms);
      return;
    }
    const R = CONFIG.race;
    this.wobbleMs -= ms;
    if (this.wobbleMs <= 0) {
      this.wobbleMs = between(R.variationEveryMs, this.rng);
      this.wobbleTarget = 1 + (this.rng() * 2 - 1) * R.variation;
    }
    this.wobble += (this.wobbleTarget - this.wobble) * Math.min(1, ms / 500);

    this.nextSlipMs -= ms;
    const flat = !this.pose().leaping && !this.pose().climbing;
    if (this.nextSlipMs <= 0 && flat) {
      this.slipMs = between(this.profile.mistakeMs, this.rng);
      this.nextSlipMs = between(this.profile.mistakeEveryMs, this.rng);
      return;
    }
    const p = this.profile;
    const ramp = p.rampMs > 0 ? Math.min(1, this.timeMs / p.rampMs) : 1;
    const factor = p.startFactor + (p.factor - p.startFactor) * ramp;
    this.distance = Math.min(this.length, this.distance + (this.baseSpeed * factor * this.wobble * ms) / 1000);
  }

  pose(): RunnerPose {
    const path = this.path;
    let i = 1;
    while (i < path.length - 1 && this.lengths[i] <= this.distance) i++;
    const a = path[i - 1];
    const b = path[i];
    const span = this.lengths[i] - this.lengths[i - 1];
    const k = span > 0 ? Math.min(1, (this.distance - this.lengths[i - 1]) / span) : 1;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const leaping = b.jump === true && !this.finished;
    const climbing = !leaping && Math.abs(dy) > Math.abs(dx) * 2;
    if (Math.abs(dx) > 1 && !climbing) this.facing = dx > 0 ? 1 : -1;
    const arc = leaping ? Math.sin(Math.PI * k) * CONFIG.race.jumpArcPx : 0;
    return { x: a.x + dx * k, y: a.y + dy * k - arc, facing: this.facing, climbing, leaping };
  }
}

/** 0 at the start height, 1 at the finish. */
export function heightProgress(y: number, startY: number, finishY: number): number {
  return Math.min(1, Math.max(0, (startY - y) / Math.max(1, startY - finishY)));
}
