/**
 * What a power-up looks and sounds like in a level: the words that greet it and the bubble shield
 * around the hero. What each one does lives with the thing it changes (surface, coins, sand, wind,
 * glide, crumbling), which asks `session.hasPowerUp`.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { PowerUpId } from '../../rules/powerUps';
import { bubbleTexture } from '../art/powerUpArt';
import { audio } from '../audio';
import { session } from '../session';
import { EVENTS } from '../shared';
import { calm } from '../motion';

/** The banner when one is gained. Short words for a young player. */
export const POWER_UP_WORDS: Record<PowerUpId, string> = {
  bigLantern: 'Big lantern! Your light reaches further.',
  grip: 'Grip boots! No more slipping here.',
  shield: 'Bubble shield! Your next bump is free.',
  sandShoes: 'Sand shoes! You sink much slower.',
  goggles: 'Storm goggles! The wind cannot push you.',
  spring: 'Spring shoes! Jump higher here.',
  magnet: 'Coin magnet! Close coins fly to you.',
  bigLeaf: 'Big leaf! Float down nice and slow.',
  cloudBoots: 'Cloud boots! Cracking floors wait longer.',
  quickClimb: 'Quick gloves! Climb faster here.',
};

export class PowerUpView {
  private bubble: Phaser.GameObjects.Image;
  private clockMs = 0;
  private wasShielded: boolean;

  constructor(private scene: Phaser.Scene) {
    this.bubble = scene.add.image(0, 0, bubbleTexture(scene)).setDepth(20.7).setVisible(false);
    this.wasShielded = session.hasPowerUp('shield');
  }

  /** Once a frame. The bubble follows the hero, and pops once when the shield has been used. */
  update(ms: number, x: number, feetY: number): void {
    this.clockMs += ms;
    const shielded = session.hasPowerUp('shield');
    const y = feetY - CONFIG.player.height / 2;
    const wobble = calm(Math.sin(this.clockMs / 260) * 0.035);
    this.bubble.setVisible(shielded).setPosition(x, y).setScale(1 + wobble, 1 - wobble);
    if (this.wasShielded && !shielded && session.isPowerUpSpent('shield')) this.pop(x, y);
    this.wasShielded = shielded;
  }

  private pop(x: number, at: number): void {
    // After a fall the hero is under the view: the pop is shown at its foot.
    const view = this.scene.cameras.main;
    const y = Math.min(at, view.scrollY + view.height - 50);
    audio.sfx('pop');
    this.scene.game.events.emit(EVENTS.toast, 'Pop! The bubble kept you safe.');
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const drop = this.scene.add.image(x, y, bubbleTexture(this.scene)).setDepth(19).setScale(0.16);
      this.scene.tweens.add({
        targets: drop,
        x: x + Math.cos(angle) * 56,
        y: y + Math.sin(angle) * 48 - 8,
        alpha: 0,
        duration: 480,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  /** For the development test hooks. */
  get state(): { bubble: boolean; x: number; y: number } {
    return { bubble: this.bubble.visible, x: this.bubble.x, y: this.bubble.y };
  }
}
