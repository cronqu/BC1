/**
 * All movement logic. Runs once per fixed physics step, so it behaves the same at any frame rate.
 * Positions are given as centre x and feet y.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LadderData } from '../../levels/types';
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
        (l) => Math.abs(this.x - l.x) <= distance && this.feetY >= l.topY - 2 && this.feetY <= l.bottomY + 2,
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

    if (this.onLadder) {
      const ladder = this.onLadder;
      if (jumpPressed) {
        this.onLadder = null;
        this.regrabMs = P.regrabMs;
        this.jump(result);
      } else if (moveX !== 0 && climbY === 0) {
        this.onLadder = null; // stepping off sideways
        this.regrabMs = P.regrabMs;
        this.coyoteMs = P.coyoteMs; // a jump pressed just after the direction still counts
      } else {
        body.setVelocity(0, climbY * P.climbSpeed);
        const nextFeet = this.feetY + climbY * P.climbSpeed * dt;
        if (climbY < 0 && nextFeet <= ladder.topY) {
          if (ladder.solidTop !== false) this.leaveLadder(ladder.topY);
          else this.hangAt(ladder.topY);
        } else if (climbY > 0 && nextFeet >= ladder.bottomY) this.leaveLadder(ladder.bottomY);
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

  private tryAttach(climbY: -1 | 1): void {
    const ladder = this.nearestLadder(CONFIG.player.ladderGrabDistance);
    if (!ladder) return;
    if (climbY < 0 && this.feetY <= ladder.topY + 1 && ladder.solidTop !== false) return;
    if (climbY > 0 && this.feetY >= ladder.bottomY - 1) return;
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
