/** The hero's looks and code-driven animation. It follows the physics body. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';

export class HeroView {
  private container: Phaser.GameObjects.Container;
  private legBack: Phaser.GameObjects.Image;
  private legFront: Phaser.GameObjects.Image;
  private upper: Phaser.GameObjects.Image;
  private stride = 0;
  private squashLeft = 0;

  constructor(scene: Phaser.Scene) {
    // The container's origin is at the feet, so squash and stretch stay on the ground.
    this.legBack = scene.add.image(-6, 0, 'hero-leg').setOrigin(0.5, 1);
    this.legFront = scene.add.image(6, 0, 'hero-leg').setOrigin(0.5, 1);
    this.upper = scene.add.image(0, -10, 'hero-upper').setOrigin(0.5, 1);
    this.container = scene.add.container(0, 0, [this.legBack, this.legFront, this.upper]).setDepth(20);
  }

  land(): void {
    this.squashLeft = CONFIG.effects.squashMs;
  }

  setAlpha(alpha: number): void {
    this.container.setAlpha(alpha);
  }

  setTint(colour: number | null): void {
    for (const part of [this.legBack, this.legFront, this.upper]) {
      if (colour === null) part.clearTint();
      else part.setTint(colour);
    }
  }

  update(
    deltaMs: number,
    s: { x: number; feetY: number; vx: number; vy: number; facing: 1 | -1; onGround: boolean; onLadder: boolean },
  ): void {
    const E = CONFIG.effects;
    this.stride += ((Math.abs(s.onLadder ? s.vy : s.vx) * deltaMs) / 1000 / E.stridePixels) * Math.PI * 2;
    let back = 0;
    let front = 0;
    let lift = 0;
    if (s.onLadder) {
      lift = Math.sin(this.stride) * E.legSwingPixels;
    } else if (!s.onGround) {
      back = -3;
      front = 3;
    } else if (Math.abs(s.vx) > 10) {
      back = Math.sin(this.stride) * E.legSwingPixels;
      front = -back;
    } else {
      this.stride = 0;
    }
    this.legBack.setPosition(-6 + back, -Math.max(0, lift));
    this.legFront.setPosition(6 + front, -Math.max(0, -lift));

    this.squashLeft = Math.max(0, this.squashLeft - deltaMs);
    let squash = (this.squashLeft / E.squashMs) * E.squashAmount;
    if (!s.onGround && !s.onLadder) squash = -Math.min(1, Math.abs(s.vy) / CONFIG.player.jumpSpeed) * E.stretchAmount;
    this.container.setScale(s.facing * (1 + squash), 1 - squash);
    this.container.setPosition(s.x, s.feetY);
  }
}
