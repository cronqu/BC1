/**
 * All movement logic. Runs once per fixed physics step, so it behaves the same at any frame rate.
 * Positions are given as centre x and feet y.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LadderData, Rect } from '../../levels/types';
import { stepOffSpot } from '../level/ladderPlan';
import type { InputState } from '../input/InputState';

/** Changes how the ground feels (an ice world lowers both). */
export interface Surface {
  accelMultiplier: number;
  decelMultiplier: number;
  speedMultiplier?: number; // top speed (quicksand)
  jumpMultiplier?: number; // jump speed (quicksand); a weak jump cannot be cut short
  drift?: number; // sideways push in pixels per second (sandstorms)
}

export const NORMAL_SURFACE: Surface = { accelMultiplier: 1, decelMultiplier: 1 };

/** A ladder or a rope. Without a solid top, the player hangs at the top instead of standing. */
export interface Climbable extends LadderData {
  rope?: boolean;
  solidTop?: boolean;
  /** Moving ladders only (game/level/ladders.ts), which change these objects as they go. */
  id?: string;
  away?: boolean; // rolled up: cannot be grabbed
  holdFoot?: boolean; // nothing below the foot: climbing down stops there instead of letting go
}

export interface StepResult {
  jumped: boolean;
  landedSpeed: number; // fall speed at the moment of landing, 0 otherwise
}

const approach = (value: number, target: number, amount: number): number =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);

export class PlayerController {
  onGround = false;
  onLadder: Climbable | null = null;
  facing: 1 | -1 = 1;
  private coyoteMs = 0;
  private bufferMs = 0;
  private jumping = false;
  private fallSpeed = 0;
  private regrabMs = 0;
  /** Set by levels that allow it: jump held while falling glides. */
  canGlide = false;
  gliding = false;
  /** Below 1 the glide is slower (the big leaf power-up). */
  glideScale = 1;
  private noGlideMs = 0;
  private dropThroughMs = 0;
  /** While above 0 the hero is hopping back from a bump, and the pad is ignored. */
  private recoilMs = 0;
  /** Easy ladders: the still ledges, for stepping off and climbing down. Null keeps ladders as they were. */
  ledges: readonly Rect[] | null = null;
  /** Above 1 climbs faster (the quick gloves power-up). */
  climbScale = 1;
  private sideMs = 0; // how long sideways has been held on a ladder
  private hopFrom: Climbable | null = null; // the ladder just jumped off, until the hero lands

  constructor(
    private body: Phaser.Physics.Arcade.Body,
    private ladders: Climbable[],
  ) {}

  get x(): number {
    return this.body.center.x;
  }

  get feetY(): number {
    return this.body.bottom;
  }

  /** Move instantly and forget any movement in progress. */
  place(x: number, feetY: number): void {
    const gameObject = this.body.gameObject as Phaser.GameObjects.Zone;
    this.body.reset(x, feetY - gameObject.height / 2);
    this.onGround = false;
    this.onLadder = null;
    this.coyoteMs = 0;
    this.bufferMs = 0;
    this.jumping = false;
    this.fallSpeed = 0;
    this.regrabMs = 0;
    this.gliding = false;
    this.noGlideMs = 0;
    this.dropThroughMs = 0;
    this.recoilMs = 0;
    this.sideMs = 0;
    this.hopFrom = null;
  }

  /** The ladder under the hero has gone: they drop. */
  letGo(): void {
    this.onLadder = null;
    this.hopFrom = null;
    this.regrabMs = CONFIG.player.regrabMs;
  }

  /** True while a puff of wind is pushing the hero down through a one-way platform. */
  get droppingThrough(): boolean {
    return this.dropThroughMs > 0;
  }

  /** Pushes the hero down off whatever they are on. */
  push(speed: number, throughMs: number, noGlideMs: number): void {
    this.onLadder = null;
    this.onGround = false;
    this.jumping = false;
    this.gliding = false;
    this.coyoteMs = 0;
    this.bufferMs = 0;
    this.regrabMs = CONFIG.player.regrabMs;
    this.dropThroughMs = throughMs;
    this.noGlideMs = noGlideMs;
    this.body.velocity.y = speed;
  }

  /** A small hop away from a bump. */
  recoil(speedX: number, upSpeed: number, holdMs: number): void {
    this.push(-upSpeed, 0, 0);
    this.body.velocity.x = speedX;
    this.recoilMs = holdMs;
  }

  nearestLadder(distance: number): Climbable | null {
    return (
      this.ladders.find(
        (l) => !l.away && Math.abs(this.x - l.x) <= distance && this.feetY >= l.topY - 2 && this.feetY <= l.bottomY + 2,
      ) ?? null
    );
  }

  step(dt: number, input: InputState, surface: Surface = NORMAL_SURFACE): StepResult {
    const P = CONFIG.player;
    const body = this.body;
    const dtMs = dt * 1000;
    const result: StepResult = { jumped: false, landedSpeed: 0 };
    this.gliding = false;
    this.noGlideMs = Math.max(0, this.noGlideMs - dtMs);
    this.dropThroughMs = Math.max(0, this.dropThroughMs - dtMs);

    const grounded = !this.onLadder && body.blocked.down && body.velocity.y >= 0;
    if (grounded && !this.onGround) result.landedSpeed = this.fallSpeed;
    this.onGround = grounded;
    if (grounded) this.hopFrom = null;
    if (grounded) this.jumping = false;
    this.coyoteMs = grounded ? P.coyoteMs : Math.max(0, this.coyoteMs - dtMs);

    const jumpPressed = input.jumpPressed();
    this.bufferMs = jumpPressed ? P.jumpBufferMs : Math.max(0, this.bufferMs - dtMs);

    this.recoilMs = Math.max(0, this.recoilMs - dtMs);
    const moveX = this.recoilMs > 0 ? 0 : input.moveX;
    const climbY = input.climbY;
    if (moveX !== 0) this.facing = moveX;

    this.regrabMs = Math.max(0, this.regrabMs - dtMs);
    if (!this.onLadder && climbY !== 0 && this.regrabMs <= 0) this.tryAttach(climbY);
    if (!this.onLadder && this.hopFrom && !grounded && (moveX !== 0 || climbY !== 0)) this.catchHop();
    if (!this.onLadder || moveX === 0 || climbY !== 0) this.sideMs = 0;

    if (this.onLadder) {
      const ladder = this.onLadder;
      if (jumpPressed) {
        this.onLadder = null;
        this.regrabMs = P.regrabMs;
        if (this.ledges) this.hopFrom = ladder;
        this.jump(result);
      } else if (moveX !== 0 && climbY === 0 && this.stepOff(moveX, dtMs)) {
        this.regrabMs = P.regrabMs; // stepped off sideways
      } else {
        const speed = P.climbSpeed * this.climbScale;
        body.setVelocity(0, climbY * speed);
        const nextFeet = this.feetY + climbY * speed * dt;
        if (climbY < 0 && nextFeet <= ladder.topY) {
          if (ladder.solidTop !== false) this.leaveLadder(ladder.topY);
          else this.hangAt(ladder.topY);
        } else if (climbY > 0 && nextFeet >= ladder.bottomY) {
          if (ladder.holdFoot) this.hangAt(ladder.bottomY);
          else this.leaveLadder(ladder.bottomY);
        }
      }
      body.resetFlags();
      return result;
    }

    // Run: speed up towards the held direction, slow down when nothing is held or when turning.
    const speeding = moveX !== 0 && (body.velocity.x === 0 || Math.sign(body.velocity.x) === moveX);
    let rate: number;
    if (grounded) {
      rate = speeding ? P.groundAccel * surface.accelMultiplier : P.groundDecel * surface.decelMultiplier;
    } else {
      rate = speeding || moveX !== 0 ? P.airAccel : P.airDecel;
    }
    const target = moveX * P.runSpeed * (surface.speedMultiplier ?? 1) + (surface.drift ?? 0);
    if (this.recoilMs <= 0) body.velocity.x = approach(body.velocity.x, target, rate * dt);

    if (this.bufferMs > 0 && this.coyoteMs > 0) this.jump(result, surface.jumpMultiplier);

    // Letting go early shortens the jump.
    if (this.jumping && body.velocity.y < 0 && !input.jumpHeld) {
      body.velocity.y *= P.jumpCutMultiplier;
      this.jumping = false;
    }

    body.velocity.y = Math.min(body.velocity.y + P.gravity * dt, P.maxFallSpeed);
    if (this.canGlide && !grounded && input.jumpHeld && this.noGlideMs <= 0 && body.velocity.y > 0) {
      body.velocity.y = Math.min(body.velocity.y, CONFIG.falling.glideSpeed * this.glideScale);
      this.gliding = true;
    }
    this.fallSpeed = body.velocity.y;
    // Extra physics steps in one frame do not clear contact flags by themselves.
    body.resetFlags();
    return result;
  }

  /**
   * Sideways on a ladder. True when the hero lets go. With easy ladders, a ledge beside them is stepped on to
   * at once; anywhere else the direction must be held a moment, so a jump pressed just after it still hops.
   */
  private stepOff(dir: 1 | -1, dtMs: number): boolean {
    if (this.ledges) {
      const spot = stepOffSpot(this.ledges, this.x, this.feetY, dir);
      if (spot) {
        this.body.position.x = spot.x - this.body.halfWidth;
        this.leaveLadder(spot.y);
        return true;
      }
      this.sideMs += dtMs;
      if (this.sideMs < CONFIG.ladders.stepOffHoldMs) return false;
    }
    this.onLadder = null;
    this.coyoteMs = CONFIG.player.coyoteMs; // a jump pressed just after the direction still counts
    return true;
  }

  private tryAttach(climbY: -1 | 1): void {
    const easy = this.ledges !== null;
    const reach = easy && !this.onGround ? CONFIG.ladders.airGrabPx : CONFIG.player.ladderGrabDistance;
    let ladder = this.nearestLadder(reach);
    // Easy ladders: Down on a ledge takes a ladder whose top is at the feet, from a little further off.
    if (!ladder && easy && this.onGround && climbY > 0) {
      ladder =
        this.ladders.find(
          (l) => !l.away && Math.abs(l.topY - this.feetY) <= 2 && Math.abs(this.x - l.x) <= CONFIG.ladders.downGrabPx,
        ) ?? null;
    }
    if (!ladder) return;
    if (climbY < 0 && this.feetY <= ladder.topY + 1 && ladder.solidTop !== false) return;
    if (climbY > 0 && this.feetY >= ladder.bottomY - 1) return;
    this.attach(ladder);
  }

  /** After a jump off a ladder, another one in reach is caught without pressing anything more. */
  private catchHop(): void {
    const { hopGrabPx, hopOverPx } = CONFIG.ladders;
    // A hop rises well over a ladder level with the last one, so it is caught a little above its top too.
    const next = this.ladders.find(
      (l) =>
        l !== this.hopFrom && !l.away && Math.abs(this.x - l.x) <= hopGrabPx &&
        this.feetY >= l.topY - hopOverPx && this.feetY <= l.bottomY,
    );
    if (!next) return;
    this.attach(next);
    if (this.feetY < next.topY) this.hangAt(next.topY);
  }

  private attach(ladder: Climbable): void {
    this.hopFrom = null;
    this.onLadder = ladder;
    this.onGround = false;
    this.jumping = false;
    this.coyoteMs = 0;
    this.body.position.x = ladder.x - this.body.halfWidth;
    this.body.updateCenter();
  }

  private hangAt(feetY: number): void {
    this.body.position.y = feetY - this.body.height;
    this.body.updateCenter();
    this.body.setVelocity(0, 0);
  }

  private leaveLadder(feetY: number): void {
    this.onLadder = null;
    this.body.position.y = feetY - this.body.height;
    this.body.updateCenter();
    this.body.setVelocity(0, 0);
    this.onGround = true;
    this.coyoteMs = CONFIG.player.coyoteMs;
  }

  private jump(result: StepResult, strength = 1): void {
    this.body.velocity.y = -CONFIG.player.jumpSpeed * strength;
    this.jumping = strength >= 1; // a tap must still get out of quicksand
    this.coyoteMs = 0;
    this.bufferMs = 0;
    this.onGround = false;
    result.jumped = true;
  }
}
