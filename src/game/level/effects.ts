import type Phaser from 'phaser';

/** A small ring of dots flying out from a point. */
export function burst(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  count: number,
  spread: number,
  vertical = 1,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.3;
    const dot = scene.add.image(x, y, key).setDepth(19);
    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * spread,
      y: y + Math.sin(angle) * spread * vertical - 4,
      alpha: 0,
      scale: 0.3,
      duration: 320,
      onComplete: () => dot.destroy(),
    });
  }
}
