/** The tennis ball in a ride: while it lasts, a jump from the ground goes three times as high (rules/breaks.ts). */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { ballJumpSpeed } from '../../rules/breaks';
import type { Surface } from '../player/PlayerController';
import type { LevelScene } from '../scenes/LevelScene';
import { session } from '../session';

/** True while Maya has the ball. */
export const ballRiding = (level: LevelScene): boolean => level.companion.riding && session.state.progress.ballRide;

/** The ground underfoot with the ball's jump on it. */
export function ballJump(level: LevelScene, feel: Surface): Surface {
  if (!ballRiding(level)) return feel;
  const normal = CONFIG.player.jumpSpeed * (feel.jumpMultiplier ?? 1);
  // Never out of sight. In a drop the view goes its own way, so there the jump stops inside it.
  const view = level.falling.scrollY;
  const speed = ballJumpSpeed(normal, view === null ? Infinity : level.controller.feetY - view - CONFIG.companion.ball.riderPx);
  return { ...feel, jumpMultiplier: speed / CONFIG.player.jumpSpeed };
}

/**
 * The highest the camera may go: the level's top. With the ball, above it into the sky, but no further than
 * keeps Maya and the rider in sight. After the ride it comes back down with the hero, without a jump.
 */
export function ballSky(level: LevelScene): number {
  const cam = level.cameras.main;
  const { skyPx, riderPx, clearHudPx } = CONFIG.companion.ball;
  const sky = ballRiding(level)
    ? Phaser.Math.Clamp(riderPx + clearHudPx - level.controller.feetY, 0, skyPx)
    : Math.max(0, -cam.scrollY);
  // The camera's own limit is opened once for the whole sky; the value here says how much of it is used.
  if (sky > 0 && cam.getBounds().y === 0) cam.setBounds(0, -skyPx, level.level.width, level.level.height + skyPx);
  return sky > 0 ? -sky : 0;
}

/** Everything behind this depth is painted scenery that stays put on the screen. */
const SCENERY = -10;

/**
 * Keeps the backdrop behind the level while the view is above it: the painted scenery drops with the ground,
 * as if the camera looked up, and the sky's top colours carry on above it.
 */
export function ballBackdrop(level: LevelScene): void {
  const cam = level.cameras.main;
  // Up is never late: a high jump moves faster than the camera follows. A drop frames its own view.
  if (ballRiding(level) && level.falling.scrollY === null) {
    const { skyPx, riderPx, clearHudPx } = CONFIG.companion.ball;
    cam.scrollY = Math.min(cam.scrollY, Math.max(-skyPx, level.controller.feetY - riderPx - clearHudPx));
  }
  const above = cam.scrollY < 0;
  const sky = level.children.getByName('ball-sky') as Phaser.GameObjects.Image | null;
  if (above === (sky !== null)) return;
  let vista: Phaser.GameObjects.Image | null = null;
  for (const child of level.children.list) {
    const part = child as Phaser.GameObjects.Image;
    if (part.scrollFactorX !== 0 || part.depth >= SCENERY) continue;
    part.setScrollFactor(0, above ? 1 : 0); // screen y - scrollY: down by as far as the view is above the level
    if (part.depth === -30) vista = part;
  }
  if (sky) return void sky.destroy();
  if (!vista) return;
  // The vista's top row, drawn out upwards.
  const tall = CONFIG.companion.ball.skyPx;
  level.add.image(vista.x, -tall, vista.texture.key)
    .setName('ball-sky').setOrigin(0).setCrop(0, 0, vista.width, 1).setScale(1, tall)
    .setScrollFactor(0, 1).setDepth(-31).setTint(vista.tintTopLeft);
}
