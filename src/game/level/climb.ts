/**
 * Safe climbing: rails on a tower's outer edges, and a bubble that catches a long fall and floats the
 * hero back to the highest safe ledge they reached. It costs nothing but the second it takes.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { railTexture, rescueBubbleTexture } from '../art/climbArt';
import { audio } from '../audio';
import { reducedMotion } from './falling';
import { climbOf, floatPoint, follow, freshClimber, returnSpot, shouldRescue, type Climber, type ClimbStep, type Spot } from './climbPlan';
import { staticBox, type LevelContext } from './context';

interface Float {
  from: Spot;
  to: Spot;
  ms: number;
  total: number;
  fade: boolean; // reduced motion: fade out, move, fade in
}

export class Climb {
  private readonly scene: Phaser.Scene;
  private readonly level: LevelData;
  private readonly data: ReturnType<typeof climbOf>;
  private climber: Climber;
  private float: Float | null = null;
  private bubble: Phaser.GameObjects.Image | null = null;
  /** Times the bubble has caught the hero here, for the test hooks. */
  rescues = 0;
  private caughtAt: Spot | null = null;

  constructor(ctx: LevelContext) {
    this.scene = ctx.scene;
    this.level = ctx.level;
    this.data = climbOf(ctx.level);
    this.climber = freshClimber(ctx.level.spawn.y);
    buildRails(ctx);
  }

  get active(): boolean {
    return this.float !== null;
  }

  /** How solid the hero looks: below 1 only while fading with reduced motion. */
  get alpha(): number {
    const f = this.float;
    if (!f?.fade) return 1;
    return Math.min(1, Math.abs(f.ms / f.total - 0.5) * 2);
  }

  /** Watches one physics step. Returns the ledge to float back to when the hero has fallen too far. */
  watch(who: ClimbStep): Spot | null {
    if (!this.data || this.float) return null;
    this.climber = follow(this.level, this.data, this.climber, who);
    if (!shouldRescue(this.data, this.climber, who)) return null;
    return returnSpot(this.level, this.climber.best!);
  }

  /** Starts the bubble from where the hero is. */
  start(from: Spot, to: Spot): void {
    const fade = reducedMotion();
    const C = CONFIG.climb;
    this.float = { from, to, ms: 0, total: fade ? C.fadeMs : C.floatMs, fade };
    this.rescues += 1;
    this.caughtAt = { ...from };
    audio.sfx('rescue');
    if (!fade) {
      this.bubble = this.scene.add.image(from.x, from.y - CONFIG.player.height / 2, rescueBubbleTexture(this.scene)).setDepth(21).setScale(0.4);
      this.scene.tweens.add({ targets: this.bubble, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
  }

  /** Moves the bubble on. Returns where the hero is now, and `done` when they are back on the ledge. */
  advance(ms: number): { x: number; y: number; done: boolean } {
    const f = this.float!;
    f.ms = Math.min(f.total, f.ms + ms);
    const t = f.ms / f.total;
    const done = t >= 1;
    const at = f.fade ? (t < 0.5 ? f.from : f.to) : floatPoint(f.from, f.to, t);
    this.bubble?.setPosition(at.x, at.y - CONFIG.player.height / 2);
    if (done) this.finish();
    return { x: at.x, y: at.y, done };
  }

  private finish(): void {
    this.float = null;
    const bubble = this.bubble;
    this.bubble = null;
    if (!bubble) return;
    this.scene.tweens.add({ targets: bubble, scale: 1.5, alpha: 0, duration: 260, onComplete: () => bubble.destroy() });
  }

  /** Forgets the climb so far (a teleport, a fresh start). */
  reset(feetY: number): void {
    this.float = null;
    this.bubble?.destroy();
    this.bubble = null;
    this.climber = freshClimber(feetY);
  }

  /** For the development test hooks. */
  get state() {
    return {
      on: this.data !== null,
      best: this.climber.best ? { ...this.climber.best } : null,
      rescuing: this.active,
      fading: this.float?.fade ?? false,
      rescues: this.rescues,
      caughtAt: this.caughtAt ? { ...this.caughtAt } : null, // where the last bubble picked them up
      bubble: this.bubble !== null,
    };
  }
}

/** The rails: a solid post at each ledge end that asks for one, with its railing drawn inward. */
function buildRails(ctx: LevelContext): void {
  const { railWidth: w, railHeight: h } = CONFIG.climb;
  const ledges = [...ctx.level.platforms, ...ctx.level.oneWay];
  for (const rail of ctx.level.rails ?? []) {
    const ledge = ledges.find((p) => Math.abs(p.y - rail.y) < 1 && rail.x >= p.x && rail.x <= p.x + p.w);
    const inward = !ledge || rail.x - ledge.x < ledge.x + ledge.w - rail.x ? 1 : -1;
    ctx.scene.add
      .image(rail.x - (inward * w) / 2, rail.y, railTexture(ctx.scene, ctx.level.theme, inward))
      .setOrigin(inward > 0 ? 0 : 1, 1)
      .setDepth(6);
    staticBox(ctx, ctx.solids, { x: rail.x - w / 2, y: rail.y - h, w, h });
  }
}
