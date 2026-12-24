/** A friendly surprise: a snowman who tips his hat and says hello as the player passes. */
import { CONFIG } from '../../config';
import type { DecorData } from '../../levels/types';
import { snowmanHatTexture } from '../art/levelArt';
import { FONT, ui } from '../shared';
import type { LevelContext } from './context';

export function addSnowman(ctx: LevelContext, data: DecorData): void {
  const { scene } = ctx;
  const S = CONFIG.snowman;
  const scale = data.scale ?? 1;
  const restY = data.y - 67 * scale;
  const hat = scene.add.image(data.x, restY, snowmanHatTexture(scene)).setOrigin(0.5, 1).setScale(scale).setDepth(-5);
  const hello = scene.add
    .text(data.x, data.y - 118 * scale, 'Hello!', {
      fontFamily: FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#1d2433',
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(-3)
    .setVisible(false);
  let near = false;
  const watch = (): void => {
    const player = ui.player.x + scene.cameras.main.scrollX;
    const now = Math.abs(player - data.x) < S.greetPx;
    if (now === near) return;
    near = now;
    hello.setVisible(now);
    scene.tweens.killTweensOf(hat);
    scene.tweens.add({
      targets: hat,
      y: now ? restY - S.hatLiftPx : restY,
      angle: now ? -S.hatTipDegrees : 0,
      duration: 260,
      ease: 'Back.easeOut',
    });
  };
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
}
