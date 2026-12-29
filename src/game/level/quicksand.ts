/**
 * Quicksand: ground that is softer than it looks. While the player is in it they walk slowly, jump
 * low and sink. Pushing against the edge of the pit climbs out; a jump from any depth clears it.
 * It stands in for a floor itself, so levels leave a gap in the ground underneath.
 */
import { CONFIG } from '../../config';
import type { QuicksandData } from '../../levels/types';
import { quicksandView } from '../art/desertFx';
import { calm } from '../motion';
import { session } from '../session';
import type { Surface } from '../player/PlayerController';
import type { LevelContext, PlayerRef } from './context';
import { eased } from '../../rules/easyMode';

export class Quicksand {
  private views: ReturnType<typeof quicksandView>[];
  private list: QuicksandData[];
  private pit: QuicksandData | null = null;
  private sink = 0;
  private standing = false;
  private ms = 0;
  /** Maya mode: the dog runs over the top of the sand, with no sinking and no drag. */
  floats = false;
  /** Game time spent in this level while running, for the test hooks. */
  get clockMs(): number {
    return this.ms;
  }

  constructor(ctx: LevelContext) {
    this.list = ctx.level.quicksand ?? [];
    this.views = this.list.map((q) => quicksandView(ctx.scene, q, ctx.level.height));
  }

  /** True while the player's feet are in the sand. */
  get inSand(): boolean {
    return this.pit !== null;
  }

  /** True once the player has gone all the way down. */
  get swallowed(): boolean {
    return this.pit !== null && this.sink >= this.pit.depth;
  }

  get state(): { id: string | null; in: boolean; depth: number; maxDepth: number } {
    return { id: this.pit?.id ?? null, in: this.inSand, depth: this.sink, maxDepth: this.pit?.depth ?? 0 };
  }

  /** The surface feel with the sand's drag added while the player is in it. */
  feel(surface: Surface): Surface {
    if (!this.pit || this.floats) return surface;
    const Q = CONFIG.desert.quicksand;
    return { ...surface, speedMultiplier: Q.speedMultiplier, jumpMultiplier: Q.jumpMultiplier };
  }

  /** Forget the player, after they have been moved somewhere else. */
  reset(): void {
    this.pit = null;
    this.sink = 0;
    this.standing = false;
  }

  /** Ripples and bubbles. Keeps going while the player is held still. */
  animate(dt: number): void {
    this.ms += dt * 1000;
    for (const view of this.views) view.update(calm(this.ms)); // reduced motion: no ripples or bubbles rising
  }

  /** Runs once per physics step, before the player moves. */
  update(dt: number, { controller, body }: PlayerRef, moveX: number): void {
    const Q = CONFIG.desert.quicksand;
    const x = controller.x;
    const feet = controller.feetY;
    const pit =
      controller.onLadder === null
        ? this.list.find((q) => x > q.x && x < q.x + q.w && feet >= q.y - 2 && feet <= q.y + q.depth + 14)
        : undefined;
    if (!pit) {
      this.reset();
      return;
    }
    if (pit !== this.pit) this.reset();
    this.pit = pit;
    if (body.velocity.y < 0) {
      this.standing = false; // jumping up and out
      return;
    }
    const left = x - body.width / 2 - pit.x;
    const right = pit.x + pit.w - (x + body.width / 2);
    // Partly on the rim, the firm ground beside the pit still holds the player up.
    if (this.floats || left < -0.5 || right < -0.5) this.sink = 0;
    else {
      const climbing = (moveX < 0 && left <= Q.edgeReachPx) || (moveX > 0 && right <= Q.edgeReachPx);
      const shoes = session.hasPowerUp('sandShoes') ? CONFIG.powerUps.sandShoesSink : 1;
      const sinkMs = eased(Q.sinkMs, Q.easySinkMultiplier, session.state.easyMode);
      const rate = climbing ? -Q.climbPxPerSecond : ((pit.depth * 1000) / sinkMs) * shoes;
      this.sink = Math.min(pit.depth, Math.max(0, this.sink + rate * dt));
    }
    const floor = pit.y + this.sink;
    this.standing = feet >= floor - (this.standing ? 4 : 1);
    if (!this.standing) return;
    // Hold the player on the sand, as a floor would.
    body.position.y = floor - body.height;
    body.updateCenter();
    body.velocity.y = 0;
    body.blocked.down = true;
  }
}
