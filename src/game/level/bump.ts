/** The picture of a bump: a few coins pop out of the hero and fade. They cannot be picked up. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';

export function dropCoins(scene: Phaser.Scene, x: number, y: number): void {
  const { coinsShown: count, coinFlyPx: reach, coinFadeMs: ms } = CONFIG.bump;
  for (let i = 0; i < count; i++) {
    // A fan above the hero, from one side to the other.
    const angle = Math.PI * (1.1 + (0.8 * i) / Math.max(1, count - 1));
    const coin = scene.add.image(x, y, 'coin').setDepth(21).setScale(0.75);
    scene.tweens.add({ targets: coin, x: x + Math.cos(angle) * reach, duration: ms, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: coin, y: y + Math.sin(angle) * reach, duration: ms * 0.45, ease: 'Quad.easeOut', yoyo: true, hold: 0 });
    scene.tweens.add({ targets: coin, alpha: 0, delay: ms * 0.45, duration: ms * 0.55, onComplete: () => coin.destroy() });
  }
}
