/**
 * How a computer racer moves: along its path at a varying speed, with the odd slip. Jumps are the hero's
 * jump under the game's gravity (jumpArc.ts), and a gap too wide for one is crossed by riding a platform,
 * which the racer waits for. No Phaser here, so tests can run whole races.
 */
import { CONFIG } from '../../../config';
import type { FerryData, PathPoint, RaceData } from '../../../levels/types';
import { carrierAt, moverTimes, type CarrierData, type Spot } from './carriers';
import { arcAt, jumpArc, type JumpArc } from './jumpArc';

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
  riding: boolean; // standing on a platform that carries them
  waiting: boolean; // standing still until the platform comes
}

/** What the level tells a racer about itself, when there is a level. */
export interface RunnerWorld {
  /** The moving platforms' own clock. */
  clockMs?: number;
  /** True where the path crosses a piece of floor that has broken for now. */
  broken?(x: number, y: number): boolean;
}

/** One leg ridden: wait, hop on, ride, hop off. */
interface Ride {
  phase: 'wait' | 'on' | 'ride' | 'off';
  ms: number; // in this phase
  legMs: number; // since the racer arrived, which times the thief's own cloud
  offset: number; // where the rider stands, from the platform's left edge
  from: Spot; // where the present hop began
  arc: JumpArc | null;
}

const R = CONFIG.race;
/** The longest step a racer takes at once: one frame at 60 a second. */
const SLICE_MS = 17;
const between = ([low, high]: readonly number[], rng: () => number): number => low + (high - low) * rng();
const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
const isFerry = (c: CarrierData): c is FerryData => 'own' in c;

/** The thief's own cloud: it waits at the start until they are aboard, then crosses once and stays. */
export function ferryAt(f: FerryData, legMs: number): Spot {
  const { travel } = moverTimes(f);
  const setOff = R.ride.appearMs + R.ride.setOffMs * 2;
  const k = travel > 0 ? clamp((legMs - setOff) / travel, 0, 1) : 1;
  return { x: f.x + (f.toX - f.x) * k, y: f.y + (f.toY - f.y) * k };
}

export class Runner {
  /** Distance covered along the path. */
  distance = 0;
  /** Time left standing still after a slip. */
  slipMs = 0;
  private timeMs = 0;
  private lengths: number[] = [0];
  private arcs: (JumpArc | null)[] = [null];
  /** The path point being headed for. */
  private leg = 1;
  private airMs = 0;
  private ride: Ride | null = null;
  private at: Spot;
  private clockMs: number = CONFIG.race.countdownStepMs * 3;
  private wobble = 1;
  private wobbleTarget = 1;
  private wobbleMs = 0;
  private nextSlipMs: number;
  private facing: 1 | -1 = 1;

  constructor(
    private path: readonly PathPoint[],
    /** Running speed. The race changes it when Easy mode is switched. */
    public baseSpeed: number,
    private profile: RacerProfile,
    private rng: () => number = Math.random,
  ) {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      this.lengths.push(this.lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
      this.arcs.push(b.jump ? jumpArc(b.x - a.x, b.y - a.y) : null);
    }
    this.at = { x: path[0]?.x ?? 0, y: path[0]?.y ?? 0 };
    this.nextSlipMs = between(profile.mistakeEveryMs, rng);
  }

  get length(): number {
    return this.lengths[this.lengths.length - 1];
  }

  get finished(): boolean {
    return this.leg >= this.path.length;
  }

  /** The thief's own cloud, while they are using it: where it is and how solid it looks (0 to 1). */
  get ferry(): { data: FerryData; x: number; y: number; alpha: number } | null {
    const carrier = this.ride ? this.path[this.leg]?.ride : undefined;
    if (!this.ride || !carrier || !isFerry(carrier)) return null;
    const alpha = clamp(this.ride.legMs / R.ride.appearMs, 0, 1);
    return { data: carrier, ...ferryAt(carrier, this.ride.legMs), alpha };
  }

  update(dtMs: number, speedMultiplier = 1, world: RunnerWorld = {}): void {
    // The multiplier (development only) speeds up the whole racer, slips and ramp included.
    const ms = dtMs * speedMultiplier;
    const end = world.clockMs !== undefined && speedMultiplier === 1 ? world.clockMs : this.clockMs + ms;
    // In short slices: a long frame, or a sped-up racer, must not step over the moment a platform is there.
    const slices = Math.max(1, Math.ceil(ms / SLICE_MS));
    for (let i = 1; i <= slices; i++) {
      this.clockMs = end - (ms * (slices - i)) / slices;
      if (!this.finished) this.step(ms / slices, world);
    }
  }

  private step(ms: number, world: RunnerWorld): void {
    this.timeMs += ms;
    if (this.slipMs > 0) {
      this.slipMs = Math.max(0, this.slipMs - ms);
      return;
    }
    this.wobbleMs -= ms;
    if (this.wobbleMs <= 0) {
      this.wobbleMs = between(R.variationEveryMs, this.rng);
      this.wobbleTarget = 1 + (this.rng() * 2 - 1) * R.variation;
    }
    this.wobble += (this.wobbleTarget - this.wobble) * Math.min(1, ms / 500);

    this.nextSlipMs -= ms;
    if (this.nextSlipMs <= 0 && this.walking()) {
      this.slipMs = between(this.profile.mistakeMs, this.rng);
      this.nextSlipMs = between(this.profile.mistakeEveryMs, this.rng);
      return;
    }
    const p = this.profile;
    const ramp = p.rampMs > 0 ? Math.min(1, this.timeMs / p.rampMs) : 1;
    const factor = p.startFactor + (p.factor - p.startFactor) * ramp;
    const speed = this.baseSpeed * factor * this.wobble; // pixels per second on foot

    let left = ms;
    while (left > 1e-6 && !this.finished) {
      const b = this.path[this.leg];
      if (b.ride) left = this.stepRide(left, b.ride, speed);
      else if (b.jump) left = this.stepJump(left);
      else left = this.stepOnFoot(left, speed, world);
    }
  }

  private walking(): boolean {
    const b = this.path[this.leg];
    return !!b && !b.jump && !b.ride && !this.isClimb(this.leg);
  }

  private isClimb(i: number): boolean {
    const [a, b] = [this.path[i - 1], this.path[i]];
    return Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 2;
  }

  private arrive(): void {
    this.distance = this.lengths[this.leg];
    this.at = { x: this.path[this.leg].x, y: this.path[this.leg].y };
    this.leg++;
    this.airMs = 0;
    this.ride = null;
  }

  private stepOnFoot(ms: number, speed: number, world: RunnerWorld): number {
    const [a, b] = [this.path[this.leg - 1], this.path[this.leg]];
    const [start, end] = [this.lengths[this.leg - 1], this.lengths[this.leg]];
    if (world.broken && !this.isClimb(this.leg)) {
      // Stop at the edge of a broken plank until it is back, rather than walk on air.
      const way = Math.sign(b.x - a.x);
      const ahead = this.at.x + way * R.jump.feetHalfWidth;
      if (world.broken(ahead, this.at.y) && !world.broken(this.at.x, this.at.y)) return 0;
    }
    const step = (speed * ms) / 1000;
    const rest = end - this.distance;
    if (step >= rest) {
      this.arrive();
      return speed > 0 ? ms - (rest / speed) * 1000 : 0;
    }
    this.distance += step;
    const k = (this.distance - start) / (end - start);
    this.at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    return 0;
  }

  private stepJump(ms: number): number {
    const a = this.path[this.leg - 1];
    const arc = this.arcs[this.leg]!;
    const [start, end] = [this.lengths[this.leg - 1], this.lengths[this.leg]];
    this.airMs += ms;
    if (this.airMs >= arc.airMs) {
      const over = this.airMs - arc.airMs;
      this.arrive();
      return over;
    }
    const q = arcAt(arc, this.airMs);
    this.at = { x: a.x + q.x, y: a.y - q.height };
    this.distance = start + (end - start) * (this.airMs / arc.airMs);
    return 0;
  }

  /** Where the platform of this leg is, this long from now. */
  private carrierSpot(carrier: CarrierData, ride: Ride, ahead: number): Spot {
    return isFerry(carrier) ? ferryAt(carrier, ride.legMs + ahead) : carrierAt(carrier, this.clockMs + ahead);
  }

  private stepRide(ms: number, carrier: CarrierData, speed: number): number {
    const a = this.path[this.leg - 1];
    const b = this.path[this.leg];
    const { insetPx, reachPx, levelPx, appearMs } = R.ride;
    const ride = (this.ride ??= { phase: 'wait', ms: 0, legMs: 0, offset: 0, from: { x: a.x, y: a.y }, arc: null });
    ride.ms += ms;
    ride.legMs += ms;

    if (ride.phase === 'wait') {
      if (isFerry(carrier) && ride.legMs < appearMs) return 0;
      // Aim where the platform will be on landing: guess the hop, then look again.
      let spot = this.carrierSpot(carrier, ride, 0);
      let x = a.x;
      let arc: JumpArc | null = null;
      for (let i = 0; i < 3; i++) {
        x = clamp(a.x, spot.x + insetPx, spot.x + carrier.w - insetPx);
        arc = jumpArc(x - a.x, spot.y - a.y);
        spot = this.carrierSpot(carrier, ride, arc.airMs);
      }
      if (Math.abs(x - a.x) <= reachPx && Math.abs(spot.y - a.y) <= levelPx) {
        x = clamp(a.x, spot.x + insetPx, spot.x + carrier.w - insetPx);
        Object.assign(ride, { phase: 'on', ms: 0, offset: x - spot.x, arc: jumpArc(x - a.x, spot.y - a.y) });
      }
    } else if (ride.phase === 'on') {
      const arc = ride.arc!;
      if (ride.ms >= arc.airMs) {
        Object.assign(ride, { phase: 'ride', ms: 0, arc: null });
        this.ride = ride;
      } else {
        const q = arcAt(arc, ride.ms);
        this.at = { x: ride.from.x + q.x, y: ride.from.y - q.height };
      }
    } else if (ride.phase === 'off') {
      const arc = ride.arc!;
      if (ride.ms >= arc.airMs) {
        this.arrive();
        return 0;
      }
      const q = arcAt(arc, ride.ms);
      this.at = { x: ride.from.x + q.x, y: ride.from.y - q.height };
    }

    if (ride.phase === 'ride') {
      // Walk to the end of the platform nearest the way off.
      const edge = b.x >= a.x ? carrier.w - insetPx : insetPx;
      ride.offset += clamp(edge - ride.offset, (-speed * ms) / 1000, (speed * ms) / 1000);
      const spot = this.carrierSpot(carrier, ride, 0);
      this.at = { x: spot.x + ride.offset, y: spot.y };
      if (Math.abs(b.x - this.at.x) <= reachPx && Math.abs(b.y - this.at.y) <= levelPx) {
        Object.assign(ride, { phase: 'off', ms: 0, from: { ...this.at }, arc: jumpArc(b.x - this.at.x, b.y - this.at.y) });
      }
    }

    // How far along the leg they are, for the race's own reckoning.
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = clamp(((this.at.x - a.x) * dx + (this.at.y - a.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 0.99);
    this.distance = this.lengths[this.leg - 1] + (this.lengths[this.leg] - this.lengths[this.leg - 1]) * along;
    return 0;
  }

  pose(): RunnerPose {
    const i = Math.min(this.leg, this.path.length - 1);
    const a = this.path[i - 1];
    const b = this.path[i];
    const dx = b.x - a.x;
    const riding = !this.finished && this.ride?.phase === 'ride';
    const waiting = !this.finished && this.ride?.phase === 'wait';
    const hopping = this.ride?.phase === 'on' || this.ride?.phase === 'off';
    const leaping = !this.finished && (hopping || (b.jump === true && this.airMs > 0));
    const climbing = !this.finished && !b.jump && !b.ride && this.isClimb(i);
    if (Math.abs(dx) > 1 && !climbing) this.facing = dx > 0 ? 1 : -1;
    return { x: this.at.x, y: this.at.y, facing: this.facing, climbing, leaping, riding, waiting };
  }
}

/** The thief's running speed on this course, with this many worlds behind the player. */
export function thiefSpeed(race: Pick<RaceData, 'thiefPace'>, worldIndex: number): number {
  return R.thiefBaseSpeed * (1 + R.thiefStepPerPosition * worldIndex) * (race.thiefPace ?? 1);
}

/** 0 at the start height, 1 at the finish. */
export function heightProgress(y: number, startY: number, finishY: number): number {
  return Math.min(1, Math.max(0, (startY - y) / Math.max(1, startY - finishY)));
}
