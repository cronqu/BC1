/** The stash chest in the thief's house. It pays once per world and stays open. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { chestTexture } from '../art/levelArt';
import { session } from '../session';
import { EVENTS } from '../shared';
import type { LevelContext } from './context';
import { burst } from './effects';

export class Stash {
  private image: Phaser.GameObjects.Image | null = null;
  private glow: Phaser.GameObjects.Image | null = null;

  constructor(private ctx: LevelContext) {
    const at = ctx.level.stash;
    if (!at) return;
    const key = chestTexture(ctx.scene, ctx.level.theme, session.state.progress.stashTaken);
    // A warm light says "something is here" until it has been taken.
    this.glow = ctx.scene.add.image(at.x, at.y - 24, 'soft-glow').setDisplaySize(130, 110).setTint(0xfff0c0);
    this.glow.setDepth(8.5).setAlpha(session.state.progress.stashTaken ? 0 : 0.45);
    this.image = ctx.scene.add.image(at.x, at.y + 2, key).setOrigin(0.5, 1).setDepth(9);
  }

  get taken(): boolean {
    return session.state.progress.stashTaken;
  }

  within(x: number, feetY: number): boolean {
    const at = this.ctx.level.stash;
    const reach = CONFIG.player.interactReach;
    return !!at && !this.taken && Math.abs(x - at.x) <= reach && Math.abs(feetY - at.y) <= reach;
  }

  open(): void {
    const at = this.ctx.level.stash;
    if (!at || !this.image || this.taken) return;
    const { scene, level } = this.ctx;
    session.takeStash();
    this.image.setTexture(chestTexture(scene, level.theme, true));
    scene.tweens.add({ targets: this.image, scaleY: 1.2, scaleX: 0.9, yoyo: true, duration: 120 });
    if (this.glow) scene.tweens.add({ targets: this.glow, alpha: 0, duration: 900, delay: 400 });
    burst(scene, 'spark', at.x, at.y - 30, 12, 60);
    const count = CONFIG.effects.stashCoinCount;
    for (let i = 0; i < count; i++) {
      const coin = scene.add.image(at.x, at.y - 28, 'coin').setDepth(18);
      const spread = ((i / (count - 1)) * 2 - 1) * 110;
      scene.tweens.add({ targets: coin, x: at.x + spread, duration: 620, delay: i * 18 });
      scene.tweens.add({
        targets: coin,
        y: at.y - 80 - ((i * 37) % 70),
        duration: 310,
        delay: i * 18,
        ease: 'Quad.easeOut',
        yoyo: true,
        onComplete: () => coin.destroy(),
      });
    }
    scene.game.events.emit(EVENTS.toast, `The stash! +${CONFIG.points.stashCoins * CONFIG.points.perCoin} points`);
  }
}
