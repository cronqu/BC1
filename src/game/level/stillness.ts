/** Looping movement that is only for show rests while reduced motion is on, and carries on when it is off. */
import type Phaser from 'phaser';
import { reducedMotion } from '../motion';

/** `rest` puts the targets as they should stand while still. */
export function ambientTween(
  scene: Phaser.Scene,
  config: Phaser.Types.Tweens.TweenBuilderConfig,
  rest: () => void,
): Phaser.Tweens.Tween {
  const tween = scene.tweens.add(config);
  let still = false;
  const watch = (): void => {
    if (reducedMotion() === still) return;
    still = !still;
    if (still) {
      tween.pause();
      rest();
    } else tween.resume();
  };
  watch();
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
  return tween;
}
