/** Bridge pieces that crack when stood on, break, and come back once the player has gone. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { CrumblingData } from '../../levels/types';
import { crumbleTexture } from '../art/levelArt';
import { session } from '../session';
import { standsOn, staticBox, type LevelContext, type PlayerRef } from './context';
import { burst } from './effects';
import { eased } from '../../rules/easyMode';
import { calm } from '../motion';

type State = 'whole' | 'cracking' | 'broken';

interface Piece {
  data: CrumblingData;
  state: State;
  ms: number;
  image: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.StaticBody;
}

export class Crumbling {
  private list: Piece[];

  constructor(private ctx: LevelContext) {
    this.list = (ctx.level.crumbling ?? []).map((data) => ({
      data,
      state: 'whole',
      ms: 0,
      image: ctx.scene.add
        .image(data.x, data.y - 2, crumbleTexture(ctx.scene, ctx.level.theme, data.w, false))
        .setOrigin(0)
        .setDepth(4),
      body: staticBox(ctx, ctx.oneWays, { x: data.x, y: data.y, w: data.w, h: CONFIG.crumble.height }),
    }));
  }

  get states(): { id: string; state: State; x: number; y: number; w: number }[] {
    return this.list.map((p) => ({ id: p.data.id, state: p.state, x: p.data.x, y: p.data.y, w: p.data.w }));
  }

  near(x: number, feetY: number): boolean {
    const m = CONFIG.crumble.nearHintPx;
    return this.list.some((p) => x > p.data.x - m && x < p.data.x + p.data.w + m && Math.abs(p.data.y - feetY) < m);
  }

  /** Puts back, at once, every piece inside an area (a drop starting again). */
  reset(area: { x: number; y: number; w: number; h: number }): void {
    const { scene, level } = this.ctx;
    for (const p of this.list) {
      const { x, y, w } = p.data;
      if (x + w < area.x || x > area.x + area.w || y < area.y || y > area.y + area.h) continue;
      p.state = 'whole';
      p.ms = 0;
      p.body.enable = true;
      scene.tweens.killTweensOf(p.image);
      p.image.setTexture(crumbleTexture(scene, level.theme, w, false)).setPosition(x, y - 2).setAngle(0).setAlpha(1);
    }
  }

  update(dt: number, { controller }: PlayerRef): void {
    const C = CONFIG.crumble;
    const { scene, level } = this.ctx;
    for (const p of this.list) {
      const { x, y, w } = p.data;
      if (p.state === 'whole') {
        if (controller.onGround && standsOn(controller.x, controller.feetY, x, y, w, CONFIG.player.width / 2)) {
          p.state = 'cracking';
          const crackMs = eased(C.crackMs, C.easyCrackMultiplier, session.state.easyMode);
          p.ms = crackMs * (session.hasPowerUp('cloudBoots') ? CONFIG.powerUps.cloudBootsHold : 1);
          p.image.setTexture(crumbleTexture(scene, level.theme, w, true));
        }
        continue;
      }
      p.ms -= dt * 1000;
      if (p.state === 'cracking') {
        // The cracked picture is the warning; reduced motion leaves it unshaken.
        p.image.setPosition(x + calm(Math.floor(p.ms / 40) % 2 === 0 ? C.shakePx : -C.shakePx), y - 2);
        if (p.ms > 0) continue;
        p.state = 'broken';
        p.ms = C.brokenMs;
        p.body.enable = false;
        p.image.setX(x);
        burst(scene, 'dust', x + w / 2, y + 6, 8, w / 2, 0.3);
        scene.tweens.add({ targets: p.image, y: y + C.fallPx, angle: 9, alpha: 0, duration: 600, ease: 'Quad.easeIn' });
      } else if (p.ms <= 0) {
        const m = C.returnMargin;
        const close =
          controller.x > x - m && controller.x < x + w + m && controller.feetY > y - m && controller.feetY < y + C.fallPx;
        if (close) continue;
        p.state = 'whole';
        p.body.enable = true;
        scene.tweens.killTweensOf(p.image);
        p.image.setTexture(crumbleTexture(scene, level.theme, w, false)).setPosition(x, y - 2).setAngle(0).setAlpha(0);
        scene.tweens.add({ targets: p.image, alpha: 1, duration: 300 });
      }
    }
  }
}
